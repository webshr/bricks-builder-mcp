import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { CommonSchemas } from '../schemas/common.js';
import { BRICKS_ELEMENT_TYPES } from '../data/element-types.js';
import { generateElementId, type BricksElement } from '../utils.js';

export function registerHelperTools(server: McpServer, _common: CommonSchemas): void {

  server.registerTool('bricks_list_element_types', {
    title: 'List Element Types',
    description: 'List available Bricks element types with their default settings structure and examples. LOCAL tool — no API call. Use this to learn which elements and properties are available.',
    inputSchema: {
      filter: z.string().optional().describe('Optional filter by element name (e.g., "heading", "container")'),
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }, async ({ filter }) => {
    let types = BRICKS_ELEMENT_TYPES;
    if (filter) {
      types = types.filter(t => t.name.includes(filter.toLowerCase()));
    }
    return { content: [{ type: 'text' as const, text: JSON.stringify(types, null, 2) }] };
  });

  server.registerTool('bricks_generate_element', {
    title: 'Generate Element',
    description: 'Generate a single Bricks element JSON from parameters. LOCAL helper — no API call. Returns a ready-to-use element object with auto-generated ID.',
    inputSchema: {
      name: z.string().describe('Element type name (e.g., "heading", "text-basic", "button", "container", "section")'),
      parent: z.union([z.string(), z.number()]).optional().describe('Parent element ID or 0 for root (default: 0)'),
      children: z.array(z.string()).optional().describe('Child element IDs (optional)'),
      settings: z.record(z.string(), z.unknown()).optional().describe('Element settings (merged with defaults for the element type)'),
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }, async ({ name, parent, children, settings }) => {
    const typeRef = BRICKS_ELEMENT_TYPES.find(t => t.name === name);
    const defaultSettings = typeRef?.defaultSettings || {};
    const element: BricksElement = {
      id: generateElementId(),
      name,
      parent: parent ?? 0,
      settings: { ...defaultSettings, ...(settings || {}) },
    };
    if (children) {
      element.children = children;
    }
    return { content: [{ type: 'text' as const, text: JSON.stringify(element, null, 2) }] };
  });
}
