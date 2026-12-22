// The reviewed File objects stay in this document. No disk queue or login data.
(() => {
  if (location.pathname !== "/bird-id/") return;
  document.documentElement.dataset.birdCompanion = "1";
  let pending;
  let clicked = 0;
  const notify = (text, busy) => window.postMessage({ type: "bird:status", text, busy }, location.origin);
  const send = data => chrome.runtime.sendMessage(data);

  document.addEventListener("click", event => {
    if (!event.isTrusted) return;
    if (event.target.closest("#send-ebird") && document.querySelector("#visit [name=reviewed]:checked")) {
      clicked = Date.now();
    }
    if (event.target.closest("#stop-ebird, #clear, #lock, .remove")) stop();
  }, true);

  function stop() {
    if (!pending) return;
    const { id } = pending;
    pending = null;
    send({ action: "stop", id }).catch(() => {});
    notify("Transfer stopped. Check eBird before sending again. Completed actions stay on eBird.", false);
  }
  window.addEventListener("pagehide", stop);

  window.addEventListener("message", async event => {
    if (event.origin !== location.origin || event.source !== window || event.data?.type !== "bird:send") return;
    if (Date.now() - clicked > 2000 || pending) return;
    clicked = 0;
    const { csv, photos, existing } = event.data;
    if (!Array.isArray(photos) || !photos.length || !photos.every(p => p.file instanceof File &&
        ["image/jpeg", "image/png"].includes(p.file.type) && p.file.size <= 20000000)) return;
    if (existing && !/^S\d+$/.test(existing)) return;
    const id = crypto.randomUUID();
    pending = { id, csv, photos };
    const reply = await send({ action: "start", id, existing }).catch(() => null);
    if (pending?.id !== id) return;
    if (!reply?.ok) {
      pending = null;
      notify(reply?.error || "Couldn’t open eBird. Reload Bird ID and check the extension.", false);
    } else {
      notify("Keep this tab open. Follow the transfer in the eBird tab.", true);
    }
  });

  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (!pending || pending.id !== message.id || sender.id !== chrome.runtime.id) return;
    const { photos, csv } = pending;
    if (message.action === "details") {
      respond({ csv, names: photos.map(p => p.name), taxa: photos.map(p => p.taxon) });
    } else if (message.action === "file") {
      const file = photos[message.index]?.file;
      if (!file) return;
      // Chrome message channels serialize JSON. Transfer one bounded file at a time.
      const reader = new FileReader();
      reader.onload = () => respond(pending?.id === message.id ? {
        data: reader.result.split(",")[1], type: file.type, modified: file.lastModified
      } : null);
      reader.onerror = () => respond(null);
      reader.readAsDataURL(file);
      return true;
    } else if (message.action === "progress") {
      if (message.finished) pending = null;
      notify(message.text, !message.finished);
      respond(true);
    }
  });
})();
