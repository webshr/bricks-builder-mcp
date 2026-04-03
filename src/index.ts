#!/usr/bin/env node

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { loadSiteConfigs, getDefaultSite } from './config.js';
import { BricksClient } from './client.js';
import { createCommonSchemas } from './schemas/common.js';
import { registerElementTools } from './tools/elements.js';
import { registerSnapshotTools } from './tools/snapshots.js';
import { registerTemplateTools } from './tools/templates.js';
import { registerPageTools } from './tools/pages.js';
import { registerCssTools } from './tools/css.js';
import { registerHelperTools } from './tools/helpers.js';
import { registerSettingsTools } from './tools/settings.js';

const siteConfigs = loadSiteConfigs();
const defaultSite = getDefaultSite(siteConfigs);
const common = createCommonSchemas(siteConfigs, defaultSite);

const server = new McpServer({
  name: 'bricks-mcp-server',
  version: '1.0.0',
});

const client = new BricksClient(siteConfigs);

registerElementTools(server, client, common);
registerSnapshotTools(server, client, common);
registerTemplateTools(server, client, common);
registerPageTools(server, client, common);
registerCssTools(server, client, common);
registerHelperTools(server, common);
registerSettingsTools(server, client, common);

async function main(): Promise<void> {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('Bricks MCP Server v2.0.0 running on stdio');
  console.error(`Configured sites: ${Array.from(siteConfigs.keys()).join(', ')}`);
}

main().catch((error) => {
  console.error('Server error:', error);
  process.exit(1);
});
