export interface BricksElement {
  id: string;
  name: string;
  parent: string | number;
  children?: string[];
  settings: Record<string, unknown>;
}

export interface ValidationResult {
  valid: boolean;
  warnings: string[];
}

export function generateElementId(): string {
  return Math.random().toString(16).slice(2, 8);
}

export function trimResponse(data: unknown): unknown {
  if (Array.isArray(data)) {
    return data.map(trimResponse);
  }
  if (data && typeof data === 'object') {
    const trimmed: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
      if (key === '_links' || key === 'guid') continue;
      if (key === 'content' && typeof value === 'object' && value !== null && 'rendered' in value) continue;
      trimmed[key] = value;
    }
    return trimmed;
  }
  return data;
}

const BRICKS_ELEMENT_TYPE_NAMES = [
  'section', 'container', 'block', 'div', 'heading', 'text-basic', 'text',
  'image', 'button', 'icon', 'video', 'code', 'list', 'accordion', 'tabs',
  'slider', 'nav-menu', 'form', 'post-content', 'posts', 'map', 'pricing-tables',
];

export function validateElement(element: Record<string, unknown>): ValidationResult {
  const warnings: string[] = [];

  if (!element.name) {
    warnings.push('Element is missing "name" property.');
  } else if (!BRICKS_ELEMENT_TYPE_NAMES.includes(element.name as string)) {
    warnings.push(`Element type "${element.name}" is not in the known types list. It may be a custom/third-party element.`);
  }

  if (!element.settings || typeof element.settings !== 'object') {
    warnings.push('Element is missing "settings" property or it is not an object.');
  }

  if (element.parent !== undefined && element.parent !== 0 && typeof element.parent !== 'string') {
    warnings.push(`Element parent should be 0 (root) or a string element ID. Got: ${typeof element.parent} (${element.parent}).`);
  }

  const settings = element.settings as Record<string, unknown> | undefined;

  if (element.name === 'heading' && settings && !settings.text) {
    warnings.push('Heading element is missing "text" in settings.');
  }

  if (element.name === 'text-basic' && settings && !settings.text) {
    warnings.push('Text-basic element is missing "text" in settings.');
  }

  if (element.name === 'button' && settings && !settings.text) {
    warnings.push('Button element is missing "text" in settings.');
  }

  return { valid: warnings.length === 0, warnings };
}

export function getPostTypeEndpoint(postType: string, postId?: number): string {
  const base = postType === 'pages' ? '/wp/v2/pages' : postType === 'posts' ? '/wp/v2/posts' : `/wp/v2/${postType}`;
  return postId !== undefined ? `${base}/${postId}` : base;
}
