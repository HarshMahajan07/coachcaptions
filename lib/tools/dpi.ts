const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

export function pngDpi(bytes: Uint8Array): number | null {
  if (!isPng(bytes)) return null;
  let offset = 8;
  while (offset + 12 <= bytes.length) {
    const length = readU32(bytes, offset);
    const type = ascii(bytes, offset + 4, 4);
    if (type === "pHYs" && length >= 9) {
      const ppm = readU32(bytes, offset + 8);
      const unit = bytes[offset + 16];
      if (unit !== 1) return null;
      return Math.round(ppm * 0.0254);
    }
    if (type === "IEND") break;
    offset += 12 + length;
  }
  return null;
}

export function withPngDpi(bytes: Uint8Array, dpi: number): Uint8Array {
  if (!isPng(bytes)) throw new Error("DPI on a PNG needs a PNG file.");
  const ppm = Math.max(1, Math.round(dpi / 0.0254));
  const phys = chunk("pHYs", ppmChunk(ppm));
  const parts: Uint8Array[] = [bytes.slice(0, 8)];
  let offset = 8;
  let inserted = false;
  while (offset + 12 <= bytes.length) {
    const length = readU32(bytes, offset);
    const type = ascii(bytes, offset + 4, 4);
    const end = offset + 12 + length;
    if (type === "pHYs") {
      offset = end;
      continue;
    }
    parts.push(bytes.slice(offset, end));
    if (type === "IHDR" && !inserted) {
      parts.push(phys);
      inserted = true;
    }
    if (type === "IEND") break;
    offset = end;
  }
  return concat(parts);
}

export function withJpegDpi(bytes: Uint8Array, dpi: number): Uint8Array {
  if (bytes.length < 2 || bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Error("DPI on a JPEG needs a JPEG file.");
  const density = Math.max(1, Math.min(65535, Math.round(dpi)));
  const app0 = jpegJfif(density);
  let offset = 2;
  while (offset + 4 < bytes.length && bytes[offset] === 0xff) {
    const marker = bytes[offset + 1];
    if (marker === 0xda) break;
    const length = (bytes[offset + 2] << 8) | bytes[offset + 3];
    if (marker === 0xe0 && ascii(bytes, offset + 4, 5) === "JFIF\u0000") {
      const next = bytes.slice();
      next[offset + 11] = 1;
      next[offset + 12] = density >> 8;
      next[offset + 13] = density & 255;
      next[offset + 14] = density >> 8;
      next[offset + 15] = density & 255;
      return next;
    }
    offset += 2 + length;
  }
  return concat([bytes.slice(0, 2), app0, bytes.slice(2)]);
}

function jpegJfif(dpi: number): Uint8Array {
  return Uint8Array.from([
    0xff, 0xe0, 0x00, 0x10,
    0x4a, 0x46, 0x49, 0x46, 0x00,
    0x01, 0x02, 0x01,
    dpi >> 8, dpi & 255,
    dpi >> 8, dpi & 255,
    0x00, 0x00,
  ]);
}

function ppmChunk(ppm: number): Uint8Array {
  const data = new Uint8Array(9);
  writeU32(data, 0, ppm);
  writeU32(data, 4, ppm);
  data[8] = 1;
  return data;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  writeU32(out, 0, data.length);
  out[4] = type.charCodeAt(0);
  out[5] = type.charCodeAt(1);
  out[6] = type.charCodeAt(2);
  out[7] = type.charCodeAt(3);
  out.set(data, 8);
  writeU32(out, 8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc ^= data[i];
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function isPng(bytes: Uint8Array): boolean {
  return PNG_SIGNATURE.every((value, index) => bytes[index] === value);
}

function readU32(bytes: Uint8Array, offset: number): number {
  return ((bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]) >>> 0;
}

function writeU32(bytes: Uint8Array, offset: number, value: number) {
  bytes[offset] = (value >>> 24) & 255;
  bytes[offset + 1] = (value >>> 16) & 255;
  bytes[offset + 2] = (value >>> 8) & 255;
  bytes[offset + 3] = value & 255;
}

function ascii(bytes: Uint8Array, offset: number, length: number): string {
  let text = "";
  for (let i = 0; i < length; i++) text += String.fromCharCode(bytes[offset + i] ?? 0);
  return text;
}

function concat(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}
