import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { BricksClient } from '../client.js';
import type { CommonSchemas } from '../schemas/common.js';

export function registerPageTools(server: McpServer, client: BricksClient, common: CommonSchemas): void {

  server.registerTool('bricks_list_pages', {
    title: 'List Pages',
    description: 'List pages. By default only shows pages with Bricks content. Set include_all=true to include all pages. Supports search. Returns pagination totals.',
    inputSchema: {
      site: common.site,
      per_page: z.number().optional().describe('Results per page (default: 100)'),
      page: z.number().optional().describe('Page number (default: 1)'),
      include_all: z.boolean().optional().describe('Include pages without Bricks content (default: false)'),
      search: z.string().optional().describe('Search pages by title'),
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  }, async (args) => {
    const result = await client.listPages(args as Record<string, unknown>, args.site);
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
  });

  server.registerTool('bricks_create_page', {
    title: 'Create Page',
    description: 'Create a new WordPress page with Bricks content. The page will use Bricks Builder for rendering.',
    inputSchema: {
      site: common.site,
      title: z.string().describe('Page title'),
      elements: z.array(z.record(z.string(), z.unknown())).optional().describe('Array of Bricks elements (optional)'),
      status: z.enum(['publish', 'draft', 'private', 'pending']).optional().describe('Page status (default: "draft")'),
      slug: z.string().optional().describe('Page slug (optional)'),
      parent: z.number().optional().describe('Parent page ID (optional)'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  }, async ({ site, title, elements, status, slug, parent }) => {
    const result = await client.createPage({ title, elements, status, slug, parent }, site);
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
  });

  server.registerTool('bricks_clone_page', {
    title: 'Clone Page',
    description: 'Clone a page\'s Bricks content to a new page. All element IDs are regenerated to avoid conflicts.',
    inputSchema: {
      site: common.site,
      source_post_id: z.number().describe('Source page/post ID to clone from'),
      new_title: z.string().describe('Title for the new cloned page'),
      post_type: common.postType,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  }, async ({ site, source_post_id, new_title, post_type }) => {
    const result = await client.clonePage(source_post_id, new_title, post_type, site);
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
  });
}
