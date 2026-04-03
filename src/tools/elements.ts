import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { BricksClient } from '../client.js';
import type { CommonSchemas } from '../schemas/common.js';

const parentId = z.union([z.string(), z.number()]).describe('Parent element ID or 0 for root');

export function registerElementTools(server: McpServer, client: BricksClient, common: CommonSchemas): void {

  server.registerTool('bricks_get_page_elements', {
    title: 'Get Page Elements',
    description: 'Get the Bricks elements array for a page/post by ID. Returns the structured JSON of all elements on that page.',
    inputSchema: {
      site: common.site,
      post_id: common.postId,
      post_type: common.postType,
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  }, async ({ site, post_id, post_type }) => {
    const result = await client.getPageElements(post_id, post_type, site);
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
  });

  server.registerTool('bricks_set_page_elements', {
    title: 'Set Page Elements',
    description: 'Set/replace the entire Bricks elements array for a page/post. Takes the full elements JSON array.',
    inputSchema: {
      site: common.site,
      post_id: common.postId,
      elements: z.array(z.record(z.string(), z.unknown())).describe('Full array of Bricks elements to set'),
      post_type: common.postType,
    },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
  }, async ({ site, post_id, elements, post_type }) => {
    const result = await client.setPageElements(post_id, elements, post_type, site);
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
  });

  server.registerTool('bricks_add_element', {
    title: 'Add Element',
    description: 'Add a single element to a page. Appends to existing elements. If the element has a parent, it will be added to the parent\'s children array automatically. Includes validation warnings.',
    inputSchema: {
      site: common.site,
      post_id: common.postId,
      element: z.object({
        id: z.string().optional().describe('Element ID (auto-generated if omitted)'),
        name: z.string().describe('Element type name (e.g., "heading", "text-basic", "container")'),
        parent: z.union([z.string(), z.number()]).optional().describe('Parent element ID or 0 for root'),
        children: z.array(z.string()).optional().describe('Child element IDs'),
        settings: z.record(z.string(), z.unknown()).describe('Element settings object'),
      }).describe('Bricks element object with name, settings, parent'),
      post_type: common.postType,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  }, async ({ site, post_id, element, post_type }) => {
    const result = await client.addElement(post_id, element as Record<string, unknown>, post_type, site);
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
  });

  server.registerTool('bricks_remove_element', {
    title: 'Remove Element',
    description: 'Remove an element by its element ID from a page. Also removes all descendant elements.',
    inputSchema: {
      site: common.site,
      post_id: common.postId,
      element_id: z.string().describe('The Bricks element ID to remove'),
      post_type: common.postType,
    },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
  }, async ({ site, post_id, element_id, post_type }) => {
    const result = await client.removeElement(post_id, element_id, post_type, site);
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
  });

  server.registerTool('bricks_update_element', {
    title: 'Update Element',
    description: 'Update a specific element\'s settings on a page (by element ID). Merges new settings with existing ones.',
    inputSchema: {
      site: common.site,
      post_id: common.postId,
      element_id: z.string().describe('The Bricks element ID to update'),
      settings: z.record(z.string(), z.unknown()).describe('Settings to merge into the element\'s existing settings'),
      post_type: common.postType,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  }, async ({ site, post_id, element_id, settings, post_type }) => {
    const result = await client.updateElement(post_id, element_id, settings as Record<string, unknown>, post_type, site);
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
  });

  server.registerTool('bricks_find_element', {
    title: 'Find Element',
    description: 'Search elements within a page by type, text content, or CSS class. Returns matching elements with their IDs, settings summary, and parent chain.',
    inputSchema: {
      site: common.site,
      post_id: common.postId,
      post_type: common.postType,
      element_type: z.string().optional().describe('Filter by element type name (e.g., "heading", "button")'),
      text_search: z.string().optional().describe('Search for text content within element settings'),
      css_class: z.string().optional().describe('Filter by CSS class name'),
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  }, async ({ site, post_id, post_type, element_type, text_search, css_class }) => {
    const result = await client.findElement(post_id, post_type, { element_type, text_search, css_class }, site);
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
  });

  server.registerTool('bricks_bulk_update_elements', {
    title: 'Bulk Update Elements',
    description: 'Update settings on multiple elements at once. Accepts an array of {element_id, settings} objects. Includes validation warnings.',
    inputSchema: {
      site: common.site,
      post_id: common.postId,
      post_type: common.postType,
      updates: z.array(z.object({
        element_id: z.string().describe('The element ID to update'),
        settings: z.record(z.string(), z.unknown()).describe('Settings to merge'),
      })).describe('Array of updates, each with element_id and settings to merge'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  }, async ({ site, post_id, post_type, updates }) => {
    const result = await client.bulkUpdateElements(
      post_id, post_type, updates as { element_id: string; settings: Record<string, unknown> }[], site,
    );
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
  });

  server.registerTool('bricks_move_element', {
    title: 'Move Element',
    description: 'Move an element to a different parent or position within parent\'s children array.',
    inputSchema: {
      site: common.site,
      post_id: common.postId,
      post_type: common.postType,
      element_id: z.string().describe('The element ID to move'),
      new_parent_id: parentId.describe('The new parent element ID or 0 for root'),
      position: z.number().optional().describe('Position index in new parent\'s children (optional, defaults to end)'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  }, async ({ site, post_id, post_type, element_id, new_parent_id, position }) => {
    const result = await client.moveElement(post_id, post_type, element_id, new_parent_id, position, site);
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
  });

  server.registerTool('bricks_duplicate_element', {
    title: 'Duplicate Element',
    description: 'Duplicate an element and all its descendants within the same page. New IDs are generated for all duplicated elements.',
    inputSchema: {
      site: common.site,
      post_id: common.postId,
      post_type: common.postType,
      element_id: z.string().describe('The element ID to duplicate'),
      new_parent_id: parentId.optional().describe('Optional new parent for the duplicated element (defaults to same parent)'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  }, async ({ site, post_id, post_type, element_id, new_parent_id }) => {
    const result = await client.duplicateElement(post_id, post_type, element_id, new_parent_id, site);
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
  });

  server.registerTool('bricks_get_element_tree', {
    title: 'Get Element Tree',
    description: 'Get a hierarchical tree representation of page elements (nested, not flat array). Useful for understanding page structure.',
    inputSchema: {
      site: common.site,
      post_id: common.postId,
      post_type: common.postType,
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  }, async ({ site, post_id, post_type }) => {
    const result = await client.getElementTree(post_id, post_type, site);
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
  });
}
