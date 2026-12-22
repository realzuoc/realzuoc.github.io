// Preserve camera-local time. Parsing EXIF as UTC can move a sighting to
// a different calendar day in the browser's time zone.
export function capture(tags = {}) {
  const stamp = /^(\d{4}):(\d\d):(\d\d) (\d\d:\d\d)/.exec(tags.DateTimeOriginal);
  const result = {};
  if (stamp) {
    result.date = stamp.slice(1, 4).join("-");
    result.time = stamp[4];
  }
  if (Number.isFinite(tags.latitude) && Number.isFinite(tags.longitude)) {
    result.lat = tags.latitude.toFixed(6);
    result.lon = tags.longitude.toFixed(6);
  }
  return result;
}

export function groupSpecies(names) {
  const groups = new Map();
  for (const raw of names) {
    const name = raw.trim().replace(/\s+/g, " ");
    if (name) groups.set(name.toLowerCase(), name);
  }
  return [...groups.values()];
}

// eBird forbids quotation marks. Avoid fields that need CSV quoting and
// names that a spreadsheet would interpret as formulas.
export function validName(value) {
  return !!value.trim() && !/[",\r\n]/.test(value) && !/^[=+@-]/.test(value.trim());
}

export function recordCSV(visit, species) {
  const [year, month, day] = visit.date.split("-");
  const [country, state = ""] = visit.region.trim().toUpperCase().split("-");
  const effort = ["Stationary", "Traveling"].includes(visit.protocol);
  // eBird Record Format A–S, no header. Photo count is not bird count.
  const rows = groupSpecies(species).map(name => [
    name, "", "", "X", "", visit.place.trim(), visit.lat, visit.lon,
    [month, day, year].join("/"), visit.time, state, country, visit.protocol,
    effort ? visit.observers : "", effort ? visit.minutes : "", "N",
    visit.protocol === "Traveling" ? visit.miles : "", "", "",
  ].join(","));
  return rows.join("\r\n") + "\r\n";
}
