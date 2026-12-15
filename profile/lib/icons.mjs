import * as simpleIcons from 'simple-icons';

const SIMPLE_ICON_ALIASES = {
  html: 'siHtml5',
  html5: 'siHtml5',
  css: 'siCss',
  css3: 'siCss',
  javascript: 'siJavascript',
  js: 'siJavascript',
  typescript: 'siTypescript',
  ts: 'siTypescript',
  angular: 'siAngular',
  react: 'siReact',
  nextjs: 'siNextdotjs',
  'next.js': 'siNextdotjs',
  vue: 'siVuedotjs',
  'vue.js': 'siVuedotjs',
  svelte: 'siSvelte',
  tailwindcss: 'siTailwindcss',
  tailwind: 'siTailwindcss',
  flutter: 'siFlutter',
  dart: 'siDart',
  dotnet: 'siDotnet',
  '.net': 'siDotnet',
  php: 'siPhp',
  laravel: 'siLaravel',
  python: 'siPython',
  fastapi: 'siFastapi',
  flask: 'siFlask',
  django: 'siDjango',
  nodejs: 'siNodedotjs',
  'node.js': 'siNodedotjs',
  node: 'siNodedotjs',
  express: 'siExpress',
  'express.js': 'siExpress',
  mysql: 'siMysql',
  postgresql: 'siPostgresql',
  postgres: 'siPostgresql',
  mongodb: 'siMongodb',
  redis: 'siRedis',
  sqlite: 'siSqlite',
  firebase: 'siFirebase',
  supabase: 'siSupabase',
  vercel: 'siVercel',
  render: 'siRender',
  docker: 'siDocker',
  git: 'siGit',
  github: 'siGithub',
  gitlab: 'siGitlab',
  postman: 'siPostman',
  jira: 'siJira',
  notion: 'siNotion',
  figma: 'siFigma',
  canva: 'siCanva',
  r: 'siR',
  numpy: 'siNumpy',
  pandas: 'siPandas',
  instagram: 'siInstagram',
  x: 'siX',
  twitter: 'siX',
  youtube: 'siYoutube',
  discord: 'siDiscord',
  gmail: 'siGmail',
  linux: 'siLinux',
  rust: 'siRust',
  go: 'siGo',
  golang: 'siGo',
  kotlin: 'siKotlin',
  swift: 'siSwift',
  graphql: 'siGraphql',
  vite: 'siVite',
  prisma: 'siPrisma'
};

// Crisp 24x24 line icons when simple-icons does not ship a brand icon.
const LINE_ICONS = {
  linkedin: [
    '<rect x="3" y="3" width="18" height="18" rx="3.5" fill="none" stroke="CURRENT" stroke-width="1.8"/>',
    '<line x1="8" y1="10.5" x2="8" y2="16.5" stroke="CURRENT" stroke-width="1.9" stroke-linecap="round"/>',
    '<circle cx="8" cy="7.5" r="1.1" fill="CURRENT"/>',
    '<path d="M12 16.5v-4.2a2.2 2.2 0 0 1 4.4 0v4.2" fill="none" stroke="CURRENT" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    '<line x1="12" y1="10.5" x2="12" y2="16.5" stroke="CURRENT" stroke-width="1.8" stroke-linecap="round"/>'
  ],
  email: [
    '<rect x="2.5" y="4.5" width="19" height="15" rx="2.5" fill="none" stroke="CURRENT" stroke-width="1.8"/>',
    '<path d="M3.5 6l8.5 6.8L20.5 6" fill="none" stroke="CURRENT" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
  ],
  mail: null, // alias to email
  globe: [
    '<circle cx="12" cy="12" r="9.2" fill="none" stroke="CURRENT" stroke-width="1.8"/>',
    '<ellipse cx="12" cy="12" rx="4.2" ry="9.2" fill="none" stroke="CURRENT" stroke-width="1.6"/>',
    '<line x1="3.2" y1="9" x2="20.8" y2="9" stroke="CURRENT" stroke-width="1.5"/>',
    '<line x1="3.2" y1="15" x2="20.8" y2="15" stroke="CURRENT" stroke-width="1.5"/>'
  ],
  portfolio: null,
  website: null,
  csharp: [
    '<path d="M12 2.5l8.2 4.7v9.6L12 21.5l-8.2-4.7V7.2L12 2.5z" fill="none" stroke="CURRENT" stroke-width="1.8" stroke-linejoin="round"/>',
    '<path d="M11 9.2a3.2 3.2 0 1 0 0 5.6" fill="none" stroke="CURRENT" stroke-width="1.8" stroke-linecap="round"/>',
    '<path d="M14.2 9.5v5m2.3-5v5m-3.4-3.4h4.5m-4.5 1.8h4.5" fill="none" stroke="CURRENT" stroke-width="1.4" stroke-linecap="round"/>'
  ],
  'c#': null,
  java: [
    '<path d="M6.5 11.5h9.5v4a4.5 4.5 0 0 1-4.5 4.5h-.5a4.5 4.5 0 0 1-4.5-4.5v-4z" fill="none" stroke="CURRENT" stroke-width="1.8" stroke-linejoin="round"/>',
    '<path d="M16 12.5h1.8a2 2 0 0 1 0 4H16" fill="none" stroke="CURRENT" stroke-width="1.8" stroke-linecap="round"/>',
    '<path d="M9.5 4.5c1 1.2-.8 2.2.2 3.5M13 4c1 1.3-.8 2.4.2 3.8" fill="none" stroke="CURRENT" stroke-width="1.6" stroke-linecap="round"/>',
    '<line x1="5.5" y1="21" x2="17" y2="21" stroke="CURRENT" stroke-width="1.8" stroke-linecap="round"/>'
  ],
  sqlserver: [
    '<ellipse cx="12" cy="6" rx="7.5" ry="2.8" fill="none" stroke="CURRENT" stroke-width="1.8"/>',
    '<path d="M4.5 6v12c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8V6" fill="none" stroke="CURRENT" stroke-width="1.8"/>',
    '<path d="M4.5 12c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8" fill="none" stroke="CURRENT" stroke-width="1.6"/>'
  ],
  'sql server': null,
  powerbi: [
    '<rect x="3" y="3" width="18" height="18" rx="3" fill="none" stroke="CURRENT" stroke-width="1.7"/>',
    '<line x1="8" y1="17" x2="8" y2="12.5" stroke="CURRENT" stroke-width="2.2" stroke-linecap="round"/>',
    '<line x1="12" y1="17" x2="12" y2="9.5" stroke="CURRENT" stroke-width="2.2" stroke-linecap="round"/>',
    '<line x1="16" y1="17" x2="16" y2="7" stroke="CURRENT" stroke-width="2.2" stroke-linecap="round"/>'
  ],
  default: [
    '<rect x="3" y="4" width="18" height="16" rx="3" fill="none" stroke="CURRENT" stroke-width="1.8"/>',
    '<path d="M9.5 9.5L7 12l2.5 2.5M14.5 9.5L17 12l-2.5 2.5M12.7 8.8l-1.4 6.4" fill="none" stroke="CURRENT" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>'
  ]
};

LINE_ICONS.mail = LINE_ICONS.email;
LINE_ICONS.portfolio = LINE_ICONS.globe;
LINE_ICONS.website = LINE_ICONS.globe;
LINE_ICONS['c#'] = LINE_ICONS.csharp;
LINE_ICONS['sql server'] = LINE_ICONS.sqlserver;

function lookupSimpleIcon(name) {
  const lower = String(name || '').trim().toLowerCase();
  if (SIMPLE_ICON_ALIASES[lower]) {
    const key = SIMPLE_ICON_ALIASES[lower];
    if (key in simpleIcons) return simpleIcons[key];
  }
  const normalized = lower.replace(/[^a-z0-9]/g, '');
  if (normalized) {
    const guess = 'si' + normalized.charAt(0).toUpperCase() + normalized.slice(1);
    if (guess in simpleIcons) return simpleIcons[guess];
  }
  return null;
}

/**
 * Returns inline SVG markup (scaled into target box) using simple-icons or line icon fallback.
 */
export function renderIconSvg(name, { x, y, size, color }) {
  const scale = (size / 24).toFixed(4);
  const si = lookupSimpleIcon(name);
  if (si) {
    return `<g transform="translate(${x}, ${y}) scale(${scale})"><path d="${si.path}" fill="${color}"/></g>`;
  }

  const lower = String(name || '').trim().toLowerCase();
  const compact = lower.replace(/\s+/g, '');
  const parts = LINE_ICONS[lower] || LINE_ICONS[compact] || LINE_ICONS.default;
  const rendered = parts.map((el) => el.replaceAll('CURRENT', color)).join('');
  return `<g transform="translate(${x}, ${y}) scale(${scale})">${rendered}</g>`;
}
