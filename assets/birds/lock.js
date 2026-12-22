// The random owner file is required even if somebody knows the short PIN.
// Both the offline packer and the browser use the same Web Crypto operations.
export async function deriveKey(owner, username, password, salt) {
  if (!/^[\da-f]{64}$/.test(owner)) throw new Error("Invalid key file");
  const data = new TextEncoder().encode(JSON.stringify([owner, username, password]));
  const material = await crypto.subtle.importKey("raw", data, "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 600000, hash: "SHA-256" },
    material, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]
  );
}

export async function unlock(bytes, owner, username, password) {
  const key = await deriveKey(owner, username, password, bytes.slice(0, 16));
  const clear = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: bytes.slice(16, 28) }, key, bytes.slice(28)
  );
  return JSON.parse(new TextDecoder().decode(clear));
}
