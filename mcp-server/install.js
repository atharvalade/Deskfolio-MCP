#!/usr/bin/env node

/**
 * Deskfolio MCP Server Installation Script
 * Helps configure Claude Desktop to use the Deskfolio MCP server
 */

import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class MCPInstaller {
  constructor() {
    this.serverPath = __dirname;
    this.configPaths = {
      darwin: process.env.HOME ? path.join(process.env.HOME, 'Library/Application Support/Claude/claude_desktop_config.json') : null,
      win32: process.env.APPDATA ? path.join(process.env.APPDATA, 'Claude/claude_desktop_config.json') : null,
      linux: process.env.HOME ? path.join(process.env.HOME, '.config/claude/claude_desktop_config.json') : null
    };
  }

  async install() {
    console.log('🎯 Deskfolio MCP Server Installation\n');

    try {
      // Get the correct config path for this platform
      const configPath = this.getConfigPath();
      console.log(`📁 Claude Desktop config path: ${configPath}`);

      // Create config directory if it doesn't exist
      await this.ensureConfigDirectory(configPath);

      // Read or create config file
      const config = await this.readOrCreateConfig(configPath);

      // Add Deskfolio MCP server
      this.addDeskfolioServer(config);

      // Write updated config
      await this.writeConfig(configPath, config);

      console.log('\n✅ Installation successful!');
      console.log('\nNext steps:');
      console.log('1. Start the MCP server: npm start');
      console.log('2. Restart Claude Desktop completely');
      console.log('3. Ask Claude: "Show me my portfolio holdings"');
      console.log('\n🎉 Ready to analyze your portfolio with Claude!');

    } catch (error) {
      console.error('\n❌ Installation failed:', error.message);
      console.log('\n📋 Manual setup instructions:');
      this.showManualInstructions();
    }
  }

  getConfigPath() {
    const platform = process.platform;
    const configPath = this.configPaths[platform];
    
    if (!configPath) {
      if (platform === 'darwin' && !process.env.HOME) {
        throw new Error('HOME environment variable not set. Please set HOME or use manual setup.');
      } else if (platform === 'win32' && !process.env.APPDATA) {
        throw new Error('APPDATA environment variable not set. Please set APPDATA or use manual setup.');
      } else if (platform === 'linux' && !process.env.HOME) {
        throw new Error('HOME environment variable not set. Please set HOME or use manual setup.');
      } else {
        throw new Error(`Unsupported platform: ${platform}. Please use manual setup.`);
      }
    }
    
    return configPath;
  }

  async ensureConfigDirectory(configPath) {
    const configDir = path.dirname(configPath);
    
    try {
      await fs.access(configDir);
    } catch (error) {
      console.log(`📁 Creating config directory: ${configDir}`);
      await fs.mkdir(configDir, { recursive: true });
    }
  }

  async readOrCreateConfig(configPath) {
    try {
      const configData = await fs.readFile(configPath, 'utf8');
      console.log('📖 Found existing Claude Desktop config');
      return JSON.parse(configData);
    } catch (error) {
      console.log('📝 Creating new Claude Desktop config');
      return { mcpServers: {} };
    }
  }

  addDeskfolioServer(config) {
    if (!config.mcpServers) {
      config.mcpServers = {};
    }

    config.mcpServers.deskfolio = {
      command: 'node',
      args: ['src/index.js'],
      cwd: this.serverPath
    };

    console.log('🔧 Added Deskfolio MCP server to config');
  }

  async writeConfig(configPath, config) {
    const configJson = JSON.stringify(config, null, 2);
    await fs.writeFile(configPath, configJson);
    console.log('💾 Updated Claude Desktop configuration');
  }

  showManualInstructions() {
    try {
      const configPath = this.getConfigPath();
      console.log(`\n1. Open: ${configPath}`);
    } catch (error) {
      console.log('\n1. Find your Claude Desktop config file:');
      console.log('   macOS: ~/Library/Application Support/Claude/claude_desktop_config.json');
      console.log('   Windows: %APPDATA%\\Claude\\claude_desktop_config.json');
      console.log('   Linux: ~/.config/claude/claude_desktop_config.json');
    }
    
    console.log('2. Add this configuration:');
    console.log(JSON.stringify({
      mcpServers: {
        deskfolio: {
          command: 'node',
          args: ['src/index.js'],
          cwd: this.serverPath
        }
      }
    }, null, 2));
    console.log('\n3. Restart Claude Desktop');
  }
}

// Run the installer
const installer = new MCPInstaller();
installer.install().catch(console.error);
