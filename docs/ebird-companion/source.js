// Accept only reviewed checklist CSV from the signed-in Bird ID page.
(() => {
  if (location.pathname !== "/bird-id/") return;
  document.documentElement.dataset.birdCompanion = "2";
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
    if (event.origin !== location.origin || event.source !== window || event.data?.type !== "bird:checklist") return;
    if (Date.now() - clicked > 2000 || pending) return;
    clicked = 0;
    const { csv } = event.data;
    if (typeof csv !== "string" || !csv.trim()) return;
    const id = crypto.randomUUID();
    pending = { id, csv };
    const reply = await send({ action: "start", id }).catch(() => null);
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
    if (message.action === "details") {
      respond({ csv: pending.csv });
    } else if (message.action === "progress") {
      if (message.finished) pending = null;
      notify(message.text, !message.finished);
      respond(true);
    }
  });
})();
