# 🎯 Deskfolio Installation Guide

## Quick Start (5 minutes)

### Step 1: Install the Chrome Extension

1. **Open Chrome Extensions**
   - Navigate to `chrome://extensions/` in your browser
   - Enable "Developer mode" (toggle in the top-right corner)

2. **Load the Extension**
   - Click "Load unpacked" button
   - Select the `chrome-extension` folder from this project
   - The Deskfolio extension should appear in your extensions list

3. **Pin the Extension**
   - Click the puzzle piece icon (🧩) in your Chrome toolbar
   - Find "Deskfolio" and click the pin icon to keep it visible

### Step 2: Test the Extension

1. **Open the Test Page**
   - Open `validate-extraction.html` in Chrome
   - The test should automatically run and show sample portfolio data extraction

2. **Verify Extraction Works**
   - You should see ✅ success message with extracted positions
   - Check that all sample stocks (BTC, ETH, NVDA, AAPL, TSLA) are detected correctly

### Step 3: Extract Your Real Portfolio

1. **Go to Robinhood**
   - Navigate to [robinhood.com](https://robinhood.com)
   - Log into your account
   - Go to your portfolio page (the main page showing all your positions)

2. **Extract Portfolio Data**
   - Click the Deskfolio extension icon in your toolbar
   - You should see "Connected to Robinhood" status
   - Click "🔍 Extract Portfolio Data"
   - Wait for extraction to complete

3. **Review Results**
   - You should see a success message with the number of positions found
   - The portfolio summary will show your total value and gain/loss
   - Data is automatically saved locally for Claude Desktop integration

## What You Should See

### Extension Popup
- **Status**: Green dot with "Connected to Robinhood" when on robinhood.com
- **Extract Button**: Blue button to trigger data extraction
- **Summary Card**: Shows your portfolio overview after extraction

### Extracted Data
For each position, the extension captures:
- Symbol (e.g., AAPL, BTC)
- Type (stock or crypto)
- Quantity (shares or crypto units)
- Current value (total USD value)
- Gain/loss percentage
- Calculated average cost

## Troubleshooting

### ❌ Extension not loading
- Make sure you selected the `chrome-extension` folder (not the parent folder)
- Check that all files are present: `manifest.json`, `content.js`, `popup.html`, etc.
- Try refreshing the extensions page
- **Fixed**: Icon loading errors have been resolved by removing icon references from manifest.json

### ❌ "Could not establish connection" error
- **Refresh the Robinhood page** and try again
- Make sure you're on the main robinhood.com domain (not a subdomain)
- Check that the page has fully loaded before clicking extract
- Try closing and reopening the extension popup
- If still failing, check the browser console (F12 → Console) for detailed error messages

### ❌ "Not on Robinhood page" error
- Make sure you're on robinhood.com (not a different broker)
- Make sure you're logged into your Robinhood account
- Navigate to your main portfolio page (showing list of positions)

### ❌ No positions extracted
- Scroll down to make sure all positions are loaded
- Wait for the page to fully load before extracting
- Check browser console (F12 → Console) for any error messages
- Make sure you have actual positions in your portfolio

### ❌ Partial data extraction
- Some positions might not have the expected HTML structure
- This is normal - the extension will extract what it can
- Check the browser console for specific position extraction warnings

## Data Privacy

- ✅ **Your data stays local** - we don't send anything to external servers
- ✅ **No credentials stored** - we never see your Robinhood login
- ✅ **Read-only access** - we only read data from pages you're viewing
- ✅ **Optional MCP sharing** - data only goes to Claude Desktop if you set up MCP server

## Next Steps

### For Basic Usage
You're done! The extension will automatically store your portfolio data locally. You can re-extract anytime by clicking the extension icon.

### For Claude Desktop Integration
To connect with Claude Desktop, you'll need to set up the MCP server component (coming in the next phase of development).

## Technical Notes

### Browser Compatibility
- Chrome 88+ (requires Manifest V3 support)
- Microsoft Edge 88+ (Chromium-based)

### Storage Location
Portfolio data is stored in Chrome's local storage:
- Path: `chrome://settings/content/all` → find "robinhood.com" → "Data stored"
- Data persists until you clear browser data or uninstall the extension

### JSON Format
The extension outputs structured JSON data that can be easily processed by other tools:

```json
{
  "timestamp": "2024-01-15T10:30:00.000Z",
  "positions": [
    {
      "symbol": "AAPL",
      "type": "stock", 
      "quantity": 1.91,
      "currentValue": 231.19,
      "gainLossPercent": -0.68,
      "averageCost": 122.41
    }
  ],
  "totalValue": 50000.00,
  "totalGainLoss": 2500.00,
  "totalGainLossPercent": 5.26
}
```

## Support

If you run into issues:
1. Check this troubleshooting section
2. Open browser DevTools (F12) and check the Console for errors
3. Try the test page (`validate-extraction.html`) to verify basic functionality
4. Open an issue on GitHub with details about what's not working

---

🎉 **Congratulations!** You now have a working portfolio data extraction system that will integrate with Claude Desktop for AI-powered portfolio analysis.
