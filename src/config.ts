import * as dotenv from 'dotenv';

dotenv.config();

export interface SiteConfig {
  key: string;
  url: string;
  username: string;
  password: string;
}

export function loadSiteConfigs(): Map<string, SiteConfig> {
  const sites = new Map<string, SiteConfig>();
  const siteKeys = (process.env.BRICKS_SITES || '').split(',').map(s => s.trim()).filter(Boolean);

  for (const key of siteKeys) {
    const upperKey = key.toUpperCase();
    const url = process.env[`BRICKS_${upperKey}_URL`];
    const username = process.env[`BRICKS_${upperKey}_USERNAME`];
    const password = process.env[`BRICKS_${upperKey}_PASSWORD`];

    if (url && username && password) {
      sites.set(key.toLowerCase(), { key: key.toLowerCase(), url, username, password });
    } else {
      console.error(`Warning: Incomplete config for site "${key}". Skipping.`);
    }
  }

  return sites;
}

export function getDefaultSite(siteConfigs: Map<string, SiteConfig>): string {
  return siteConfigs.keys().next().value || '';
}

export function getSiteConfig(siteConfigs: Map<string, SiteConfig>, site?: string): SiteConfig {
  const defaultSite = getDefaultSite(siteConfigs);
  const key = (site || defaultSite).toLowerCase();
  const config = siteConfigs.get(key);
  if (!config) {
    const available = Array.from(siteConfigs.keys()).join(', ');
    throw new Error(`Site "${key}" not configured. Available sites: ${available}`);
  }
  return config;
}
