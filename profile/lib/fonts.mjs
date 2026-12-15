import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '../..');
const FONT_DIR = path.join(ROOT_DIR, 'node_modules', '@fontsource', 'jetbrains-mono', 'files');

let fontBuffersPromise = null;
const subsetCache = new Map();

async function loadFonts() {
  if (!fontBuffersPromise) {
    fontBuffersPromise = Promise.all([
      fs.readFile(path.join(FONT_DIR, 'jetbrains-mono-latin-400-normal.woff2')),
      fs.readFile(path.join(FONT_DIR, 'jetbrains-mono-latin-700-normal.woff2'))
    ]).then(([regular, bold]) => ({ regular, bold }));
  }
  return fontBuffersPromise;
}

function normalizeChars(text) {
  const chars = new Set([' ', '-', '.', ',', ':', '…']);
  for (const ch of String(text || '')) {
    chars.add(ch);
  }
  return Array.from(chars).sort().join('');
}

async function getSubsetBase64(weight, uniqueChars) {
  const key = `${weight}:${uniqueChars}`;
  if (subsetCache.has(key)) {
    return subsetCache.get(key);
  }
  const buffers = await loadFonts();
  const source = weight === 700 ? buffers.bold : buffers.regular;
  const subset = await subsetFont(source, uniqueChars, { targetFormat: 'woff2' });
  const b64 = Buffer.from(subset).toString('base64');
  subsetCache.set(key, b64);
  return b64;
}

/**
 * Builds embedded @font-face CSS containing only the characters used by the card.
 */
export async function buildSubsetFontCss({ regularText = '', boldText = '' }) {
  const rules = [];
  if (regularText) {
    const chars400 = normalizeChars(regularText);
    const b64 = await getSubsetBase64(400, chars400);
    rules.push(
      `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:400;src:url('data:font/woff2;base64,${b64}') format('woff2');}`
    );
  }
  if (boldText) {
    const chars700 = normalizeChars(boldText);
    const b64 = await getSubsetBase64(700, chars700);
    rules.push(
      `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:700;src:url('data:font/woff2;base64,${b64}') format('woff2');}`
    );
  }
  return rules.join('\n');
}
