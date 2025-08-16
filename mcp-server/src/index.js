#!/usr/bin/env node

/**
 * Deskfolio MCP Server
 * Provides portfolio data and analysis tools to Claude Desktop
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ErrorCode,
  ListResourcesRequestSchema,
  ListToolsRequestSchema,
  McpError,
  ReadResourceRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import express from 'express';
import cors from 'cors';
import fs from 'fs/promises';
import path from 'path';
import fetch from 'node-fetch';
import Anthropic from '@anthropic-ai/sdk';

/**
 * Alpha Vantage API service for stock data and insights
 */
class AlphaVantageService {
  constructor() {
    this.apiKey = 'C62WM61QFTZOMRI3';
    this.baseUrl = 'https://www.alphavantage.co/query';
    this.cache = new Map(); // Simple in-memory cache
    this.cacheTTL = 5 * 60 * 1000; // 5 minutes
  }

  async makeRequest(params) {
    const url = new URL(this.baseUrl);
    url.searchParams.append('apikey', this.apiKey);
    
    Object.entries(params).forEach(([key, value]) => {
      url.searchParams.append(key, value);
    });

    const cacheKey = url.toString();
    const cached = this.cache.get(cacheKey);
    
    if (cached && Date.now() - cached.timestamp < this.cacheTTL) {
      return cached.data;
    }

    try {
      const response = await fetch(url);
      const data = await response.json();
      
      if (data['Error Message'] || data['Note']) {
        throw new Error(data['Error Message'] || data['Note']);
      }
      
      this.cache.set(cacheKey, { data, timestamp: Date.now() });
      return data;
    } catch (error) {
      console.error('Alpha Vantage API error:', error);
      throw error;
    }
  }

  async getQuote(symbol) {
    const data = await this.makeRequest({
      function: 'GLOBAL_QUOTE',
      symbol: symbol
    });
    
    return data['Global Quote'];
  }

  async getCompanyOverview(symbol) {
    const data = await this.makeRequest({
      function: 'OVERVIEW',
      symbol: symbol
    });
    
    return data;
  }

  async getTechnicalIndicators(symbol, indicator = 'RSI') {
    const data = await this.makeRequest({
      function: indicator,
      symbol: symbol,
      interval: 'daily',
      time_period: 14,
      series_type: 'close'
    });
    
    return data;
  }

  async getMultipleTechnicalIndicators(symbol) {
    try {
      const [rsi, macd, sma20, sma50, bbands] = await Promise.all([
        this.getTechnicalIndicators(symbol, 'RSI').catch(() => null),
        this.getTechnicalIndicators(symbol, 'MACD').catch(() => null),
        this.makeRequest({ function: 'SMA', symbol, interval: 'daily', time_period: 20, series_type: 'close' }).catch(() => null),
        this.makeRequest({ function: 'SMA', symbol, interval: 'daily', time_period: 50, series_type: 'close' }).catch(() => null),
        this.makeRequest({ function: 'BBANDS', symbol, interval: 'daily', time_period: 20, series_type: 'close' }).catch(() => null)
      ]);

      return { rsi, macd, sma20, sma50, bbands };
    } catch (error) {
      return {};
    }
  }

  async getStockInsights(symbol) {
    try {
      const [quote, overview, technicals] = await Promise.all([
        this.getQuote(symbol),
        this.getCompanyOverview(symbol),
        this.getMultipleTechnicalIndicators(symbol)
      ]);

      const currentPrice = parseFloat(quote['05. price'] || 0);
      const changePercent = parseFloat(quote['10. change percent']?.replace('%', '') || 0);
      const pe = parseFloat(overview['PERatio'] || 0);
      const eps = parseFloat(overview['EPS'] || 0);
      const marketCap = parseInt(overview['MarketCapitalization'] || 0);
      const fiftyTwoWeekHigh = parseFloat(overview['52WeekHigh'] || 0);
      const fiftyTwoWeekLow = parseFloat(overview['52WeekLow'] || 0);
      const dividendYield = parseFloat(overview['DividendYield'] || 0);
      const beta = parseFloat(overview['Beta'] || 0);
      
      // Extract technical indicator values
      let rsiValue = null;
      let macdSignal = 'Neutral';
      let sma20Value = null;
      let sma50Value = null;
      let bbandsSignal = 'Neutral';

      // RSI Analysis
      if (technicals.rsi && technicals.rsi['Technical Analysis: RSI']) {
        const rsiData = Object.values(technicals.rsi['Technical Analysis: RSI']);
        if (rsiData.length > 0) {
          rsiValue = parseFloat(rsiData[0]['RSI'] || 0);
        }
      }

      // MACD Analysis
      if (technicals.macd && technicals.macd['Technical Analysis: MACD']) {
        const macdData = Object.values(technicals.macd['Technical Analysis: MACD']);
        if (macdData.length > 0) {
          const macdLine = parseFloat(macdData[0]['MACD'] || 0);
          const signalLine = parseFloat(macdData[0]['MACD_Signal'] || 0);
          macdSignal = macdLine > signalLine ? 'Bullish' : 'Bearish';
        }
      }

      // SMA Analysis
      if (technicals.sma20 && technicals.sma20['Technical Analysis: SMA']) {
        const sma20Data = Object.values(technicals.sma20['Technical Analysis: SMA']);
        if (sma20Data.length > 0) {
          sma20Value = parseFloat(sma20Data[0]['SMA'] || 0);
        }
      }

      if (technicals.sma50 && technicals.sma50['Technical Analysis: SMA']) {
        const sma50Data = Object.values(technicals.sma50['Technical Analysis: SMA']);
        if (sma50Data.length > 0) {
          sma50Value = parseFloat(sma50Data[0]['SMA'] || 0);
        }
      }

      // Bollinger Bands Analysis
      if (technicals.bbands && technicals.bbands['Technical Analysis: BBANDS']) {
        const bbandsData = Object.values(technicals.bbands['Technical Analysis: BBANDS']);
        if (bbandsData.length > 0) {
          const upperBand = parseFloat(bbandsData[0]['Real Upper Band'] || 0);
          const lowerBand = parseFloat(bbandsData[0]['Real Lower Band'] || 0);
          if (currentPrice > upperBand) {
            bbandsSignal = 'Overbought';
          } else if (currentPrice < lowerBand) {
            bbandsSignal = 'Oversold';
          }
        }
      }

      // Enhanced trend analysis
      let trend = 'Neutral';
      if (changePercent > 3) trend = 'Strong Bullish';
      else if (changePercent > 1) trend = 'Bullish';
      else if (changePercent < -3) trend = 'Strong Bearish';
      else if (changePercent < -1) trend = 'Bearish';

      // Enhanced buy/sell signals using multiple factors
      let signal = 'Hold';
      let confidence = 'Low';
      let technicalScore = 0; // -4 to +4 scale
      
      // RSI analysis (oversold/overbought)
      const isOversold = rsiValue && rsiValue < 30;
      const isOverbought = rsiValue && rsiValue > 70;
      if (isOversold) technicalScore += 1;
      if (isOverbought) technicalScore -= 1;
      
      // MACD analysis
      if (macdSignal === 'Bullish') technicalScore += 1;
      if (macdSignal === 'Bearish') technicalScore -= 1;
      
      // Moving Average analysis
      const smaSignal = sma20Value && sma50Value ? 
        (sma20Value > sma50Value ? 'Golden Cross' : 'Death Cross') : 'Neutral';
      if (smaSignal === 'Golden Cross' && currentPrice > sma20Value) technicalScore += 1;
      if (smaSignal === 'Death Cross' && currentPrice < sma20Value) technicalScore -= 1;
      
      // Bollinger Bands analysis
      if (bbandsSignal === 'Oversold') technicalScore += 1;
      if (bbandsSignal === 'Overbought') technicalScore -= 1;
      
      // Valuation analysis
      const isUndervalued = pe > 0 && pe < 15 && eps > 0;
      const isOvervalued = pe > 30 || eps < 0;
      
      // Price position analysis
      const pricePosition = fiftyTwoWeekHigh > 0 ? 
        (currentPrice - fiftyTwoWeekLow) / (fiftyTwoWeekHigh - fiftyTwoWeekLow) : 0.5;
      
      // Combined signal logic with enhanced scoring
      if (technicalScore >= 3 && isUndervalued && pricePosition < 0.4) {
        signal = 'Strong Buy';
        confidence = 'Very High';
      } else if (technicalScore >= 2 && (isUndervalued || trend.includes('Bullish'))) {
        signal = 'Strong Buy';
        confidence = 'High';
      } else if (technicalScore >= 1 && isUndervalued) {
        signal = 'Buy';
        confidence = 'Medium';
      } else if (technicalScore <= -3 && (isOvervalued || pricePosition > 0.8)) {
        signal = 'Strong Sell';
        confidence = 'Very High';
      } else if (technicalScore <= -2 && isOvervalued) {
        signal = 'Strong Sell';
        confidence = 'High';
      } else if (technicalScore <= -1 || (isOvervalued && trend.includes('Bearish'))) {
        signal = 'Sell';
        confidence = 'Medium';
      } else if (Math.abs(technicalScore) <= 1) {
        confidence = 'Medium';
      }

      return {
        symbol,
        currentPrice,
        changePercent,
        trend,
        signal,
        confidence,
        metrics: {
          pe: pe || 'N/A',
          eps: eps || 'N/A',
          marketCap: marketCap ? (marketCap / 1000000).toFixed(0) + 'M' : 'N/A',
          sector: overview['Sector'] || 'N/A',
          industry: overview['Industry'] || 'N/A',
          dividendYield: dividendYield ? (dividendYield * 100).toFixed(2) + '%' : 'N/A',
          beta: beta || 'N/A',
          fiftyTwoWeekHigh: fiftyTwoWeekHigh || 'N/A',
          fiftyTwoWeekLow: fiftyTwoWeekLow || 'N/A',
          rsi: rsiValue ? rsiValue.toFixed(2) : 'N/A',
          macdSignal,
          smaSignal,
          bbandsSignal,
          sma20: sma20Value ? sma20Value.toFixed(2) : 'N/A',
          sma50: sma50Value ? sma50Value.toFixed(2) : 'N/A',
          technicalScore,
          pricePosition: (pricePosition * 100).toFixed(1) + '%'
        }
      };
    } catch (error) {
      return {
        symbol,
        error: error.message,
        signal: 'Hold',
        trend: 'Unknown',
        confidence: 'Low'
      };
    }
  }
}

/**
 * Market Intelligence Service using Anthropic for news analysis and market insights
 */
class MarketIntelligenceService {
  constructor() {
    this.anthropic = new Anthropic({
      apiKey: 'sk-ant-api03-pPKTPNAlg-oOxKd9g6-0Bd13GWVKnUO7tsswm3-oKtap7VJqtFakb5ZGq2_iMx28L2eyvQza66djMGQHfEDe8A'
    });
    this.cache = new Map();
    this.cacheTTL = 15 * 60 * 1000; // 15 minutes cache
  }

  async searchStockNews(symbol) {
    const cacheKey = `news_${symbol}`;
    const cached = this.cache.get(cacheKey);
    
    if (cached && Date.now() - cached.timestamp < this.cacheTTL) {
      return cached.data;
    }

    try {
      const message = await this.anthropic.messages.create({
        model: "claude-3-5-sonnet-20241022",
        max_tokens: 1000,
        messages: [{
          role: "user",
          content: `Search for and analyze the latest news about ${symbol} stock. Based on your knowledge, provide insights about:

1. Recent earnings reports, guidance, and financial performance
2. Major business developments, partnerships, or acquisitions
3. Analyst upgrades/downgrades in the past few months
4. Industry trends affecting the company
5. Regulatory or market developments
6. Leadership changes or strategic shifts

Please provide specific, factual information when possible and indicate the approximate timeframe. 

Format your response as:
**Recent Developments:**
[List key developments with timeframes]

**Financial Performance:**
[Earnings, revenue trends, guidance]

**Analyst Sentiment:**
[Recent analyst actions and price targets]

**Market Drivers:**
[Key factors likely to impact stock price]

**Overall Assessment:**
[Bullish/Bearish/Neutral with confidence level]`
        }]
      });

      const newsAnalysis = {
        symbol,
        analysis: message.content[0].text,
        sentiment: this.extractSentiment(message.content[0].text),
        timestamp: new Date().toISOString()
      };

      this.cache.set(cacheKey, { data: newsAnalysis, timestamp: Date.now() });
      return newsAnalysis;

    } catch (error) {
      console.error(`Error getting news for ${symbol}:`, error);
      return {
        symbol,
        analysis: `Unable to fetch comprehensive news analysis for ${symbol}. Please check recent financial news sources.`,
        sentiment: 'Neutral',
        error: error.message
      };
    }
  }

  async analyzeSectorTrends(symbols) {
    try {
      const message = await this.anthropic.messages.create({
        model: "claude-3-5-sonnet-20241022",
        max_tokens: 1200,
        messages: [{
          role: "user",
          content: `Analyze current sector trends and market conditions for these stocks: ${symbols.join(', ')}.

Provide detailed analysis covering:

1. **Sector Performance**: How are the sectors these stocks belong to performing?
2. **Rotation Patterns**: Is money flowing into or out of these sectors?
3. **Economic Indicators**: What macro factors are affecting these sectors?
4. **Competitive Landscape**: How are these companies positioned vs peers?
5. **Risk Factors**: What are the main risks for each sector?
6. **Opportunities**: What growth drivers exist?

For each major sector represented, provide:
- Current trend (bullish/bearish/neutral)
- Key catalysts or headwinds
- Relative strength vs market
- Investment recommendation

Be specific about timeframes and confidence levels.`
        }]
      });

      return {
        analysis: message.content[0].text,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      return {
        analysis: 'Sector analysis temporarily unavailable. Consider checking major financial news sources for sector trends.',
        error: error.message
      };
    }
  }

  async findAlternativeInvestments(currentHoldings, riskProfile = 'moderate') {
    try {
      const holdingsString = currentHoldings.map(h => 
        `${h.symbol} (${h.percentOfPortfolio}% - ${h.sector || 'Unknown'})`
      ).join(', ');

      const message = await this.anthropic.messages.create({
        model: "claude-3-5-sonnet-20241022",
        max_tokens: 1500,
        messages: [{
          role: "user",
          content: `Analyze this portfolio and provide specific alternative investment recommendations:

**Current Holdings:** ${holdingsString}
**Risk Profile:** ${riskProfile}

Based on this portfolio composition, provide:

1. **Diversification Gaps**: What sectors/themes are missing or underrepresented?

2. **Specific Stock Recommendations**: Suggest 5-8 specific tickers with:
   - Company name and sector
   - Why it complements the current portfolio
   - Expected risk/return profile
   - Suggested allocation percentage

3. **Sector Rotation Opportunities**: Which current positions might benefit from rotation into stronger sectors?

4. **Risk Management**: 
   - Which positions are overconcentrated?
   - Defensive positions to consider
   - Hedge strategies

5. **Growth vs Value Balance**: Is the portfolio tilted too much toward growth or value?

Format with specific ticker symbols and actionable allocation suggestions.`
        }]
      });

      return {
        recommendations: message.content[0].text,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      return {
        recommendations: 'Alternative investment analysis temporarily unavailable.',
        error: error.message
      };
    }
  }

  extractSentiment(text) {
    const lowerText = text.toLowerCase();
    if (lowerText.includes('bullish') || lowerText.includes('positive') || lowerText.includes('strong buy') || lowerText.includes('upgrade')) {
      return 'Bullish';
    } else if (lowerText.includes('bearish') || lowerText.includes('negative') || lowerText.includes('sell') || lowerText.includes('downgrade')) {
      return 'Bearish';
    }
    return 'Neutral';
  }
}

/**
 * Portfolio data storage and management
 */
class PortfolioManager {
  constructor() {
    this.portfolioData = null;
    this.lastUpdated = null;
    this.dataFile = path.join(process.cwd(), 'data', 'portfolio.json');
    this.init();
  }

  async init() {
    try {
      // Ensure data directory exists
      await fs.mkdir(path.dirname(this.dataFile), { recursive: true });
      
      // Load existing portfolio data if available
      await this.loadPortfolioData();
    } catch (error) {
      console.error('📊 Portfolio manager initialized (no existing data)');
    }
  }

  async loadPortfolioData() {
    try {
      const data = await fs.readFile(this.dataFile, 'utf8');
      const parsed = JSON.parse(data);
      this.portfolioData = parsed.portfolioData;
      this.lastUpdated = parsed.lastUpdated;
      console.error(`📊 Loaded portfolio data from ${this.lastUpdated}`);
    } catch (error) {
      // File doesn't exist or is invalid, that's okay
      console.error('📊 No existing portfolio data found');
    }
  }

  async savePortfolioData() {
    try {
      const data = {
        portfolioData: this.portfolioData,
        lastUpdated: this.lastUpdated,
        savedAt: new Date().toISOString()
      };
      
      await fs.writeFile(this.dataFile, JSON.stringify(data, null, 2));
      console.error('💾 Portfolio data saved to disk');
    } catch (error) {
      console.error('❌ Failed to save portfolio data:', error);
    }
  }

  async updatePortfolio(newData) {
    this.portfolioData = newData;
    this.lastUpdated = new Date().toISOString();
    await this.savePortfolioData();
    console.error(`🔄 Portfolio updated: ${newData.positions.length} positions, $${newData.totalValue.toFixed(2)} total value`);
  }

  getPortfolio() {
    return {
      data: this.portfolioData,
      lastUpdated: this.lastUpdated,
      isAvailable: this.portfolioData !== null
    };
  }

  // Analysis helpers
  getTopPositions(limit = 5) {
    if (!this.portfolioData) return [];
    
    return this.portfolioData.positions
      .sort((a, b) => b.currentValue - a.currentValue)
      .slice(0, limit);
  }

  getPositionsByType() {
    if (!this.portfolioData) return { stocks: [], crypto: [] };
    
    const stocks = this.portfolioData.positions.filter(p => p.type === 'stock');
    const crypto = this.portfolioData.positions.filter(p => p.type === 'crypto');
    
    return { stocks, crypto };
  }

  getPerformanceMetrics() {
    if (!this.portfolioData) return null;

    const positions = this.portfolioData.positions;
    const winners = positions.filter(p => p.gainLossPercent > 0);
    const losers = positions.filter(p => p.gainLossPercent < 0);
    
    return {
      totalPositions: positions.length,
      winners: winners.length,
      losers: losers.length,
      winRate: (winners.length / positions.length * 100).toFixed(1),
      bestPerformer: positions.reduce((best, current) => 
        current.gainLossPercent > best.gainLossPercent ? current : best
      ),
      worstPerformer: positions.reduce((worst, current) => 
        current.gainLossPercent < worst.gainLossPercent ? current : worst
      )
    };
  }
}

/**
 * MCP Server implementation
 */
class DeskfolioMCPServer {
  constructor() {
    this.server = new Server(
      {
        name: 'deskfolio-server',
        version: '1.0.0',
      },
      {
        capabilities: {
          resources: {},
          tools: {},
        },
      }
    );

    this.portfolioManager = new PortfolioManager();
    this.alphaVantageService = new AlphaVantageService();
    this.marketIntelligence = new MarketIntelligenceService();
    this.extractionRequested = false;
    this.setupHandlers();
    this.setupHTTPServer();
  }

  setupHandlers() {
    // List available tools
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      return {
        tools: [
          {
            name: 'get_portfolio',
            description: 'Get current portfolio holdings and summary',
            inputSchema: {
              type: 'object',
              properties: {
                include_details: {
                  type: 'boolean',
                  description: 'Include detailed position information',
                  default: true
                }
              }
            }
          },
          {
            name: 'analyze_portfolio',
            description: 'Get portfolio analysis including performance metrics and insights',
            inputSchema: {
              type: 'object',
              properties: {
                analysis_type: {
                  type: 'string',
                  enum: ['summary', 'performance', 'allocation', 'detailed'],
                  description: 'Type of analysis to perform',
                  default: 'summary'
                }
              }
            }
          },
          {
            name: 'get_position',
            description: 'Get detailed information about a specific position',
            inputSchema: {
              type: 'object',
              properties: {
                symbol: {
                  type: 'string',
                  description: 'Stock ticker or crypto symbol (e.g., AAPL, BTC)'
                }
              },
              required: ['symbol']
            }
          },
          {
            name: 'get_top_positions',
            description: 'Get top positions by value',
            inputSchema: {
              type: 'object',
              properties: {
                limit: {
                  type: 'number',
                  description: 'Number of top positions to return',
                  default: 5
                }
              }
            }
          },
          {
            name: 'refresh_portfolio',
            description: 'Trigger Chrome extension to extract fresh portfolio data from Robinhood',
            inputSchema: {
              type: 'object',
              properties: {
                force: {
                  type: 'boolean',
                  description: 'Force refresh even if recent data exists',
                  default: false
                }
              }
            }
          },
          {
            name: 'analyze_stock',
            description: 'Get detailed analysis and insights for a specific stock including P/E ratio, trends, and buy/sell recommendations',
            inputSchema: {
              type: 'object',
              properties: {
                symbol: {
                  type: 'string',
                  description: 'Stock symbol to analyze (e.g., AAPL, TSLA)'
                }
              },
              required: ['symbol']
            }
          },
          {
            name: 'get_portfolio_insights',
            description: 'Get comprehensive portfolio analysis with technical indicators, news sentiment, and detailed recommendations',
            inputSchema: {
              type: 'object',
              properties: {
                limit: {
                  type: 'number',
                  description: 'Limit analysis to top N holdings by value'
                },
                includeNews: {
                  type: 'boolean',
                  description: 'Include latest news analysis for each stock',
                  default: true
                }
              }
            }
          },
          {
            name: 'analyze_market_conditions',
            description: 'Analyze current market conditions and sector trends affecting your portfolio',
            inputSchema: {
              type: 'object',
              properties: {}
            }
          },
          {
            name: 'get_stock_news',
            description: 'Get latest news and sentiment analysis for a specific stock',
            inputSchema: {
              type: 'object',
              properties: {
                symbol: {
                  type: 'string',
                  description: 'Stock symbol to get news for'
                }
              },
              required: ['symbol']
            }
          },
          {
            name: 'find_alternative_investments',
            description: 'Find alternative investment suggestions based on portfolio analysis and market conditions',
            inputSchema: {
              type: 'object',
              properties: {
                riskTolerance: {
                  type: 'string',
                  enum: ['conservative', 'moderate', 'aggressive'],
                  description: 'Risk tolerance level'
                }
              }
            }
          }
        ]
      };
    });

    // List available resources
    this.server.setRequestHandler(ListResourcesRequestSchema, async () => {
      return {
        resources: [
          {
            uri: 'portfolio://current',
            name: 'Current Portfolio',
            description: 'Current portfolio data with all positions',
            mimeType: 'application/json'
          },
          {
            uri: 'portfolio://summary',
            name: 'Portfolio Summary',
            description: 'High-level portfolio summary and metrics',
            mimeType: 'application/json'
          },
          {
            uri: 'portfolio://history',
            name: 'Portfolio History',
            description: 'Historical portfolio updates and changes',
            mimeType: 'application/json'
          }
        ]
      };
    });

    // Read resources
    this.server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
      const { uri } = request.params;
      
      switch (uri) {
        case 'portfolio://current':
          return {
            contents: [
              {
                uri,
                mimeType: 'application/json',
                text: JSON.stringify(this.portfolioManager.getPortfolio(), null, 2)
              }
            ]
          };
          
        case 'portfolio://summary':
          const portfolio = this.portfolioManager.getPortfolio();
          const summary = portfolio.data ? {
            totalValue: portfolio.data.totalValue,
            totalPositions: portfolio.data.positions.length,
            totalGainLoss: portfolio.data.totalGainLoss,
            totalGainLossPercent: portfolio.data.totalGainLossPercent,
            lastUpdated: portfolio.lastUpdated,
            topPositions: this.portfolioManager.getTopPositions(3)
          } : { error: 'No portfolio data available' };
          
          return {
            contents: [
              {
                uri,
                mimeType: 'application/json',
                text: JSON.stringify(summary, null, 2)
              }
            ]
          };
          
        default:
          throw new McpError(ErrorCode.InvalidRequest, `Unknown resource: ${uri}`);
      }
    });

    // Handle tool calls
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      switch (name) {
        case 'get_portfolio':
          return await this.handleGetPortfolio(args);
          
        case 'analyze_portfolio':
          return await this.handleAnalyzePortfolio(args);
          
        case 'get_position':
          return await this.handleGetPosition(args);
          
        case 'get_top_positions':
          return await this.handleGetTopPositions(args);
          
        case 'refresh_portfolio':
          return await this.handleRefreshPortfolio(args);
          
        case 'analyze_stock':
          return await this.handleAnalyzeStock(args);
          
        case 'get_portfolio_insights':
          return await this.handleGetPortfolioInsights(args);
          
        case 'analyze_market_conditions':
          return await this.handleAnalyzeMarketConditions(args);
          
        case 'get_stock_news':
          return await this.handleGetStockNews(args);
          
        case 'find_alternative_investments':
          return await this.handleFindAlternativeInvestments(args);
          
        default:
          throw new McpError(ErrorCode.MethodNotFound, `Unknown tool: ${name}`);
      }
    });
  }

  async handleGetPortfolio(args) {
    let portfolio = this.portfolioManager.getPortfolio();
    
    // If no portfolio data available, try to auto-extract
    if (!portfolio.isAvailable) {
      const refreshResult = await this.handleRefreshPortfolio({ force: true });
      
      // Check if refresh was successful
      portfolio = this.portfolioManager.getPortfolio();
      if (!portfolio.isAvailable) {
        return {
          content: [
            {
              type: 'text',
              text: '❌ No portfolio data available. Attempted auto-extraction but failed.\n\nPlease:\n1. Make sure you\'re logged into Robinhood in Chrome\n2. Navigate to your portfolio page\n3. Try again, or manually extract using the Chrome extension\n\nMake sure the Deskfolio Chrome extension is installed and Robinhood is open in a tab.'
            }
          ]
        };
      }
    }

    const includeDetails = args?.include_details !== false;
    
    let response = `# Portfolio Holdings\n\n`;
    response += `**Last Updated**: ${new Date(portfolio.lastUpdated).toLocaleString()}\n`;
    response += `**Total Value**: $${portfolio.data.totalValue.toLocaleString()}\n`;
    response += `**Total Gain/Loss**: $${portfolio.data.totalGainLoss.toLocaleString()} (${portfolio.data.totalGainLossPercent.toFixed(2)}%)\n`;
    response += `**Positions**: ${portfolio.data.positions.length}\n\n`;

    if (includeDetails) {
      const { stocks, crypto } = this.portfolioManager.getPositionsByType();
      
      if (stocks.length > 0) {
        response += `## Stocks (${stocks.length})\n\n`;
        stocks.forEach(position => {
          const gainLossColor = position.gainLossPercent >= 0 ? '+' : '-';
          response += `**${position.symbol}**: ${position.quantity} shares = $${position.currentValue.toLocaleString()} ${gainLossColor}${Math.abs(position.gainLossPercent).toFixed(2)}%\n`;
        });
        response += '\n';
      }

      if (crypto.length > 0) {
        response += `## Cryptocurrency (${crypto.length})\n\n`;
        crypto.forEach(position => {
          const gainLossColor = position.gainLossPercent >= 0 ? '+' : '-';
          response += `**${position.symbol}**: ${position.quantity} units = $${position.currentValue.toLocaleString()} ${gainLossColor}${Math.abs(position.gainLossPercent).toFixed(2)}%\n`;
        });
        response += '\n';
      }
    }

    return {
      content: [
        {
          type: 'text',
          text: response
        }
      ]
    };
  }

  async handleAnalyzePortfolio(args) {
    const portfolio = this.portfolioManager.getPortfolio();
    
    if (!portfolio.isAvailable) {
      return {
        content: [
          {
            type: 'text',
            text: '❌ No portfolio data available for analysis.'
          }
        ]
      };
    }

    const analysisType = args?.analysis_type || 'summary';
    const metrics = this.portfolioManager.getPerformanceMetrics();
    const { stocks, crypto } = this.portfolioManager.getPositionsByType();

    let response = `# Portfolio Analysis\n\n`;

    switch (analysisType) {
      case 'performance':
        response += `## Performance Metrics\n\n`;
        response += `- **Win Rate**: ${metrics.winRate}% (${metrics.winners}/${metrics.totalPositions} positions)\n`;
        response += `- **Best Performer**: ${metrics.bestPerformer.symbol} (+${metrics.bestPerformer.gainLossPercent.toFixed(2)}%)\n`;
        response += `- **Worst Performer**: ${metrics.worstPerformer.symbol} (${metrics.worstPerformer.gainLossPercent.toFixed(2)}%)\n`;
        response += `- **Overall Return**: ${portfolio.data.totalGainLossPercent.toFixed(2)}%\n\n`;
        break;

      case 'allocation':
        const stockValue = stocks.reduce((sum, p) => sum + p.currentValue, 0);
        const cryptoValue = crypto.reduce((sum, p) => sum + p.currentValue, 0);
        const stockPercent = (stockValue / portfolio.data.totalValue * 100).toFixed(1);
        const cryptoPercent = (cryptoValue / portfolio.data.totalValue * 100).toFixed(1);
        
        response += `## Asset Allocation\n\n`;
        response += `- **Stocks**: ${stockPercent}% ($${stockValue.toLocaleString()})\n`;
        response += `- **Cryptocurrency**: ${cryptoPercent}% ($${cryptoValue.toLocaleString()})\n\n`;
        break;

      default: // summary
        response += `## Summary\n\n`;
        response += `**Portfolio Value**: $${portfolio.data.totalValue.toLocaleString()}\n`;
        response += `**Total Return**: ${portfolio.data.totalGainLossPercent.toFixed(2)}% ($${portfolio.data.totalGainLoss.toLocaleString()})\n`;
        response += `**Positions**: ${portfolio.data.positions.length} (${stocks.length} stocks, ${crypto.length} crypto)\n`;
        response += `**Win Rate**: ${metrics.winRate}%\n\n`;
        
        response += `**Top 3 Holdings**:\n`;
        this.portfolioManager.getTopPositions(3).forEach((position, index) => {
          const percentage = (position.currentValue / portfolio.data.totalValue * 100).toFixed(1);
          response += `${index + 1}. ${position.symbol}: $${position.currentValue.toLocaleString()} (${percentage}%)\n`;
        });
    }

    return {
      content: [
        {
          type: 'text',
          text: response
        }
      ]
    };
  }

  async handleGetPosition(args) {
    const portfolio = this.portfolioManager.getPortfolio();
    
    if (!portfolio.isAvailable) {
      return {
        content: [
          {
            type: 'text',
            text: '❌ No portfolio data available.'
          }
        ]
      };
    }

    const symbol = args.symbol?.toUpperCase();
    const position = portfolio.data.positions.find(p => p.symbol === symbol);

    if (!position) {
      return {
        content: [
          {
            type: 'text',
            text: `❌ Position ${symbol} not found in portfolio.`
          }
        ]
      };
    }

    const portfolioPercent = (position.currentValue / portfolio.data.totalValue * 100).toFixed(2);
    const gainLossColor = position.gainLossPercent >= 0 ? '+' : '-';

    let response = `# ${position.symbol} Position Details\n\n`;
    response += `**Type**: ${position.type === 'stock' ? 'Stock' : 'Cryptocurrency'}\n`;
    response += `**Quantity**: ${position.quantity}\n`;
    response += `**Current Value**: $${position.currentValue.toLocaleString()}\n`;
    response += `**Average Cost**: $${position.averageCost.toFixed(2)} per ${position.type === 'stock' ? 'share' : 'unit'}\n`;
    response += `**Performance**: ${gainLossColor}${Math.abs(position.gainLossPercent).toFixed(2)}%\n`;
    response += `**Portfolio Weight**: ${portfolioPercent}%\n`;

    return {
      content: [
        {
          type: 'text',
          text: response
        }
      ]
    };
  }

  async handleGetTopPositions(args) {
    const portfolio = this.portfolioManager.getPortfolio();
    
    if (!portfolio.isAvailable) {
      return {
        content: [
          {
            type: 'text',
            text: '❌ No portfolio data available.'
          }
        ]
      };
    }

    const limit = args?.limit || 5;
    const topPositions = this.portfolioManager.getTopPositions(limit);

    let response = `# Top ${limit} Holdings\n\n`;
    
    topPositions.forEach((position, index) => {
      const percentage = (position.currentValue / portfolio.data.totalValue * 100).toFixed(1);
      const gainLossColor = position.gainLossPercent >= 0 ? '+' : '-';
      
      response += `**${index + 1}. ${position.symbol}**\n`;
      response += `   Value: $${position.currentValue.toLocaleString()} (${percentage}% of portfolio)\n`;
      response += `   Performance: ${gainLossColor}${Math.abs(position.gainLossPercent).toFixed(2)}%\n\n`;
    });

    return {
      content: [
        {
          type: 'text',
          text: response
        }
      ]
    };
  }

  async handleRefreshPortfolio(args) {
    const force = args?.force || false;
    
    // Check if we have recent data (less than 5 minutes old) and force is not set
    if (!force && this.portfolioManager.lastUpdated) {
      const lastUpdate = new Date(this.portfolioManager.lastUpdated);
      const now = new Date();
      const minutesOld = (now - lastUpdate) / (1000 * 60);
      
      if (minutesOld < 5) {
        return {
          content: [
            {
              type: 'text',
              text: `Portfolio data is recent (${minutesOld.toFixed(1)} minutes old). Use force=true to refresh anyway, or use get_portfolio to see current data.`
            }
          ]
        };
      }
    }

    try {
      // Try to trigger Chrome extension via HTTP endpoint
      const success = await this.triggerChromeExtraction();
      
      if (success) {
        // Wait a moment for data to be processed
        await new Promise(resolve => setTimeout(resolve, 2000));
        
        const portfolio = this.portfolioManager.getPortfolio();
        if (portfolio.isAvailable) {
          return {
            content: [
              {
                type: 'text',
                text: `✅ Portfolio data refreshed successfully!\n\n**Updated**: ${new Date(portfolio.lastUpdated).toLocaleString()}\n**Positions**: ${portfolio.data.positions.length}\n**Total Value**: $${portfolio.data.totalValue.toLocaleString()}\n\nYou can now use get_portfolio to see your holdings.`
              }
            ]
          };
        }
      }
      
      return {
        content: [
          {
            type: 'text',
            text: `❌ Unable to refresh portfolio data automatically.\n\nPlease:\n1. Make sure you're logged into Robinhood in Chrome\n2. Navigate to your portfolio page\n3. Click the Deskfolio extension icon and extract manually\n\nOr check if the Chrome extension is installed and running.`
          }
        ]
      };
      
    } catch (error) {
      return {
        content: [
          {
            type: 'text',
            text: `❌ Error refreshing portfolio: ${error.message}\n\nTry manually extracting data using the Chrome extension.`
          }
        ]
      };
    }
  }

  async triggerChromeExtraction() {
    try {
      // Set extraction flag for Chrome extension to pick up
      this.extractionRequested = true;
      
      // Wait for Chrome extension to pick up the request and complete extraction
      const maxWaitTime = 30000; // 30 seconds
      const startTime = Date.now();
      
      while (this.extractionRequested && (Date.now() - startTime) < maxWaitTime) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
      
      return !this.extractionRequested; // Success if request was cleared
    } catch (error) {
      console.error('Failed to trigger Chrome extraction:', error);
      return false;
    }
  }

  async handleAnalyzeStock(args) {
    const symbol = args.symbol?.toUpperCase();
    
    if (!symbol) {
      return {
        content: [{ type: 'text', text: 'Please provide a stock symbol to analyze.' }]
      };
    }

    try {
      const insights = await this.alphaVantageService.getStockInsights(symbol);
      
      if (insights.error) {
        return {
          content: [{ type: 'text', text: `Error analyzing ${symbol}: ${insights.error}` }]
        };
      }

      let response = `# ${symbol} Stock Analysis\n\n`;
      response += `**Current Price**: $${insights.currentPrice.toFixed(2)}\n`;
      response += `**Daily Change**: ${insights.changePercent >= 0 ? '+' : ''}${insights.changePercent.toFixed(2)}%\n`;
      response += `**Trend**: ${insights.trend}\n`;
      response += `**Recommendation**: ${insights.signal} (${insights.confidence} confidence)\n\n`;
      
      response += `**Valuation Metrics**:\n`;
      response += `- P/E Ratio: ${insights.metrics.pe}\n`;
      response += `- EPS: $${insights.metrics.eps}\n`;
      response += `- Market Cap: $${insights.metrics.marketCap}\n`;
      response += `- Dividend Yield: ${insights.metrics.dividendYield}\n`;
      response += `- Beta: ${insights.metrics.beta}\n\n`;
      
      response += `**Technical Indicators**:\n`;
      response += `- RSI (14): ${insights.metrics.rsi}\n`;
      response += `- MACD Signal: ${insights.metrics.macdSignal}\n`;
      response += `- Moving Averages: ${insights.metrics.smaSignal}\n`;
      response += `  - SMA(20): $${insights.metrics.sma20}\n`;
      response += `  - SMA(50): $${insights.metrics.sma50}\n`;
      response += `- Bollinger Bands: ${insights.metrics.bbandsSignal}\n`;
      response += `- Technical Score: ${insights.metrics.technicalScore}/4\n`;
      response += `- 52-Week High: $${insights.metrics.fiftyTwoWeekHigh}\n`;
      response += `- 52-Week Low: $${insights.metrics.fiftyTwoWeekLow}\n`;
      response += `- Price Position: ${insights.metrics.pricePosition} of 52-week range\n\n`;
      
      response += `**Company Info**:\n`;
      response += `- Sector: ${insights.metrics.sector}\n`;
      response += `- Industry: ${insights.metrics.industry}\n\n`;

      // Enhanced analysis reasoning
      response += `**Analysis**:\n`;
      if (insights.signal.includes('Strong Buy')) {
        response += `- STRONG BUY: Multiple positive signals align\n`;
        response += `- Stock appears significantly undervalued with good fundamentals\n`;
        response += `- Technical indicators suggest oversold conditions or strong momentum\n`;
      } else if (insights.signal === 'Buy') {
        response += `- BUY: Positive fundamental or technical signals\n`;
        response += `- Stock shows good value or momentum characteristics\n`;
      } else if (insights.signal.includes('Strong Sell')) {
        response += `- STRONG SELL: Multiple negative signals present\n`;
        response += `- Stock appears overvalued or showing poor fundamentals\n`;
        response += `- Technical indicators suggest overbought conditions\n`;
      } else if (insights.signal === 'Sell') {
        response += `- SELL: Negative fundamental or technical signals\n`;
        response += `- Stock may be overvalued or losing momentum\n`;
      } else {
        response += `- HOLD: Mixed signals, no clear direction\n`;
        response += `- Consider waiting for clearer signals before acting\n`;
      }

      // RSI interpretation
      if (insights.metrics.rsi !== 'N/A') {
        const rsi = parseFloat(insights.metrics.rsi);
        if (rsi > 70) {
          response += `- RSI indicates overbought conditions (potential selling opportunity)\n`;
        } else if (rsi < 30) {
          response += `- RSI indicates oversold conditions (potential buying opportunity)\n`;
        } else {
          response += `- RSI is in neutral territory\n`;
        }
      }

      // Price position analysis
      const pricePos = parseFloat(insights.metrics.pricePosition);
      if (pricePos > 80) {
        response += `- Stock is trading near 52-week highs (${insights.metrics.pricePosition})\n`;
      } else if (pricePos < 20) {
        response += `- Stock is trading near 52-week lows (${insights.metrics.pricePosition})\n`;
      }

      return {
        content: [{ type: 'text', text: response }]
      };

    } catch (error) {
      return {
        content: [{ type: 'text', text: `Error analyzing ${symbol}: ${error.message}` }]
      };
    }
  }

  async handleGetPortfolioInsights(args) {
    const portfolio = this.portfolioManager.getPortfolio();
    
    if (!portfolio.isAvailable) {
      return {
        content: [{ type: 'text', text: 'No portfolio data available. Please refresh your portfolio first.' }]
      };
    }

    const limit = args.limit || 8;
    const includeNews = args.includeNews !== false;
    const stocks = portfolio.data.positions.filter(p => p.type === 'stock');
    const topStocks = stocks
      .sort((a, b) => b.currentValue - a.currentValue)
      .slice(0, limit);

    if (topStocks.length === 0) {
      return {
        content: [{ type: 'text', text: 'No stock positions found in portfolio.' }]
      };
    }

    let response = `# Comprehensive Portfolio Analysis\n\n`;
    response += `**Analysis Date**: ${new Date().toLocaleString()}\n`;
    response += `**Total Portfolio Value**: $${portfolio.data.totalValue.toLocaleString()}\n`;
    response += `**Positions Analyzed**: ${topStocks.length} of ${stocks.length} total stock positions\n\n`;

    try {
      // Step 1: Get technical analysis for all stocks
      response += `🔍 **Analyzing Technical Indicators...**\n\n`;
      const insights = await Promise.all(
        topStocks.map(stock => this.alphaVantageService.getStockInsights(stock.symbol))
      );

      // Step 2: Get news analysis if requested
      let newsAnalyses = [];
      if (includeNews) {
        response += `📰 **Gathering Latest Market News...**\n\n`;
        newsAnalyses = await Promise.all(
          topStocks.map(stock => this.marketIntelligence.searchStockNews(stock.symbol))
        );
      }

      // Step 3: Analyze sector trends
      response += `📊 **Analyzing Sector Trends...**\n\n`;
      const sectorAnalysis = await this.marketIntelligence.analyzeSectorTrends(
        topStocks.map(s => s.symbol)
      );

      // Portfolio composition analysis
      const portfolioValue = portfolio.data.totalValue;
      let strongBuys = [];
      let buys = [];
      let strongSells = [];
      let sells = [];
      let bullishStocks = [];
      let bearishStocks = [];
      let newsPositive = [];
      let newsNegative = [];

      response += `# Detailed Holdings Analysis\n\n`;

      insights.forEach((insight, index) => {
        const stock = topStocks[index];
        const positionValue = stock.currentValue;
        const portfolioPercent = (positionValue / portfolioValue * 100).toFixed(1);
        const newsAnalysis = newsAnalyses[index];

        response += `## ${insight.symbol} - ${portfolioPercent}% of Portfolio\n`;
        response += `**Position Value**: $${positionValue.toLocaleString()} | **Current Price**: $${insight.currentPrice?.toFixed(2) || 'N/A'}\n`;
        response += `**Signal**: ${insight.signal} (${insight.confidence} confidence) | **Trend**: ${insight.trend}\n\n`;
        
        response += `**📈 Technical Analysis**:\n`;
        response += `- P/E Ratio: ${insight.metrics.pe} | EPS: $${insight.metrics.eps}\n`;
        response += `- RSI: ${insight.metrics.rsi} | MACD: ${insight.metrics.macdSignal}\n`;
        response += `- Moving Averages: ${insight.metrics.smaSignal} (SMA20: $${insight.metrics.sma20}, SMA50: $${insight.metrics.sma50})\n`;
        response += `- Bollinger Bands: ${insight.metrics.bbandsSignal}\n`;
        response += `- Technical Score: ${insight.metrics.technicalScore}/4 | Price Position: ${insight.metrics.pricePosition}\n`;
        response += `- Market Cap: $${insight.metrics.marketCap} | Beta: ${insight.metrics.beta}\n\n`;

        if (includeNews && newsAnalysis) {
          response += `**📰 News Sentiment**: ${newsAnalysis.sentiment}\n`;
          response += `**Key Developments**: ${newsAnalysis.analysis.slice(0, 200)}...\n\n`;
          
          if (newsAnalysis.sentiment === 'Bullish') newsPositive.push(insight.symbol);
          if (newsAnalysis.sentiment === 'Bearish') newsNegative.push(insight.symbol);
        }

        // Collect recommendations
        if (insight.signal === 'Strong Buy') strongBuys.push({symbol: insight.symbol, confidence: insight.confidence});
        if (insight.signal === 'Buy') buys.push({symbol: insight.symbol, confidence: insight.confidence});
        if (insight.signal === 'Strong Sell') strongSells.push({symbol: insight.symbol, confidence: insight.confidence});
        if (insight.signal === 'Sell') sells.push({symbol: insight.symbol, confidence: insight.confidence});
        if (insight.trend.includes('Bullish')) bullishStocks.push(insight.symbol);
        if (insight.trend.includes('Bearish')) bearishStocks.push(insight.symbol);

        response += `---\n\n`;
      });

      // Sector analysis section
      response += `# Market & Sector Analysis\n\n`;
      response += sectorAnalysis.analysis;
      response += `\n\n`;

      // Generate alternative investment suggestions
      const currentHoldings = topStocks.map(stock => ({
        symbol: stock.symbol,
        percentOfPortfolio: ((stock.currentValue / portfolioValue) * 100).toFixed(1),
        sector: insights.find(i => i.symbol === stock.symbol)?.metrics?.sector || 'Unknown'
      }));

      response += `🎯 **Finding Alternative Investments...**\n\n`;
      const alternatives = await this.marketIntelligence.findAlternativeInvestments(currentHoldings);

      // Comprehensive action items
      response += `# 🚀 Actionable Investment Strategy\n\n`;
      
      response += `## Immediate Actions Required\n\n`;
      
      if (strongSells.length > 0) {
        response += `### 🔴 STRONG SELL - Take Profits/Cut Losses:\n`;
        strongSells.forEach(stock => {
          const holding = topStocks.find(s => s.symbol === stock.symbol);
          const percentOfPortfolio = ((holding.currentValue / portfolioValue) * 100).toFixed(1);
          response += `- **${stock.symbol}** (${percentOfPortfolio}% of portfolio) - ${stock.confidence} confidence\n`;
        });
        response += `\n`;
      }

      if (sells.length > 0) {
        response += `### 🟡 Consider Reducing Positions:\n`;
        sells.forEach(stock => {
          const holding = topStocks.find(s => s.symbol === stock.symbol);
          const percentOfPortfolio = ((holding.currentValue / portfolioValue) * 100).toFixed(1);
          response += `- **${stock.symbol}** (${percentOfPortfolio}% of portfolio) - ${stock.confidence} confidence\n`;
        });
        response += `\n`;
      }

      if (strongBuys.length > 0) {
        response += `### 🟢 STRONG BUY - Add to Positions:\n`;
        strongBuys.forEach(stock => {
          response += `- **${stock.symbol}** - ${stock.confidence} confidence\n`;
        });
        response += `\n`;
      }

      if (buys.length > 0) {
        response += `### 🔵 Consider Increasing Positions:\n`;
        buys.forEach(stock => {
          response += `- **${stock.symbol}** - ${stock.confidence} confidence\n`;
        });
        response += `\n`;
      }

      // News-based recommendations
      if (includeNews) {
        if (newsPositive.length > 0) {
          response += `### 📈 Positive News Momentum: ${newsPositive.join(', ')}\n`;
        }
        if (newsNegative.length > 0) {
          response += `### 📉 Negative News Risk: ${newsNegative.join(', ')}\n`;
        }
        response += `\n`;
      }

      // Alternative investments
      response += `## Portfolio Diversification Opportunities\n\n`;
      response += alternatives.recommendations;
      response += `\n\n`;

      // Risk analysis
      const concentrationRisk = topStocks.slice(0, 3).reduce((sum, stock) => sum + (stock.currentValue / portfolioValue) * 100, 0);
      response += `## Risk Assessment\n\n`;
      response += `**Concentration Risk**: Top 3 positions = ${concentrationRisk.toFixed(1)}% of portfolio\n`;
      if (concentrationRisk > 60) {
        response += `⚠️ **HIGH RISK**: Consider diversifying - over 60% in top 3 positions\n`;
      } else if (concentrationRisk > 40) {
        response += `⚠️ **MODERATE RISK**: Monitor concentration - over 40% in top 3 positions\n`;
      }

      const techStocks = insights.filter(i => i.metrics.sector === 'Technology').length;
      if (techStocks >= topStocks.length * 0.7) {
        response += `⚠️ **SECTOR CONCENTRATION**: ${techStocks}/${topStocks.length} positions in Technology - consider sector diversification\n`;
      }

      response += `\n**Next Review**: Monitor positions weekly and reassess after any major earnings or news events.\n\n`;
      response += `*This analysis combines technical indicators, fundamental metrics, and market sentiment. Always conduct your own research and consider your risk tolerance before making investment decisions.*`;

      return {
        content: [{ type: 'text', text: response }]
      };

    } catch (error) {
      return {
        content: [{ type: 'text', text: `Error getting comprehensive portfolio insights: ${error.message}` }]
      };
    }
  }

  async handleAnalyzeMarketConditions(args) {
    const portfolio = this.portfolioManager.getPortfolio();
    
    if (!portfolio.isAvailable) {
      return {
        content: [{ type: 'text', text: 'No portfolio data available. Please refresh your portfolio first.' }]
      };
    }

    const symbols = portfolio.data.positions
      .filter(p => p.type === 'stock')
      .map(p => p.symbol);

    try {
      const marketAnalysis = await this.marketIntelligence.analyzeSectorTrends(symbols);
      
      let response = `# Market Conditions & Sector Analysis\n\n`;
      response += `**Analysis Date**: ${new Date().toLocaleDateString()}\n`;
      response += `**Portfolio Symbols**: ${symbols.join(', ')}\n\n`;
      response += marketAnalysis.analysis;
      
      return {
        content: [{ type: 'text', text: response }]
      };
    } catch (error) {
      return {
        content: [{ type: 'text', text: `Error analyzing market conditions: ${error.message}` }]
      };
    }
  }

  async handleGetStockNews(args) {
    const symbol = args.symbol?.toUpperCase();
    
    if (!symbol) {
      return {
        content: [{ type: 'text', text: 'Please provide a stock symbol to get news for.' }]
      };
    }

    try {
      const newsAnalysis = await this.marketIntelligence.searchStockNews(symbol);
      
      let response = `# ${symbol} Latest News & Analysis\n\n`;
      response += `**Last Updated**: ${new Date(newsAnalysis.timestamp).toLocaleString()}\n`;
      response += `**Overall Sentiment**: ${newsAnalysis.sentiment}\n\n`;
      response += newsAnalysis.analysis;
      
      return {
        content: [{ type: 'text', text: response }]
      };
    } catch (error) {
      return {
        content: [{ type: 'text', text: `Error getting news for ${symbol}: ${error.message}` }]
      };
    }
  }

  async handleFindAlternativeInvestments(args) {
    const portfolio = this.portfolioManager.getPortfolio();
    
    if (!portfolio.isAvailable) {
      return {
        content: [{ type: 'text', text: 'No portfolio data available. Please refresh your portfolio first.' }]
      };
    }

    const riskTolerance = args.riskTolerance || 'moderate';
    
    // Get basic portfolio composition
    const stocks = portfolio.data.positions.filter(p => p.type === 'stock');
    const totalValue = portfolio.data.totalValue;
    
    // Get sector information
    const insights = await Promise.all(
      stocks.slice(0, 8).map(stock => this.alphaVantageService.getStockInsights(stock.symbol))
    );
    
    const currentHoldings = stocks.map((stock, index) => ({
      symbol: stock.symbol,
      percentOfPortfolio: ((stock.currentValue / totalValue) * 100).toFixed(1),
      sector: insights[index]?.metrics?.sector || 'Unknown'
    }));

    try {
      const alternatives = await this.marketIntelligence.findAlternativeInvestments(currentHoldings, riskTolerance);
      
      let response = `# Alternative Investment Recommendations\n\n`;
      response += `**Portfolio Risk Profile**: ${riskTolerance.charAt(0).toUpperCase() + riskTolerance.slice(1)}\n`;
      response += `**Current Portfolio Value**: $${totalValue.toLocaleString()}\n`;
      response += `**Analysis Date**: ${new Date().toLocaleDateString()}\n\n`;
      response += alternatives.recommendations;

      return {
        content: [{ type: 'text', text: response }]
      };

    } catch (error) {
      return {
        content: [{ type: 'text', text: `Error finding alternative investments: ${error.message}` }]
      };
    }
  }

  setupHTTPServer() {
    const app = express();
    app.use(cors());
    app.use(express.json());

    // Health check endpoint
    app.get('/health', (req, res) => {
      res.json({ 
        status: 'healthy', 
        server: 'deskfolio-mcp',
        timestamp: new Date().toISOString(),
        portfolioAvailable: this.portfolioManager.getPortfolio().isAvailable
      });
    });

    // Portfolio update endpoint (for Chrome extension)
    app.post('/portfolio/update', async (req, res) => {
      try {
        await this.portfolioManager.updatePortfolio(req.body);
        res.json({ success: true, message: 'Portfolio updated successfully' });
      } catch (error) {
        console.error('❌ Portfolio update failed:', error);
        res.status(500).json({ success: false, error: error.message });
      }
    });

    // Get current portfolio endpoint
    app.get('/portfolio', (req, res) => {
      const portfolio = this.portfolioManager.getPortfolio();
      res.json(portfolio);
    });

    // Extraction request status endpoint (for Chrome extension polling)
    app.get('/extraction-requests', (req, res) => {
      res.json({ 
        shouldExtract: this.extractionRequested,
        timestamp: new Date().toISOString()
      });
    });

    // Clear extraction request endpoint
    app.post('/clear-extraction-request', (req, res) => {
      this.extractionRequested = false;
      res.json({ success: true, message: 'Extraction request cleared' });
    });

    // Manual trigger extraction request (for testing)
    app.post('/trigger-extraction-test', (req, res) => {
      this.extractionRequested = true;
      res.json({ 
        success: true, 
        message: 'Extraction request set for testing',
        shouldExtract: this.extractionRequested
      });
    });

    const port = process.env.PORT || 8000;
    app.listen(port, () => {
      console.error(`🌐 HTTP server running on http://localhost:${port}`);
    });
  }

  async run() {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error('🎯 Deskfolio MCP server running on stdio');
  }
}

// Start the server
const server = new DeskfolioMCPServer();
server.run().catch(console.error);
