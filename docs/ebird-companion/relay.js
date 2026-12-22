// Scope the transfer to the initiating document and one new eBird tab.
// Only routing and one-shot action markers survive a service worker restart.
const storage = chrome.storage.session;
const source = (job, data) => chrome.tabs.sendMessage(job.source, { ...data, id: job.id },
  { documentId: job.document });
const progress = (job, text, finished) =>
  source(job, { action: "progress", text, finished }).catch(() => {});

async function closeJob(job, text) {
  await storage.remove("job");
  await progress(job, text, true);
}

async function route(message, sender) {
  const { job } = await storage.get("job");
  const tab = sender.tab?.id;
  if (!tab || sender.frameId !== 0) return;
  const url = new URL(sender.url);
  if (url.origin === "https://realzuoc.github.io" && url.pathname === "/bird-id/") {
    if (message.action === "stop" && job?.source === tab && message.id === job.id) {
      await storage.remove("job");
      return;
    }
    if (message.action !== "start") return;
    if (job) {
      const alive = await source(job, { action: "details" }).catch(() => null);
      if (alive) return { error: "A transfer is already open. Finish or stop it first." };
      await storage.remove("job");
    }
    const target = await chrome.tabs.create({ url: "about:blank", active: true });
    await storage.set({ job: {
      id: message.id, source: tab, document: sender.documentId, target: target.id,
      step: "import"
    } });
    await chrome.tabs.update(target.id, { url: "https://ebird.org/submit" });
    return { ok: true };
  }

  if (url.origin !== "https://ebird.org" || job?.target !== tab) return;
  const { action, text } = message;
  if (action === "connect") {
    const details = await source(job, { action: "details" }).catch(() => null);
    if (!details) {
      await storage.remove("job");
      return;
    }
    return { ...details, id: job.id, step: job.step };
  }
  if (job.id !== message.id) return;
  if (action === "active") return true;
  if (action === "finish") {
    await closeJob(job, text);
    return true;
  }
  if (action === "progress") return progress(job, text, false);
  // Persist the one submission before clicking Import so a reload cannot repeat it.
  if (action !== "claim" || job.step !== "import") return false;
  if (!await source(job, { action: "details" }).catch(() => null)) return false;
  job.step = "processing";
  await storage.set({ job });
  return true;
}

let queue = Promise.resolve();
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  queue = queue.then(() => route(message, sender)).then(respond, () => respond(null));
  return true;
});
chrome.tabs.onRemoved.addListener(tab => {
  queue = queue.then(async () => {
    const { job } = await storage.get("job");
    if (job && [job.target, job.source].includes(tab)) {
      await closeJob(job, "Transfer tab closed. Verify any changes in eBird before retrying.");
    }
  }).catch(() => {});
});
