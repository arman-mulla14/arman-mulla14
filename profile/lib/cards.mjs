import crypto from 'node:crypto';
import { LANGUAGE_COLORS, THEMES } from './theme.mjs';
import { buildSubsetFontCss } from './fonts.mjs';
import { renderPixelTextMatrix } from './pixel-font.mjs';
import { renderIconSvg } from './icons.mjs';

const FONT_STACK = `'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;

function esc(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function fmtPct(n) {
  return `${n.toFixed(1)}%`;
}

function fmtNum(n) {
  return Number(n || 0).toLocaleString('en-US');
}

function approxTextWidth(text, fontSize) {
  return Math.ceil(String(text || '').length * fontSize * 0.605);
}

function wrapText(text, maxChars, maxLines = 3) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        current = word;
      } else {
        lines.push(word.slice(0, maxChars - 1) + '…');
        current = '';
      }
      if (lines.length === maxLines) {
        if (current) {
          lines[maxLines - 1] = lines[maxLines - 1].slice(0, Math.max(1, maxChars - 1)) + '…';
        }
        return lines;
      }
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function truncateText(text, maxChars) {
  const s = String(text || '');
  if (s.length <= maxChars) return s;
  return s.slice(0, Math.max(1, maxChars - 1)) + '…';
}

function shortCommitHash(input) {
  return crypto.createHash('sha1').update(String(input)).digest('hex').slice(0, 7);
}

function seededLevel(seedStr, max = 3) {
  const digest = crypto.createHash('md5').update(seedStr).digest();
  return digest[0] % (max + 1);
}

function formatDateLabel(iso) {
  if (!iso) return '—';
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

function formatShortSpan(startIso, endIso) {
  if (!startIso || !endIso) return 'No active streak';
  const s = new Date(`${startIso}T00:00:00Z`);
  const e = new Date(`${endIso}T00:00:00Z`);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const sameYear = s.getUTCFullYear() === e.getUTCFullYear();
  if (sameYear) {
    return `${months[s.getUTCMonth()]} ${s.getUTCDate()} – ${months[e.getUTCMonth()]} ${e.getUTCDate()}, ${e.getUTCFullYear()}`;
  }
  return `${months[s.getUTCMonth()]} ${s.getUTCDate()}, ${s.getUTCFullYear()} – ${months[e.getUTCMonth()]} ${e.getUTCDate()}, ${e.getUTCFullYear()}`;
}

function buildPopWaveKeyframes({
  prefix = 'w',
  buckets = 20,
  startPct = 0,
  endPct = 22,
  popWidth = 4,
  holdEndPct = 88,
  clearEndPct = 95,
  scaleFrom = 0.25,
  overshoot = 1.12
}) {
  let css = '';
  const span = Math.max(0.5, endPct - startPct);
  for (let i = 0; i < buckets; i += 1) {
    const pStart = startPct + (i / Math.max(1, buckets - 1)) * span;
    const pMid = Math.min(holdEndPct - 2, pStart + popWidth * 0.65);
    const pDone = Math.min(holdEndPct - 0.5, pStart + popWidth);
    const pClearStart = holdEndPct + (i / Math.max(1, buckets - 1)) * 2.5;
    const pClearEnd = Math.min(98, clearEndPct + (i / Math.max(1, buckets - 1)) * 2.5);

    const startLine =
      pStart > 0.2
        ? `0%, ${pStart.toFixed(2)}% { opacity: 0; transform: scale(${scaleFrom}); }`
        : `0% { opacity: 0; transform: scale(${scaleFrom}); }`;

    css += `
@keyframes ${prefix}${i} {
  ${startLine}
  ${pMid.toFixed(2)}% { opacity: 1; transform: scale(${overshoot}); }
  ${pDone.toFixed(2)}%, ${pClearStart.toFixed(2)}% { opacity: 1; transform: scale(1); }
  ${pClearEnd.toFixed(2)}%, 100% { opacity: 0; transform: scale(${scaleFrom}); }
}`;
  }
  return css;
}

function buildSampleBadge(theme, rightX, y) {
  const label = 'Sample data';
  const fontSize = 11;
  const w = approxTextWidth(label, fontSize) + 28;
  const x = rightX - w;
  const textCenterX = x + 20 + (w - 24) / 2;
  return {
    text: label,
    svg: `<g class="pop-late">
      <rect x="${x}" y="${y}" width="${w}" height="24" rx="6" fill="${theme.pillBg}" stroke="${theme.border}" stroke-width="1"/>
      <rect x="${x + 8}" y="${y + 8}" width="8" height="8" rx="2" fill="${theme.accent}"/>
      <text x="${textCenterX}" y="${y + 15.5}" text-anchor="middle" font-family="${FONT_STACK}" font-size="${fontSize}" font-weight="700" fill="${theme.secondary}">${esc(label)}</text>
    </g>`
  };
}

async function wrapSvg({ width, height, label, theme, css, regularText, boldText, body }) {
  const fontCss = await buildSubsetFontCss({ regularText, boldText });
  const baseCss = `
${fontCss}
* { box-sizing: border-box; }
.sq { transform-box: fill-box; transform-origin: center; }
.pop-late { transform-box: fill-box; transform-origin: center; animation: fadeCard 12s ease infinite; }
@keyframes fadeCard {
  0%, 6% { opacity: 0; transform: translateY(4px); }
  14%, 88% { opacity: 1; transform: translateY(0); }
  94%, 100% { opacity: 0; transform: translateY(4px); }
}
${css}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation: none !important;
    transition: none !important;
  }
}
`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${esc(label)}">
  <style><![CDATA[
${baseCss}
  ]]></style>
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="16" fill="${theme.cardBg}" stroke="${theme.border}" stroke-width="1"/>
  ${body}
</svg>
`;
}

/* =========================================================================
 * 1. HEADER CARD (1280 x 420)
 * ========================================================================= */
export async function renderHeaderCard(mode, config, portrait) {
  const theme = THEMES[mode];
  const grid = mode === 'dark' ? portrait.darkGrid : portrait.lightGrid;
  const duration = 13;

  // Left 40x40 portrait mosaic
  const portraitX = 36;
  const portraitY = 30;
  const pPitch = 9;
  const pSize = 7.4;
  const pRx = 1.8;
  const portraitBuckets = 24;

  const portraitRects = [];
  for (let r = 0; r < portrait.size; r += 1) {
    for (let c = 0; c < portrait.size; c += 1) {
      const level = grid[r][c];
      const fill = theme.portraitShades[level];
      const x = (portraitX + c * pPitch).toFixed(1);
      const y = (portraitY + r * pPitch).toFixed(1);
      const wave = Math.min(portraitBuckets - 1, Math.floor(((r + c) / ((portrait.size - 1) * 2)) * portraitBuckets));
      const cls = level === 0 ? `sq pb${wave}` : `sq pf${wave}`;
      portraitRects.push(`<rect class="${cls}" x="${x}" y="${y}" width="${pSize}" height="${pSize}" rx="${pRx}" fill="${fill}"/>`);
    }
  }

  // Right 5x7 pixel font name on contribution grid
  const pixel = renderPixelTextMatrix(config.shortName || config.username);
  const gridCols = Math.max(39, pixel.cols + 8);
  const gridRows = 11;
  const areaLeft = 434;
  const areaWidth = 810;
  const pitch = Math.min(19.5, Math.floor((areaWidth / gridCols) * 10) / 10);
  const sqSize = Number((pitch - 3.4).toFixed(1));
  const sqRx = Number(Math.max(2, sqSize * 0.2).toFixed(1));
  const totalGridW = gridCols * pitch - 3.4;
  const startX = areaLeft + (areaWidth - totalGridW) / 2;
  const startY = 38 + Math.max(0, (208 - (gridRows * pitch - 3.4)) / 2);

  const colOffset = Math.floor((gridCols - pixel.cols) / 2);
  const rowOffset = Math.floor((gridRows - pixel.rows) / 2);

  const nameSquares = [];
  const bgSquares = [];

  for (let r = 0; r < gridRows; r += 1) {
    for (let c = 0; c < gridCols; c += 1) {
      const x = (startX + c * pitch).toFixed(1);
      const y = (startY + r * pitch).toFixed(1);
      const mr = r - rowOffset;
      const mc = c - colOffset;
      const isName = mr >= 0 && mr < pixel.rows && mc >= 0 && mc < pixel.cols && pixel.matrix[mr][mc];
      const randLv = seededLevel(`hdr:${c}:${r}`, 3);
      const randColor = theme.squares[randLv];

      if (isName) {
        // Group name pixels by column so name lights up & sweeps left-to-right!
        nameSquares.push(
          `<rect class="sq nc${mc}" x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="${sqRx}" fill="${theme.accentStrong}"/>`
        );
      } else {
        const bgBucket = c % 12;
        bgSquares.push(
          `<rect class="sq nb${bgBucket} rl${randLv}" x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="${sqRx}" fill="${theme.squares[0]}" opacity="0.72"/>`
        );
      }
    }
  }

  // Generate CSS for portrait waves + name column animations + background contribution fade
  let css = buildPopWaveKeyframes({
    prefix: 'pf',
    buckets: portraitBuckets,
    startPct: 0,
    endPct: 17,
    popWidth: 3.5,
    holdEndPct: 88,
    clearEndPct: 95,
    scaleFrom: 0.25,
    overshoot: 1.15
  });
  css += buildPopWaveKeyframes({
    prefix: 'pb',
    buckets: portraitBuckets,
    startPct: 0,
    endPct: 14,
    popWidth: 3,
    holdEndPct: 88,
    clearEndPct: 95,
    scaleFrom: 0.4,
    overshoot: 1.03
  });

  for (let i = 0; i < portraitBuckets; i += 1) {
    css += `.pf${i} { animation: pf${i} ${duration}s ease infinite; }\n`;
    css += `.pb${i} { animation: pb${i} ${duration}s ease infinite; }\n`;
  }

  // Background cells: appear as random contribution graph (0..10%), then settle softly so name pops (14..24%), hold, clear.
  for (let b = 0; b < 12; b += 1) {
    const pIn = (b / 12) * 5;
    for (let lv = 0; lv <= 3; lv += 1) {
      const randColor = theme.squares[lv];
      const restColor = theme.squares[0];
      css += `
@keyframes bg_${b}_${lv} {
  0% { opacity: 0; transform: scale(0.35); fill: ${randColor}; }
  ${(pIn + 3).toFixed(2)}%, 10% { opacity: 0.92; transform: scale(1); fill: ${randColor}; }
  22%, 88% { opacity: 0.65; transform: scale(1); fill: ${restColor}; }
  94%, 100% { opacity: 0; transform: scale(0.35); fill: ${randColor}; }
}
.nb${b}.rl${lv} { animation: bg_${b}_${lv} ${duration}s ease infinite; }`;
    }
  }

  // Name columns: start as random contribution graph -> light up left-to-right -> soft light sweep -> hold -> clear.
  const totalNameCols = Math.max(1, pixel.cols);
  for (let mc = 0; mc < totalNameCols; mc += 1) {
    const frac = totalNameCols > 1 ? mc / (totalNameCols - 1) : 0;
    const lightAt = 9 + frac * 13; // 9%..22%
    const sweepAt = 24 + frac * 12; // 24%..36%
    const randLv = seededLevel(`namecol:${mc}`, 2) + 1; // level 1..3 initially
    const randColor = theme.squares[randLv];
    const litColor = theme.accentStrong;

    css += `
@keyframes nck_${mc} {
  0% { opacity: 0; transform: scale(0.35); fill: ${randColor}; }
  4%, ${lightAt.toFixed(2)}% { opacity: 0.9; transform: scale(1); fill: ${randColor}; }
  ${(lightAt + 2.8).toFixed(2)}% { opacity: 1; transform: scale(1.12); fill: ${litColor}; }
  ${(lightAt + 4.5).toFixed(2)}%, ${sweepAt.toFixed(2)}% { opacity: 1; transform: scale(1); fill: ${litColor}; }
  ${(sweepAt + 2.2).toFixed(2)}% { opacity: 1; transform: scale(1.08); fill: ${theme.sheen}; }
  ${(sweepAt + 5.0).toFixed(2)}%, 88% { opacity: 1; transform: scale(1); fill: ${litColor}; }
  94%, 100% { opacity: 0; transform: scale(0.35); fill: ${randColor}; }
}
.nc${mc} { animation: nck_${mc} ${duration}s ease infinite; }`;
  }

  css += `
@keyframes hdrMeta {
  0%, 10% { opacity: 0; transform: translateY(6px); }
  20%, 88% { opacity: 1; transform: translateY(0); }
  94%, 100% { opacity: 0; transform: translateY(6px); }
}
.hdr-meta { animation: hdrMeta ${duration}s ease infinite; }
`;

  const roleLines = wrapText(config.role || 'Full-Stack Web Developer', 54, 2);
  const roleStartY = roleLines.length > 1 ? 286 : 300;
  const roleTextSvg = roleLines
    .map(
      (line, i) =>
        `<text x="438" y="${roleStartY + i * 28}" font-family="${FONT_STACK}" font-size="20" font-weight="700" fill="${theme.text}">${esc(line)}</text>`
    )
    .join('\n');

  const locationText = config.location || 'India';
  const handleText = `@${config.username}`;
  const locY = roleStartY + roleLines.length * 28 + 22;

  // Mini square location pin icon (5x6 pixel pin)
  const pinX = 438;
  const pinY = locY - 13;
  const pinCells = [
    [1, 0], [2, 0], [3, 0],
    [0, 1], [4, 1],
    [0, 2], [2, 2], [4, 2],
    [1, 3], [3, 3],
    [2, 4]
  ];
  const pinSvg = pinCells
    .map(([px, py]) => `<rect x="${pinX + px * 3}" y="${pinY + py * 3}" width="2.6" height="2.6" rx="0.6" fill="${theme.accent}"/>`)
    .join('');

  const handleW = approxTextWidth(handleText, 13) + 24;
  const handleX = 1244 - handleW;

  const body = `
  <g>${portraitRects.join('')}</g>
  <g>${bgSquares.join('')}${nameSquares.join('')}</g>
  <line x1="438" y1="260" x2="1244" y2="260" stroke="${theme.border}" stroke-width="1"/>
  <g class="hdr-meta">
    ${roleTextSvg}
    ${pinSvg}
    <text x="${pinX + 24}" y="${locY}" font-family="${FONT_STACK}" font-size="14" font-weight="400" fill="${theme.secondary}">${esc(locationText)}</text>
    <rect x="${handleX}" y="${locY - 19}" width="${handleW}" height="28" rx="6" fill="${theme.pillBg}" stroke="${theme.border}" stroke-width="1"/>
    <text x="${handleX + handleW / 2}" y="${locY - 1}" text-anchor="middle" font-family="${FONT_STACK}" font-size="13" font-weight="700" fill="${theme.accentStrong}">${esc(handleText)}</text>
  </g>
`;

  return wrapSvg({
    width: 1280,
    height: 420,
    label: `Profile header for ${config.fullName || config.username}`,
    theme,
    css,
    regularText: `${locationText}`,
    boldText: `${roleLines.join(' ')} ${handleText}`,
    body
  });
}

/* =========================================================================
 * 2. ABOUT CARD — git log --graph (1280 x 320)
 * ========================================================================= */
export async function renderAboutCard(mode, config) {
  const theme = THEMES[mode];
  const duration = 12;
  const commits = (config.about || []).slice(0, 4);
  const rowGap = 54;
  const firstY = 104;
  const height = Math.max(260, firstY + Math.max(1, commits.length - 1) * rowGap + 56);
  const lineX = 56;
  const lastY = firstY + Math.max(0, commits.length - 1) * rowGap;
  const lineLen = Math.max(10, lastY - firstY);

  let css = `
@keyframes gitBranchDraw {
  0%, 2% { stroke-dashoffset: ${lineLen}; }
  22%, 88% { stroke-dashoffset: 0; }
  94%, 100% { stroke-dashoffset: ${lineLen}; }
}
.git-line {
  stroke-dasharray: ${lineLen};
  stroke-dashoffset: 0;
  animation: gitBranchDraw ${duration}s ease-out infinite;
}
@keyframes gitForkDraw {
  0%, 8% { stroke-dashoffset: 120; opacity: 0; }
  20%, 88% { stroke-dashoffset: 0; opacity: 1; }
  94%, 100% { stroke-dashoffset: 120; opacity: 0; }
}
.git-fork {
  stroke-dasharray: 120;
  stroke-dashoffset: 0;
  animation: gitForkDraw ${duration}s ease-out infinite;
}
`;

  const headerCmd = '$ git log --graph --oneline --decorate';
  const rowsSvg = [];
  const allRegular = [headerCmd];
  const allBold = ['ABOUT', '(HEAD -> main)'];

  commits.forEach((item, idx) => {
    const cy = firstY + idx * rowGap;
    const hash = shortCommitHash(`${item.message}|${item.date}|${idx}`);
    const dateStr = String(item.date || '');
    const isHead = idx === 0;
    const headTag = '(HEAD -> main)';
    const msgMaxChars = isHead ? 54 : 70;
    const msg = truncateText(item.message, msgMaxChars);

    allRegular.push(msg, dateStr);
    allBold.push(hash);

    const appearAt = 2 + idx * 5;
    css += `
@keyframes commitRow_${idx} {
  0%, ${appearAt}% { opacity: 0; transform: translateX(-8px); }
  ${appearAt + 5}%, 88% { opacity: 1; transform: translateX(0); }
  94%, 100% { opacity: 0; transform: translateX(-8px); }
}
.crow-${idx} { animation: commitRow_${idx} ${duration}s ease infinite; }
@keyframes commitNode_${idx} {
  0%, ${Math.max(0, appearAt - 1)}% { opacity: 0; transform: scale(0.2); }
  ${appearAt + 3}%, 88% { opacity: 1; transform: scale(1); }
  94%, 100% { opacity: 0; transform: scale(0.2); }
}
.cnode-${idx} { animation: commitNode_${idx} ${duration}s ease infinite; }
`;

    const nodeColor = isHead ? theme.accentStrong : theme.squares[Math.max(1, 4 - idx)];
    const isBranched = idx === 1 && commits.length >= 3;
    const nx = isBranched ? lineX + 26 : lineX;
    const hashX = lineX + 54;
    const hashW = approxTextWidth(hash, 14);
    let cursorX = hashX + hashW + 14;

    let headSvg = '';
    if (isHead) {
      const tagW = approxTextWidth(headTag, 13) + 20;
      headSvg = `
        <rect x="${cursorX}" y="${cy - 17}" width="${tagW}" height="24" rx="5" fill="${theme.pillBg}" stroke="${theme.accent}" stroke-width="1"/>
        <text x="${cursorX + tagW / 2}" y="${cy - 1}" text-anchor="middle" font-family="${FONT_STACK}" font-size="13" font-weight="700" fill="${theme.accentStrong}">${esc(headTag)}</text>
      `;
      cursorX += tagW + 14;
    }

    const haloSvg = isHead
      ? `<rect class="sq cnode-${idx}" x="${nx - 9}" y="${cy - 13}" width="18" height="18" rx="4" fill="none" stroke="${theme.accent}" stroke-width="1.5" opacity="0.45"/>`
      : '';

    rowsSvg.push(`
      <g class="crow-${idx}">
        <text x="${hashX}" y="${cy}" font-family="${FONT_STACK}" font-size="14" font-weight="700" fill="${theme.accentStrong}">${esc(hash)}</text>
        ${headSvg}
        <text x="${cursorX}" y="${cy}" font-family="${FONT_STACK}" font-size="15" font-weight="400" fill="${theme.text}">${esc(msg)}</text>
        <text x="1242" y="${cy}" text-anchor="end" font-family="${FONT_STACK}" font-size="13" font-weight="400" fill="${theme.secondary}">${esc(dateStr)}</text>
      </g>
      ${haloSvg}
      <rect class="sq cnode-${idx}" x="${nx - 6}" y="${cy - 10}" width="12" height="12" rx="3" fill="${nodeColor}" stroke="${theme.cardBg}" stroke-width="2"/>
    `);
  });

  const forkPath =
    commits.length >= 3
      ? `<path class="git-fork" d="M ${lineX} ${firstY + 8} C ${lineX} ${firstY + 26}, ${lineX + 26} ${firstY + 24}, ${lineX + 26} ${firstY + rowGap} C ${lineX + 26} ${firstY + rowGap + 26}, ${lineX} ${firstY + rowGap + 26}, ${lineX} ${firstY + rowGap * 2 - 8}" fill="none" stroke="${theme.squares[2]}" stroke-width="2.5" stroke-linecap="round"/>`
      : '';

  const body = `
  <g>
    <rect x="36" y="24" width="12" height="12" rx="3" fill="${theme.accent}"/>
    <text x="58" y="35" font-family="${FONT_STACK}" font-size="14" font-weight="700" fill="${theme.text}">ABOUT</text>
    <text x="124" y="35" font-family="${FONT_STACK}" font-size="13" font-weight="400" fill="${theme.secondary}">${esc(headerCmd)}</text>
    <rect x="1194" y="24" width="10" height="10" rx="2" fill="${theme.squares[1]}"/>
    <rect x="1210" y="24" width="10" height="10" rx="2" fill="${theme.squares[2]}"/>
    <rect x="1226" y="24" width="10" height="10" rx="2" fill="${theme.squares[3]}"/>
    <line x1="36" y1="54" x2="1244" y2="54" stroke="${theme.border}" stroke-width="1"/>
  </g>
  <line class="git-line" x1="${lineX}" y1="${firstY - 4}" x2="${lineX}" y2="${lastY - 4}" stroke="${theme.squares[3]}" stroke-width="2.8" stroke-linecap="round"/>
  ${forkPath}
  ${rowsSvg.join('\n')}
`;

  return wrapSvg({
    width: 1280,
    height,
    label: 'About developer journey git log graph',
    theme,
    css,
    regularText: allRegular.join(' '),
    boldText: allBold.join(' '),
    body
  });
}

/* =========================================================================
 * 3. STACK CARD — 8 square tiles per row, flipping in (1280 x 380)
 * ========================================================================= */
export async function renderStackCard(mode, config) {
  const theme = THEMES[mode];
  const duration = 12;
  const tools = (config.stack || []).slice(0, 16);
  const cols = 8;
  const rows = Math.max(1, Math.ceil(tools.length / cols));
  const tileSize = 136;
  const gap = 16;
  const startX = 40;
  const startY = 74;
  const height = startY + rows * tileSize + (rows - 1) * gap + 32;

  let css = '';
  const tilesSvg = [];
  const countLabel = `${tools.length} tools`;
  const allBold = ['TECH STACK', ...tools];
  const allRegular = [countLabel];

  tools.forEach((tool, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const tx = startX + col * (tileSize + gap);
    const ty = startY + row * (tileSize + gap);

    const flipStart = 1 + idx * 1.4;
    const flipMid = flipStart + 2.5;
    const flipDone = flipStart + 4.5;
    const clearStart = 88 + (idx / Math.max(1, tools.length)) * 2.5;
    const clearEnd = clearStart + 3.5;

    css += `
@keyframes tileFlip_${idx} {
  0%, ${flipStart.toFixed(2)}% { opacity: 0; transform: scaleX(0.06) scaleY(0.9); }
  ${flipMid.toFixed(2)}% { opacity: 1; transform: scaleX(1.07) scaleY(1.02); }
  ${flipDone.toFixed(2)}%, ${clearStart.toFixed(2)}% { opacity: 1; transform: scaleX(1) scaleY(1); }
  ${clearEnd.toFixed(2)}%, 100% { opacity: 0; transform: scaleX(0.06) scaleY(0.9); }
}
.stile-${idx} { transform-box: fill-box; transform-origin: center; animation: tileFlip_${idx} ${duration}s ease infinite; }
`;

    const iconColor = idx % 3 === 0 ? theme.accentStrong : theme.text;
    const iconMarkup = renderIconSvg(tool, {
      x: tx + (tileSize - 42) / 2,
      y: ty + 26,
      size: 42,
      color: iconColor
    });
    const label = truncateText(tool, 12);

    tilesSvg.push(`
      <g class="stile-${idx}">
        <rect x="${tx}" y="${ty}" width="${tileSize}" height="${tileSize}" rx="12" fill="${theme.tileBg}" stroke="${theme.border}" stroke-width="1"/>
        <rect x="${tx + 10}" y="${ty + 10}" width="6" height="6" rx="1.5" fill="${theme.squares[1 + (idx % 4)]}"/>
        ${iconMarkup}
        <text x="${tx + tileSize / 2}" y="${ty + 106}" text-anchor="middle" font-family="${FONT_STACK}" font-size="13" font-weight="700" fill="${theme.text}">${esc(label)}</text>
      </g>
    `);
  });

  const body = `
  <g>
    <rect x="40" y="24" width="12" height="12" rx="3" fill="${theme.accent}"/>
    <text x="62" y="35" font-family="${FONT_STACK}" font-size="14" font-weight="700" fill="${theme.text}">TECH STACK</text>
    <text x="1240" y="35" text-anchor="end" font-family="${FONT_STACK}" font-size="13" font-weight="400" fill="${theme.secondary}">${esc(countLabel)}</text>
    <line x1="40" y1="54" x2="1240" y2="54" stroke="${theme.border}" stroke-width="1"/>
  </g>
  ${tilesSvg.join('\n')}
`;

  return wrapSvg({
    width: 1280,
    height,
    label: 'Technology stack square tiles',
    theme,
    css,
    regularText: allRegular.join(' '),
    boldText: allBold.join(' '),
    body
  });
}

/* =========================================================================
 * 4. STATS CARD — Half width (630 x 360), log-scale stacked blocks
 * ========================================================================= */
export async function renderStatsCard(mode, config, data) {
  const theme = THEMES[mode];
  const duration = 12;
  const maxBlocks = 11;
  const metrics = [
    { key: 'COMMITS', value: data.stats.commits },
    { key: 'PRS', value: data.stats.prs },
    { key: 'ISSUES', value: data.stats.issues },
    { key: 'STARS', value: data.stats.stars },
    { key: 'REPOS', value: data.stats.repos }
  ];

  const colSpacing = 112;
  const firstColX = 48;
  const blockW = 68;
  const blockH = 14;
  const blockGap = 4;
  const baseY = 296;

  let css = '';
  const towersSvg = [];
  const boldWords = ['GITHUB STATS'];
  const regularWords = [];

  if (data.isSample) {
    boldWords.push('Sample data');
  } else {
    regularWords.push(`@${config.username}`);
  }

  metrics.forEach((metric, mIdx) => {
    const colX = firstColX + mIdx * colSpacing;
    const count = metric.value > 0 ? Math.min(maxBlocks, Math.max(1, Math.round(Math.log10(metric.value + 1) * 3.2))) : 0;
    const valueText = fmtNum(metric.value);
    boldWords.push(valueText, metric.key);

    // Guide empty blocks
    for (let b = 0; b < maxBlocks; b += 1) {
      const by = baseY - (b + 1) * (blockH + blockGap);
      towersSvg.push(
        `<rect x="${colX}" y="${by}" width="${blockW}" height="${blockH}" rx="3" fill="${theme.squares[0]}" opacity="0.5"/>`
      );
    }

    // Active dropping blocks
    for (let b = 0; b < count; b += 1) {
      const by = baseY - (b + 1) * (blockH + blockGap);
      const shadeIdx = Math.min(4, 1 + Math.floor((b / Math.max(1, maxBlocks - 1)) * 3.99));
      const fill = theme.squares[shadeIdx];
      const dropStart = 1 + mIdx * 2.2 + b * 1.1;
      const dropEnd = dropStart + 4;
      const clearAt = 88 + mIdx * 0.6;

      css += `
@keyframes blk_${mIdx}_${b} {
  0%, ${dropStart.toFixed(2)}% { opacity: 0; transform: translateY(-28px) scale(0.85); }
  ${(dropStart + 2.5).toFixed(2)}% { opacity: 1; transform: translateY(2px) scale(1.03); }
  ${dropEnd.toFixed(2)}%, ${clearAt.toFixed(2)}% { opacity: 1; transform: translateY(0) scale(1); }
  ${(clearAt + 4).toFixed(2)}%, 100% { opacity: 0; transform: translateY(-10px) scale(0.85); }
}
.blk-${mIdx}-${b} { transform-box: fill-box; transform-origin: center; animation: blk_${mIdx}_${b} ${duration}s ease infinite; }
`;
      towersSvg.push(
        `<rect class="blk-${mIdx}-${b}" x="${colX}" y="${by}" width="${blockW}" height="${blockH}" rx="3" fill="${fill}"/>`
      );
    }

    // Number on top of the tower
    const topY = baseY - count * (blockH + blockGap) - 10;
    const numAppear = 4 + mIdx * 2.2 + count * 1.1;
    css += `
@keyframes num_${mIdx} {
  0%, ${numAppear.toFixed(2)}% { opacity: 0; transform: translateY(6px); }
  ${(numAppear + 4).toFixed(2)}%, 88% { opacity: 1; transform: translateY(0); }
  93%, 100% { opacity: 0; transform: translateY(6px); }
}
.tnum-${mIdx} { animation: num_${mIdx} ${duration}s ease infinite; }
`;
    towersSvg.push(`
      <text class="tnum-${mIdx}" x="${colX + blockW / 2}" y="${topY}" text-anchor="middle" font-family="${FONT_STACK}" font-size="16" font-weight="700" fill="${theme.text}">${esc(valueText)}</text>
      <text x="${colX + blockW / 2}" y="324" text-anchor="middle" font-family="${FONT_STACK}" font-size="12" font-weight="700" fill="${theme.secondary}">${esc(metric.key)}</text>
    `);
  });

  const badge = data.isSample
    ? buildSampleBadge(theme, 594, 22)
    : {
        svg: `<text x="594" y="38" text-anchor="end" font-family="${FONT_STACK}" font-size="12" font-weight="400" fill="${theme.secondary}">${esc(`@${config.username}`)}</text>`,
        text: ''
      };

  const body = `
  <g>
    <rect x="34" y="27" width="12" height="12" rx="3" fill="${theme.accent}"/>
    <text x="56" y="38" font-family="${FONT_STACK}" font-size="14" font-weight="700" fill="${theme.text}">GITHUB STATS</text>
    ${badge.svg}
    <line x1="34" y1="56" x2="596" y2="56" stroke="${theme.border}" stroke-width="1"/>
  </g>
  ${towersSvg.join('\n')}
`;

  return wrapSvg({
    width: 630,
    height: 360,
    label: 'GitHub activity statistics towers',
    theme,
    css,
    regularText: regularWords.join(' '),
    boldText: boldWords.join(' '),
    body
  });
}

/* =========================================================================
 * 5. LANGUAGES CARD — Half width (630 x 360), 10x10 waffle grid
 * ========================================================================= */
function allocateLanguageSquares(languages) {
  const valid = (languages || []).filter((l) => l.size > 0);
  if (!valid.length) {
    return [{ name: 'No code', pct: 100, squares: 100 }];
  }

  const totalSize = valid.reduce((sum, l) => sum + l.size, 0);
  const top = valid.slice(0, 4);
  const restSize = valid.slice(4).reduce((sum, l) => sum + l.size, 0);
  const buckets = top.map((l) => ({
    name: l.name,
    rawPct: (l.size / totalSize) * 100
  }));
  if (restSize > 0) {
    buckets.push({ name: 'Other', rawPct: (restSize / totalSize) * 100 });
  }

  // Hamilton largest-remainder apportionment so grid squares sum to exactly 100.
  const floored = buckets.map((b) => ({
    name: b.name,
    pct: b.rawPct,
    squares: Math.floor(b.rawPct),
    rem: b.rawPct - Math.floor(b.rawPct)
  }));
  let missing = 100 - floored.reduce((s, b) => s + b.squares, 0);
  const order = [...floored].sort((a, b) => b.rem - a.rem);
  for (let i = 0; i < order.length && missing > 0; i += 1) {
    order[i].squares += 1;
    missing -= 1;
  }

  return floored.filter((b) => b.squares > 0);
}

export async function renderLanguagesCard(mode, config, data) {
  const theme = THEMES[mode];
  const duration = 12;
  const allocated = allocateLanguageSquares(data.languages);

  const cellShades = [];
  allocated.forEach((entry, idx) => {
    const color = theme.langShades[idx % theme.langShades.length];
    for (let s = 0; s < entry.squares; s += 1) {
      cellShades.push(color);
    }
  });
  while (cellShades.length < 100) {
    cellShades.push(theme.squares[0]);
  }

  const gridX = 34;
  const gridY = 82;
  const pitch = 24;
  const sqSize = 20;
  const sqRx = 4;
  const waveBuckets = 25;

  let css = buildPopWaveKeyframes({
    prefix: 'lg',
    buckets: waveBuckets,
    startPct: 1,
    endPct: 26,
    popWidth: 3.2,
    holdEndPct: 88,
    clearEndPct: 95,
    scaleFrom: 0.25,
    overshoot: 1.14
  });
  for (let i = 0; i < waveBuckets; i += 1) {
    css += `.lg${i} { animation: lg${i} ${duration}s ease infinite; }\n`;
  }

  const gridRects = [];
  for (let i = 0; i < 100; i += 1) {
    const row = Math.floor(i / 10);
    const col = i % 10;
    const x = gridX + col * pitch;
    const y = gridY + row * pitch;
    const wave = Math.floor((i / 100) * waveBuckets);
    gridRects.push(
      `<rect class="sq lg${wave}" x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="${sqRx}" fill="${cellShades[i]}"/>`
    );
  }

  const legendX = 304;
  const legendStartY = 92;
  const legendRowH = 44;
  const legendSvg = [];
  const regularWords = [];
  const boldWords = ['LANGUAGES', '100 squares = 100%'];

  if (data.isSample) boldWords.push('Sample data');

  allocated.forEach((entry, idx) => {
    const ry = legendStartY + idx * legendRowH;
    const color = theme.langShades[idx % theme.langShades.length];
    const pctStr = fmtPct(entry.pct);
    const sqStr = `${entry.squares}%`;
    const nameStr = truncateText(entry.name, 14);
    regularWords.push(pctStr);
    boldWords.push(nameStr, sqStr);

    const rowAppear = 4 + idx * 3.5;
    css += `
@keyframes leg_${idx} {
  0%, ${rowAppear}% { opacity: 0; transform: translateX(8px); }
  ${rowAppear + 5}%, 88% { opacity: 1; transform: translateX(0); }
  94%, 100% { opacity: 0; transform: translateX(8px); }
}
.leg-${idx} { animation: leg_${idx} ${duration}s ease infinite; }
`;

    legendSvg.push(`
      <g class="leg-${idx}">
        <rect x="${legendX}" y="${ry}" width="16" height="16" rx="4" fill="${color}"/>
        <text x="${legendX + 26}" y="${ry + 13}" font-family="${FONT_STACK}" font-size="14" font-weight="700" fill="${theme.text}">${esc(nameStr)}</text>
        <text x="594" y="${ry + 13}" text-anchor="end" font-family="${FONT_STACK}" font-size="13" font-weight="400" fill="${theme.secondary}">${esc(pctStr)}</text>
        <line x1="${legendX}" y1="${ry + 27}" x2="594" y2="${ry + 27}" stroke="${theme.border}" stroke-width="1"/>
      </g>
    `);
  });

  const badge = data.isSample
    ? buildSampleBadge(theme, 594, 22)
    : {
        svg: `<text x="594" y="38" text-anchor="end" font-family="${FONT_STACK}" font-size="12" font-weight="400" fill="${theme.secondary}">top languages</text>`,
        text: 'top languages'
      };
  regularWords.push(badge.text || '');

  const body = `
  <g>
    <rect x="34" y="27" width="12" height="12" rx="3" fill="${theme.accent}"/>
    <text x="56" y="38" font-family="${FONT_STACK}" font-size="14" font-weight="700" fill="${theme.text}">LANGUAGES</text>
    ${badge.svg}
    <line x1="34" y1="56" x2="596" y2="56" stroke="${theme.border}" stroke-width="1"/>
  </g>
  <g>${gridRects.join('')}</g>
  ${legendSvg.join('\n')}
  <text x="${legendX}" y="324" font-family="${FONT_STACK}" font-size="11" font-weight="700" fill="${theme.secondary}">1 square = 1%</text>
`;

  return wrapSvg({
    width: 630,
    height: 360,
    label: 'Programming languages 10x10 percentage grid',
    theme,
    css,
    regularText: regularWords.join(' '),
    boldText: boldWords.join(' '),
    body
  });
}

/* =========================================================================
 * 6. STREAK CARD — Full year graph + longest streak animation (1280 x 320)
 * ========================================================================= */
export async function renderStreakCard(mode, config, data) {
  const theme = THEMES[mode];
  const duration = 13;
  const cal = data.calendar;
  const weeks = (cal.weeks || []).slice(-53);
  const longest = cal.longestStreak || { length: 0, startDate: null, endDate: null };
  const current = cal.currentStreak || { length: 0, startDate: null, endDate: null };

  const graphX = 36;
  const graphY = 92;
  const pitch = 16;
  const sqSize = 13;
  const sqRx = 2.5;
  const graphBuckets = 22;

  let css = buildPopWaveKeyframes({
    prefix: 'cy',
    buckets: graphBuckets,
    startPct: 0,
    endPct: 14,
    popWidth: 3,
    holdEndPct: 88,
    clearEndPct: 95,
    scaleFrom: 0.3,
    overshoot: 1.12
  });
  for (let i = 0; i < graphBuckets; i += 1) {
    css += `.cy${i} { animation: cy${i} ${duration}s ease infinite; }\n`;
  }

  const baseSquares = [];
  const streakSquares = [];
  const streakDays = [];
  const monthLabels = [];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  let prevMonth = -1;
  let lastLabelWeek = -10;

  weeks.forEach((week, wIdx) => {
    if (week.length) {
      const m = new Date(`${week[0].date}T00:00:00Z`).getUTCMonth();
      if (m !== prevMonth && wIdx < weeks.length - 1) {
        if (wIdx - lastLabelWeek >= 3) {
          monthLabels.push(
            `<text x="${graphX + wIdx * pitch}" y="80" font-family="${FONT_STACK}" font-size="11" font-weight="400" fill="${theme.secondary}">${months[m]}</text>`
          );
          lastLabelWeek = wIdx;
        }
        prevMonth = m;
      }
    }

    const wave = Math.min(graphBuckets - 1, Math.floor((wIdx / Math.max(1, weeks.length)) * graphBuckets));
    week.forEach((day) => {
      const x = graphX + wIdx * pitch;
      const y = graphY + day.weekday * pitch;
      const fill = theme.squares[day.level] || theme.squares[0];
      baseSquares.push(
        `<rect class="sq cy${wave}" x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="${sqRx}" fill="${fill}"/>`
      );

      if (
        longest.startDate &&
        longest.endDate &&
        day.date >= longest.startDate &&
        day.date <= longest.endDate
      ) {
        streakDays.push({ x, y });
      }
    });
  });

  // Longest streak squares light up one day at a time after the calendar appears!
  const streakTotal = streakDays.length;
  const maxStreakAnimBuckets = Math.min(streakTotal, 36);
  for (let b = 0; b < maxStreakAnimBuckets; b += 1) {
    const pStart = 15 + (b / Math.max(1, maxStreakAnimBuckets - 1)) * 19; // 15%..34%
    const pMid = pStart + 1.4;
    const pDone = pStart + 2.6;
    css += `
@keyframes st_${b} {
  0%, ${pStart.toFixed(2)}% { opacity: 0; transform: scale(0.35); }
  ${pMid.toFixed(2)}% { opacity: 1; transform: scale(1.22); }
  ${pDone.toFixed(2)}%, 88% { opacity: 1; transform: scale(1); }
  93%, 100% { opacity: 0; transform: scale(0.35); }
}
.st-${b} { transform-box: fill-box; transform-origin: center; animation: st_${b} ${duration}s ease infinite; }
`;
  }

  streakDays.forEach((pt, idx) => {
    const b = Math.min(maxStreakAnimBuckets - 1, Math.floor((idx / Math.max(1, streakTotal)) * maxStreakAnimBuckets));
    streakSquares.push(
      `<g class="st-${b}">
        <rect x="${pt.x}" y="${pt.y}" width="${sqSize}" height="${sqSize}" rx="${sqRx}" fill="${theme.accent}" stroke="${theme.streakRing}" stroke-width="1.3"/>
        <rect x="${pt.x + 4.5}" y="${pt.y + 4.5}" width="4" height="4" rx="1" fill="${theme.sheen}"/>
      </g>`
    );
  });

  // Right-side streak metrics
  const firstDate = weeks[0]?.[0]?.date;
  const lastWeek = weeks[weeks.length - 1];
  const lastDate = lastWeek?.[lastWeek.length - 1]?.date;

  const panels = [
    {
      title: 'TOTAL CONTRIBUTIONS',
      value: fmtNum(cal.totalContributions),
      sub: formatShortSpan(firstDate, lastDate),
      accent: false
    },
    {
      title: 'CURRENT STREAK',
      value: `${current.length} ${current.length === 1 ? 'day' : 'days'}`,
      sub: current.length > 0 ? formatShortSpan(current.startDate, current.endDate) : 'No active streak',
      accent: false
    },
    {
      title: 'LONGEST STREAK',
      value: `${longest.length} ${longest.length === 1 ? 'day' : 'days'}`,
      sub: longest.length > 0 ? formatShortSpan(longest.startDate, longest.endDate) : 'No streak recorded',
      accent: true
    }
  ];

  const panelsSvg = [];
  const boldWords = ['CONTRIBUTION STREAK', 'Sample data'];
  const regularWords = [...months, 'Less', 'More', 'Longest streak'];

  panels.forEach((p, idx) => {
    const py = 74 + idx * 74;
    const appear = 6 + idx * 5;
    css += `
@keyframes sp_${idx} {
  0%, ${appear}% { opacity: 0; transform: translateX(10px); }
  ${appear + 6}%, 88% { opacity: 1; transform: translateX(0); }
  93%, 100% { opacity: 0; transform: translateX(10px); }
}
.spanel-${idx} { animation: sp_${idx} ${duration}s ease infinite; }
`;
    boldWords.push(p.title, p.value);
    regularWords.push(p.sub);

    panelsSvg.push(`
      <g class="spanel-${idx}">
        <rect x="916" y="${py}" width="328" height="64" rx="10" fill="${theme.tileBg}" stroke="${p.accent ? theme.accent : theme.border}" stroke-width="1"/>
        <text x="934" y="${py + 22}" font-family="${FONT_STACK}" font-size="11" font-weight="700" fill="${theme.secondary}">${esc(p.title)}</text>
        <text x="934" y="${py + 46}" font-family="${FONT_STACK}" font-size="20" font-weight="700" fill="${p.accent ? theme.accentStrong : theme.text}">${esc(p.value)}</text>
        <text x="1228" y="${py + 44}" text-anchor="end" font-family="${FONT_STACK}" font-size="11" font-weight="400" fill="${theme.secondary}">${esc(p.sub)}</text>
      </g>
    `);
  });

  const legendBoxes = theme.squares
    .map((c, idx) => `<rect x="${76 + idx * 16}" y="220" width="12" height="12" rx="2.5" fill="${c}"/>`)
    .join('');

  const badge = data.isSample
    ? buildSampleBadge(theme, 1244, 18)
    : {
        svg: `<text x="1244" y="34" text-anchor="end" font-family="${FONT_STACK}" font-size="12" font-weight="400" fill="${theme.secondary}">${esc(`@${config.username}`)}</text>`,
        text: `@${config.username}`
      };
  regularWords.push(badge.text || '');

  const body = `
  <g>
    <rect x="36" y="24" width="12" height="12" rx="3" fill="${theme.accent}"/>
    <text x="58" y="35" font-family="${FONT_STACK}" font-size="14" font-weight="700" fill="${theme.text}">CONTRIBUTION STREAK</text>
    ${badge.svg}
    <line x1="36" y1="54" x2="1244" y2="54" stroke="${theme.border}" stroke-width="1"/>
  </g>
  <g>${monthLabels.join('')}</g>
  <g>${baseSquares.join('')}${streakSquares.join('')}</g>
  <g class="pop-late">
    <text x="36" y="230" font-family="${FONT_STACK}" font-size="11" font-weight="400" fill="${theme.secondary}">Less</text>
    ${legendBoxes}
    <text x="164" y="230" font-family="${FONT_STACK}" font-size="11" font-weight="400" fill="${theme.secondary}">More</text>
    <rect x="236" y="220" width="12" height="12" rx="2.5" fill="${theme.accent}" stroke="${theme.streakRing}" stroke-width="1.2"/>
    <rect x="240" y="224" width="4" height="4" rx="0.8" fill="${theme.sheen}"/>
    <text x="256" y="230" font-family="${FONT_STACK}" font-size="11" font-weight="400" fill="${theme.secondary}">Longest streak</text>
  </g>
  ${panelsSvg.join('\n')}
`;

  return wrapSvg({
    width: 1280,
    height: 318,
    label: 'Yearly GitHub contribution graph and streak stats',
    theme,
    css,
    regularText: regularWords.join(' '),
    boldText: boldWords.join(' '),
    body
  });
}

/* =========================================================================
 * 7. PROJECTS HEADING CARD (1280 x 88)
 * ========================================================================= */
export async function renderProjectsHeadingCard(mode, config) {
  const theme = THEMES[mode];
  const duration = 12;
  const count = (config.projects || []).length;
  const subtitle = `${count} featured builds`;

  let css = buildPopWaveKeyframes({
    prefix: 'ph',
    buckets: 12,
    startPct: 1,
    endPct: 20,
    popWidth: 4,
    holdEndPct: 88,
    clearEndPct: 95,
    scaleFrom: 0.3,
    overshoot: 1.15
  });
  for (let i = 0; i < 12; i += 1) {
    css += `.ph${i} { animation: ph${i} ${duration}s ease infinite; }\n`;
  }

  const miniGrid = [];
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      const idx = r * 3 + c;
      const fill = theme.squares[1 + ((r + c) % 4)];
      miniGrid.push(
        `<rect class="sq ph${idx}" x="${36 + c * 9}" y="${31 + r * 9}" width="7" height="7" rx="1.6" fill="${fill}"/>`
      );
    }
  }

  const rightBar = [];
  for (let i = 0; i < 12; i += 1) {
    const fill = theme.squares[(i % 4) + 1];
    rightBar.push(
      `<rect class="sq ph${i}" x="${1048 + i * 16}" y="38" width="12" height="12" rx="3" fill="${fill}"/>`
    );
  }

  const body = `
  <g>${miniGrid.join('')}</g>
  <text x="76" y="49" font-family="${FONT_STACK}" font-size="16" font-weight="700" fill="${theme.text}">SELECTED PROJECTS</text>
  <text x="278" y="49" font-family="${FONT_STACK}" font-size="13" font-weight="400" fill="${theme.secondary}">${esc(subtitle)}</text>
  <g>${rightBar.join('')}</g>
`;

  return wrapSvg({
    width: 1280,
    height: 88,
    label: 'Selected projects heading',
    theme,
    css,
    regularText: subtitle,
    boldText: 'SELECTED PROJECTS',
    body
  });
}

/* =========================================================================
 * 8. PROJECT CARD — Half width (630 x 232)
 * ========================================================================= */
export async function renderProjectCard(mode, project, index) {
  const theme = THEMES[mode];
  const duration = 12;
  const barCount = 8;

  let css = buildPopWaveKeyframes({
    prefix: 'pr',
    buckets: barCount,
    startPct: (index % 2) * 2,
    endPct: 18 + (index % 2) * 2,
    popWidth: 4,
    holdEndPct: 88,
    clearEndPct: 95,
    scaleFrom: 0.3,
    overshoot: 1.15
  });
  for (let i = 0; i < barCount; i += 1) {
    css += `.pr${i} { animation: pr${i} ${duration}s ease infinite; }\n`;
  }

  css += `
@keyframes projBody {
  0%, 4% { opacity: 0; transform: translateY(5px); }
  14%, 88% { opacity: 1; transform: translateY(0); }
  94%, 100% { opacity: 0; transform: translateY(5px); }
}
.proj-body { animation: projBody ${duration}s ease infinite; }
`;

  // Top decorative pixel strip
  const topSquares = [];
  for (let i = 0; i < barCount; i += 1) {
    const shade = theme.squares[1 + ((i + index) % 4)];
    topSquares.push(
      `<rect class="sq pr${i}" x="${34 + i * 16}" y="22" width="11" height="5" rx="1.5" fill="${shade}"/>`
    );
  }

  const name = truncateText(project.name || 'Project', 30);
  const descLines = wrapText(project.description || '', 56, 3);
  const lang = project.language || 'Code';
  const langColor = LANGUAGE_COLORS[lang] || theme.accent;
  const tags = (project.tags || []).slice(0, 3);

  const descSvg = descLines
    .map(
      (line, idx) =>
        `<text x="34" y="${108 + idx * 23}" font-family="${FONT_STACK}" font-size="14" font-weight="400" fill="${theme.secondary}">${esc(line)}</text>`
    )
    .join('\n');

  // Render tags right-aligned on bottom row
  let tagCursor = 596;
  const tagsSvg = [];
  for (let i = tags.length - 1; i >= 0; i -= 1) {
    const t = truncateText(tags[i], 14);
    const w = approxTextWidth(t, 12) + 20;
    tagCursor -= w;
    tagsSvg.unshift(`
      <rect x="${tagCursor}" y="182" width="${w}" height="26" rx="5" fill="${theme.pillBg}" stroke="${theme.border}" stroke-width="1"/>
      <text x="${tagCursor + w / 2}" y="199" text-anchor="middle" font-family="${FONT_STACK}" font-size="12" font-weight="700" fill="${theme.secondary}">${esc(t)}</text>
    `);
    tagCursor -= 8;
  }

  // Geometric pixel arrow in top-right
  const arrowX = 576;
  const arrowY = 44;

  const body = `
  <g>${topSquares.join('')}</g>
  <g class="proj-body">
    <rect x="34" y="50" width="14" height="14" rx="3" fill="${theme.accent}"/>
    <text x="58" y="63" font-family="${FONT_STACK}" font-size="19" font-weight="700" fill="${theme.text}">${esc(name)}</text>
    <path d="M ${arrowX} ${arrowY + 14} L ${arrowX + 14} ${arrowY} M ${arrowX + 4} ${arrowY} L ${arrowX + 14} ${arrowY} L ${arrowX + 14} ${arrowY + 10}" fill="none" stroke="${theme.secondary}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    ${descSvg}
    <line x1="34" y1="170" x2="596" y2="170" stroke="${theme.border}" stroke-width="1"/>
    <circle cx="41" cy="195" r="5.5" fill="${langColor}"/>
    <text x="54" y="200" font-family="${FONT_STACK}" font-size="13" font-weight="700" fill="${theme.text}">${esc(lang)}</text>
    ${tagsSvg.join('')}
  </g>
`;

  return wrapSvg({
    width: 630,
    height: 232,
    label: `Project card: ${name}`,
    theme,
    css,
    regularText: descLines.join(' '),
    boldText: `${name} ${lang} ${tags.join(' ')}`,
    body
  });
}

/* =========================================================================
 * 9. LINK BUTTON CARD — Quarter width (300 x 110)
 * ========================================================================= */
export async function renderLinkCard(mode, link, index) {
  const theme = THEMES[mode];
  const duration = 12;
  const start = 1 + index * 2.5;

  const css = `
@keyframes lkTile_${index} {
  0%, ${start}% { opacity: 0; transform: scale(0.4); }
  ${start + 5}%, 88% { opacity: 1; transform: scale(1); }
  94%, 100% { opacity: 0; transform: scale(0.4); }
}
.lk-tile { transform-box: fill-box; transform-origin: center; animation: lkTile_${index} ${duration}s ease infinite; }
@keyframes lkText_${index} {
  0%, ${start + 2}% { opacity: 0; transform: translateX(-6px); }
  ${start + 7}%, 88% { opacity: 1; transform: translateX(0); }
  94%, 100% { opacity: 0; transform: translateX(-6px); }
}
.lk-text { animation: lkText_${index} ${duration}s ease infinite; }
`;

  const label = truncateText(link.label || 'Link', 14);
  const handle = truncateText(link.handle || '', 20);
  const iconSvg = renderIconSvg(link.icon || link.label, {
    x: 34,
    y: 41,
    size: 28,
    color: theme.accentStrong
  });

  const body = `
  <g class="lk-tile">
    <rect x="20" y="27" width="56" height="56" rx="12" fill="${theme.tileBg}" stroke="${theme.border}" stroke-width="1"/>
    ${iconSvg}
  </g>
  <g class="lk-text">
    <text x="90" y="50" font-family="${FONT_STACK}" font-size="16" font-weight="700" fill="${theme.text}">${esc(label)}</text>
    <text x="90" y="72" font-family="${FONT_STACK}" font-size="12" font-weight="400" fill="${theme.secondary}">${esc(handle)}</text>
  </g>
  <g class="lk-tile">
    <rect x="262" y="20" width="7" height="7" rx="1.5" fill="${theme.squares[2]}"/>
    <rect x="272" y="20" width="7" height="7" rx="1.5" fill="${theme.squares[4]}"/>
    <rect x="272" y="30" width="7" height="7" rx="1.5" fill="${theme.squares[2]}"/>
  </g>
`;

  return wrapSvg({
    width: 300,
    height: 110,
    label: `Link button: ${label}`,
    theme,
    css,
    regularText: handle,
    boldText: label,
    body
  });
}

/* =========================================================================
 * 10. FOOTER CARD — git push origin main + square bar + Everything up-to-date (1280 x 116)
 * ========================================================================= */
export async function renderFooterCard(mode) {
  const theme = THEMES[mode];
  const duration = 12;
  const sqCount = 24;
  const barX = 368;
  const pitch = 21;
  const sqSize = 16;

  let css = `
@keyframes cmdIn {
  0%, 1% { opacity: 0; transform: translateX(-6px); }
  7%, 88% { opacity: 1; transform: translateX(0); }
  94%, 100% { opacity: 0; transform: translateX(-6px); }
}
.cmd-in { animation: cmdIn ${duration}s ease infinite; }
@keyframes doneIn {
  0%, 26% { opacity: 0; transform: translateX(8px); }
  32%, 88% { opacity: 1; transform: translateX(0); }
  94%, 100% { opacity: 0; transform: translateX(8px); }
}
.done-in { animation: doneIn ${duration}s ease infinite; }
`;

  const trackRects = [];
  const fillRects = [];
  for (let i = 0; i < sqCount; i += 1) {
    const x = barX + i * pitch;
    trackRects.push(
      `<rect x="${x}" y="50" width="${sqSize}" height="${sqSize}" rx="3.5" fill="${theme.squares[0]}"/>`
    );

    const pStart = 5 + (i / (sqCount - 1)) * 21; // 5%..26%
    const pDone = pStart + 2.2;
    const shadeIdx = 1 + Math.floor((i / (sqCount - 1)) * 3.99);
    const fill = theme.squares[shadeIdx];

    css += `
@keyframes fbar_${i} {
  0%, ${pStart.toFixed(2)}% { opacity: 0; transform: scale(0.3); }
  ${(pStart + 1.2).toFixed(2)}% { opacity: 1; transform: scale(1.16); }
  ${pDone.toFixed(2)}%, 88% { opacity: 1; transform: scale(1); }
  94%, 100% { opacity: 0; transform: scale(0.3); }
}
.fb-${i} { transform-box: fill-box; transform-origin: center; animation: fbar_${i} ${duration}s ease infinite; }
`;
    fillRects.push(
      `<rect class="fb-${i}" x="${x}" y="50" width="${sqSize}" height="${sqSize}" rx="3.5" fill="${fill}"/>`
    );
  }

  const cmdText = 'git push origin main';
  const doneText = 'Everything up-to-date';

  const body = `
  <g class="cmd-in">
    <rect x="36" y="49" width="10" height="18" rx="2.5" fill="${theme.accent}"/>
    <text x="58" y="63" font-family="${FONT_STACK}" font-size="16" font-weight="700" fill="${theme.accentStrong}">$</text>
    <text x="76" y="63" font-family="${FONT_STACK}" font-size="16" font-weight="700" fill="${theme.text}">${esc(cmdText)}</text>
  </g>
  <g>${trackRects.join('')}${fillRects.join('')}</g>
  <g class="done-in">
    <rect x="976" y="45" width="26" height="26" rx="6" fill="${theme.pillBg}" stroke="${theme.accent}" stroke-width="1"/>
    <path d="M 983 58 L 987.5 62.5 L 996 53" fill="none" stroke="${theme.accentStrong}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="1014" y="63" font-family="${FONT_STACK}" font-size="15" font-weight="700" fill="${theme.text}">${esc(doneText)}</text>
  </g>
`;

  return wrapSvg({
    width: 1280,
    height: 116,
    label: 'Git push origin main terminal footer',
    theme,
    css,
    regularText: '',
    boldText: `$ ${cmdText} ${doneText}`,
    body
  });
}
