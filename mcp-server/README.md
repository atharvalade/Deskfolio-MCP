# 🎯 Deskfolio MCP Server

Model Context Protocol server that provides portfolio data and analysis tools to Claude Desktop.

## Features

### 🛠️ Tools Available to Claude
- **`get_portfolio`** - Show all holdings with current values and performance
- **`analyze_portfolio`** - Detailed analysis with performance metrics and insights  
- **`get_position`** - Get detailed info about a specific stock/crypto position
- **`get_top_positions`** - Show top holdings by value

### 📊 Resources Available to Claude
- **`portfolio://current`** - Complete current portfolio data
- **`portfolio://summary`** - High-level portfolio summary
- **`portfolio://history`** - Historical portfolio updates

### 🌐 HTTP Endpoints
- **`GET /health`** - Server health check
- **`POST /portfolio/update`** - Update portfolio data (used by Chrome extension)
- **`GET /portfolio`** - Get current portfolio data

## Installation & Setup

### 1. Install Dependencies

```bash
cd mcp-server
npm install
```

### 2. Configure Claude Desktop

Add this to your Claude Desktop configuration file:

**macOS**: `~/Library/Application Support/Claude/claude_desktop_config.json`
**Windows**: `%APPDATA%\Claude\claude_desktop_config.json`

```json
{
  "mcpServers": {
    "deskfolio": {
      "command": "node",
      "args": ["src/index.js"],
      "cwd": "/absolute/path/to/your/mcp-server"
    }
  }
}
```

**Important**: Replace `/absolute/path/to/your/mcp-server` with the actual full path to your mcp-server folder.

### 3. Start the Server

```bash
# Start the server
npm start

# Or for development with auto-restart
npm run dev
```

### 4. Restart Claude Desktop

After updating the configuration, restart Claude Desktop completely for changes to take effect.

## Usage with Claude Desktop

Once configured, you can ask Claude things like:

- **"Show me all my holdings"** → Uses `get_portfolio` tool
- **"Analyze my portfolio performance"** → Uses `analyze_portfolio` tool  
- **"What's my AAPL position?"** → Uses `get_position` tool
- **"Show my top 5 holdings"** → Uses `get_top_positions` tool

## Data Flow

1. **Chrome Extension** extracts portfolio data from Robinhood
2. **HTTP Server** receives data via POST to `/portfolio/update`
3. **MCP Server** stores data locally and makes it available to Claude
4. **Claude Desktop** can access portfolio data via MCP tools and resources

## Testing

### Test HTTP Server
```bash
# Check if server is running
curl http://localhost:8000/health

# Get portfolio data
curl http://localhost:8000/portfolio
```

### Test with Claude Desktop
1. Make sure MCP server is running (`npm start`)
2. Open Claude Desktop
3. Ask: "Show me my portfolio holdings"
4. Claude should use the MCP tools to display your data

## Data Storage

Portfolio data is stored locally in:
- **File**: `mcp-server/data/portfolio.json`
- **Format**: JSON with portfolio positions and metadata
- **Privacy**: All data stays on your computer

## Development

### File Structure
```
mcp-server/
├── src/
│   └── index.js              # Main MCP server
├── data/                     # Portfolio data storage
│   └── portfolio.json        # Current portfolio data
├── package.json              # Dependencies
├── claude_desktop_config.json # Claude Desktop config
└── README.md                 # This file
```

### Key Classes
- **`PortfolioManager`** - Handles portfolio data storage and analysis
- **`DeskfolioMCPServer`** - Main MCP server with tools and resources

### Adding New Tools
1. Add tool definition in `ListToolsRequestSchema` handler
2. Add tool handler in `CallToolRequestSchema` handler
3. Implement the analysis logic

## Troubleshooting

### ❌ Claude can't see the tools
- Check Claude Desktop configuration path
- Ensure absolute path is correct in config
- Restart Claude Desktop completely
- Check server logs for errors

### ❌ "No portfolio data available"
- Make sure Chrome extension has extracted data first
- Check if HTTP server is running on port 8000
- Verify portfolio data exists in `data/portfolio.json`

### ❌ Server won't start
- Check Node.js version (requires 18+)
- Run `npm install` to install dependencies
- Check if port 8000 is available

### ❌ Connection refused
- Server might not be running - check with `npm start`
- Port 8000 might be blocked by firewall
- Check server logs for startup errors

## Environment Variables

- **`PORT`** - HTTP server port (default: 8000)
- **`NODE_ENV`** - Environment (development/production)

## Integration with Chrome Extension

The Chrome extension automatically sends portfolio data to the MCP server at `http://localhost:8000/portfolio/update` whenever you extract data from Robinhood.

No additional configuration needed - just make sure the MCP server is running!

---

🎉 **Ready to use!** Once configured, Claude Desktop will have full access to your portfolio data for AI-powered analysis.
