import test from "node:test";
import assert from "node:assert/strict";
import { indexTaxonomy } from "../assets/birds/taxonomy.js";

const entry = (comName, sciName, speciesCode, category = "species") =>
  ({ comName, sciName, speciesCode, category });
const rows = [
  entry("Gray Heron", "Ardea cinerea", "graher1"),
  entry("Japanese Woodpecker", "Picus awokera", "japwoo1"),
  entry("Abbott's Babbler", "Malacocincla abbotti", "abbbab1"),
  entry("Saltmarsh Willet", "Tringa semipalmata", "willet2"),
  entry("Prairie Willet", "Tringa inornata", "willet3"),
  entry("European Robin", "Erithacus rubecula", "eurrob1"),
  entry("Canary Islands Robin", "Erithacus superbus", "cairob1"),
  entry("Rock Pigeon", "Columba livia", "rocpig"),
  entry("Rock Pigeon (Feral Pigeon)", "Columba livia (Feral Pigeon)", "rocpig1", "domestic"),
  entry("Rock Pigeon (Wild type)", "Columba livia (Wild type)", "rocpig2", "form"),
];
const index = indexTaxonomy(rows);

test("Japanese labels use scientific names even if the English label changes", () => {
  const { bird } = index.predict({ sci: "Picus awokera", name: "Old label" });
  assert.equal(bird.name, "Japanese Woodpecker");
  assert.equal(index.resolve("Japanese Green Woodpecker"), bird);
  assert.equal(index.resolve("JAPWOO1"), bird);
});

test("model spelling variations resolve to exact eBird entries", () => {
  assert.equal(index.predict({ name: "Abbotts_Babbler" }).bird.name, "Abbott's Babbler");
  assert.equal(index.resolve("Grey Heron"), index.resolve("Ardea cinerea"));
  assert.equal(index.resolve("heron"), null);
  assert.equal(index.resolve("Imaginary bird"), null);
  assert.equal(index.search("cinerea")[0].name, "Gray Heron");
});

test("split labels require a choice even when one child kept the old name", () => {
  assert.deepEqual(index.predict({ name: "Willet" }).options.map(b => b.code), ["willet2", "willet3"]);
  assert.equal(index.resolve("Willet"), null);
  assert.equal(index.predict({ name: "European Robin" }).bird, undefined);
  assert.equal(index.resolve("European Robin").code, "eurrob1");
  assert.equal(index.predict({ name: "Rock Pigeon" }).options.length, 2);
  assert.equal(index.resolve("rocpig"), null);
});

test("conflicting identifiers and normalized name collisions cannot auto-select", () => {
  assert.equal(index.predict({ name: "Gray Heron", sci: "Picus awokera" }).options.length, 2);
  const ambiguous = indexTaxonomy([...rows, entry("Grey Heron", "Example species", "example")]);
  assert.equal(ambiguous.resolve("Gray Heron"), null);
  assert.equal(ambiguous.resolve("graher1").sci, "Ardea cinerea");
  assert.equal(indexTaxonomy([]).resolve("Japanese Green Woodpecker"), null);
});
