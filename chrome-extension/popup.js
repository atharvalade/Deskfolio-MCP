// Deskfolio Popup Script
class DeskfolioPopup {
  constructor() {
    this.statusDot = document.getElementById('statusDot');
    this.statusText = document.getElementById('statusText');
    this.extractBtn = document.getElementById('extractBtn');
    this.loading = document.getElementById('loading');
    this.error = document.getElementById('error');
    this.success = document.getElementById('success');
    this.summaryCard = document.getElementById('summaryCard');
    
    this.init();
  }
  
  async init() {
    // Check if we're on a Robinhood page
    await this.checkPageStatus();
    
    // Load existing portfolio data if available
    await this.loadPortfolioSummary();
    
    // Set up event listeners
    this.extractBtn.addEventListener('click', () => this.extractPortfolio());
    
    // Check MCP server connection
    this.checkMCPConnection();
  }
  
  async checkPageStatus() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      if (tab.url.includes('robinhood.com')) {
        this.setStatus('connected', 'Connected to Robinhood');
        this.extractBtn.disabled = false;
      } else {
        this.setStatus('disconnected', 'Not on Robinhood page');
        this.extractBtn.disabled = true;
        this.showError('Please navigate to robinhood.com to extract portfolio data');
      }
    } catch (error) {
      this.setStatus('disconnected', 'Unable to access page');
      this.extractBtn.disabled = true;
      this.showError('Unable to access current page');
    }
  }
  
  async checkMCPConnection() {
    try {
      const response = await fetch('http://localhost:8000/health', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' }
      });
      
      if (response.ok) {
        console.log('✅ MCP server is running');
      }
    } catch (error) {
      console.log('⚠️ MCP server not running - data will be stored locally');
    }
  }
  
  setStatus(type, text) {
    this.statusDot.className = `status-dot ${type}`;
    this.statusText.textContent = text;
  }
  
  showLoading() {
    this.loading.style.display = 'block';
    this.extractBtn.style.display = 'none';
    this.hideMessages();
  }
  
  hideLoading() {
    this.loading.style.display = 'none';
    this.extractBtn.style.display = 'block';
  }
  
  showError(message) {
    this.error.textContent = message;
    this.error.style.display = 'block';
    this.success.style.display = 'none';
  }
  
  showSuccess(message) {
    this.success.textContent = message;
    this.success.style.display = 'block';
    this.error.style.display = 'none';
  }
  
  hideMessages() {
    this.error.style.display = 'none';
    this.success.style.display = 'none';
  }
  
  async extractPortfolio() {
    this.showLoading();
    
    try {
      // Get the active tab
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      // First, ensure content script is injected
      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ['content.js']
        });
        console.log('✅ Content script injected successfully');
      } catch (injectionError) {
        console.log('Content script already present or injection failed:', injectionError.message);
      }
      
      // Wait a moment for script to initialize
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // Send message to content script to extract portfolio data
      const response = await chrome.tabs.sendMessage(tab.id, { 
        action: 'extractPortfolio' 
      });
      
      if (response && response.success) {
        await this.handleExtractionSuccess(response.data);
      } else {
        this.showError(response?.error || 'Failed to extract portfolio data');
      }
    } catch (error) {
      console.error('Extraction error:', error);
      
      if (error.message.includes('Could not establish connection')) {
        this.showError('Unable to connect to page. Please refresh the page and try again.');
      } else if (error.message.includes('Cannot access') || error.message.includes('chrome-extension://')) {
        this.showError('Cannot access this page. Please navigate to robinhood.com');
      } else {
        this.showError('Error extracting portfolio data. Make sure you\'re on the Robinhood portfolio page.');
      }
    } finally {
      this.hideLoading();
    }
  }
  
  async handleExtractionSuccess(portfolioData) {
    this.showSuccess(`✅ Extracted ${portfolioData.positions.length} positions`);
    
    // Update summary display
    await this.updatePortfolioSummary(portfolioData);
    
    // Show summary card
    this.summaryCard.style.display = 'block';
    
    // Log success for debugging
    console.log('Portfolio extraction successful:', portfolioData);
  }
  
  async loadPortfolioSummary() {
    try {
      const result = await chrome.storage.local.get(['portfolioData']);
      if (result.portfolioData) {
        await this.updatePortfolioSummary(result.portfolioData);
        this.summaryCard.style.display = 'block';
      }
    } catch (error) {
      console.warn('Could not load existing portfolio data:', error);
    }
  }
  
  async updatePortfolioSummary(portfolioData) {
    const positionCount = document.getElementById('positionCount');
    const totalValue = document.getElementById('totalValue');
    const totalGainLoss = document.getElementById('totalGainLoss');
    const lastUpdated = document.getElementById('lastUpdated');
    
    positionCount.textContent = portfolioData.positions.length;
    totalValue.textContent = this.formatCurrency(portfolioData.totalValue);
    
    const gainLossText = this.formatCurrency(portfolioData.totalGainLoss);
    const gainLossPercent = portfolioData.totalGainLossPercent.toFixed(2);
    const gainLossColor = portfolioData.totalGainLoss >= 0 ? '#86efac' : '#fca5a5';
    
    totalGainLoss.innerHTML = `<span style="color: ${gainLossColor}">${gainLossText} (${gainLossPercent}%)</span>`;
    
    const updateTime = new Date(portfolioData.timestamp).toLocaleTimeString();
    lastUpdated.textContent = updateTime;
  }
  
  formatCurrency(amount) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2
    }).format(amount);
  }
}

// Initialize popup when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  new DeskfolioPopup();
});
