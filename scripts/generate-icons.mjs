import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const outDir = path.resolve(process.cwd(), 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * stride] = 0; // filter none
    rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
  }
  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', compressed),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function renderIcon(size, maskable = false) {
  const buf = Buffer.alloc(size * size * 4);
  const cx = size / 2;
  const cy = size / 2;
  const pad = maskable ? size * 0.2 : size * 0.14;
  const radius = maskable ? 0 : size * 0.22;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const idx = (y * size + x) * 4;
      // Rounded rectangle alpha
      let alpha = 255;
      if (radius > 0) {
        const dx = Math.max(0, Math.abs(x - cx) - (cx - radius));
        const dy = Math.max(0, Math.abs(y - cy) - (cy - radius));
        const dist = Math.hypot(dx, dy);
        if (dist > radius) alpha = 0;
      }

      // Base deep navy background (#080B14) with subtle indigo glow
      const nx = x / size;
      const ny = y / size;
      let r = 8 + Math.round(nx * 14);
      let g = 11 + Math.round(ny * 18);
      let b = 20 + Math.round((nx + ny) * 26);

      // Draw StudentKit layered geometric diamond/cap emblem
      const ux = (x - cx) / (size - pad * 2);
      const uy = (y - cy) / (size - pad * 2);

      // Upper indigo/cyan prism
      const topDiamond = Math.abs(ux) / 0.48 + Math.abs(uy + 0.14) / 0.24;
      // Lower teal prism band
      const lowerBand =
        Math.abs(ux) < 0.42 &&
        uy > 0.04 + Math.abs(ux) * 0.42 &&
        uy < 0.28 + (0.42 - Math.abs(ux)) * 0.25;

      if (topDiamond <= 1.0) {
        const t = Math.min(1, Math.max(0, ux + 0.5));
        r = Math.round(79 + t * (13 - 79));
        g = Math.round(70 + t * (148 - 70));
        b = Math.round(229 + t * (136 - 229));
      } else if (lowerBand) {
        const t = Math.min(1, Math.max(0, ux + 0.5));
        r = Math.round(165 - t * 130);
        g = Math.round(180 + t * 32);
        b = Math.round(252 - t * 14);
      }

      // Accent dot
      if (Math.hypot(ux - 0.38, uy - 0.16) < 0.075) {
        r = 34;
        g = 211;
        b = 238;
      }

      buf[idx] = r;
      buf[idx + 1] = g;
      buf[idx + 2] = b;
      buf[idx + 3] = alpha;
    }
  }

  return encodePNG(size, size, buf);
}

fs.writeFileSync(path.join(outDir, 'icon-192.png'), renderIcon(192, false));
fs.writeFileSync(path.join(outDir, 'icon-512.png'), renderIcon(512, false));
fs.writeFileSync(path.join(outDir, 'icon-maskable-512.png'), renderIcon(512, true));
fs.writeFileSync(path.join(outDir, 'apple-touch-icon.png'), renderIcon(180, false));
console.log('Generated PWA PNG icons in public/icons');
