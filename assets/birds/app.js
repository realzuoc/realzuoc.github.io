import { capture, groupSpecies, recordCSV, validName } from "./records.js";

const byId = id => document.getElementById(id);
const form = byId("visit");
const fields = form.elements;
const model = byId("model");
const photos = new Map();
const edited = new Set();
let nextId = 0;
let worker;

function refresh() {
  const items = [...photos.values()];
  form.hidden = !items.length;
  const pending = items.filter(item => item.pending || item.reading).length;
  const groups = groupSpecies(items.map(item => item.input.value));
  byId("summary").textContent = `${items.length} photo${items.length === 1 ? "" : "s"} · ${groups.length} species`;
  byId("status").textContent = pending
    ? `Loading model and identifying photos… ${pending} remaining`
    : "Check each suggestion. Scores rank possible matches, and even a high score can be wrong. Change the model to try again.";
  fields.reviewed.disabled = !!pending;
  fields.reviewed.checked = false;
  form.querySelectorAll("button[value]").forEach(button => button.disabled = !!pending);
  byId("export-status").textContent = "";
}

function applyMetadata() {
  const tags = [...photos.values()].map(item => item.tags);
  const dates = tags.filter(t => t.date).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const gps = dates.find(t => t.lat) || tags.find(t => t.lat);
  for (const key of ["date", "time", "lat", "lon"]) {
    if (!edited.has(key)) {
      const source = key === "date" || key === "time" ? dates[0] : gps;
      fields[key].value = source?.[key] ?? "";
    }
  }
  fields.lat.required = !!fields.lon.value;
  fields.lon.required = !!fields.lat.value;
  const mixed = dates.some(t => t.date !== dates[0].date);
  byId("conflict").textContent = mixed
    ? "Camera dates differ. Remove photos from other days or correct the date if the camera was wrong."
    : "";
  fields.reviewed.checked = false;
}

async function readMetadata(item) {
  try {
    const exifr = await import("https://cdn.jsdelivr.net/npm/exifr@7.1.3/dist/lite.esm.mjs");
    item.tags = capture(await exifr.parse(item.file, { reviveValues: false }));
  } catch {
    // Missing or unreadable EXIF must not prevent manual entry.
  }
  if (!photos.has(item.id)) return;
  item.reading = false;
  const { date, time, lat, lon } = item.tags;
  item.row.querySelector(".metadata").textContent = [
    date ? `${date} · ${time}` : "No capture date", lat ? `${lat}, ${lon}` : "No GPS",
  ].join(" · ");
  applyMetadata();
  refresh();
}

function remove(item) {
  URL.revokeObjectURL(item.url);
  item.row.remove();
  photos.delete(item.id);
  if (!photos.size) {
    worker?.terminate();
    worker = null;
    form.reset();
    fields.place.setCustomValidity("");
    updateProtocol();
    edited.clear();
  }
  applyMetadata();
  refresh();
}

function result({ id, matches, invalid }) {
  const item = photos.get(id);
  if (!item) return;
  if (invalid) {
    byId("errors").textContent = `Cannot read ${item.file.name}. Choose a valid JPEG or PNG.`;
    remove(item);
    return;
  }
  const { input, choices } = item;
  item.pending = false;
  input.disabled = false;
  input.placeholder = "Enter a common name";
  if (!matches) {
    choices.textContent = "Identification failed. Check your connection or enter the species manually.";
    const retry = document.createElement("button");
    retry.type = "button";
    retry.textContent = "Retry identification";
    retry.onclick = restart;
    choices.append(retry);
  } else {
    if (!item.edited) input.value = matches[0].name;
    validateText(input);
    for (const { name, score } of matches) {
      const button = document.createElement("button");
      button.type = "button";
      const percent = score < 0.01 ? "<1" : score > 0.99 ? ">99" : Math.round(score * 100);
      button.textContent = `${name} · ${percent}%`;
      button.onclick = () => {
        input.value = name;
        input.dispatchEvent(new Event("input", { bubbles: true }));
      };
      choices.append(button);
    }
    if (matches[0].score < 0.81) choices.prepend("Uncertain match");
  }
  refresh();
}

function identify(item) {
  item.pending = true;
  if (!item.edited) item.input.value = "";
  item.input.disabled = true;
  item.choices.replaceChildren();
  if (!worker) {
    worker = new Worker(new URL("./identify.js", import.meta.url), { type: "module" });
    worker.onmessage = event => result(event.data);
    worker.onerror = () => {
      for (const photo of photos.values()) if (photo.pending) result({ id: photo.id });
      worker.terminate();
      worker = null;
    };
  }
  worker.postMessage({ id: item.id, file: item.file, region: model.value });
}

function restart() {
  worker?.terminate();
  worker = null;
  photos.forEach(identify);
  refresh();
}
model.onchange = restart;

function validateText(input) {
  input.setCustomValidity(validName(input.value) ? "" : "Enter a name without commas, quotes or a leading formula symbol.");
}

function addFiles(files) {
  const skipped = [];
  for (const file of files) {
    if (!["image/jpeg", "image/png"].includes(file.type) || !file.size || file.size > 20000000) {
      skipped.push(file.name);
      continue;
    }
    const row = byId("photo").content.firstElementChild.cloneNode(true);
    const input = row.querySelector("input");
    const item = {
      id: nextId++, file, row, input, tags: {}, url: URL.createObjectURL(file),
      choices: row.querySelector(".matches"), reading: true,
    };
    const image = row.querySelector("img");
    image.src = item.url;
    image.alt = file.name;
    row.querySelector(".filename").textContent = file.name;
    row.querySelector(".remove").onclick = () => remove(item);
    input.oninput = () => {
      item.edited = true;
      validateText(input);
      refresh();
    };
    byId("photos").append(row);
    photos.set(item.id, item);
    readMetadata(item);
    identify(item);
  }
  byId("errors").textContent = skipped.length
    ? `Skipped ${skipped.join(", ")}. Choose JPEG or PNG files up to 20 MB each.` : "";
  refresh();
}

byId("choose").onclick = () => byId("files").click();
byId("files").onchange = event => {
  addFiles(event.target.files);
  event.target.value = "";
};
byId("clear").onclick = () => {
  photos.forEach(remove);
  byId("errors").textContent = "";
};
const drop = byId("drop");
drop.ondragover = event => {
  event.preventDefault();
  drop.classList.add("over");
};
drop.ondragleave = () => drop.classList.remove("over");
drop.ondrop = event => {
  event.preventDefault();
  drop.classList.remove("over");
  addFiles(event.dataTransfer.files);
};

function updateProtocol() {
  const protocol = fields.protocol.value;
  const effort = ["Stationary", "Traveling"].includes(protocol);
  fields.time.required = effort;
  for (const field of [fields.observers, fields.minutes, fields.miles]) {
    field.disabled = field === fields.miles ? protocol !== "Traveling" : !effort;
    field.parentElement.hidden = field.disabled;
  }
}
fields.protocol.onchange = updateProtocol;
form.oninput = ({ target }) => {
  if (target === fields.reviewed) return;
  byId("export-status").textContent = "";
  fields.reviewed.checked = false;
  edited.add(target.name);
  if (target === fields.place) validateText(target);
  if (target === fields.lat || target === fields.lon) {
    edited.add("lat");
    edited.add("lon");
    fields.lat.required = !!fields.lon.value;
    fields.lon.required = !!fields.lat.value;
  }
};

// Store originals without recompressing them or using user input as a ZIP path.
async function archive(csv, files) {
  const { Zip, ZipPassThrough, strToU8 } = await import("https://cdn.jsdelivr.net/npm/fflate@0.8.2/esm/browser.js");
  const parts = [];
  const zip = new Zip((error, data) => {
    if (error) throw error;
    parts.push(data);
  });
  function append(name, data) {
    const entry = new ZipPassThrough(name);
    zip.add(entry);
    entry.push(data, true);
  }
  append("ebird.csv", strToU8(csv));
  for (const [index, { name, file }] of files.entries()) {
    const species = name.replace(/[^a-zA-Z0-9 -]/g, "_");
    const extension = file.type === "image/png" ? "png" : "jpg";
    append(`photos/${species}-${index + 1}.${extension}`, new Uint8Array(await file.arrayBuffer()));
  }
  zip.end();
  return new Blob(parts, { type: "application/zip" });
}

form.onsubmit = async event => {
  event.preventDefault();
  const visit = Object.fromEntries(new FormData(form));
  const files = [...photos.values()].map(item => ({ name: item.input.value.trim(), file: item.file }));
  if (!visit.reviewed || !files.length) return;
  const csv = recordCSV(visit, files.map(item => item.name));
  const status = byId("export-status");
  const bundle = event.submitter?.value === "zip";
  status.textContent = "Preparing download…";
  try {
    const blob = bundle ? await archive(csv, files) : new Blob([csv], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `ebird-${visit.date}.${bundle ? "zip" : "csv"}`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    status.textContent = bundle
      ? "Unzip the download. Import ebird.csv first, then attach the species-labeled originals on eBird."
      : "CSV ready. Follow the steps below to submit it on eBird.";
  } catch {
    status.textContent = "Couldn’t prepare the download. Try the CSV alone and use your original photos.";
  }
};
