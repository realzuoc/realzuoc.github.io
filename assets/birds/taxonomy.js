import { renames, splits } from "./label-changes.js";

// Read once per unlocked session. No image, coordinates or search text leave
// the device in this request. Use the same English locale as the companion.
export const endpoint = "https://api.ebird.org/v2/ref/taxonomy/ebird?fmt=json&locale=en&cat=species,hybrid,form,domestic";

export async function loadTaxonomy() {
  const response = await fetch(endpoint, {
    credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error("eBird taxonomy unavailable");
  const catalog = indexTaxonomy(await response.json());
  if (catalog.size < 10000) throw new Error("Incomplete eBird taxonomy");
  return catalog;
}

// Tolerate model punctuation, diacritics and British spelling. Never pick
// a species by edit distance, substring, or a colliding lookup key.
function key(name) {
  return name.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "")
    .replace(/[\s._'’()‐‑–-]/g, "").replaceAll("grey", "gray");
}

export function indexTaxonomy(rows) {
  const codes = new Map();
  const names = new Map();
  const alternatives = new Map();
  const entries = [];
  function add(label, bird) {
    const k = key(label);
    names.set(k, names.has(k) && names.get(k) !== bird ? null : bird);
  }
  for (const { comName: name, sciName: sci, speciesCode: code, category } of rows) {
    if (!["species", "hybrid", "form", "domestic"].includes(category)) continue;
    if (!/^[a-z0-9]+$/.test(code) || codes.has(code) || !name || !sci ||
        /[",\r\n]/.test(name + sci) || /^[=+@-]/.test(name)) throw new Error("Invalid taxon");
    const bird = { name, sci, code, category };
    codes.set(code, bird);
    add(name, bird);
    add(code, bird);
    if (category === "species") add(sci, bird);
    entries.push({ bird, keys: [key(name), key(sci), code] });
  }
  for (const [name, code] of Object.entries(renames)) {
    const bird = codes.get(code);
    if (bird && !names.has(key(name))) add(name, bird);
  }
  for (const [label, ids] of Object.entries(splits)) {
    alternatives.set(key(label), ids.map(id => codes.get(id)).filter(Boolean));
  }
  // eBird's spreadsheet import guide asks for a specific Rock Pigeon form.
  const pigeonForms = ["rocpig1", "rocpig2"].map(id => codes.get(id)).filter(Boolean);
  function resolve(value) {
    const bird = names.get(key(value));
    return bird?.code === "rocpig" ? null : bird || null;
  }
  function predict({ name, sci }) {
    const options = alternatives.get(key(name));
    if (options) return { options };
    const scientific = sci && names.get(key(sci));
    const common = names.get(key(name));
    if (scientific && common && scientific !== common) return { options: [scientific, common] };
    const bird = scientific || common;
    if (bird?.code === "rocpig") return { options: pigeonForms };
    return bird ? { bird } : { options: [] };
  }
  function search(value) {
    const query = key(value);
    if (query.length < 2) return [];
    const exact = resolve(value);
    const hits = new Set(exact ? [exact] : []);
    for (const { bird, keys } of entries) {
      if (hits.size >= 12) break;
      if (bird.code !== "rocpig" && keys.some(k => k.includes(query))) hits.add(bird);
    }
    return [...hits];
  }
  return { resolve, predict, search, size: codes.size };
}
