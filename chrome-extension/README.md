# Deskfolio Chrome Extension

A Chrome extension that extracts portfolio data from Robinhood for analysis with Claude Desktop via MCP (Model Context Protocol).

## Features

- 🔍 **Automatic Portfolio Detection**: Detects when you're viewing your Robinhood portfolio
- 📊 **Real-time Data Extraction**: Extracts positions, quantities, values, and performance metrics
- 💾 **Local Storage**: Stores data locally for privacy and offline access
- 🔌 **MCP Integration**: Sends data to local MCP server for Claude Desktop analysis
- 📈 **Portfolio Summary**: Shows quick overview of your holdings
- 🎨 **Beautiful UI**: Clean, modern interface with portfolio-themed design

## Installation

### Method 1: Developer Mode (Recommended for now)

1. **Download/Clone the Extension**
   ```bash
   git clone <repository-url>
   cd chrome-extension
   ```

2. **Open Chrome Extensions Page**
   - Navigate to `chrome://extensions/`
   - Enable "Developer mode" (toggle in top-right)

3. **Load the Extension**
   - Click "Load unpacked"
   - Select the `chrome-extension` folder
   - The extension should now appear in your extensions list

4. **Pin the Extension**
   - Click the puzzle piece icon in Chrome toolbar
   - Pin "Deskfolio" for easy access

### Method 2: Chrome Web Store (Coming Soon)
The extension will be published to the Chrome Web Store once fully tested.

## Usage

### Basic Usage

1. **Navigate to Robinhood**
   - Go to [robinhood.com](https://robinhood.com)
   - Log into your account
   - Navigate to your portfolio page

2. **Extract Portfolio Data**
   - Click the Deskfolio extension icon
   - Click "Extract Portfolio Data"
   - Wait for extraction to complete

3. **View Summary**
   - See your portfolio summary in the popup
   - Data is automatically stored locally

### Claude Desktop Integration

1. **Set up MCP Server** (Coming in next phase)
   - Install the Deskfolio MCP server
   - Configure Claude Desktop to use the server
   - Portfolio data will be automatically available to Claude

2. **Analyze Your Portfolio**
   - Open Claude Desktop
   - Ask: "Analyze my portfolio"
   - Claude will have access to your latest portfolio data

## Data Extracted

The extension extracts the following information:

### For Each Position
- **Symbol**: Stock ticker or crypto symbol (e.g., AAPL, BTC)
- **Type**: 'stock' or 'crypto'
- **Quantity**: Number of shares or crypto units owned
- **Current Value**: Total position value in USD
- **Gain/Loss %**: Performance percentage
- **Average Cost**: Calculated average cost basis

### Portfolio Summary
- **Total Value**: Sum of all position values
- **Total Gain/Loss**: Overall portfolio performance
- **Position Count**: Number of holdings
- **Last Updated**: Timestamp of last extraction

## Privacy & Security

- 🔒 **No Data Collection**: We don't collect or store your data on external servers
- 💻 **Local Processing**: All data processing happens on your computer
- 🚫 **No Credentials**: We never access or store your Robinhood login credentials
- 👀 **Read-Only**: Extension only reads data from pages you're already viewing
- 🏠 **Local Storage**: Data stays on your device unless you choose to share it with Claude

## Technical Details

### Supported Pages
- Robinhood portfolio overview pages
- Individual position pages (partial support)

### Browser Compatibility
- Chrome 88+ (Manifest V3 required)
- Edge 88+ (Chromium-based)

### Data Format
The extension outputs JSON data in this format:
```json
{
  "timestamp": "2024-01-15T10:30:00.000Z",
  "positions": [
    {
      "symbol": "AAPL",
      "type": "stock",
      "quantity": 10,
      "currentValue": 1500.00,
      "gainLossPercent": 5.2,
      "averageCost": 142.86
    }
  ],
  "totalValue": 50000.00,
  "totalGainLoss": 2500.00,
  "totalGainLossPercent": 5.26
}
```

## Troubleshooting

### Extension Not Working
1. Make sure you're on robinhood.com
2. Refresh the page and try again
3. Check if you're logged into Robinhood
4. Ensure the page has finished loading

### No Data Extracted
1. Navigate to your main portfolio page
2. Wait for all positions to load
3. Try scrolling down to load more positions
4. Check the browser console for errors (F12 → Console)

### MCP Connection Issues
1. Ensure MCP server is running locally
2. Check if localhost:8000 is accessible
3. Data will still be stored locally if MCP is unavailable

## Development

### Project Structure
```
chrome-extension/
├── manifest.json      # Extension configuration
├── content.js         # Portfolio extraction logic
├── popup.html         # Extension popup interface
├── popup.js           # Popup functionality
├── background.js      # Background service worker
├── icons/             # Extension icons
└── README.md          # This file
```

### Building
No build process required - the extension runs directly from source files.

### Testing
1. Load extension in developer mode
2. Open test pages in `test/` directory
3. Use browser DevTools to debug

## Roadmap

- [ ] ✅ Basic portfolio extraction
- [ ] 🔄 MCP server integration
- [ ] 📊 Technical analysis features
- [ ] 📈 Historical data tracking
- [ ] 🎯 Advanced filtering options
- [ ] 🔔 Price alerts integration
- [ ] 📱 Mobile companion app

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

MIT License - see LICENSE file for details.

## Support

For issues, questions, or feature requests:
- Open an issue on GitHub
- Check the troubleshooting section above
- Review browser console for error messages
