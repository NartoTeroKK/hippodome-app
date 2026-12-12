import { describe, expect, it } from 'vitest';
import { detShape, rgbaToRgb, targetSize } from './preprocess';

describe('targetSize (FR-002)', () => {
  it('caps the longest side at 1600', () => {
    expect(targetSize(4000, 3000)).toEqual({ width: 1600, height: 1200 });
    expect(targetSize(3000, 4000)).toEqual({ width: 1200, height: 1600 });
  });

  it('never upscales', () => {
    expect(targetSize(1280, 960)).toEqual({ width: 1280, height: 960 });
    expect(targetSize(1600, 1600)).toEqual({ width: 1600, height: 1600 });
  });
});

describe('rgbaToRgb', () => {
  it('drops alpha', () => {
    const rgba = new Uint8ClampedArray([10, 20, 30, 255, 40, 50, 60, 255]);
    expect([...rgbaToRgb(rgba, 2)]).toEqual([10, 20, 30, 40, 50, 60]);
  });
});

describe('detShape (PP-OCR preprocessing)', () => {
  it('scales the shortest side to 736 in multiples of 32', () => {
    const shape = detShape(1280, 600);
    expect(shape.rh).toBe(736);
    expect(shape.rw % 32).toBe(0);
    expect(shape.scaleY).toBeCloseTo(736 / 600, 5);
  });

  it('does not upscale an image whose short side is already ≥736', () => {
    expect(detShape(1280, 960).rh).toBe(960);
  });

  it('leaves large images at scale 1 but rounds to 32', () => {
    const shape = detShape(2000, 1000);
    expect(shape.scaleX).toBeGreaterThan(0.99);
    expect(shape.rw % 32).toBe(0);
    expect(shape.rh % 32).toBe(0);
  });
});
