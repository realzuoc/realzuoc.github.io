// Keep model downloads and inference off the UI thread. Only these public
// assets are requested, independent of the file name, image and EXIF data.
const runtime = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/";
const models = {
  japan: {
    base: "https://huggingface.co/pajaritos/bird-species-jp/resolve/f1c80f1cc71a6a71ca5dd9b36ebaee43996ac8da/",
    weights: "onnx/model.onnx",
    labels: "metadata.json",
    size: 320,
  },
  world: {
    base: "https://huggingface.co/warden123/BirdTrace-FastViT-MA36-10K/resolve/b10cd28e58d6d8460c11b8b69b56f1a9ed2195d2/",
    weights: "model.onnx",
    labels: "classes.json",
    size: 384,
  },
};

async function get(url) {
  const response = await fetch(url, { credentials: "omit", signal: AbortSignal.timeout(180000) });
  if (!response.ok) throw new Error("Download failed");
  return response;
}

async function load(region) {
  const model = models[region];
  const [ort, weights, data] = await Promise.all([
    import(runtime + "ort.wasm.min.mjs"),
    get(model.base + model.weights).then(r => r.arrayBuffer()),
    get(model.base + model.labels).then(r => r.json()),
  ]);
  ort.env.wasm.wasmPaths = runtime;
  ort.env.wasm.numThreads = 1;
  const session = await ort.InferenceSession.create(weights, { executionProviders: ["wasm"] });
  const names = region === "japan"
    ? data.labels.map(([, name]) => name)
    : data.map(row => row.species_name.replaceAll("_", " "));
  return { ort, session, names };
}

function pixels(bitmap, region) {
  const { size } = models[region];
  const ctx = new OffscreenCanvas(size, size).getContext("2d");
  const side = Math.min(bitmap.width, bitmap.height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2,
    side, side, 0, 0, size, size);
  const rgba = ctx.getImageData(0, 0, size, size).data;
  const plane = size * size;
  const rgb = new Float32Array(plane * 3);
  // Pajaritos uses interleaved RGB bytes as floats. BirdTrace uses three
  // separate planes scaled to [0,1] with normalization inside the graph.
  for (let i = 0; i < plane; i++) {
    for (let c = 0; c < 3; c++) {
      if (region === "japan") rgb[i * 3 + c] = rgba[i * 4 + c];
      else rgb[c * plane + i] = rgba[i * 4 + c] / 255;
    }
  }
  return rgb;
}

let classifier;
async function identify({ id, file, region }) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    postMessage({ id, invalid: true });
    return;
  }

  try {
    const { size } = models[region];
    const input = pixels(bitmap, region);
    bitmap.close();
    classifier ??= load(region);
    const { ort, session, names } = await classifier;
    const shape = region === "japan" ? [1, size, size, 3] : [1, 3, size, size];
    const output = await session.run({ image: new ort.Tensor("float32", input, shape) });
    const logits = output[session.outputNames[0]].data;
    if (logits.length !== names.length) throw new Error("Incompatible labels");
    const max = Math.max(...logits);
    const scores = Array.from(logits, x => Math.exp(x - max));
    const total = scores.reduce((a, b) => a + b);
    if (!total) throw new Error("Invalid scores");
    const matches = names.map((name, i) => ({ name, score: scores[i] / total }))
      .sort((a, b) => b.score - a.score).slice(0, 3);
    postMessage({ id, matches });
  } catch {
    postMessage({ id, failed: true });
  }
}

// One worker per model, one photo at a time to bound peak memory.
let queue = Promise.resolve();
self.onmessage = ({ data }) => { queue = queue.then(() => identify(data)); };
