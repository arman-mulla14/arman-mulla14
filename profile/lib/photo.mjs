import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const GRID_SIZE = 40;

async function createFallbackPortraitBuffer() {
  // Stylized geometric portrait rendered via sharp so the full 40x40 sharp pipeline still runs cleanly.
  const svg = `
  <svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">
    <rect width="240" height="240" fill="#F4F2F0"/>
    <!-- Shoulders -->
    <path d="M40 240 C42 182 76 162 120 162 C164 162 198 182 200 240 Z" fill="#464246"/>
    <path d="M98 164 L120 194 L142 164 Z" fill="#D8C3B8"/>
    <!-- Neck -->
    <rect x="103" y="138" width="34" height="32" rx="10" fill="#C9A896"/>
    <!-- Ears -->
    <ellipse cx="70" cy="108" rx="9" ry="15" fill="#C5A390"/>
    <ellipse cx="170" cy="108" rx="9" ry="15" fill="#C5A390"/>
    <!-- Head -->
    <ellipse cx="120" cy="103" rx="47" ry="57" fill="#DEC1B0"/>
    <ellipse cx="120" cy="112" rx="37" ry="43" fill="#E8CFC0"/>
    <!-- Hair -->
    <path d="M72 95 C70 50 96 34 122 34 C150 34 170 52 168 95 C163 73 145 64 120 64 C95 64 78 73 72 95 Z" fill="#231D20"/>
    <!-- Eyebrows -->
    <path d="M88 89 Q100 84 111 89" fill="none" stroke="#2D2528" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M129 89 Q140 84 152 89" fill="none" stroke="#2D2528" stroke-width="4.5" stroke-linecap="round"/>
    <!-- Eyes -->
    <ellipse cx="100" cy="100" rx="6.5" ry="4.5" fill="#2A2225"/>
    <ellipse cx="140" cy="100" rx="6.5" ry="4.5" fill="#2A2225"/>
    <circle cx="102" cy="99" r="1.5" fill="#FFFFFF"/>
    <circle cx="142" cy="99" r="1.5" fill="#FFFFFF"/>
    <!-- Nose & Smile -->
    <path d="M120 101 L117 119 L124 121" fill="none" stroke="#B48E7A" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M104 133 Q120 144 136 133" fill="none" stroke="#7A4C46" stroke-width="3.5" stroke-linecap="round"/>
    <!-- Subtle beard/jaw shadow -->
    <path d="M84 128 C90 151 104 159 120 159 C136 159 150 151 156 128 C148 144 135 151 120 151 C105 151 92 144 84 128 Z" fill="#9E7E70" opacity="0.45"/>
  </svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

function colorDistance(a, b) {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function medianChannel(values) {
  const sorted = [...values].sort((x, y) => x - y);
  return sorted[Math.floor(sorted.length / 2)] || 0;
}

function detectBackgroundMask(pixels, size) {
  const borderPixels = [];
  for (let x = 0; x < size; x += 1) {
    borderPixels.push(pixels[x]); // top edge
    if (x < 6 || x >= size - 6) {
      borderPixels.push(pixels[(size - 1) * size + x]);
    }
  }
  for (let y = 1; y < size - 1; y += 1) {
    borderPixels.push(pixels[y * size]);
    borderPixels.push(pixels[y * size + (size - 1)]);
  }

  const opaqueBorder = borderPixels.filter((p) => p[3] >= 128);
  const bgColor = opaqueBorder.length
    ? [
        medianChannel(opaqueBorder.map((p) => p[0])),
        medianChannel(opaqueBorder.map((p) => p[1])),
        medianChannel(opaqueBorder.map((p) => p[2]))
      ]
    : [255, 255, 255];

  const distances = opaqueBorder.map((p) => colorDistance(p, bgColor)).sort((a, b) => a - b);
  const spread = distances[Math.floor(distances.length * 0.85)] || 0;
  const threshold = Math.max(24, Math.min(58, spread * 2.2 + 24));

  const mask = new Uint8Array(size * size);
  const queue = [];

  function trySeed(idx) {
    if (mask[idx]) return;
    const p = pixels[idx];
    if (p[3] < 128 || colorDistance(p, bgColor) <= threshold) {
      mask[idx] = 1;
      queue.push(idx);
    }
  }

  for (let x = 0; x < size; x += 1) {
    trySeed(x);
    trySeed((size - 1) * size + x);
  }
  for (let y = 1; y < size - 1; y += 1) {
    trySeed(y * size);
    trySeed(y * size + (size - 1));
  }

  // Flood-fill only from edges so light skin/eyes inside the face are never punched out.
  let head = 0;
  while (head < queue.length) {
    const idx = queue[head++];
    const x = idx % size;
    const y = Math.floor(idx / size);
    const neighbors = [];
    if (x > 0) neighbors.push(idx - 1);
    if (x < size - 1) neighbors.push(idx + 1);
    if (y > 0) neighbors.push(idx - size);
    if (y < size - 1) neighbors.push(idx + size);

    for (const nIdx of neighbors) {
      if (mask[nIdx]) continue;
      const p = pixels[nIdx];
      if (p[3] < 128 || colorDistance(p, bgColor) <= threshold) {
        mask[nIdx] = 1;
        queue.push(nIdx);
      }
    }
  }

  return mask;
}

/**
 * Loads a photo with sharp, crops to face, and converts into two 40x40 shade grids (light/dark).
 * Level 0 = plain background (empty square); 1..7 = 7 accent shades.
 */
export async function buildPortraitGrids(rootDir, config) {
  const photoRel = config.photo || 'profile/photo.jpg';
  const candidatePath = path.resolve(rootDir, photoRel);

  let inputSource = null;
  let usedPlaceholder = false;

  try {
    await fs.access(candidatePath);
    inputSource = candidatePath;
  } catch {
    inputSource = await createFallbackPortraitBuffer();
    usedPlaceholder = true;
  }

  let pipeline = sharp(inputSource).rotate();
  const meta = await pipeline.metadata();
  const width = meta.width || 240;
  const height = meta.height || 240;

  if (!usedPlaceholder && config.photoCrop) {
    const zoom = Math.max(1, Number(config.photoCrop.zoom) || 1);
    const offsetX = Number(config.photoCrop.offsetX) || 0;
    const offsetY = Number(config.photoCrop.offsetY) || 0;
    const base = Math.min(width, height);
    const cropSize = Math.max(40, Math.round(base / zoom));
    const cx = Math.round(width / 2 + offsetX * width);
    const cy = Math.round(height / 2 + offsetY * height);
    const left = Math.max(0, Math.min(width - cropSize, Math.round(cx - cropSize / 2)));
    const top = Math.max(0, Math.min(height - cropSize, Math.round(cy - cropSize / 2)));
    pipeline = pipeline.extract({ left, top, width: cropSize, height: cropSize });
  }

  const { data } = await pipeline
    .resize(GRID_SIZE, GRID_SIZE, { fit: 'cover', position: 'attention' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const pixels = [];
  for (let i = 0; i < data.length; i += 4) {
    pixels.push([data[i], data[i + 1], data[i + 2], data[i + 3]]);
  }

  const bgMask = detectBackgroundMask(pixels, GRID_SIZE);
  const fgLuminance = [];
  const luminances = new Float32Array(GRID_SIZE * GRID_SIZE);

  for (let i = 0; i < pixels.length; i += 1) {
    const [r, g, b] = pixels[i];
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    luminances[i] = lum;
    if (!bgMask[i]) {
      fgLuminance.push(lum);
    }
  }

  fgLuminance.sort((a, b) => a - b);
  const lowP = fgLuminance.length ? fgLuminance[Math.floor(fgLuminance.length * 0.04)] : 25;
  const highP = fgLuminance.length ? fgLuminance[Math.floor(fgLuminance.length * 0.96)] : 230;
  const span = Math.max(24, highP - lowP);

  const lightGrid = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(0));
  const darkGrid = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(0));

  for (let y = 0; y < GRID_SIZE; y += 1) {
    for (let x = 0; x < GRID_SIZE; x += 1) {
      const idx = y * GRID_SIZE + x;
      if (bgMask[idx]) continue;

      const norm = Math.max(0, Math.min(1, (luminances[idx] - lowP) / span));
      // Light mode: dark hair/eyes -> shade 7 (darkest red), bright skin -> shade 1 (lightest tint).
      const lightLevel = Math.max(1, Math.min(7, 7 - Math.floor(norm * 6.999)));
      // Dark mode flips the shade mapping so bright skin -> shade 7 (brightest) and dark hair -> shade 1 (darkest).
      const darkLevel = 8 - lightLevel;

      lightGrid[y][x] = lightLevel;
      darkGrid[y][x] = darkLevel;
    }
  }

  return {
    size: GRID_SIZE,
    lightGrid,
    darkGrid,
    usedPlaceholder
  };
}
