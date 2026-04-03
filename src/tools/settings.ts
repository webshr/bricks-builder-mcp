import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { BricksClient } from '../client.js';
import type { CommonSchemas } from '../schemas/common.js';

export function registerSettingsTools(server: McpServer, client: BricksClient, common: CommonSchemas): void {

  server.registerTool('bricks_get_settings', {
    title: 'Get Settings',
    description: 'Get Bricks global settings (stored in wp_options as bricks_global_settings). May require a custom REST endpoint if not exposed by default.',
    inputSchema: {
      site: common.site,
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  }, async ({ site }) => {
    const result = await client.getSettings(site);
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
  });
}
