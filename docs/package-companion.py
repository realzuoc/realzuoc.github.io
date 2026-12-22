"""Build the download from the reviewed extension source with stable ZIP metadata."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
with ZipFile(root / "assets/birds/ebird-companion.zip", "w") as output:
    for name in ["manifest.json", "source.js", "relay.js", "ebird.js"]:
        item = ZipInfo("Bird-ID-Companion/" + name)
        item.external_attr = 0o100644 << 16
        output.writestr(item, (root / "docs/ebird-companion" / name).read_bytes(), ZIP_DEFLATED)
