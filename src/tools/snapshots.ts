import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { BricksClient } from '../client.js';
import type { CommonSchemas } from '../schemas/common.js';

export function registerSnapshotTools(server: McpServer, client: BricksClient, common: CommonSchemas): void {

  server.registerTool('bricks_snapshot_page', {
    title: 'Snapshot Page',
    description: 'Save a snapshot of all page elements before making changes. Stored in post meta. Use bricks_restore_snapshot to roll back.',
    inputSchema: {
      site: common.site,
      post_id: common.postId,
      post_type: common.postType,
      label: z.string().optional().describe('Optional label/description for this snapshot'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  }, async ({ site, post_id, post_type, label }) => {
    const result = await client.snapshotPage(post_id, post_type, label, site);
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
  });

  server.registerTool('bricks_restore_snapshot', {
    title: 'Restore Snapshot',
    description: 'Restore page elements from a previously saved snapshot.',
    inputSchema: {
      site: common.site,
      post_id: common.postId,
      post_type: common.postType,
      snapshot_key: z.string().describe('The snapshot key (e.g., "_bricks_snapshot_1234567890")'),
    },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
  }, async ({ site, post_id, post_type, snapshot_key }) => {
    const result = await client.restoreSnapshot(post_id, post_type, snapshot_key, site);
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
  });

  server.registerTool('bricks_list_snapshots', {
    title: 'List Snapshots',
    description: 'List all available snapshots for a page, sorted by most recent first.',
    inputSchema: {
      site: common.site,
      post_id: common.postId,
      post_type: common.postType,
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  }, async ({ site, post_id, post_type }) => {
    const result = await client.listSnapshots(post_id, post_type, site);
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
  });

  server.registerTool('bricks_delete_snapshot', {
    title: 'Delete Snapshot',
    description: 'Delete a specific snapshot from a page.',
    inputSchema: {
      site: common.site,
      post_id: common.postId,
      post_type: common.postType,
      snapshot_key: z.string().describe('The snapshot key to delete (e.g. _bricks_snapshot_1234567890)'),
    },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
  }, async ({ site, post_id, post_type, snapshot_key }) => {
    const result = await client.deleteSnapshot(post_id, snapshot_key, post_type, site);
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
  });
}
