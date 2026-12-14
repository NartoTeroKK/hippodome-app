/**
 * PP-OCRv4 engine: self-hosted onnxruntime-web (wasm ESM) + the spike's
 * ppocr.js pipeline. Everything is served from this origin; no runtime service.
 *
 * Loading is lazy: the 15.63 MB model set is fetched on the first import.
 */
import type { Token } from './extract';
import { rgbaToRgbInPlace, targetSize } from './preprocess';

type OrtLike = {
  env: { wasm: { wasmPaths: string; numThreads: number; simd: boolean } };
  InferenceSession: unknown;
  Tensor: unknown;
};

export type OcrEngine = {
  recognize: (
    rgb: Uint8Array,
    width: number,
    height: number,
  ) => Promise<{ results: Token[]; timings?: Record<string, number> }>;
};

const asset = (path: string) =>
  new URL(`${import.meta.env.BASE_URL}${path}`, document.baseURI).href;

let enginePromise: Promise<OcrEngine> | null = null;

export function loadOcrEngine(): Promise<OcrEngine> {
  if (!enginePromise) {
    enginePromise = (async () => {
      const ort = (await import(/* @vite-ignore */ asset('vendor/ort/ort.wasm.min.mjs'))) as OrtLike;
      ort.env.wasm.wasmPaths = new URL(`${import.meta.env.BASE_URL}vendor/ort/`, document.baseURI).href;
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.simd = true;

      // The pipeline is a UMD script; importing it in a module realm assigns it
      // to globalThis.
      (globalThis as Record<string, unknown>).ort = ort;
      await import(/* @vite-ignore */ asset('vendor/ppocr/ppocr.js'));
      const ppocr = (globalThis as Record<string, unknown>).createPPOCR as {
        createPPOCR: (
          ortModule: OrtLike,
          options: { det: Uint8Array; rec: Uint8Array; dict: string[] },
        ) => OcrEngine;
      };

      const fetchBytes = async (name: string) => {
        const response = await fetch(asset(`models/${name}`));
        if (!response.ok) throw new Error(`modello OCR non disponibile (${name})`);
        return new Uint8Array(await response.arrayBuffer());
      };
      const fetchText = async (name: string) => {
        const response = await fetch(asset(`models/${name}`));
        if (!response.ok) throw new Error(`dizionario OCR non disponibile (${name})`);
        return response.text();
      };
      const [det, rec, dict] = await Promise.all([
        fetchBytes('det.onnx'),
        fetchBytes('rec.onnx'),
        fetchText('dict.txt'),
      ]);

      return ppocr.createPPOCR(ort, { det, rec, dict: dict.split('\n') });
    })().catch((error) => {
      // A failed first load (offline, 404, WASM crash) must not poison retries.
      enginePromise = null;
      throw error;
    });
  }
  return enginePromise;
}

export type RecognizeResult = { tokens: Token[]; width: number; height: number; ms: number };

/** Downscales to ≤1600 px, runs OCR, returns tokens in the downscaled space. */
export async function recognizeImage(
  source: CanvasImageSource,
  width: number,
  height: number,
  maxDim = 1600,
): Promise<RecognizeResult> {
  const size = targetSize(width, height, maxDim);
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('2d canvas unavailable');
  context.drawImage(source, 0, 0, size.width, size.height);

  const data = context.getImageData(0, 0, size.width, size.height);
  // The backing store is only needed for the pixel copy; release it before
  // the (long) wasm inference so it is not kept alive by the canvas element.
  canvas.width = 0;
  canvas.height = 0;
  const rgb = rgbaToRgbInPlace(data.data, size.width * size.height);
  const engine = await loadOcrEngine();
  const started = performance.now();
  const { results } = await engine.recognize(rgb, size.width, size.height);
  return { tokens: results, width: size.width, height: size.height, ms: Math.round(performance.now() - started) };
}
