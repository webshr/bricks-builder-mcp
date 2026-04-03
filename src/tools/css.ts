import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { BricksClient } from '../client.js';
import type { CommonSchemas } from '../schemas/common.js';

export function registerCssTools(server: McpServer, client: BricksClient, common: CommonSchemas): void {

  server.registerTool('bricks_set_global_classes', {
    title: 'Set Global Classes',
    description: 'Add or update Bricks global CSS classes in wp_options (bricks_global_classes). Use mode "merge" (default) to add/overwrite specific classes by ID while leaving others intact, or "replace" to overwrite the entire array.',
    inputSchema: {
      site: common.site,
      classes: z.array(z.record(z.string(), z.unknown())).describe('Array of Bricks global class objects. Each must have an "id", "name", and "settings" property.'),
      mode: z.enum(['merge', 'replace']).optional().describe('"merge" (default) adds new classes and updates existing ones by ID. "replace" overwrites the entire global classes array.'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  }, async ({ site, classes, mode }) => {
    const result = await client.setGlobalClasses(classes, mode, site);
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
  });

  server.registerTool('bricks_get_global_classes', {
    title: 'Get Global Classes',
    description: 'Get Bricks global CSS classes (stored in wp_options as bricks_global_classes). May require a custom REST endpoint if not exposed by default.',
    inputSchema: {
      site: common.site,
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  }, async ({ site }) => {
    const result = await client.getGlobalClasses(site);
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
  });

  server.registerTool('bricks_get_page_css', {
    title: 'Get Page CSS',
    description: 'Get custom CSS for a page (stored in _bricks_page_css_2 post meta).',
    inputSchema: {
      site: common.site,
      post_id: common.postId,
      post_type: common.postType,
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  }, async ({ site, post_id, post_type }) => {
    const result = await client.getPageCss(post_id, post_type, site);
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
  });

  server.registerTool('bricks_set_page_css', {
    title: 'Set Page CSS',
    description: 'Set custom CSS for a page (stored in _bricks_page_css_2 post meta).',
    inputSchema: {
      site: common.site,
      post_id: common.postId,
      css: z.string().describe('CSS code to set for the page'),
      post_type: common.postType,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  }, async ({ site, post_id, css, post_type }) => {
    const result = await client.setPageCss(post_id, css, post_type, site);
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
  });
}
