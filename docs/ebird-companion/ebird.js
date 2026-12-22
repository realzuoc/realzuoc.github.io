// Use eBird's visible English-language forms in the dedicated transfer tab.
// Never operate on login, verification, licensing, correction or delete controls.
(async () => {
  const job = await chrome.runtime.sendMessage({ action: "connect" });
  if (!job) return;
  const send = (action, data = {}) => chrome.runtime.sendMessage({ id: job.id, action, ...data });
  const filename = "bird-id-" + job.id.slice(0, 12) + ".csv";
  const [, , , , , place, , , date, time] = job.csv.split("\r\n")[0].split(",");
  const normalize = str => str.trim().replace(/\s+/g, " ").toLowerCase();
  const species = [...new Set(job.names.map(normalize))];
  const all = (root, selector) => [...root.querySelectorAll(selector)];
  const visible = el => el.getClientRects().length && getComputedStyle(el).visibility !== "hidden";
  const only = list => list.length === 1 ? list[0] : null;
  const text = el => normalize(el.innerText || el.value || el.getAttribute("aria-label") || "");
  const controls = (root, pattern) => all(root, 'a,button,input[type=submit],input[type=button],[role=button]')
    .filter(el => visible(el) && !el.disabled && pattern.test(text(el)));
  const links = root => all(root, "a[href]").filter(a => visible(a) && a.origin === location.origin);
  const checklistId = url => url.pathname.match(/\/checklist\/(S\d+)\/?$/i)?.[1]?.toUpperCase();
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  let ended = false;
  let last = "";
  let running = false;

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
  <button hidden id="continue"></button><button id="stop">Stop</button>`;
  document.body.append(panel);
  const next = shadow.querySelector("#continue");
  const stop = shadow.querySelector("#stop");
  stop.onclick = event => {
    if (!event.isTrusted) return;
    if (!ended) finish("Stopped. Check eBird before retrying. Previous actions are unchanged.");
    panel.remove();
  };
  function show(message, label, callback) {
    if (ended || message === last) return;
    last = message;
    shadow.querySelector("p").textContent = message;
    next.hidden = !callback;
    next.textContent = label || "";
    next.onclick = async event => {
      if (!event.isTrusted || running || ended) return;
      running = true;
      next.hidden = true;
      try { await callback(); } catch { interrupt(); }
      finally { running = false; }
    };
    send("progress", { text: message }).catch(() => {});
  }
  function finish(message) {
    if (ended) return;
    ended = true;
    next.hidden = true;
    stop.textContent = "Close";
    shadow.querySelector("p").textContent = message;
    send("finish", { text: message }).catch(() => {});
  }
  function interrupt() {
    finish("Transfer interrupted. Check the import and photos on eBird before trying again.");
  }
  async function claim(data = {}) {
    if (ended || !await send("claim", { step: job.step, ...data })) throw new Error();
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

  async function goToLists() {
    await claim();
    ended = true;
    location.assign("/mychecklists");
  }
  function importCompleted() {
    // Check only the row for this exact import, never a previous successful row.
    const nodes = all(document, "h1,h2,h3,h4,strong,b,td,span,div,p,li")
      .filter(el => el.childElementCount < 6 && visible(el) && text(el).includes(filename));
    for (const node of nodes) {
      const content = text(node);
      if (content.length < 280 && content.split(".csv").length === 2 &&
          content.includes(filename) && /\bcompleted\b/.test(content) &&
          !/not |incomplete|error|fail|fix |delete these/.test(content)) return true;
    }
    return false;
  }

  // Only follow an unambiguous outing. A date or place alone is insufficient.
  function sameOuting(node) {
    if (!date || !time || !place) return false;
    const [m, d, y] = date.split("/").map(Number);
    const [h, min] = time.split(":").map(Number);
    const day = new Date(y, m - 1, d);
    const content = text(node);
    const dates = [date, day.toLocaleDateString("en-US"), [y, date.slice(0,2), date.slice(3,5)].join("-")];
    for (const style of ["short", "long"]) {
      const month = day.toLocaleString("en-US", { month: style }).toLowerCase();
      dates.push(`${d} ${month} ${y}`, `${month} ${d}, ${y}`);
    }
    const when = time && (new RegExp(`\\b${h % 12 || 12}:${String(min).padStart(2,"0")}\\s*${h < 12 ? "am" : "pm"}\\b`).test(content)
      || new RegExp(`\\b${time}\\b(?!\\s*(?:am|pm))`).test(content));
    const locationMatch = all(node, "a,span,td,h1,h2,h3,h4,strong,div").some(el => text(el) === normalize(place));
    // Date fragments such as “3 Apr” must not match “13 Apr”.
    return locationMatch && when && dates.some(s => new RegExp("\\b" + s + "\\b").test(content));
  }

  function matchedLink() {
    const found = new Map();
    for (const link of links(document)) {
      const id = checklistId(link);
      if (!id) continue;
      for (let row = link.parentElement; row && row !== document.body; row = row.parentElement) {
        if (new Set(links(row).map(checklistId).filter(Boolean)).size > 1) break;
        if (sameOuting(row)) { found.set(id, link); break; }
      }
    }
    return only([...found.values()]);
  }

  async function chooseChecklist(id) {
    await claim({ checklist: id });
    job.checklist = id;
    job.step = "checklist";
  }

  async function openMedia() {
    const button = only(controls(document, /^(add|manage) media$/));
    if (!button) {
      show("Waiting for the checklist’s Add Media or Manage Media control. Check your account and eBird language.");
      return;
    }
    if (button.tagName === "A" && button.origin !== location.origin) {
      show("This media link uses a different site. Attach photos manually.");
      return;
    }
    await claim();
    job.step = "media";
    if (button.tagName === "A" && button.pathname !== location.pathname) location.assign(button.href);
    else button.click();
  }

  function mediaTarget(name) {
    const labels = all(document, "span,a,strong,b,h2,h3,h4,h5,div,td,button")
      .filter(el => el.childElementCount < 3 && visible(el) && text(el) === name);
    const targets = new Map();
    for (const label of labels) {
      for (let row = label.parentElement; row && row !== document.body; row = row.parentElement) {
        const buttons = controls(row, /^add media$/);
        if (buttons.length > 1) break;
        if (buttons.length !== 1) continue;
        const inputs = all(row, 'input[type=file]:not(:disabled)');
        if (inputs.length > 1) break;
        targets.set(buttons[0], { row, input: inputs[0], button: buttons[0] });
        break;
      }
    }
    return only([...targets.values()]);
  }

  function mediaChecklist() {
    const ids = new Set(location.href.match(/\bS\d+\b/gi)?.map(id => id.toUpperCase()));
    for (const link of links(document)) {
      const id = checklistId(link);
      if (id) ids.add(id);
    }
    return only([...ids]);
  }

  async function upload() {
    if (mediaChecklist() !== job.checklist || !/manage media/i.test(document.title + " " + document.body.innerText.slice(0, 500))) {
      show("Waiting for Manage Media on " + job.checklist + ". Review any license prompt yourself.");
      return;
    }
    if (all(document, 'dialog[open],[role=dialog],[aria-modal=true]').some(visible)) {
      show("Complete the prompt on eBird to continue.");
      return;
    }
    const remaining = species.filter(name => !job.sent.includes(name));
    if (!remaining.length) {
      finish("Photos handed to eBird. Check the thumbnails and wait for Saved before clicking Done. If any are missing, add only those manually.");
      return;
    }
    const targets = remaining.map(mediaTarget);
    if (targets.some(t => !t) || new Set(targets.map(t => t.button)).size !== remaining.length) {
      show("Waiting for exact matches for " + remaining.join(", ") + ". Show all species. If names differ, stop and attach photos manually.");
      return;
    }
    const name = remaining[0];
    const { row, input, button } = targets[0];
    const indexes = job.names.map((n, i) => normalize(n) === name ? i : -1).filter(i => i >= 0);
    if (input && (input.files.length || (!input.multiple && indexes.length > 1))) {
      show("Check the photo picker for " + name + ". It cannot accept this group. Add these photos manually.");
      return;
    }
    show("Sending " + indexes.length + " photo(s) for " + name + " to " + job.checklist + "…");
    const transfer = new DataTransfer();
    for (const index of indexes) {
      const file = await send("file", { index });
      if (!file || ended) throw new Error();
      const binary = atob(file.data);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const ext = file.type === "image/png" ? "png" : "jpg";
      transfer.items.add(new File([bytes], "bird-" + (index + 1) + "." + ext,
        { type: file.type, lastModified: file.modified }));
    }
    if (!row.isConnected || mediaChecklist() !== job.checklist ||
        mediaTarget(name)?.button !== button || (input && !input.isConnected)) return;
    await claim({ name });
    job.sent.push(name);
    if (input) attach(input, transfer);
    else {
      // eBird also supports dropping a group of photos directly on a species.
      for (const type of ["dragenter", "dragover", "drop"]) {
        const handled = !button.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: transfer }));
        if (type === "drop" && !handled) {
          finish("eBird did not confirm the drop for " + name + ". Check its thumbnails and add missing photos manually.");
          return;
        }
      }
    }
    await wait(1200);
  }

  async function advance() {
    if (document.querySelector('input[type=password]')) return;
    if (job.step === "import") return importChecklist();
    if (job.step === "processing") {
      if (document.querySelector('form input[type=file]')) {
        show("If the import form is still open, check for errors or a pending confirmation. Verify My Imports before resubmitting.");
        return;
      }
      if (importCompleted()) return goToLists();
      show("Check the status of " + filename + ". Resolve any errors first. Continue only after eBird confirms the import.",
        "Import completed", goToLists);
      return;
    }
    const id = checklistId(location);
    if (job.step === "lists") {
      if (id) {
        show("Confirm that " + id + " is the outing at " + place + " on " + date + " " + time + ".",
          "Use this checklist", async () => {
            if (checklistId(location) !== id) return;
            await chooseChecklist(id);
            job.confirmed = true;
          });
        return;
      }
      const match = matchedLink();
      if (match) {
        await chooseChecklist(checklistId(match));
        ended = true;
        location.assign(match.href);
      } else show("Open the checklist for " + place + " on " + date + " " + time + " in this tab.");
      return;
    }
    if (job.step === "checklist") {
      if (id !== job.checklist) return show("Open checklist " + job.checklist + " in this tab.");
      if (job.confirmed || sameOuting(document.body)) return openMedia();
      const description = job.csv ? place + ", " + date + " " + time : "the date and location of your photos";
      show("Check that " + id + " matches " + description + ".",
        "Attach photos here", openMedia);
      return;
    }
    if (job.step === "media") await upload();
  }

  // Stop observing this tab after cancellation, sign-out or loss of the source.
  while (!ended) {
    if (!running) {
      running = true;
      try {
        if (!await send("active")) {
          panel.remove();
          return;
        }
        await advance();
      } catch { interrupt(); }
      finally { running = false; }
    }
    await wait(1500);
  }
})();
