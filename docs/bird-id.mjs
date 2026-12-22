// Node 22.7+ only. Use a private directory outside this repository.
// Read the password from stdin so it never appears in shell arguments.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
import { deriveKey, unlock } from "../assets/birds/lock.js";

const [action, directory, keyFile, username] = process.argv.slice(2);
const root = fileURLToPath(new URL("../", import.meta.url));
const bundle = new URL("../assets/birds/tool.bin", import.meta.url);
const files = ["view.html", "app.js", "identify.js", "records.js", "bird-id.test.mjs"];
if (!username || !["pack", "unpack"].includes(action)) {
  throw new Error("Usage: node docs/bird-id.mjs pack|unpack PRIVATE_DIRECTORY KEY_FILE USERNAME");
}
for (const path of [directory, keyFile]) {
  if ((resolve(path) + sep).startsWith(root)) throw new Error("Use private paths outside the repository");
}
const owner = readFileSync(keyFile, "utf8").trim();
const password = readFileSync(0, "utf8").replace(/\r?\n$/, "");
if (!password) throw new Error("A password is required");

if (action === "pack") {
  const entries = files.map(name => [name, readFileSync(resolve(directory, name), "utf8")]);
  const data = JSON.stringify(Object.fromEntries(entries));
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const key = await deriveKey(owner, username, password, salt);
  const sealed = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, Buffer.from(data));
  writeFileSync(bundle, Buffer.concat([salt, iv, Buffer.from(sealed)]));
} else {
  const contents = await unlock(readFileSync(bundle), owner, username, password);
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  for (const name of files) {
    writeFileSync(resolve(directory, name), contents[name], { flag: "wx", mode: 0o600 });
  }
}
