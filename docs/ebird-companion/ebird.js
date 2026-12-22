// Use eBird's visible English-language forms in the dedicated transfer tab.
// Never operate on login, verification, licensing, correction or delete controls.
(async () => {
  const job = await chrome.runtime.sendMessage({ action: "connect" });
  if (!job) return;
  const send = (action, data = {}) => chrome.runtime.sendMessage({ id: job.id, action, ...data });
  const filename = "bird-id-" + job.id.slice(0, 12) + ".csv";
  const normalize = str => str.trim().replace(/[’‘]/g, "'").replace(/[‐‑–]/g, "-").replace(/\s+/g, " ").toLowerCase();
  const all = (root, selector) => [...root.querySelectorAll(selector)];
  const visible = el => el.getClientRects().length && getComputedStyle(el).visibility !== "hidden";
  const only = list => list.length === 1 ? list[0] : null;
  const text = el => normalize(el.innerText || el.value || el.getAttribute("aria-label") || "");
  const links = root => all(root, "a[href]").filter(a => visible(a) && a.origin === location.origin);
  const checklistId = url => url.pathname.match(/\/checklist\/(S\d+)\/?$/i)?.[1]?.toUpperCase();
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  let ended = false;
  let last = "";

  const panel = document.createElement("aside");
  const shadow = panel.attachShadow({ mode: "open" });
  shadow.innerHTML = `<style>
    :host { all:initial; position:fixed; bottom:16px; right:16px; z-index:2147483646;
      max-width:min(335px,88vw); font:15px/1.45 system-ui,sans-serif;
      border:1px solid #96b8b4; border-radius:12px; background:white; padding:16px;
      box-shadow:0 4px 18px #1234; color:#19393b; }
    p { margin:8px 0; } button { font:inherit; cursor:pointer; background:#056963;
      border:0; color:white; padding:6px 10px; border-radius:6px; margin:4px 5px 0 0; }
    #stop { background:#edf6f3; color:#194844; }
  </style><strong>Bird ID Companion</strong><p role="status"></p>
  <button id="stop">Stop</button>`;
  document.body.append(panel);
  const stop = shadow.querySelector("#stop");
  stop.onclick = event => {
    if (!event.isTrusted) return;
    if (!ended) finish("Stopped. Check eBird before retrying. Previous actions are unchanged.");
    panel.remove();
  };
  function show(message) {
    if (ended || message === last) return;
    last = message;
    shadow.querySelector("p").textContent = message;
    send("progress", { text: message }).catch(() => {});
  }
  function finish(message) {
    if (ended) return;
    ended = true;
    stop.textContent = "Close";
    shadow.querySelector("p").textContent = message;
    send("finish", { text: message }).catch(() => {});
  }
  function interrupt() {
    finish("Transfer interrupted. Check My Imports on eBird before trying again.");
  }
  async function claim() {
    if (ended || !await send("claim")) throw new Error();
    if (ended) throw new Error();
  }

  function attach(input, transfer) {
    input.files = transfer.files;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function isRecord(radio) {
    const label = [...radio.labels].map(text).join(" ") || radio.getAttribute("aria-label")
      || radio.nextSibling?.textContent?.trim() || radio.nextElementSibling?.textContent || "";
    return /^(ebird )?record format(\s*\(extended\))?$/i.test(normalize(label));
  }

  async function importChecklist() {
    const form = only(all(document, "form").filter(f => f.querySelector('input[type=file]') &&
      f.querySelector('input[type=radio]') && new URL(f.action || location.href).origin === location.origin));
    if (!form) {
      const link = only(links(document).filter(el => /^import (data|a file|spreadsheet data)$/.test(text(el))));
      if (link && link.href !== location.href && !/\/import\//.test(location.pathname)) {
        location.assign(link.href);
        ended = true;
        return;
      }
      show("Choose Submit → Import Data in this tab. Use eBird in English. Sign in directly on eBird if asked.");
      return;
    }

    const radio = only(all(form, 'input[type=radio]').filter(isRecord));
    const input = only(all(form, 'input[type=file]:not(:disabled)'));
    if (!radio || radio.disabled || !input || input.files.length) {
      show("Couldn’t identify an empty eBird Record Format form. Check the form before continuing.");
      return;
    }
    if (!radio.checked) radio.click();
    const submit = only(all(form, "button,input[type=submit],input[type=button],input[type=image]")
      .filter(el => visible(el) && /^import file$/.test(text(el) || normalize(el.alt || ""))));
    if (!radio.checked || !submit || submit.tagName === "A" ||
        (submit.formAction && new URL(submit.formAction).origin !== location.origin)) {
      show("Select eBird Record Format and check that Import File is available.");
      return;
    }
    const transfer = new DataTransfer();
    transfer.items.add(new File([job.csv], filename, { type: "text/csv" }));
    await claim();
    job.step = "processing";
    attach(input, transfer);
    show("Import requested. Wait for eBird to process it. Resolve any species or location prompts.");
    if (!form.isConnected || !radio.checked || !form.checkValidity() || submit.disabled ||
        input.files[0]?.name !== filename) {
      show("Check the file and Record Format on eBird. Click Import File if needed. Do not submit twice.");
      return;
    }
    submit.click();
  }

  function completedImport() {
    // Only trust checklist links associated with this exact import.
    const nodes = all(document, "h1,h2,h3,h4,strong,b,td,span,div,p,li,tr")
      .filter(el => visible(el) && text(el).includes(filename));
    const ids = new Set();
    let completed = false;
    for (const node of nodes) {
      const content = text(node);
      if (content.length >= 280 || content.split(".csv").length !== 2 ||
          !/\bcompleted\b/.test(content) || /not |incomplete|error|fail|fix |delete these/.test(content)) continue;
      completed = true;
      for (const link of links(node)) {
        const id = checklistId(link);
        if (id) ids.add(id);
      }
    }
    return completed ? { id: only([...ids]) } : null;
  }

  async function advance() {
    if (document.querySelector('input[type=password]')) return;
    if (job.step === "import") return importChecklist();
    const result = completedImport();
    if (result) {
      const id = result.id ? " · " + result.id : "";
      finish("Checklist import completed" + id + ". No photos were sent.");
    } else if (checklistId(location) || location.pathname.endsWith("/mychecklists")) {
      finish("Check My Checklists to confirm your import. No photos were sent.");
    } else {
      show("Waiting for eBird to complete " + filename + ". Resolve any import prompts. Check My Imports before retrying.");
    }
  }

  while (!ended) {
    try {
      if (!await send("active")) {
        panel.remove();
        return;
      }
      await advance();
    } catch { interrupt(); }
    if (!ended) await wait(1500);
  }
})();
