import https from 'https';
import axios, { type AxiosInstance } from 'axios';
import { type SiteConfig, getSiteConfig } from './config.js';
import { generateElementId, trimResponse, validateElement, getPostTypeEndpoint } from './utils.js';

const httpsAgent = new https.Agent({ rejectUnauthorized: false });

export class BricksClient {
  private clients: Map<string, AxiosInstance> = new Map();

  constructor(private siteConfigs: Map<string, SiteConfig>) {}

  private getApiClient(site?: string): AxiosInstance {
    const config = getSiteConfig(this.siteConfigs, site);
    const key = config.key;

    if (!this.clients.has(key)) {
      const credentials = Buffer.from(`${config.username}:${config.password}`).toString('base64');
      const client = axios.create({
        baseURL: `${config.url}/wp-json`,
        headers: {
          'Authorization': `Basic ${credentials}`,
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        timeout: 30000,
        httpsAgent,
      });

      client.interceptors.response.use(
        response => response,
        error => {
          const message = error.response?.data?.message || error.response?.data?.code || error.message;
          const status = error.response?.status || 'unknown';
          throw new Error(`Bricks API Error (${status}): ${message}`);
        }
      );

      this.clients.set(key, client);
    }

    return this.clients.get(key)!;
  }

  // ===== PAGE/POST BRICKS CONTENT =====

  async getPageElements(postId: number, postType: string = 'pages', site?: string): Promise<Record<string, unknown>> {
    const api = this.getApiClient(site);
    const endpoint = getPostTypeEndpoint(postType, postId);
    const response = await api.get(endpoint, { params: { context: 'edit' } });
    const meta = response.data.meta || {};
    const bricksContent = meta._bricks_page_content_2;

    let elements: unknown[] = [];
    if (bricksContent) {
      elements = typeof bricksContent === 'string' ? JSON.parse(bricksContent) : bricksContent;
    }

    return {
      post_id: response.data.id,
      title: response.data.title?.rendered || response.data.title?.raw || '',
      status: response.data.status,
      elements,
      element_count: elements.length,
    };
  }

  async setPageElements(postId: number, elements: unknown[], postType: string = 'pages', site?: string): Promise<Record<string, unknown>> {
    const api = this.getApiClient(site);
    const endpoint = getPostTypeEndpoint(postType, postId);
    const response = await api.post(endpoint, {
      meta: {
        _bricks_page_content_2: JSON.stringify(elements),
      },
    });

    return {
      post_id: response.data.id,
      title: response.data.title?.rendered || response.data.title?.raw || '',
      status: response.data.status,
      element_count: elements.length,
      success: true,
    };
  }

  async addElement(postId: number, element: Record<string, unknown>, postType: string = 'pages', site?: string): Promise<Record<string, unknown>> {
    const current = await this.getPageElements(postId, postType, site);
    const elements = (current.elements || []) as Record<string, unknown>[];

    if (!element.id) {
      element.id = generateElementId();
    }

    const validation = validateElement(element);

    if (element.parent && element.parent !== 0) {
      const parentEl = elements.find((el) => el.id === element.parent);
      if (parentEl) {
        if (!parentEl.children) parentEl.children = [];
        (parentEl.children as string[]).push(element.id as string);
      }
    }

    elements.push(element);
    await this.setPageElements(postId, elements, postType, site);

    const result: Record<string, unknown> = {
      post_id: postId,
      added_element_id: element.id,
      total_elements: elements.length,
      success: true,
    };

    if (!validation.valid) {
      result.warnings = validation.warnings;
    }

    return result;
  }

  async removeElement(postId: number, elementId: string, postType: string = 'pages', site?: string): Promise<Record<string, unknown>> {
    const current = await this.getPageElements(postId, postType, site);
    let elements = (current.elements || []) as Record<string, unknown>[];

    const idsToRemove = new Set<string>();
    const collectDescendants = (id: string) => {
      idsToRemove.add(id);
      for (const el of elements) {
        if (el.parent === id) {
          collectDescendants(el.id as string);
        }
      }
    };
    collectDescendants(elementId);

    if (idsToRemove.size === 0 || !elements.some((el) => el.id === elementId)) {
      throw new Error(`Element "${elementId}" not found on post ${postId}`);
    }

    for (const el of elements) {
      if (el.children && Array.isArray(el.children)) {
        el.children = (el.children as string[]).filter((cid: string) => !idsToRemove.has(cid));
      }
    }

    const originalCount = elements.length;
    elements = elements.filter((el) => !idsToRemove.has(el.id as string));
    await this.setPageElements(postId, elements, postType, site);

    return {
      post_id: postId,
      removed_element_id: elementId,
      removed_count: originalCount - elements.length,
      total_elements: elements.length,
      success: true,
    };
  }

  async updateElement(postId: number, elementId: string, settings: Record<string, unknown>, postType: string = 'pages', site?: string): Promise<Record<string, unknown>> {
    const current = await this.getPageElements(postId, postType, site);
    const elements = (current.elements || []) as Record<string, unknown>[];

    const element = elements.find((el) => el.id === elementId);
    if (!element) {
      throw new Error(`Element "${elementId}" not found on post ${postId}`);
    }

    element.settings = { ...(element.settings as Record<string, unknown>), ...settings };
    await this.setPageElements(postId, elements, postType, site);

    return {
      post_id: postId,
      updated_element_id: elementId,
      element,
      success: true,
    };
  }

  async findElement(postId: number, postType: string = 'pages', filters: { element_type?: string; text_search?: string; css_class?: string }, site?: string): Promise<Record<string, unknown>> {
    const current = await this.getPageElements(postId, postType, site);
    const elements = (current.elements || []) as Record<string, unknown>[];

    const elementMap = new Map<string, Record<string, unknown>>();
    for (const el of elements) {
      elementMap.set(el.id as string, el);
    }

    const getParentChain = (elId: string | number): string[] => {
      const chain: string[] = [];
      let currentId = elId;
      while (currentId && currentId !== 0) {
        const parent = elementMap.get(String(currentId));
        if (!parent) break;
        chain.unshift(`${parent.name}(${parent.id})`);
        currentId = parent.parent as string | number;
      }
      return chain;
    };

    let matches = elements;

    if (filters.element_type) {
      matches = matches.filter((el) => el.name === filters.element_type);
    }

    if (filters.text_search) {
      const search = filters.text_search.toLowerCase();
      matches = matches.filter((el) => {
        const settings = (el.settings || {}) as Record<string, unknown>;
        const text = String(settings.text || '').toLowerCase();
        const items = JSON.stringify(settings.items || []).toLowerCase();
        return text.includes(search) || items.includes(search);
      });
    }

    if (filters.css_class) {
      const searchClass = filters.css_class.toLowerCase();
      matches = matches.filter((el) => {
        const settings = (el.settings || {}) as Record<string, unknown>;
        const cssClass = String(settings._cssClasses || '').toLowerCase();
        const globalClasses = JSON.stringify(settings._cssGlobalClasses || []).toLowerCase();
        return cssClass.includes(searchClass) || globalClasses.includes(searchClass);
      });
    }

    const results = matches.map((el) => {
      const settings = (el.settings || {}) as Record<string, unknown>;
      return {
        id: el.id,
        name: el.name,
        parent: el.parent,
        parent_chain: getParentChain(el.parent as string | number),
        settings_summary: {
          text: settings.text,
          tag: settings.tag,
          _cssClasses: settings._cssClasses,
          _cssGlobalClasses: settings._cssGlobalClasses,
        },
        children_count: Array.isArray(el.children) ? el.children.length : 0,
      };
    });

    return {
      post_id: postId,
      matches: results,
      match_count: results.length,
      total_elements: elements.length,
    };
  }

  // ===== SNAPSHOTS =====

  async snapshotPage(postId: number, postType: string = 'pages', label?: string, site?: string): Promise<Record<string, unknown>> {
    const api = this.getApiClient(site);
    const current = await this.getPageElements(postId, postType, site);
    const timestamp = Date.now();
    const snapshotKey = `_bricks_snapshot_${timestamp}`;

    const endpoint = getPostTypeEndpoint(postType, postId);
    await api.post(endpoint, {
      meta: {
        [snapshotKey]: JSON.stringify({
          elements: current.elements,
          label: label || '',
          timestamp,
          element_count: (current.elements as unknown[]).length,
        }),
      },
    });

    return {
      post_id: postId,
      snapshot_key: snapshotKey,
      element_count: (current.elements as unknown[]).length,
      timestamp,
      label: label || '',
      success: true,
    };
  }

  async restoreSnapshot(postId: number, postType: string = 'pages', snapshotKey: string, site?: string): Promise<Record<string, unknown>> {
    const api = this.getApiClient(site);
    const endpoint = getPostTypeEndpoint(postType, postId);
    const response = await api.get(endpoint, { params: { context: 'edit' } });
    const meta = response.data.meta || {};
    const snapshotRaw = meta[snapshotKey];

    if (!snapshotRaw) {
      throw new Error(`Snapshot "${snapshotKey}" not found on post ${postId}`);
    }

    const snapshot = typeof snapshotRaw === 'string' ? JSON.parse(snapshotRaw) : snapshotRaw;
    const elements = snapshot.elements || [];

    await this.setPageElements(postId, elements, postType, site);

    return {
      post_id: postId,
      snapshot_key: snapshotKey,
      restored_element_count: elements.length,
      success: true,
    };
  }

  async listSnapshots(postId: number, postType: string = 'pages', site?: string): Promise<Record<string, unknown>> {
    const api = this.getApiClient(site);
    const endpoint = getPostTypeEndpoint(postType, postId);
    const response = await api.get(endpoint, { params: { context: 'edit' } });
    const meta = response.data.meta || {};

    const snapshots: Record<string, unknown>[] = [];
    for (const [key, value] of Object.entries(meta)) {
      if (key.startsWith('_bricks_snapshot_')) {
        try {
          const data = typeof value === 'string' ? JSON.parse(value) : value as Record<string, unknown>;
          snapshots.push({
            snapshot_key: key,
            label: (data as Record<string, unknown>).label || '',
            timestamp: (data as Record<string, unknown>).timestamp,
            element_count: (data as Record<string, unknown>).element_count || (Array.isArray((data as Record<string, unknown>).elements) ? ((data as Record<string, unknown>).elements as unknown[]).length : 0),
          });
        } catch { /* skip invalid snapshots */ }
      }
    }

    snapshots.sort((a, b) => ((b.timestamp as number) || 0) - ((a.timestamp as number) || 0));

    return {
      post_id: postId,
      snapshots,
      snapshot_count: snapshots.length,
    };
  }

  async deleteSnapshot(postId: number, snapshotKey: string, postType: string = 'pages', site?: string): Promise<Record<string, unknown>> {
    const api = this.getApiClient(site);
    const endpoint = getPostTypeEndpoint(postType, postId);
    const response = await api.get(endpoint, { params: { context: 'edit' } });
    const meta = response.data.meta || {};

    if (!meta[snapshotKey]) {
      throw new Error(`Snapshot "${snapshotKey}" not found on post ${postId}`);
    }

    await api.post(endpoint, {
      meta: { [snapshotKey]: '' },
    });

    return {
      post_id: postId,
      deleted_snapshot: snapshotKey,
      success: true,
    };
  }

  // ===== BULK UPDATE =====

  async bulkUpdateElements(postId: number, postType: string = 'pages', updates: { element_id: string; settings: Record<string, unknown> }[], site?: string): Promise<Record<string, unknown>> {
    const current = await this.getPageElements(postId, postType, site);
    const elements = (current.elements || []) as Record<string, unknown>[];

    let updatedCount = 0;
    let failedCount = 0;
    const details: Record<string, unknown>[] = [];
    const allWarnings: string[] = [];

    for (const update of updates) {
      const element = elements.find((el) => el.id === update.element_id);
      if (!element) {
        failedCount++;
        details.push({ element_id: update.element_id, success: false, error: 'Element not found' });
        continue;
      }

      element.settings = { ...(element.settings as Record<string, unknown>), ...update.settings };

      const validation = validateElement(element);
      if (!validation.valid) {
        allWarnings.push(...validation.warnings.map(w => `[${update.element_id}] ${w}`));
      }

      updatedCount++;
      details.push({ element_id: update.element_id, success: true });
    }

    await this.setPageElements(postId, elements, postType, site);

    const result: Record<string, unknown> = {
      post_id: postId,
      updated_count: updatedCount,
      failed_count: failedCount,
      details,
      success: true,
    };

    if (allWarnings.length > 0) {
      result.warnings = allWarnings;
    }

    return result;
  }

  // ===== MOVE ELEMENT =====

  async moveElement(postId: number, postType: string = 'pages', elementId: string, newParentId: string | number, position?: number, site?: string): Promise<Record<string, unknown>> {
    const current = await this.getPageElements(postId, postType, site);
    const elements = (current.elements || []) as Record<string, unknown>[];

    const element = elements.find((el) => el.id === elementId);
    if (!element) {
      throw new Error(`Element "${elementId}" not found on post ${postId}`);
    }

    const oldParentId = element.parent;

    if (oldParentId && oldParentId !== 0) {
      const oldParent = elements.find((el) => el.id === oldParentId);
      if (oldParent && oldParent.children) {
        oldParent.children = (oldParent.children as string[]).filter((cid: string) => cid !== elementId);
      }
    }

    if (newParentId && newParentId !== 0) {
      const newParent = elements.find((el) => el.id === newParentId);
      if (!newParent) {
        throw new Error(`New parent "${newParentId}" not found on post ${postId}`);
      }
      if (!newParent.children) newParent.children = [];

      if (position !== undefined && position >= 0 && position <= (newParent.children as string[]).length) {
        (newParent.children as string[]).splice(position, 0, elementId);
      } else {
        (newParent.children as string[]).push(elementId);
      }
    }

    element.parent = newParentId;
    await this.setPageElements(postId, elements, postType, site);

    return {
      post_id: postId,
      element_id: elementId,
      old_parent: oldParentId,
      new_parent: newParentId,
      position: position ?? 'end',
      success: true,
    };
  }

  // ===== DUPLICATE ELEMENT =====

  async duplicateElement(postId: number, postType: string = 'pages', elementId: string, newParentId?: string | number, site?: string): Promise<Record<string, unknown>> {
    const current = await this.getPageElements(postId, postType, site);
    const elements = (current.elements || []) as Record<string, unknown>[];

    const idsToClone = new Set<string>();
    const collectDescendants = (id: string) => {
      idsToClone.add(id);
      for (const el of elements) {
        if (el.parent === id) {
          collectDescendants(el.id as string);
        }
      }
    };
    collectDescendants(elementId);

    const sourceElements = elements.filter((el) => idsToClone.has(el.id as string));
    if (sourceElements.length === 0) {
      throw new Error(`Element "${elementId}" not found on post ${postId}`);
    }

    const idMap = new Map<string, string>();
    for (const el of sourceElements) {
      idMap.set(el.id as string, generateElementId());
    }

    const clonedElements = sourceElements.map((el) => {
      const newEl = JSON.parse(JSON.stringify(el)) as Record<string, unknown>;
      newEl.id = idMap.get(el.id as string)!;

      if (typeof newEl.parent === 'string' && idMap.has(newEl.parent)) {
        newEl.parent = idMap.get(newEl.parent)!;
      }

      if (newEl.children && Array.isArray(newEl.children)) {
        newEl.children = (newEl.children as string[]).map((cid: string) => idMap.get(cid) || cid);
      }

      return newEl;
    });

    const rootClone = clonedElements.find((el) => el.id === idMap.get(elementId));
    const targetParentId = newParentId !== undefined ? newParentId : sourceElements[0].parent;
    if (rootClone) {
      rootClone.parent = targetParentId;
    }

    if (targetParentId && targetParentId !== 0) {
      const parent = elements.find((el) => el.id === targetParentId);
      if (parent) {
        if (!parent.children) parent.children = [];
        (parent.children as string[]).push(idMap.get(elementId)!);
      }
    }

    elements.push(...clonedElements);
    await this.setPageElements(postId, elements, postType, site);

    return {
      post_id: postId,
      source_element_id: elementId,
      new_element_id: idMap.get(elementId)!,
      duplicated_count: clonedElements.length,
      success: true,
    };
  }

  // ===== ELEMENT TREE =====

  async getElementTree(postId: number, postType: string = 'pages', site?: string): Promise<Record<string, unknown>> {
    const current = await this.getPageElements(postId, postType, site);
    const elements = (current.elements || []) as Record<string, unknown>[];

    const elementMap = new Map<string, Record<string, unknown>>();
    for (const el of elements) {
      elementMap.set(el.id as string, { ...el, _children: [] });
    }

    const roots: Record<string, unknown>[] = [];
    for (const el of elements) {
      const node = elementMap.get(el.id as string)!;
      if (el.parent === 0 || el.parent === '0' || !el.parent) {
        roots.push(node);
      } else {
        const parent = elementMap.get(String(el.parent));
        if (parent) {
          (parent._children as Record<string, unknown>[]).push(node);
        } else {
          roots.push(node);
        }
      }
    }

    const formatNode = (node: Record<string, unknown>): Record<string, unknown> => ({
      id: node.id,
      name: node.name,
      settings_summary: {
        text: (node.settings as Record<string, unknown>)?.text,
        tag: (node.settings as Record<string, unknown>)?.tag,
      },
      children: (node._children as Record<string, unknown>[]).map(formatNode),
    });

    return {
      post_id: postId,
      title: current.title,
      tree: roots.map(formatNode),
      total_elements: elements.length,
    };
  }

  // ===== TEMPLATES =====

  async listTemplates(params: Record<string, unknown> = {}, site?: string): Promise<Record<string, unknown>> {
    const api = this.getApiClient(site);
    const queryParams: Record<string, unknown> = { per_page: params.per_page || 100, page: params.page || 1, context: 'edit' };

    if (params.search) {
      queryParams.search = params.search;
    }

    const response = await api.get('/wp/v2/bricks_template', { params: queryParams });

    const totalPages = parseInt(response.headers['x-wp-totalpages'] || '0', 10);

    let templates = (trimResponse(response.data) as Record<string, unknown>[]).map((t) => ({
      id: t.id,
      title: (t.title as Record<string, unknown>)?.rendered || (t.title as Record<string, unknown>)?.raw || '',
      status: t.status,
      type: t.template_type || (t.meta as Record<string, unknown>)?.template_type || 'content',
      modified: t.modified,
    }));

    if (params.template_type) {
      templates = templates.filter((t) => t.type === params.template_type);
    }

    return { data: templates, total: templates.length, total_pages: params.template_type ? 1 : totalPages };
  }

  async getTemplate(templateId: number, site?: string): Promise<Record<string, unknown>> {
    const api = this.getApiClient(site);
    const response = await api.get(`/wp/v2/bricks_template/${templateId}`, { params: { context: 'edit' } });
    const meta = response.data.meta || {};
    const bricksContent = meta._bricks_page_content_2;

    let elements: unknown[] = [];
    if (bricksContent) {
      elements = typeof bricksContent === 'string' ? JSON.parse(bricksContent) : bricksContent;
    }

    return {
      id: response.data.id,
      title: response.data.title?.rendered || response.data.title?.raw || '',
      status: response.data.status,
      type: response.data.template_type || meta.template_type || 'content',
      elements,
      element_count: elements.length,
    };
  }

  async createTemplate(data: { title: string; elements?: unknown[]; status?: string; template_type?: string }, site?: string): Promise<Record<string, unknown>> {
    const api = this.getApiClient(site);
    const payload: Record<string, unknown> = {
      title: data.title,
      status: data.status || 'publish',
    };

    const meta: Record<string, unknown> = {};
    if (data.elements) {
      meta._bricks_page_content_2 = JSON.stringify(data.elements);
    }
    if (data.template_type) {
      meta._bricks_template_type = data.template_type;
    }
    if (Object.keys(meta).length > 0) {
      payload.meta = meta;
    }

    const response = await api.post('/wp/v2/bricks_template', payload);

    return {
      id: response.data.id,
      title: response.data.title?.rendered || response.data.title?.raw || '',
      status: response.data.status,
      element_count: data.elements?.length || 0,
      success: true,
    };
  }

  async updateTemplate(templateId: number, data: { elements?: unknown[]; title?: string; status?: string }, site?: string): Promise<Record<string, unknown>> {
    const api = this.getApiClient(site);
    const payload: Record<string, unknown> = {};

    if (data.title) payload.title = data.title;
    if (data.status) payload.status = data.status;
    if (data.elements) {
      payload.meta = {
        _bricks_page_content_2: JSON.stringify(data.elements),
      };
    }

    const response = await api.post(`/wp/v2/bricks_template/${templateId}`, payload);

    return {
      id: response.data.id,
      title: response.data.title?.rendered || response.data.title?.raw || '',
      status: response.data.status,
      success: true,
    };
  }

  async deleteTemplate(templateId: number, site?: string): Promise<Record<string, unknown>> {
    const api = this.getApiClient(site);
    await api.delete(`/wp/v2/bricks_template/${templateId}`, { params: { force: true } });
    return { id: templateId, deleted: true, success: true };
  }

  // ===== PAGE MANAGEMENT =====

  async listPages(params: Record<string, unknown> = {}, site?: string): Promise<Record<string, unknown>> {
    const api = this.getApiClient(site);
    const queryParams: Record<string, unknown> = { per_page: params.per_page || 100, page: params.page || 1, context: 'edit' };

    if (params.search) {
      queryParams.search = params.search;
    }

    const response = await api.get('/wp/v2/pages', { params: queryParams });

    const totalPages = parseInt(response.headers['x-wp-totalpages'] || '0', 10);

    let pages = trimResponse(response.data) as Record<string, unknown>[];

    if (!params.include_all) {
      pages = pages.filter((p) => {
        const meta = (p.meta || {}) as Record<string, unknown>;
        return meta._bricks_page_content_2 && meta._bricks_page_content_2 !== '[]' && meta._bricks_page_content_2 !== '';
      });
    }

    const mappedPages = pages.map((p) => {
      const meta = (p.meta || {}) as Record<string, unknown>;
      const bricksContent = meta._bricks_page_content_2;
      let elementCount = 0;
      try {
        const els = typeof bricksContent === 'string' ? JSON.parse(bricksContent) : bricksContent;
        elementCount = Array.isArray(els) ? els.length : 0;
      } catch { /* ignore */ }

      return {
        id: p.id,
        title: (p.title as Record<string, unknown>)?.rendered || (p.title as Record<string, unknown>)?.raw || '',
        status: p.status,
        slug: p.slug,
        link: p.link,
        element_count: elementCount,
        modified: p.modified,
      };
    });

    return { data: mappedPages, total: mappedPages.length, total_pages: params.include_all ? totalPages : 1 };
  }

  async createPage(data: { title: string; elements?: unknown[]; status?: string; slug?: string; parent?: number }, site?: string): Promise<Record<string, unknown>> {
    const api = this.getApiClient(site);
    const payload: Record<string, unknown> = {
      title: data.title,
      status: data.status || 'draft',
    };

    if (data.slug) payload.slug = data.slug;
    if (data.parent) payload.parent = data.parent;

    if (data.elements) {
      payload.meta = {
        _bricks_page_content_2: JSON.stringify(data.elements),
      };
    }

    const response = await api.post('/wp/v2/pages', payload);

    return {
      id: response.data.id,
      title: response.data.title?.rendered || response.data.title?.raw || '',
      status: response.data.status,
      slug: response.data.slug,
      link: response.data.link,
      element_count: data.elements?.length || 0,
      success: true,
    };
  }

  async clonePage(sourcePostId: number, newTitle: string, postType: string = 'pages', site?: string): Promise<Record<string, unknown>> {
    const source = await this.getPageElements(sourcePostId, postType, site);
    const sourceElements = source.elements as Record<string, unknown>[];

    const idMap = new Map<string, string>();
    const clonedElements: Record<string, unknown>[] = sourceElements.map((el) => {
      const newId = generateElementId();
      idMap.set(el.id as string, newId);
      return { ...el, id: newId };
    });

    for (const el of clonedElements) {
      if (typeof el.parent === 'string' && idMap.has(el.parent)) {
        el.parent = idMap.get(el.parent)!;
      }
      if (el.children && Array.isArray(el.children)) {
        el.children = (el.children as string[]).map((cid: string) => idMap.get(cid) || cid);
      }
    }

    const api = this.getApiClient(site);
    const endpoint = getPostTypeEndpoint(postType);
    const payload: Record<string, unknown> = {
      title: newTitle,
      status: 'draft',
      meta: {
        _bricks_page_content_2: JSON.stringify(clonedElements),
      },
    };
    const response = await api.post(endpoint, payload);

    return {
      id: response.data.id,
      title: response.data.title?.rendered || response.data.title?.raw || '',
      status: response.data.status,
      post_type: postType,
      source_post_id: sourcePostId,
      cloned_elements: clonedElements.length,
      success: true,
    };
  }

  // ===== CSS / STYLES =====

  async setGlobalClasses(classes: unknown[], mode: 'replace' | 'merge' = 'merge', site?: string): Promise<Record<string, unknown>> {
    const api = this.getApiClient(site);

    let existing: Record<string, unknown>[] = [];
    if (mode === 'merge') {
      try {
        const current = await this.getGlobalClasses(site);
        existing = Array.isArray(current) ? current as Record<string, unknown>[] : [];
      } catch { /* start with empty if fetch fails */ }
    }

    const incoming = Array.isArray(classes) ? classes as Record<string, unknown>[] : [];
    const updated = [...existing];
    let added = 0;
    let overwritten = 0;

    for (const nc of incoming) {
      const idx = updated.findIndex((c) => c.id === nc.id);
      if (idx !== -1) {
        updated[idx] = nc;
        overwritten++;
      } else {
        updated.push(nc);
        added++;
      }
    }

    const payload = mode === 'replace' ? incoming : updated;

    try {
      const response = await api.post('/bricks/v1/set-global-classes', { classes: payload });
      return { success: true, added, overwritten, total: payload.length, ...response.data };
    } catch {
      try {
        await api.post('/wp/v2/settings', { bricks_global_classes: payload });
        return { success: true, added, overwritten, total: payload.length, method: 'wp-settings' };
      } catch (err: unknown) {
        throw new Error(`Failed to save global classes: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  }

  async getGlobalClasses(site?: string): Promise<unknown> {
    const api = this.getApiClient(site);
    try {
      const response = await api.get('/bricks/v1/get-global-classes');
      return response.data;
    } catch {
      try {
        const response = await api.get('/wp/v2/settings');
        if (response.data.bricks_global_classes) {
          return typeof response.data.bricks_global_classes === 'string'
            ? JSON.parse(response.data.bricks_global_classes)
            : response.data.bricks_global_classes;
        }
      } catch { /* ignore */ }

      return {
        error: 'Could not retrieve global classes. You may need a custom REST endpoint or the Bricks REST API enabled.',
        suggestion: 'Add a custom endpoint via a WordPress plugin that reads get_option("bricks_global_classes") and returns it as JSON.',
      };
    }
  }

  async getPageCss(postId: number, postType: string = 'pages', site?: string): Promise<Record<string, unknown>> {
    const api = this.getApiClient(site);
    const endpoint = getPostTypeEndpoint(postType, postId);
    const response = await api.get(endpoint, { params: { context: 'edit' } });
    const meta = response.data.meta || {};

    return {
      post_id: postId,
      css: meta._bricks_page_css_2 || '',
    };
  }

  async setPageCss(postId: number, css: string, postType: string = 'pages', site?: string): Promise<Record<string, unknown>> {
    const api = this.getApiClient(site);
    const endpoint = getPostTypeEndpoint(postType, postId);
    await api.post(endpoint, {
      meta: {
        _bricks_page_css_2: css,
      },
    });

    return {
      post_id: postId,
      success: true,
    };
  }

  // ===== SITE SETTINGS =====

  async getSettings(site?: string): Promise<unknown> {
    const api = this.getApiClient(site);
    try {
      const response = await api.get('/bricks/v1/get-settings');
      return response.data;
    } catch {
      try {
        const response = await api.get('/wp/v2/settings');
        if (response.data.bricks_global_settings) {
          return typeof response.data.bricks_global_settings === 'string'
            ? JSON.parse(response.data.bricks_global_settings)
            : response.data.bricks_global_settings;
        }
      } catch { /* ignore */ }

      return {
        error: 'Could not retrieve Bricks settings. You may need a custom REST endpoint or the Bricks REST API enabled.',
        suggestion: 'Add a custom endpoint via a WordPress plugin that reads get_option("bricks_global_settings") and returns it as JSON.',
      };
    }
  }
}
