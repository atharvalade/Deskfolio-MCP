// Deskfolio Content Script - Extracts portfolio data from Robinhood
class RobinhoodPortfolioExtractor {
  constructor() {
    this.portfolioData = {
      timestamp: new Date().toISOString(),
      positions: [],
      totalValue: 0,
      totalGainLoss: 0,
      totalGainLossPercent: 0
    };
  }

  // Extract portfolio data from the page
  extractPortfolioData() {
    try {
      // Extract crypto positions
      const cryptoPositions = this.extractCryptoPositions();
      
      // Extract stock positions
      const stockPositions = this.extractStockPositions();
      
      this.portfolioData.positions = [...cryptoPositions, ...stockPositions];
      this.calculateTotalValue();
      
      console.log('Extracted portfolio data:', this.portfolioData);
      return this.portfolioData;
    } catch (error) {
      console.error('Error extracting portfolio data:', error);
      return null;
    }
  }

  // Extract cryptocurrency positions
  extractCryptoPositions() {
    const cryptoPositions = [];
    const cryptoCells = document.querySelectorAll('[data-testid="CryptoCell"]');
    
    cryptoCells.forEach(cell => {
      try {
        const position = this.extractCryptoPositionFromCell(cell);
        if (position) {
          cryptoPositions.push(position);
        }
      } catch (error) {
        console.warn('Error extracting crypto position:', error);
      }
    });
    
    return cryptoPositions;
  }

  // Extract individual crypto position from cell
  extractCryptoPositionFromCell(cell) {
    // Extract symbol
    const symbolElement = cell.querySelector('.css-1ezzyzy');
    const symbol = symbolElement?.textContent?.trim();
    
    // Extract quantity
    const quantityElement = cell.querySelector('.css-14ulni3');
    const quantityText = quantityElement?.textContent?.trim();
    const quantity = this.parseQuantity(quantityText);
    
    // Extract current value
    const valueElement = cell.querySelector('.css-y3z1hq');
    const currentValue = this.parseMoneyValue(valueElement?.textContent?.trim());
    
    // Extract gain/loss percentage
    const gainLossElements = cell.querySelectorAll('.css-y3z1hq span span');
    let gainLossPercent = 0;
    if (gainLossElements.length > 1) {
      const gainLossText = gainLossElements[1]?.textContent?.trim();
      gainLossPercent = this.parsePercentage(gainLossText);
    }
    
    if (!symbol || quantity === null || currentValue === null) {
      return null;
    }
    
    return {
      symbol,
      type: 'crypto',
      quantity,
      currentValue,
      gainLossPercent,
      averageCost: this.calculateAverageCost(currentValue, quantity, gainLossPercent)
    };
  }

  // Extract stock positions
  extractStockPositions() {
    const stockPositions = [];
    const positionCells = document.querySelectorAll('[data-testid="PositionCell"]');
    
    positionCells.forEach(cell => {
      try {
        const position = this.extractStockPositionFromCell(cell);
        if (position) {
          stockPositions.push(position);
        }
      } catch (error) {
        console.warn('Error extracting stock position:', error);
      }
    });
    
    return stockPositions;
  }

  // Extract individual stock position from cell
  extractStockPositionFromCell(cell) {
    // Extract symbol
    const symbolElement = cell.querySelector('.css-1ezzyzy');
    const symbol = symbolElement?.textContent?.trim();
    
    // Extract quantity
    const quantityElement = cell.querySelector('.css-14ulni3');
    const quantityText = quantityElement?.textContent?.trim();
    const quantity = this.parseQuantity(quantityText);
    
    // Extract current value
    const valueElement = cell.querySelector('.css-y3z1hq');
    const currentValue = this.parseMoneyValue(valueElement?.textContent?.trim());
    
    // Extract gain/loss percentage
    const gainLossElements = cell.querySelectorAll('.css-y3z1hq span span');
    let gainLossPercent = 0;
    if (gainLossElements.length > 1) {
      const gainLossText = gainLossElements[1]?.textContent?.trim();
      gainLossPercent = this.parsePercentage(gainLossText);
    }
    
    if (!symbol || quantity === null || currentValue === null) {
      return null;
    }
    
    return {
      symbol,
      type: 'stock',
      quantity,
      currentValue,
      gainLossPercent,
      averageCost: this.calculateAverageCost(currentValue, quantity, gainLossPercent)
    };
  }

  // Parse quantity from text (handles "15.50 Shares" or "0.00347812")
  parseQuantity(quantityText) {
    if (!quantityText) return null;
    
    // Remove "Shares" and any other non-numeric characters except decimal points
    const cleanText = quantityText.replace(/[^\d.-]/g, '');
    const quantity = parseFloat(cleanText);
    
    return isNaN(quantity) ? null : quantity;
  }

  // Parse money value from text (handles "$117,801.47")
  parseMoneyValue(valueText) {
    if (!valueText) return null;
    
    // Remove $ and commas, keep decimal points and minus signs
    const cleanText = valueText.replace(/[$,]/g, '');
    const value = parseFloat(cleanText);
    
    return isNaN(value) ? null : value;
  }

  // Parse percentage from text (handles "+0.19%" or "-1.25%")
  parsePercentage(percentText) {
    if (!percentText) return 0;
    
    // Remove % sign and parse
    const cleanText = percentText.replace('%', '');
    const percent = parseFloat(cleanText);
    
    return isNaN(percent) ? 0 : percent;
  }

  // Calculate average cost based on current value and gain/loss
  calculateAverageCost(currentValue, quantity, gainLossPercent) {
    if (quantity === 0 || gainLossPercent === 0) {
      return currentValue / quantity;
    }
    
    // Current price per share
    const currentPrice = currentValue / quantity;
    
    // Calculate original price based on gain/loss percentage
    const originalPrice = currentPrice / (1 + (gainLossPercent / 100));
    
    return originalPrice;
  }

  // Calculate total portfolio value
  calculateTotalValue() {
    this.portfolioData.totalValue = this.portfolioData.positions.reduce(
      (total, position) => total + position.currentValue, 0
    );
    
    // Calculate total gain/loss
    const totalCost = this.portfolioData.positions.reduce(
      (total, position) => total + (position.averageCost * position.quantity), 0
    );
    
    this.portfolioData.totalGainLoss = this.portfolioData.totalValue - totalCost;
    this.portfolioData.totalGainLossPercent = totalCost > 0 
      ? (this.portfolioData.totalGainLoss / totalCost) * 100 
      : 0;
  }

  // Send data to MCP server (will be implemented later)
  async sendToMCPServer(data) {
    try {
      // This will connect to the local MCP server
      const response = await fetch('http://localhost:8000/portfolio/update', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data)
      });
      
      return response.ok;
    } catch (error) {
      console.warn('Could not send to MCP server:', error);
      return false;
    }
  }
}

// Initialize extractor
const extractor = new RobinhoodPortfolioExtractor();

// Signal that content script is loaded
console.log('🎯 Deskfolio content script loaded on:', window.location.href);

// Listen for messages from popup or background script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('📩 Content script received message:', request);
  
  if (request.action === 'extractPortfolio') {
    try {
      const portfolioData = extractor.extractPortfolioData();
      
      if (portfolioData && portfolioData.positions.length > 0) {
        // Store in local storage
        chrome.storage.local.set({ portfolioData });
        
        // Try to send to MCP server
        extractor.sendToMCPServer(portfolioData);
        
        console.log('✅ Portfolio extraction successful:', portfolioData);
        sendResponse({ success: true, data: portfolioData });
      } else {
        const errorMsg = portfolioData ? 'No positions found on this page' : 'Failed to extract portfolio data';
        console.warn('⚠️ Portfolio extraction failed:', errorMsg);
        sendResponse({ success: false, error: errorMsg });
      }
    } catch (error) {
      console.error('❌ Content script error:', error);
      sendResponse({ success: false, error: `Extraction error: ${error.message}` });
    }
  } else {
    sendResponse({ success: false, error: 'Unknown action' });
  }
  
  return true; // Keep message channel open for async response
});

// Auto-extract when page loads (if on portfolio page)
if (window.location.pathname.includes('portfolio') || 
    document.querySelector('[data-testid="PositionCell"], [data-testid="CryptoCell"]')) {
  
  // Wait a bit for dynamic content to load
  setTimeout(() => {
    const portfolioData = extractor.extractPortfolioData();
    if (portfolioData && portfolioData.positions.length > 0) {
      chrome.storage.local.set({ portfolioData });
      extractor.sendToMCPServer(portfolioData);
      
      // Show a subtle notification
      console.log(`🎯 Deskfolio: Extracted ${portfolioData.positions.length} positions`);
    }
  }, 2000);
}
