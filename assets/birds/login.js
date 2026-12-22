import { unlock } from "./lock.js";

const byId = id => document.getElementById(id);
const form = byId("login");
const submit = form.querySelector("button");
const feedback = byId("feedback");
const session = byId("session");
const scriptURL = text => URL.createObjectURL(new Blob([text], { type: "text/javascript" }));

// A full reload discards the worker, in-memory modules, photos and blob URLs.
function signOut() {
  session.hidden = true;
  location.reload();
}

function startSession() {
  byId("sign-in").remove();
  session.hidden = false;
  byId("lock").onclick = signOut;
  byId("choose").focus({ preventScroll: true });

  const timeout = 15 * 60 * 1000;
  let last = Date.now();
  let timer = setTimeout(signOut, timeout);
  function check(event) {
    if (Date.now() - last >= timeout) return signOut();
    if (!event.isTrusted || event.type === "visibilitychange") return;
    last = Date.now();
    clearTimeout(timer);
    timer = setTimeout(signOut, timeout);
  }
  for (const event of ["keydown", "pointerdown", "wheel", "drop", "input", "visibilitychange"]) {
    document.addEventListener(event, check, { passive: true });
  }
  // Do not restore the open tool from the browser's back/forward cache.
  window.addEventListener("pagehide", () => { session.hidden = true; });
  window.addEventListener("pageshow", event => { if (event.persisted) signOut(); });
}

async function openTool(files) {
  const [app, records] = await Promise.all([
    import(scriptURL(files["app.js"])),
    import(scriptURL(files["records.js"])),
  ]);
  byId("tool").innerHTML = files["view.html"];
  app.default(scriptURL(files["identify.js"]), records);
  startSession();
}

form.onsubmit = async event => {
  event.preventDefault();
  if (submit.disabled) return;
  const file = byId("owner").files[0];
  const username = byId("username").value.trim();
  const password = byId("password").value;
  byId("password").value = "";
  submit.disabled = true;
  submit.textContent = "Signing in…";
  feedback.textContent = "";
  let message = "Couldn’t load Bird ID. Check your connection and retry.";
  try {
    const response = await fetch(new URL("./tool.bin", import.meta.url), { credentials: "omit" });
    if (!response.ok) throw new Error();
    const bytes = new Uint8Array(await response.arrayBuffer());
    message = "Couldn’t sign in. Check your username, password and key file.";
    if (!file || file.size > 128) throw new Error();
    const files = await unlock(bytes, (await file.text()).trim(), username, password);
    form.reset();
    message = "Couldn’t start Bird ID. Reload this page and try again.";
    await openTool(files);
  } catch {
    byId("tool").replaceChildren();
    feedback.textContent = message;
    submit.disabled = false;
    submit.textContent = "Sign in";
    byId("password").focus();
  }
};

if (crypto.subtle) {
  submit.disabled = false;
} else {
  feedback.textContent = "Open this page over HTTPS in a browser with Web Crypto support.";
}
