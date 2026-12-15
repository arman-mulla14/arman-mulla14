import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const README_PATH = path.join(ROOT_DIR, 'README.md');
const PORT = Number(process.env.PORT || 4173);

function toThemedReadme(markdown, mode) {
  if (mode === 'auto') return markdown;
  const suffix = mode === 'dark' ? '-dark.svg' : '-light.svg';
  return markdown
    .replace(/<source[^>]*>\s*/g, '')
    .replace(/src="profile\/cards\/([^"]+?)-(?:light|dark)\.svg"/g, `src="/profile/cards/$1${suffix}"`);
}

function buildHtml(readmeRaw) {
  const autoHtml = readmeRaw.replaceAll('profile/cards/', '/profile/cards/');
  const lightHtml = toThemedReadme(readmeRaw, 'light');
  const darkHtml = toThemedReadme(readmeRaw, 'dark');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>GitHub Profile Cards Preview</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
      background: #111317;
      color: #e6edf3;
    }
    .toolbar {
      position: sticky;
      top: 0;
      z-index: 20;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 20px;
      background: #161b22;
      border-bottom: 1px solid #30363d;
    }
    .toolbar h1 {
      margin: 0;
      font-size: 14px;
      font-weight: 600;
      letter-spacing: 0.02em;
    }
    .controls {
      display: flex;
      gap: 8px;
    }
    button {
      border: 1px solid #30363d;
      background: #21262d;
      color: #e6edf3;
      padding: 6px 12px;
      border-radius: 6px;
      font-size: 13px;
      cursor: pointer;
    }
    button.active {
      background: #e1141a;
      border-color: #ff5a5e;
      color: #ffffff;
      font-weight: 600;
    }
    .grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 24px;
      padding: 24px;
      max-width: 1860px;
      margin: 0 auto;
    }
    .grid.single {
      grid-template-columns: minmax(0, 920px);
      justify-content: center;
    }
    .gh-frame {
      border-radius: 10px;
      overflow: hidden;
      border: 1px solid #30363d;
    }
    .gh-frame.light {
      background: #ffffff;
      color: #1f2328;
      border-color: #d1d9e0;
    }
    .gh-frame.dark {
      background: #0d1117;
      color: #e6edf3;
      border-color: #30363d;
    }
    .gh-header {
      padding: 10px 16px;
      font-size: 12px;
      font-weight: 600;
      border-bottom: 1px solid inherit;
      display: flex;
      justify-content: space-between;
    }
    .gh-frame.light .gh-header {
      background: #f6f8fa;
      border-bottom-color: #d1d9e0;
      color: #59636e;
    }
    .gh-frame.dark .gh-header {
      background: #161b22;
      border-bottom-color: #30363d;
      color: #9198a1;
    }
    .markdown-body {
      max-width: 896px;
      margin: 0 auto;
      padding: 24px 20px;
    }
    .markdown-body img {
      display: block;
      height: auto;
      max-width: 100%;
      margin-bottom: 12px;
    }
    .markdown-body table {
      width: 100%;
      border-collapse: separate;
      border-spacing: 10px 8px;
      margin: 0 0 8px 0;
    }
    .markdown-body td {
      padding: 0;
      vertical-align: top;
    }
    .markdown-body td img {
      margin-bottom: 0;
    }
    .hidden { display: none; }
    @media (max-width: 1200px) {
      .grid { grid-template-columns: 1fr; }
    }
  </style>
</head>
<body>
  <header class="toolbar">
    <h1>GitHub Profile README Preview (896px README column width)</h1>
    <div class="controls">
      <button type="button" data-view="split" class="active">Light + Dark Split</button>
      <button type="button" data-view="light">Light Only</button>
      <button type="button" data-view="dark">Dark Only</button>
      <button type="button" data-view="auto">Auto (&lt;picture&gt;)</button>
    </div>
  </header>

  <main id="stage" class="grid">
    <section id="panel-light" class="gh-frame light">
      <div class="gh-header"><span>GitHub Light Mode</span><span>README.md</span></div>
      <div class="markdown-body">${lightHtml}</div>
    </section>

    <section id="panel-dark" class="gh-frame dark">
      <div class="gh-header"><span>GitHub Dark Mode</span><span>README.md</span></div>
      <div class="markdown-body">${darkHtml}</div>
    </section>

    <section id="panel-auto" class="gh-frame dark hidden">
      <div class="gh-header"><span>Native &lt;picture&gt; prefers-color-scheme</span><span>README.md</span></div>
      <div class="markdown-body">${autoHtml}</div>
    </section>
  </main>

  <script>
    const stage = document.getElementById('stage');
    const lightPanel = document.getElementById('panel-light');
    const darkPanel = document.getElementById('panel-dark');
    const autoPanel = document.getElementById('panel-auto');
    const buttons = document.querySelectorAll('button[data-view]');

    function syncAutoFrame() {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      autoPanel.classList.toggle('dark', prefersDark);
      autoPanel.classList.toggle('light', !prefersDark);
    }
    syncAutoFrame();
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', syncAutoFrame);

    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        buttons.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const view = btn.dataset.view;
        lightPanel.classList.toggle('hidden', view === 'dark' || view === 'auto');
        darkPanel.classList.toggle('hidden', view === 'light' || view === 'auto');
        autoPanel.classList.toggle('hidden', view !== 'auto');
        stage.classList.toggle('single', view !== 'split');
      });
    });
  </script>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  try {
    const reqUrl = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
    if (reqUrl.pathname === '/' || reqUrl.pathname === '/index.html') {
      const readme = await fs.readFile(README_PATH, 'utf8');
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store'
      });
      res.end(buildHtml(readme));
      return;
    }

    if (reqUrl.pathname.startsWith('/profile/cards/') && reqUrl.pathname.endsWith('.svg')) {
      const safeName = path.basename(reqUrl.pathname);
      const filePath = path.join(ROOT_DIR, 'profile', 'cards', safeName);
      const svg = await fs.readFile(filePath, 'utf8');
      res.writeHead(200, {
        'Content-Type': 'image/svg+xml; charset=utf-8',
        'Cache-Control': 'no-store'
      });
      res.end(svg);
      return;
    }

    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(String(err));
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Preview server running at http://127.0.0.1:${PORT}`);
});
