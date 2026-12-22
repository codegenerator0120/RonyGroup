// The reading model, off the main thread: turns sentences into meaning vectors (384 numbers each).
// all-MiniLM-L6-v2, quantized (about 23 MB). Downloaded once from the Hugging Face hub, then cached by the browser.
import { env, pipeline, type FeatureExtractionPipeline } from "@huggingface/transformers";

export const MODEL = "Xenova/all-MiniLM-L6-v2";

export type WorkerIn = { t: "load" } | { t: "embed"; id: number; texts: string[] };
export type WorkerOut =
  | { t: "loading"; loaded: number; total: number }
  | { t: "ready"; ms: number }
  | { t: "failed"; error: string }
  | { t: "progress"; id: number; done: number; total: number }
  | { t: "vectors"; id: number; dim: number; data: Float32Array };

env.allowLocalModels = false;

let extractor: Promise<FeatureExtractionPipeline> | null = null;
const post = (m: WorkerOut, transfer: Transferable[] = []) => (self as unknown as Worker).postMessage(m, transfer);

function load() {
  if (extractor) return extractor;
  const t0 = performance.now();
  extractor = pipeline("feature-extraction", MODEL, {
    device: "wasm",
    dtype: "q8",
    progress_callback: (p) => {
      if (p.status === "progress_total") post({ t: "loading", loaded: p.loaded, total: p.total });
    },
  }) as Promise<FeatureExtractionPipeline>;
  extractor.then(
    () => post({ t: "ready", ms: Math.round(performance.now() - t0) }),
    (e) => {
      extractor = null;
      post({ t: "failed", error: String(e?.message ?? e) });
    },
  );
  return extractor;
}

self.onmessage = async (e: MessageEvent<WorkerIn>) => {
  const m = e.data;
  if (m.t === "load") return void load().catch(() => {});
  if (m.t === "embed") {
    try {
      const ex = await load();
      const dim = 384;
      const data = new Float32Array(m.texts.length * dim);
      const BATCH = 16;
      for (let i = 0; i < m.texts.length; i += BATCH) {
        const out = await ex(m.texts.slice(i, i + BATCH), { pooling: "mean", normalize: true });
        data.set(out.data as Float32Array, i * dim);
        post({ t: "progress", id: m.id, done: Math.min(m.texts.length, i + BATCH), total: m.texts.length });
      }
      post({ t: "vectors", id: m.id, dim, data }, [data.buffer]);
    } catch (err) {
      post({ t: "failed", error: String((err as Error)?.message ?? err) });
    }
  }
};
