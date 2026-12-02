export interface GifFrame {
  rgba: Uint8ClampedArray;
  width: number;
  height: number;
  delayMs: number;
}

/** Encode frames as an animated GIF using a 216-color palette. */
export function encodeGif(frames: GifFrame[]): Uint8Array {
  if (frames.length === 0) throw new Error("There are no frames to turn into a GIF.");
  const width = frames[0].width;
  const height = frames[0].height;
  if (width < 1 || height < 1) throw new Error("The GIF frame is empty.");

  const palette = buildPalette();
  const chunks: number[] = [];
  const push = (...values: number[]) => chunks.push(...values);
  push(0x47, 0x49, 0x46, 0x38, 0x39, 0x61);
  pushU16(push, width);
  pushU16(push, height);
  push(0xf7, 0x00, 0x00);
  for (let i = 0; i < palette.length; i++) push(palette[i]);
  push(
    0x21, 0xff, 0x0b,
    0x4e, 0x45, 0x54, 0x53, 0x43, 0x41, 0x50, 0x45, 0x32, 0x2e, 0x30,
    0x03, 0x01, 0xff, 0xff, 0x00,
  );

  for (const frame of frames) {
    if (frame.width !== width || frame.height !== height) throw new Error("Every GIF frame must be the same size.");
    const delay = Math.max(2, Math.min(65535, Math.round(frame.delayMs / 10)));
    push(0x21, 0xf9, 0x04, 0x04);
    pushU16(push, delay);
    push(0x00, 0x00);
    push(0x2c);
    pushU16(push, 0);
    pushU16(push, 0);
    pushU16(push, width);
    pushU16(push, height);
    push(0x00);
    const indexed = indexPixels(frame.rgba);
    const lzw = lzwEncode(indexed, 8);
    push(8);
    for (let offset = 0; offset < lzw.length; offset += 255) {
      const size = Math.min(255, lzw.length - offset);
      push(size);
      for (let i = 0; i < size; i++) push(lzw[offset + i]);
    }
    push(0x00);
  }
  push(0x3b);
  return Uint8Array.from(chunks);
}

function buildPalette(): Uint8Array {
  const palette = new Uint8Array(256 * 3);
  for (let r = 0; r < 6; r++) {
    for (let g = 0; g < 6; g++) {
      for (let b = 0; b < 6; b++) {
        const index = (r * 36 + g * 6 + b) * 3;
        palette[index] = r * 51;
        palette[index + 1] = g * 51;
        palette[index + 2] = b * 51;
      }
    }
  }
  return palette;
}

function indexPixels(rgba: Uint8ClampedArray): Uint8Array {
  const indexed = new Uint8Array(rgba.length / 4);
  for (let i = 0, pixel = 0; i < rgba.length; i += 4, pixel++) {
    const r = Math.round(rgba[i] / 51);
    const g = Math.round(rgba[i + 1] / 51);
    const b = Math.round(rgba[i + 2] / 51);
    indexed[pixel] = r * 36 + g * 6 + b;
  }
  return indexed;
}

function pushU16(push: (...values: number[]) => void, value: number) {
  push(value & 255, (value >> 8) & 255);
}

function lzwEncode(data: Uint8Array, minCodeSize: number): Uint8Array {
  const clear = 1 << minCodeSize;
  const eoi = clear + 1;
  let codeSize = minCodeSize + 1;
  let next = eoi + 1;
  const table = new Map<string, number>();

  const reset = () => {
    table.clear();
    codeSize = minCodeSize + 1;
    next = eoi + 1;
  };

  const bytes: number[] = [];
  let acc = 0;
  let bits = 0;
  const write = (code: number) => {
    acc |= code << bits;
    bits += codeSize;
    while (bits >= 8) {
      bytes.push(acc & 255);
      acc >>= 8;
      bits -= 8;
    }
    if (codeSize < 12 && next > (1 << codeSize) - 1) codeSize += 1;
  };

  reset();
  write(clear);
  if (data.length === 0) {
    write(eoi);
    if (bits > 0) bytes.push(acc & 255);
    return Uint8Array.from(bytes);
  }

  let key = String.fromCharCode(data[0]);
  for (let i = 1; i < data.length; i++) {
    const nextKey = key + String.fromCharCode(data[i]);
    if (nextKey.length === 1 || table.has(nextKey)) {
      key = nextKey;
      continue;
    }
    write(key.length === 1 ? key.charCodeAt(0) : (table.get(key) as number));
    if (next < 4096) {
      table.set(nextKey, next);
      next += 1;
    } else {
      write(clear);
      reset();
    }
    key = String.fromCharCode(data[i]);
  }
  write(key.length === 1 ? key.charCodeAt(0) : (table.get(key) as number));
  write(eoi);
  if (bits > 0) bytes.push(acc & 255);
  return Uint8Array.from(bytes);
}
