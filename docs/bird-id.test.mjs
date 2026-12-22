// Run with Node 22.7+ via node --test docs/bird-id.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { capture, recordCSV, validName } from "../assets/birds/records.js";

test("keeps camera time and signed coordinates without inventing missing EXIF", () => {
  assert.deepEqual(capture(), {});
  assert.deepEqual(capture({ latitude: 10 }), {});
  assert.deepEqual(capture({
    DateTimeOriginal: "2025:01:02 00:03:04", latitude: 0, longitude: -72.5,
  }), { date: "2025-01-02", time: "00:03", lat: "0.000000", lon: "-72.500000" });
});

const outing = {
  date: "2025-01-02", time: "08:30", place: "Ueno Park", region: "jp-13",
  protocol: "Stationary", minutes: "35", observers: "2", miles: "1.5",
};

test("one headerless 19-column eBird record per species, independent of photo count", () => {
  assert.equal(recordCSV(outing, ["mallard ", "Mallard", "Common Kingfisher"]),
    "Mallard,,,X,,Ueno Park,,,01/02/2025,08:30,13,JP,Stationary,2,35,N,,,\r\n" +
    "Common Kingfisher,,,X,,Ueno Park,,,01/02/2025,08:30,13,JP,Stationary,2,35,N,,,\r\n");
});

test("only includes applicable effort fields and supports a country without subdivisions", () => {
  const visit = { ...outing, protocol: "Incidental", region: "SG", lat: "1.32", lon: "103.80", place: "Park" };
  assert.equal(recordCSV(visit, ["Mallard"]),
    "Mallard,,,X,,Park,1.32,103.80,01/02/2025,08:30,,SG,Incidental,,,N,,,\r\n");
  assert.ok(recordCSV({ ...outing, protocol: "Traveling" }, ["Mallard"]).endsWith(",Traveling,2,35,N,1.5,,\r\n"));
});

test("blocks names that would break eBird's CSV or trigger spreadsheet formulas", () => {
  for (const name of [" ", "name,here", 'a"b', "a\nb", "  =1", "@x", "-1", "+20"]) {
    assert.equal(validName(name), false);
  }
  assert.equal(validName("Steller's Sea-Eagle"), true);
});
