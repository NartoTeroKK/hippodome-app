/** Image preprocessing shared by the OCR engine and the import flow (FR-002). */

export const MAX_DIM = 1600;
export const DET_LIMIT_SIDE = 736;

/** Longest side ≤ maxDim; never upscales. */
export function targetSize(width: number, height: number, maxDim = MAX_DIM): { width: number; height: number } {
  const scale = Math.min(1, maxDim / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** Canvas/ImageData hand out RGBA; the PP-OCR models want RGB. */
export function rgbaToRgb(data: Uint8ClampedArray | Uint8Array, pixels: number): Uint8Array {
  const out = new Uint8Array(pixels * 3);
  for (let i = 0; i < pixels; i++) {
    out[i * 3] = data[i * 4];
    out[i * 3 + 1] = data[i * 4 + 1];
    out[i * 3 + 2] = data[i * 4 + 2];
  }
  return out;
}

/**
 * Compacts RGBA to RGB inside the same buffer (no second allocation).
 * Forward compaction is safe: every destination byte is written after the
 * source byte at that index has been read, and `3*i <= 4*i`.
 * The source pixels are no longer valid after the call.
 */
export function rgbaToRgbInPlace(
  data: Uint8ClampedArray | Uint8Array,
  pixels: number,
): Uint8Array {
  const rgb = new Uint8Array(data.buffer, data.byteOffset, pixels * 3);
  for (let i = 0, j = 0; i < pixels; i += 1, j += 3) {
    const src = i * 4;
    rgb[j] = data[src];
    rgb[j + 1] = data[src + 1];
    rgb[j + 2] = data[src + 2];
  }
  return rgb;
}

/** Detector geometry: shortest side to 736, rounded up to a multiple of 32. */
export function detShape(width: number, height: number): {
  rw: number;
  rh: number;
  scaleX: number;
  scaleY: number;
} {
  const shortest = Math.min(width, height);
  const scale = shortest < DET_LIMIT_SIDE ? DET_LIMIT_SIDE / shortest : 1;
  const rh = Math.max(32, Math.round((height * scale) / 32) * 32);
  const rw = Math.max(32, Math.round((width * scale) / 32) * 32);
  return { rw, rh, scaleX: rw / width, scaleY: rh / height };
}
