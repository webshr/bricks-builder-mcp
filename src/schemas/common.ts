import { z } from 'zod';
import type { SiteConfig } from '../config.js';

export interface CommonSchemas {
  site: z.ZodOptional<z.ZodString>;
  postId: z.ZodNumber;
  postType: z.ZodOptional<z.ZodString>;
}

export function createCommonSchemas(siteConfigs: Map<string, SiteConfig>, defaultSite: string): CommonSchemas {
  return {
    site: z.string().optional().describe(
      `Site key for multi-site support. Available: ${Array.from(siteConfigs.keys()).join(', ')}. Defaults to "${defaultSite}".`
    ),
    postId: z.number().describe('The page/post ID'),
    postType: z.string().optional().describe(
      'Post type slug. Use "pages" for pages, "posts" for posts, or any registered CPT slug (e.g., "product", "portfolio"). Defaults to "pages".'
    ),
  };
}
