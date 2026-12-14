/**
 * PP-OCRv4 pipeline in plain JS, shared by the browser page and the Node test.
 *
 * Same models, same preprocessing defaults as the Python RapidOCR run that
 * scored 99.8% on this corpus (det limit_side_len 736 / type min, mean/std 0.5,
 * thresh 0.3, box_thresh 0.5, unclip 1.6, rec 3x48x320).
 *
 * Simplification: boxes are axis-aligned rectangles instead of rotated
 * min-area rects. These inputs are photos of an axis-aligned spreadsheet, so
 * the rotated-rect machinery buys nothing.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.createPPOCR = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DET = { limitSide: 736, thresh: 0.3, boxThresh: 0.5, unclip: 1.6 };
  const REC_HEIGHT = 48;
  const REC_MAX_WIDTH = 480;
  const REC_MIN_SCORE = 0.5;

  function resizeRGB(src, sw, sh, dw, dh) {
    // Identity geometry: callers only read the result, and bilinear sampling
    // at ratio 1 is an exact pixel copy. Avoid a full-frame allocation.
    if (sw === dw && sh === dh) return src;
    const out = new Uint8Array(dw * dh * 3);
    const xRatio = dw > 1 ? (sw - 1) / (dw - 1) : 0;
    const yRatio = dh > 1 ? (sh - 1) / (dh - 1) : 0;
    for (let y = 0; y < dh; y++) {
      const sy = y * yRatio;
      const y0 = Math.floor(sy);
      const y1 = Math.min(y0 + 1, sh - 1);
      const wy = sy - y0;
      for (let x = 0; x < dw; x++) {
        const sx = x * xRatio;
        const x0 = Math.floor(sx);
        const x1 = Math.min(x0 + 1, sw - 1);
        const wx = sx - x0;
        const i00 = (y0 * sw + x0) * 3, i10 = (y0 * sw + x1) * 3;
        const i01 = (y1 * sw + x0) * 3, i11 = (y1 * sw + x1) * 3;
        for (let c = 0; c < 3; c++) {
          const top = src[i00 + c] * (1 - wx) + src[i10 + c] * wx;
          const bot = src[i01 + c] * (1 - wx) + src[i11 + c] * wx;
          out[(y * dw + x) * 3 + c] = top * (1 - wy) + bot * wy;
        }
      }
    }
    return out;
  }

  /** Canvas/ImageData and jpeg-js both hand out RGBA; the models want RGB. */
  function rgbaToRgb(src, pixels) {
    const out = new Uint8Array(pixels * 3);
    for (let i = 0; i < pixels; i++) {
      out[i * 3] = src[i * 4];
      out[i * 3 + 1] = src[i * 4 + 1];
      out[i * 3 + 2] = src[i * 4 + 2];
    }
    return out;
  }

  function toCHW(src, w, h, mean, std) {
    const size = w * h;
    const data = new Float32Array(3 * size);
    for (let i = 0; i < size; i++) {
      for (let c = 0; c < 3; c++) {
        data[c * size + i] = (src[i * 3 + c] / 255 - mean) / std;
      }
    }
    return data;
  }

  /** Detector geometry: shortest side to 736, then round up to a multiple of 32. */
  function detShape(w, h) {
    const scale = Math.min(h, w) < DET.limitSide ? DET.limitSide / Math.min(h, w) : 1;
    const rh = Math.max(32, Math.round((h * scale) / 32) * 32);
    const rw = Math.max(32, Math.round((w * scale) / 32) * 32);
    return { rw, rh, scaleX: rw / w, scaleY: rh / h };
  }

  function connectedComponents(mask, w, h) {
    const labels = new Int32Array(w * h).fill(-1);
    const boxes = [];
    const stack = [];
    for (let start = 0; start < mask.length; start++) {
      if (!mask[start] || labels[start] !== -1) continue;
      let minX = w, minY = h, maxX = -1, maxY = -1, count = 0;
      labels[start] = boxes.length;
      stack.push(start);
      while (stack.length) {
        const p = stack.pop();
        const x = p % w, y = (p / w) | 0;
        count++;
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
        for (let dy = -1; dy <= 1; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= h) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            if (nx < 0 || nx >= w) continue;
            const q = ny * w + nx;
            if (mask[q] && labels[q] === -1) { labels[q] = boxes.length; stack.push(q); }
          }
        }
      }
      if (count >= 4) boxes.push({ minX, minY, maxX, maxY, count });
    }
    return boxes;
  }

  function detPostprocess(prob, pw, ph, shape, imgW, imgH, probAt) {
    const mask = new Uint8Array(pw * ph);
    for (let i = 0; i < mask.length; i++) mask[i] = prob[i] > DET.thresh ? 1 : 0;
    const comps = connectedComponents(mask, pw, ph);
    const boxes = [];
    for (const c of comps) {
      // Mean probability over the component's bounding box (PP-OCR "fast" score).
      let sum = 0, n = 0;
      for (let y = c.minY; y <= c.maxY; y++) {
        for (let x = c.minX; x <= c.maxX; x++) { sum += probAt(x, y); n++; }
      }
      if (n === 0 || sum / n < DET.boxThresh) continue;
      let x0 = c.minX, y0 = c.minY, x1 = c.maxX, y1 = c.maxY;
      const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
      const delta = (bw * bh * DET.unclip) / (2 * (bw + bh));
      x0 -= delta; y0 -= delta; x1 += delta; y1 += delta;
      // Back to original pixels.
      const ox0 = Math.max(0, Math.floor(x0 / shape.scaleX));
      const oy0 = Math.max(0, Math.floor(y0 / shape.scaleY));
      const ox1 = Math.min(imgW - 1, Math.ceil(x1 / shape.scaleX));
      const oy1 = Math.min(imgH - 1, Math.ceil(y1 / shape.scaleY));
      if (ox1 - ox0 < 3 || oy1 - oy0 < 3) continue;
      boxes.push({ x0: ox0, y0: oy0, x1: ox1, y1: oy1 });
    }
    boxes.sort((a, b) => (a.y0 - b.y0) || (a.x0 - b.x0));
    return boxes;
  }

  function decodeCTC(logits, steps, classes, dict) {
    let text = '';
    let probSum = 0, probCount = 0, prev = -1;
    for (let t = 0; t < steps; t++) {
      const base = t * classes;
      let best = 0, bestP = logits[base];
      for (let c = 1; c < classes; c++) {
        const p = logits[base + c];
        if (p > bestP) { bestP = p; best = c; }
      }
      if (best !== 0 && best !== prev) {
        if (best === classes - 1) text += ' ';
        else if (best - 1 < dict.length) text += dict[best - 1];
        probSum += bestP; probCount++;
      }
      prev = best;
    }
    return { text: text.trim(), score: probCount ? probSum / probCount : 0 };
  }

  async function createPPOCR(ort, opts) {
    const sessionOptions = { executionProviders: [opts.provider || 'wasm'], graphOptimizationLevel: 'all' };
    const det = await ort.InferenceSession.create(opts.det, sessionOptions);
    const rec = await ort.InferenceSession.create(opts.rec, sessionOptions);
    const dict = opts.dict;
    const classes = dict.length + 2; // blank at 0, space last

    async function recognize(rgb, imgW, imgH) {
      const timings = {};
      let t0 = Date.now();

      const shape = detShape(imgW, imgH);
      const detInput = resizeRGB(rgb, imgW, imgH, shape.rw, shape.rh);
      const detTensor = new ort.Tensor('float32',
        toCHW(detInput, shape.rw, shape.rh, 0.5, 0.5), [1, 3, shape.rh, shape.rw]);
      const detOut = await det.run({ [det.inputNames[0]]: detTensor });
      const prob = detOut[det.outputNames[0]].data;
      const dims = detOut[det.outputNames[0]].dims; // [1,1,ph,pw]
      const ph = dims[2], pw = dims[3];
      timings.det_ms = Date.now() - t0;

      t0 = Date.now();
      const boxes = detPostprocess(prob, pw, ph, shape, imgW, imgH,
        (x, y) => prob[y * pw + x]);
      timings.det_post_ms = Date.now() - t0;

      t0 = Date.now();
      const results = [];
      for (const b of boxes) {
        const cw = b.x1 - b.x0 + 1, ch = b.y1 - b.y0 + 1;
        let rw = Math.max(8, Math.round((REC_HEIGHT * cw) / ch));
        let rh = REC_HEIGHT;
        if (rw > REC_MAX_WIDTH) {
          // Keep REC_HEIGHT: the recognition model expects 48 px. Squeezing
          // the height (as the spike did) breaks very wide merged boxes.
          rw = REC_MAX_WIDTH;
        }
        const crop = new Uint8Array(cw * ch * 3);
        for (let y = 0; y < ch; y++) {
          const srcRow = ((b.y0 + y) * imgW + b.x0) * 3;
          crop.set(rgb.subarray(srcRow, srcRow + cw * 3), y * cw * 3);
        }
        const resized = resizeRGB(crop, cw, ch, rw, rh);
        const tensor = new ort.Tensor('float32', toCHW(resized, rw, rh, 0.5, 0.5), [1, 3, rh, rw]);
        const out = await rec.run({ [rec.inputNames[0]]: tensor });
        const logits = out[rec.outputNames[0]].data;
        const [, steps, cls] = out[rec.outputNames[0]].dims;
        const { text, score } = decodeCTC(logits, steps, cls, dict);
        if (!text || score < REC_MIN_SCORE) continue;
        results.push({
          box: [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]],
          text,
          score,
        });
      }
      timings.rec_ms = Date.now() - t0;
      timings.boxes = boxes.length;
      return { results, timings };
    }

    return { recognize };
  }

  return { createPPOCR, resizeRGB, rgbaToRgb, decodeCTC, detShape };
});
