import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { BricksClient } from '../client.js';
import type { CommonSchemas } from '../schemas/common.js';

const templateTypeEnum = z.enum(['header', 'footer', 'section', 'content', 'popup']);
const statusEnum = z.enum(['publish', 'draft', 'private']);

export function registerTemplateTools(server: McpServer, client: BricksClient, common: CommonSchemas): void {

  server.registerTool('bricks_list_templates', {
    title: 'List Templates',
    description: 'List Bricks templates (headers, footers, sections, content templates). Supports filtering by template_type and search. Returns pagination totals.',
    inputSchema: {
      site: common.site,
      per_page: z.number().optional().describe('Results per page (default: 100)'),
      page: z.number().optional().describe('Page number (default: 1)'),
      template_type: templateTypeEnum.optional().describe('Filter by template type'),
      search: z.string().optional().describe('Search templates by title'),
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  }, async (args) => {
    const result = await client.listTemplates(args as Record<string, unknown>, args.site);
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
  });

  server.registerTool('bricks_get_template', {
    title: 'Get Template',
    description: 'Get template details including its Bricks elements array.',
    inputSchema: {
      site: common.site,
      template_id: z.number().describe('The Bricks template ID'),
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  }, async ({ site, template_id }) => {
    const result = await client.getTemplate(template_id, site);
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
  });

  server.registerTool('bricks_create_template', {
    title: 'Create Template',
    description: 'Create a new Bricks template with elements.',
    inputSchema: {
      site: common.site,
      title: z.string().describe('Template title'),
      elements: z.array(z.record(z.string(), z.unknown())).optional().describe('Array of Bricks elements'),
      status: statusEnum.optional().describe('Post status (default: "publish")'),
      template_type: templateTypeEnum.optional().describe('Template type: header, footer, section, content, popup'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  }, async ({ site, title, elements, status, template_type }) => {
    const result = await client.createTemplate({ title, elements, status, template_type }, site);
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
  });

  server.registerTool('bricks_update_template', {
    title: 'Update Template',
    description: 'Update a Bricks template\'s elements, title, or status.',
    inputSchema: {
      site: common.site,
      template_id: z.number().describe('The template ID to update'),
      title: z.string().optional().describe('New title (optional)'),
      elements: z.array(z.record(z.string(), z.unknown())).optional().describe('New elements array (optional)'),
      status: statusEnum.optional().describe('New status (optional)'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  }, async ({ site, template_id, title, elements, status }) => {
    const result = await client.updateTemplate(template_id, { elements, title, status }, site);
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
  });

  server.registerTool('bricks_delete_template', {
    title: 'Delete Template',
    description: 'Delete a Bricks template permanently.',
    inputSchema: {
      site: common.site,
      template_id: z.number().describe('The template ID to delete'),
    },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
  }, async ({ site, template_id }) => {
    const result = await client.deleteTemplate(template_id, site);
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
  });
}
