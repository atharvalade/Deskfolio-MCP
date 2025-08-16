// Deskfolio Background Service Worker
console.log('🎯 Deskfolio background script starting...');

class DeskfolioBackground {
  constructor() {
    console.log('🏗️ Initializing Deskfolio background service...');
    this.setupEventListeners();
    this.startMCPPolling();
    console.log('✅ Deskfolio background service initialized');
  }
  
  setupEventListeners() {
    // Handle extension installation
    chrome.runtime.onInstalled.addListener((details) => {
      if (details.reason === 'install') {
        console.log('🎯 Deskfolio extension installed');
        this.showWelcomeNotification();
      }
    });
    
    // Handle messages from content scripts
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      this.handleMessage(message, sender, sendResponse);
      return true; // Keep message channel open
    });
    
    // Handle tab updates to detect Robinhood pages
    chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
      if (changeInfo.status === 'complete' && tab.url?.includes('robinhood.com')) {
        this.onRobinhoodPageLoaded(tabId, tab);
      }
    });
  }
  
  async handleMessage(message, sender, sendResponse) {
    try {
      switch (message.action) {
        case 'portfolioExtracted':
          await this.handlePortfolioExtracted(message.data);
          sendResponse({ success: true });
          break;
          
        case 'requestMCPConnection':
          const connected = await this.checkMCPServerConnection();
          sendResponse({ connected });
          break;
          
        default:
          sendResponse({ success: false, error: 'Unknown action' });
      }
    } catch (error) {
      console.error('Background script error:', error);
      sendResponse({ success: false, error: error.message });
    }
  }
  
  async handlePortfolioExtracted(portfolioData) {
    try {
      // Store the data locally
      await chrome.storage.local.set({ 
        portfolioData,
        lastExtracted: Date.now()
      });
      
      // Try to send to MCP server
      const sent = await this.sendToMCPServer(portfolioData);
      
      if (sent) {
        console.log('✅ Portfolio data sent to MCP server');
      } else {
        console.log('⚠️ MCP server not available - data stored locally');
      }
      
      // Update badge with position count
      this.updateExtensionBadge(portfolioData.positions.length);
      
    } catch (error) {
      console.error('Error handling portfolio extraction:', error);
    }
  }
  
  async sendToMCPServer(portfolioData) {
    try {
      const response = await fetch('http://localhost:8000/portfolio/update', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(portfolioData)
      });
      
      return response.ok;
    } catch (error) {
      return false;
    }
  }
  
  async checkMCPServerConnection() {
    try {
      const response = await fetch('http://localhost:8000/health', {
        method: 'GET',
        timeout: 2000
      });
      return response.ok;
    } catch (error) {
      return false;
    }
  }
  
  async onRobinhoodPageLoaded(tabId, tab) {
    // Just log that we detected a Robinhood page
    // Content script injection will be handled by popup when needed
    console.log('🎯 Robinhood page detected:', tab.url);
  }
  
  updateExtensionBadge(positionCount) {
    if (positionCount > 0) {
      chrome.action.setBadgeText({ 
        text: positionCount.toString() 
      });
      chrome.action.setBadgeBackgroundColor({ 
        color: '#667eea' 
      });
    } else {
      chrome.action.setBadgeText({ text: '' });
    }
  }
  
  showWelcomeNotification() {
    // Show a welcome notification with setup instructions
    chrome.notifications?.create({
      type: 'basic',
      iconUrl: 'icons/icon48.png',
      title: 'Deskfolio Installed!',
      message: 'Navigate to Robinhood to extract your portfolio data for Claude Desktop analysis.'
    });
  }

  // Poll MCP server for extraction requests
  startMCPPolling() {
    console.log('🔄 Starting MCP polling every 5 seconds...');
    setInterval(async () => {
      try {
        await this.checkForExtractionRequest();
      } catch (error) {
        console.log('🔄 Polling error:', error.message);
      }
    }, 5000); // Check every 5 seconds
  }

  async checkForExtractionRequest() {
    try {
      const response = await fetch('http://localhost:8000/extraction-requests');
      if (response.ok) {
        const data = await response.json();
        console.log('🔍 Checked extraction requests:', data);
        if (data.shouldExtract) {
          console.log('🚀 Starting auto-extraction...');
          await this.performAutoExtraction();
        }
      } else {
        console.log('⚠️ MCP server response not OK:', response.status);
      }
    } catch (error) {
      console.log('🔌 MCP server not available:', error.message);
    }
  }

  async performAutoExtraction() {
    try {
      // Find Robinhood tab
      console.log('🔍 Searching for Robinhood tabs...');
      const tabs = await chrome.tabs.query({ url: '*://robinhood.com/*' });
      console.log('📋 Found tabs:', tabs.length, tabs.map(t => ({ id: t.id, url: t.url })));
      
      if (tabs.length === 0) {
        console.log('❌ No Robinhood tab found for auto-extraction');
        // Clear the request so we don't keep trying
        await fetch('http://localhost:8000/clear-extraction-request', { method: 'POST' });
        return;
      }

      // Use the first Robinhood tab
      const tab = tabs[0];
      console.log('🎯 Using tab:', tab.id, tab.url);
      
      // Inject content script if needed
      try {
        console.log('💉 Injecting content script...');
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ['content.js']
        });
        console.log('✅ Content script injected successfully');
      } catch (injectionError) {
        console.log('⚠️ Content script injection skipped:', injectionError.message);
      }

      // Wait for script to initialize
      console.log('⏱️ Waiting for script initialization...');
      await new Promise(resolve => setTimeout(resolve, 1000));

      // Trigger extraction
      console.log('📊 Triggering portfolio extraction...');
      const response = await chrome.tabs.sendMessage(tab.id, { 
        action: 'extractPortfolio' 
      });

      console.log('📥 Extraction response:', response);

      if (response && response.success) {
        console.log('✅ Auto-extraction successful:', response.data.positions.length, 'positions');
        
        // Clear the extraction request
        await fetch('http://localhost:8000/clear-extraction-request', { method: 'POST' });
        console.log('🧹 Extraction request cleared');
      } else {
        console.log('❌ Extraction failed or returned no data');
        // Clear the request anyway to prevent infinite retries
        await fetch('http://localhost:8000/clear-extraction-request', { method: 'POST' });
      }
      
    } catch (error) {
      console.error('❌ Auto-extraction failed:', error);
      // Clear the request to prevent infinite retries
      try {
        await fetch('http://localhost:8000/clear-extraction-request', { method: 'POST' });
      } catch (clearError) {
        console.error('Failed to clear extraction request:', clearError);
      }
    }
  }
}

// Initialize background service
new DeskfolioBackground();
