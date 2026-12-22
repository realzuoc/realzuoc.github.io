"""End-to-end Chromium check with the actual ZIP. eBird submission forms are local fixtures.
The public eBird taxonomy and model assets load over the network.
Run from repo root after Jekyll build. Pass a bird JPEG path as argv[1] and login name
as argv[2], and supply the Bird ID password on stdin. Requires Python Playwright.
"""
import sys
import tempfile
from pathlib import Path
from urllib.parse import urlparse
from zipfile import ZipFile
from playwright.sync_api import sync_playwright

site = Path("_site").resolve()
image = Path(sys.argv[1])
username = sys.argv[2]
password = sys.stdin.read().rstrip("\r\n")
requests = []
imports = []
pages = {
    "/submit": '<a href="/import/upload.form">Import Data</a>',
    "/import/upload.form": """
        <form><input type="file">
        <label><input type=radio name=type>eBird Checklist Format (Grid)</label>
        <label><input type=radio name=type value=record>eBird Record Format (Extended)</label>
        <button type=submit>Import File</button></form>
        <script>document.querySelector('form').onsubmit = async event => {
          event.preventDefault();
          const file = document.querySelector('input').files[0];
          const type = document.querySelector('input:checked').value;
          await window.recordImport([file.name, type, await file.text()]);
          location.href = '/import/status?name=' + file.name;
        }</script>""",
    "/import/status": """
        <h2>Other.csv - Completed</h2><h2 id=result></h2>
        <script>result.textContent = new URLSearchParams(location.search).get('name') + ' - Completed'</script>""",
    "/mychecklists": """
        <table><tr><td><a href="/checklist/S5678">3 Apr 2025</a></td><td>Other Park</td><td>8:30 AM</td></tr>
        <tr><td><a href="/checklist/S7766">13 Apr 2025</a></td><td>Ueno Park</td><td>8:30 AM</td></tr>
        <tr><td><a href="/checklist/S1234">3 Apr 2025</a></td><td>Ueno Park</td><td>8:30 AM</td></tr></table>""",
    "/checklist/S1234": """
        <h1>Thu 3 Apr 2025 8:30 AM</h1><h2>Ueno Park</h2>
        <a href="/media/manage?subID=S1234">Add Media</a>""",
    "/media/manage": """
        <h1>Manage Media</h1>
        <div id=kingfisher><strong>Common Kingfisher</strong><button>Add media</button><input type=file multiple></div>
        <div id=mallard><strong>Mallard</strong><button>Add media</button></div>
        <script>
          function received(name, list) {
            for (let i = 0; i < list.length; i++) document.getElementById(name).append(' ML12345' + i);
            for (const file of list) file.arrayBuffer().then(buffer =>
              window.recordUpload([name, file.type, Array.from(new Uint8Array(buffer))]));
          }
          document.querySelector('input').onchange = e => received('kingfisher',e.target.files);
          mallard.ondrop = e => {e.preventDefault(); received('mallard', e.dataTransfer.files)};
        </script>""",
}
uploads = []


def route(request):
    parsed = urlparse(request.request.url)
    if parsed.hostname == "ebird.org":
        assert request.request.method == "GET"
        requests.append(parsed.path)
        request.fulfill(content_type="text/html", body=pages.get(parsed.path, "Unknown route"))
    elif parsed.hostname == "realzuoc.github.io":
        path = (site / parsed.path.lstrip("/")).resolve()
        assert path.is_relative_to(site)
        request.fulfill(path=path / "index.html" if path.is_dir() else path)
    elif parsed.hostname in {"api.ebird.org", "cdn.jsdelivr.net", "huggingface.co"} or parsed.hostname.endswith(".hf.co"):
        request.continue_()
    else:
        request.abort()


with tempfile.TemporaryDirectory() as tmp, sync_playwright() as p:
    with ZipFile(site / "assets/birds/ebird-companion.zip") as archive:
        archive.extractall(tmp)
    extension = str(Path(tmp) / "Bird-ID-Companion")
    ctx = p.chromium.launch_persistent_context(str(Path(tmp) / "profile"),
        channel="chromium", headless=True,
        args=["--disable-extensions-except=" + extension, "--load-extension=" + extension])
    ctx.route("**/*", route)
    ctx.expose_function("recordImport", lambda record: imports.append(record))
    ctx.expose_function("recordUpload", lambda record: uploads.append(record))
    ctx.on("page", lambda page: page.on("pageerror", lambda e: print("error", str(e)[:130])))
    t = ctx.pages[0]
    t.goto("https://realzuoc.github.io/bird-id/")
    t.fill("#username", username)
    t.fill("#password", password)
    t.click("#login button")
    t.wait_for_selector("#drop", timeout=7000)
    assert t.evaluate("document.documentElement.dataset.birdCompanion") == "1"
    print("Unlocked, companion installed")
    second = image.read_bytes() + b"second fixture"
    t.set_input_files("#files", [
        {"name": "first.jpg", "mimeType": "image/jpeg", "buffer": image.read_bytes()},
        {"name": "second.jpg", "mimeType": "image/jpeg", "buffer": second},
    ])
    t.wait_for_selector("article input:enabled", timeout=90000)
    t.locator("article input").first.fill("Alcedo atthis")
    t.locator("article input").last.fill("mallar3")
    t.fill("[name=place]", "Ueno Park")
    t.fill("[name=date]", "2025-04-03")
    t.fill("[name=time]", "08:30")
    t.fill("[name=region]", "JP-13")
    t.select_option("[name=protocol]", "Incidental")
    assert not requests
    t.check("[name=reviewed]")
    with ctx.expect_page(timeout=7000) as new_tab:
        t.click("#send-ebird")
    target = new_tab.value
    for i in range(30):
        t.wait_for_timeout(500)
        if "Photos visible" in t.inner_text("#transfer-status"):
            break
    print("Fixture navigation", requests, "Status", t.inner_text("#transfer-status"))
    assert len(imports) == 1 and imports[0][1] == "record"
    assert "Common Kingfisher,Alcedo,atthis,X" in imports[0][2]
    assert "Mallard,Anas,platyrhynchos,X" in imports[0][2]
    assert imports[0][2].count("04/03/2025,08:30,13,JP,Incidental") == 2
    assert requests[-2:] == ["/checklist/S1234", "/media/manage"]
    assert [u[0] for u in uploads] == ["kingfisher", "mallard"]
    assert [bytes(u[2]) for u in uploads] == [image.read_bytes(), second]
    target.reload()
    t.wait_for_timeout(1900)
    assert len(uploads) == 2
    print("CSV, exact species matching, file picker, drop and reload passed")

    pages["/media/manage"] = pages["/media/manage"].replace("Mallard", "Other bird")
    t.fill("[name=place]", "")
    t.fill("#existing", "S1234")
    t.check("[name=reviewed]")
    with ctx.expect_page(timeout=7000) as existing_tab:
        t.click("#send-ebird")
    existing_tab.value.get_by_role("button", name="Attach photos here").click(timeout=9000)
    t.wait_for_function('document.querySelector("#transfer-status").textContent.includes("exact matches")',timeout=7500)
    t.click("#stop-ebird")
    t.wait_for_timeout(1500)
    assert len(uploads) == 2 and len(imports) == 1
    print("Existing ID bypassed import. Mismatched species and stop prevented uploads.")
    ctx.close()
