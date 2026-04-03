export interface ElementTypeReference {
  name: string;
  description: string;
  defaultSettings: Record<string, unknown>;
  example: {
    id: string;
    name: string;
    parent: string | number;
    children: string[];
    settings: Record<string, unknown>;
  };
}

export const BRICKS_ELEMENT_TYPES: ElementTypeReference[] = [
  {
    name: 'section',
    description: 'Top-level section wrapper. Every page starts with sections.',
    defaultSettings: {
      tag: 'section',
      _padding: { top: '60px', bottom: '60px' },
    },
    example: {
      id: 'abc123',
      name: 'section',
      parent: 0,
      children: [],
      settings: { tag: 'section', _padding: { top: '60px', bottom: '60px' } },
    },
  },
  {
    name: 'container',
    description: 'Flex container for layout. Replaces the old "div" for flex layouts. Use _direction, _justifyContent, _alignItems.',
    defaultSettings: {
      _direction: 'column',
      _justifyContent: 'center',
      _alignItems: 'center',
      _gap: '20px',
    },
    example: {
      id: 'def456',
      name: 'container',
      parent: 'abc123',
      children: [],
      settings: { _direction: 'column', _justifyContent: 'center', _alignItems: 'center', _gap: '20px' },
    },
  },
  {
    name: 'block',
    description: 'Block-level container (display: block). Good for wrapping content.',
    defaultSettings: {},
    example: {
      id: 'ghi789',
      name: 'block',
      parent: 'abc123',
      children: [],
      settings: {},
    },
  },
  {
    name: 'div',
    description: 'Generic div element. Flexible container.',
    defaultSettings: {},
    example: {
      id: 'jkl012',
      name: 'div',
      parent: 'abc123',
      children: [],
      settings: {},
    },
  },
  {
    name: 'heading',
    description: 'Heading element (h1-h6). Set tag to h1/h2/h3/h4/h5/h6.',
    defaultSettings: {
      tag: 'h2',
      text: 'Heading Text',
    },
    example: {
      id: 'mno345',
      name: 'heading',
      parent: 'def456',
      children: [],
      settings: { tag: 'h2', text: 'Your Heading Here' },
    },
  },
  {
    name: 'text-basic',
    description: 'Basic text / paragraph element. Simple text content.',
    defaultSettings: {
      text: 'Your text here',
      tag: 'p',
    },
    example: {
      id: 'pqr678',
      name: 'text-basic',
      parent: 'def456',
      children: [],
      settings: { text: 'Your paragraph text here.', tag: 'p' },
    },
  },
  {
    name: 'text',
    description: 'Rich text editor element. Supports HTML content.',
    defaultSettings: {
      text: '<p>Rich text content</p>',
    },
    example: {
      id: 'stu901',
      name: 'text',
      parent: 'def456',
      children: [],
      settings: { text: '<p>Rich text with <strong>bold</strong> and <em>italic</em></p>' },
    },
  },
  {
    name: 'image',
    description: 'Image element. Set image URL or WordPress attachment ID.',
    defaultSettings: {
      image: { url: '', id: 0 },
      _objectFit: 'cover',
    },
    example: {
      id: 'vwx234',
      name: 'image',
      parent: 'def456',
      children: [],
      settings: { image: { url: 'https://example.com/image.jpg', id: 0 }, _objectFit: 'cover' },
    },
  },
  {
    name: 'button',
    description: 'Button / CTA element. Set text and link.',
    defaultSettings: {
      text: 'Click Me',
      link: { type: 'external', url: '#' },
      _backgroundColor: '#333333',
      _color: '#ffffff',
      _padding: { top: '12px', right: '24px', bottom: '12px', left: '24px' },
    },
    example: {
      id: 'yza567',
      name: 'button',
      parent: 'def456',
      children: [],
      settings: {
        text: 'Get Started',
        link: { type: 'external', url: '/contact' },
        _backgroundColor: '#2563eb',
        _color: '#ffffff',
      },
    },
  },
  {
    name: 'icon',
    description: 'Icon element. Uses icon libraries (FontAwesome, etc.).',
    defaultSettings: {
      icon: { library: 'fontawesome', icon: 'fas fa-star' },
      _fontSize: '24px',
    },
    example: {
      id: 'bcd890',
      name: 'icon',
      parent: 'def456',
      children: [],
      settings: { icon: { library: 'fontawesome', icon: 'fas fa-star' }, _fontSize: '24px' },
    },
  },
  {
    name: 'video',
    description: 'Video embed element. Supports YouTube, Vimeo, and self-hosted.',
    defaultSettings: {
      videoType: 'youtube',
      videoId: '',
    },
    example: {
      id: 'efg123',
      name: 'video',
      parent: 'def456',
      children: [],
      settings: { videoType: 'youtube', videoId: 'dQw4w9WgXcQ' },
    },
  },
  {
    name: 'code',
    description: 'Custom code element. Inject raw HTML/CSS/JS.',
    defaultSettings: {
      code: '<div>Custom HTML</div>',
    },
    example: {
      id: 'hij456',
      name: 'code',
      parent: 'def456',
      children: [],
      settings: { code: '<div class="custom">Custom HTML here</div>' },
    },
  },
  {
    name: 'list',
    description: 'List element (ul/ol). Set items array.',
    defaultSettings: {
      tag: 'ul',
      items: [{ text: 'Item 1' }, { text: 'Item 2' }, { text: 'Item 3' }],
    },
    example: {
      id: 'klm789',
      name: 'list',
      parent: 'def456',
      children: [],
      settings: { tag: 'ul', items: [{ text: 'Feature 1' }, { text: 'Feature 2' }] },
    },
  },
  {
    name: 'accordion',
    description: 'Accordion / FAQ element.',
    defaultSettings: {
      items: [
        { title: 'Question 1', content: 'Answer 1' },
        { title: 'Question 2', content: 'Answer 2' },
      ],
    },
    example: {
      id: 'nop012',
      name: 'accordion',
      parent: 'def456',
      children: [],
      settings: { items: [{ title: 'FAQ Question', content: 'FAQ Answer' }] },
    },
  },
  {
    name: 'tabs',
    description: 'Tabs component with multiple panels.',
    defaultSettings: {
      items: [
        { title: 'Tab 1', content: 'Tab 1 content' },
        { title: 'Tab 2', content: 'Tab 2 content' },
      ],
    },
    example: {
      id: 'qrs345',
      name: 'tabs',
      parent: 'def456',
      children: [],
      settings: { items: [{ title: 'Tab 1', content: 'Content 1' }] },
    },
  },
  {
    name: 'slider',
    description: 'Slider / carousel element.',
    defaultSettings: {
      items: [],
      autoplay: true,
      speed: 3000,
    },
    example: {
      id: 'tuv678',
      name: 'slider',
      parent: 'def456',
      children: [],
      settings: { autoplay: true, speed: 3000 },
    },
  },
  {
    name: 'nav-menu',
    description: 'Navigation menu element.',
    defaultSettings: {
      menu: 0,
    },
    example: {
      id: 'wxy901',
      name: 'nav-menu',
      parent: 'def456',
      children: [],
      settings: { menu: 0 },
    },
  },
  {
    name: 'form',
    description: 'Contact form element with fields.',
    defaultSettings: {
      fields: [],
      submitButtonText: 'Submit',
    },
    example: {
      id: 'zab234',
      name: 'form',
      parent: 'def456',
      children: [],
      settings: { submitButtonText: 'Send Message' },
    },
  },
  {
    name: 'post-content',
    description: 'Dynamic post content element (for single post/page templates).',
    defaultSettings: {},
    example: {
      id: 'cde567',
      name: 'post-content',
      parent: 'def456',
      children: [],
      settings: {},
    },
  },
  {
    name: 'posts',
    description: 'Post loop / grid. Displays posts with query parameters.',
    defaultSettings: {
      query: { post_type: 'post', posts_per_page: 6 },
    },
    example: {
      id: 'fgh890',
      name: 'posts',
      parent: 'def456',
      children: [],
      settings: { query: { post_type: 'post', posts_per_page: 6 } },
    },
  },
  {
    name: 'map',
    description: 'Google Maps embed element.',
    defaultSettings: {
      address: '',
      zoom: 14,
    },
    example: {
      id: 'ijk123',
      name: 'map',
      parent: 'def456',
      children: [],
      settings: { address: '1600 Amphitheatre Parkway, Mountain View, CA', zoom: 14 },
    },
  },
  {
    name: 'pricing-tables',
    description: 'Pricing tables element.',
    defaultSettings: {
      items: [],
    },
    example: {
      id: 'lmn456',
      name: 'pricing-tables',
      parent: 'def456',
      children: [],
      settings: { items: [] },
    },
  },
];
