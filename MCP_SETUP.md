# 🎯 Deskfolio MCP Setup Guide

Connect your portfolio data with Claude Desktop for AI-powered analysis.

## Quick Setup (10 minutes)

### Step 1: Install MCP Server Dependencies

```bash
cd mcp-server
npm install
```

### Step 2: Auto-Configure Claude Desktop

```bash
# Run the automatic installer
npm run install-mcp
```

This will automatically:
- Find your Claude Desktop config file
- Add the Deskfolio MCP server configuration
- Set the correct paths

### Step 3: Start the MCP Server

```bash
# Start the server
npm start
```

You should see:
```
🎯 Deskfolio MCP server running on stdio
🌐 HTTP server running on http://localhost:8000
📊 Portfolio manager initialized
```

### Step 4: Restart Claude Desktop

**Important**: Completely quit and restart Claude Desktop for the MCP server to be recognized.

### Step 5: Test with Claude

In Claude Desktop, try asking:
- **"Show me all my holdings"**
- **"Analyze my portfolio"** 
- **"What are my top 5 positions?"**

If configured correctly, Claude will use the MCP tools to show your portfolio data! 🎉

## Manual Setup (if auto-setup fails)

### Find Your Claude Desktop Config File

**macOS**: `~/Library/Application Support/Claude/claude_desktop_config.json`
**Windows**: `%APPDATA%\Claude\claude_desktop_config.json`
**Linux**: `~/.config/claude/claude_desktop_config.json`

### Add MCP Server Configuration

Open the config file and add:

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

**Replace** `/absolute/path/to/your/mcp-server` with your actual path, for example:
- macOS: `/Users/yourname/Documents/Deskfolio/mcp-server`
- Windows: `C:\Users\yourname\Documents\Deskfolio\mcp-server`

## Complete Workflow

### 1. Extract Portfolio Data
- Use the Chrome extension on Robinhood to extract your portfolio
- Data is automatically sent to the MCP server

### 2. Ask Claude About Your Portfolio
```
You: "Show me all my holdings"

Claude: # 📊 Portfolio Holdings

**Last Updated**: 1/15/2024, 2:30:00 PM
**Total Value**: $50,000
**Total Gain/Loss**: $2,500 (5.26%)
**Positions**: 16

## 📈 Stocks (14)
**NVDA**: 15.5 shares = $179.74 🔴 -1.25%
**AAPL**: 1.91 shares = $231.19 🔴 -0.68%
...

## ₿ Cryptocurrency (2)
**BTC**: 0.00347812 units = $117,801.47 🟢 +0.19%
**ETH**: 0.0455313 units = $4,417.12 🔴 -0.45%
```

### 3. Get Detailed Analysis
```
You: "Analyze my portfolio performance"

Claude: # 📊 Portfolio Analysis

## 🎯 Performance Metrics
- **Win Rate**: 43.8% (7/16 positions)
- **Best Performer**: HOOD (+2.82%)
- **Worst Performer**: PLTR (-2.03%)
- **Overall Return**: 5.26%
```

## Available Commands for Claude

Once set up, Claude Desktop can use these tools:

### `get_portfolio`
- **Usage**: "Show me all my holdings"
- **Purpose**: Display complete portfolio with all positions

### `analyze_portfolio` 
- **Usage**: "Analyze my portfolio performance"
- **Options**: 
  - "Give me a portfolio summary"
  - "Show portfolio allocation breakdown"
  - "Analyze portfolio performance metrics"

### `get_position`
- **Usage**: "What's my AAPL position?" or "Tell me about my Bitcoin holding"
- **Purpose**: Get detailed info about a specific stock/crypto

### `get_top_positions`
- **Usage**: "Show my top 5 holdings" or "What are my biggest positions?"
- **Purpose**: Display top positions by value

## Data Privacy & Security

- ✅ **Local Only**: All data stays on your computer
- ✅ **No Cloud**: MCP server runs locally, no external connections
- ✅ **Encrypted**: Communication between Claude and MCP server is secure
- ✅ **No Storage**: Claude doesn't store your portfolio data permanently

## Troubleshooting

### ❌ Claude says "I don't have access to portfolio tools"
1. Check if MCP server is running (`npm start`)
2. Verify Claude Desktop configuration path is correct
3. Restart Claude Desktop completely
4. Check server logs for errors

### ❌ "No portfolio data available"
1. Extract portfolio data using Chrome extension first
2. Verify Chrome extension is sending data to `localhost:8000`
3. Check if `mcp-server/data/portfolio.json` exists

### ❌ MCP server won't start
1. Make sure you're in the `mcp-server` directory
2. Run `npm install` to install dependencies
3. Check Node.js version (requires 18+)
4. Verify port 8000 is available

### ❌ Auto-installer failed
Use manual setup instructions above. Common issues:
- Claude Desktop not installed yet
- Permissions issues with config directory
- Non-standard Claude installation path

## Development & Advanced Usage

### Start in Development Mode
```bash
npm run dev  # Auto-restarts on file changes
```

### Check Server Health
```bash
curl http://localhost:8000/health
```

### View Raw Portfolio Data
```bash
curl http://localhost:8000/portfolio
```

### Logs Location
Server logs appear in the terminal where you ran `npm start`

## Next Steps

1. **Try different analysis requests** with Claude
2. **Set up regular extraction** using the Chrome extension
3. **Explore advanced portfolio analysis** with Claude's AI capabilities

---

🎉 **Congratulations!** You now have Claude Desktop connected to your portfolio data for AI-powered investment analysis!
