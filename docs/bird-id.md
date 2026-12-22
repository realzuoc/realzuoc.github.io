# Maintaining Bird ID

GitHub Pages serves a sign-in screen and an encrypted bundle. The username and password unlock the tool in the browser. Reloading or signing out clears the session. The static host has no server-side authentication or rate limits. Use a long, unique password for stronger protection. Never include credentials, personal photos or private data in the bundle.

## Editing the tool

Use Node 22.7 or newer. The helper takes a password on standard input. Use a new private directory outside the checkout for every unpack. The five source files include the HTML, app, model worker, record formatter and tests. Keep all five outside the public checkout. The following Bash commands assume you are in the repository root.

```bash
read -r -p "Username: " username
read -r -s -p "Password: " password
printf '\n'
private="$(mktemp -d)"
printf '%s' "$password" | node docs/bird-id.mjs unpack "$private" "$username"
printf 'Edit the source in %s\n' "$private"
```

After editing, run the tests and repack from the same shell.

```bash
node --test "$private/bird-id.test.mjs" &&
  printf '%s' "$password" | node docs/bird-id.mjs pack "$private" "$username"
unset password
```

The helper generates a fresh salt and IV each time. Only the encrypted file at `assets/birds/tool.bin` should change when repacking. Confirm a local Jekyll build loads the sign-in screen, rejects incorrect inputs, identifies a test photo after sign-in, and returns to a blank login on sign-out. Keep plaintext edits outside Git and the Jekyll source tree.

## eBird regions

Choose the country or territory where the birds were observed. Bird ID selects the Japan model for Japan and Worldwide elsewhere. You can switch models manually. Select a subdivision where available. The displayed code is split into the subdivision suffix and country in Record Format columns K and L. For example, US-NY exports NY and US. Singapore exports a blank subdivision and SG. Verify the location and coordinates before submitting.

To regenerate the local options, download the [eBird region workbook](https://support.ebird.org/helpdesk/attachments/48293281603), install openpyxl, and run `python docs/ebird-regions.py PATH_TO_WORKBOOK.xlsx`. Commit the generated `assets/birds/regions.js`. No location is sent to a region lookup service.

## Bird ID Companion

Version 2 sends only the reviewed checklist CSV. Bird ID keeps photos on the device. The optional ZIP with originals is a local download. Add photos manually in eBird after checking the species. The updated page disables sending through older extensions.

1. Download [Bird ID Companion](https://realzuoc.github.io/assets/birds/ebird-companion.zip?v=2.0.0). Unzip it into a permanent folder.
2. In `chrome://extensions` or `edge://extensions`, enable Developer mode and select **Load unpacked**. Choose the folder containing manifest.json. To update, replace that folder’s contents and click the extension’s reload button.
3. Sign in to eBird in English, refresh [Bird ID](https://realzuoc.github.io/bird-id/) and sign in. Add one outing. Review all species, date, place, region, GPS, and effort. Check the review box and choose **Send checklist to eBird**.
4. Keep both tabs open. Resolve any eBird prompts for the [Record Format import](https://support.ebird.org/en/support/solutions/articles/48000907878-upload-spreadsheet-data-to-ebird). The companion stops when the matching file shows Completed. If eBird redirects without that status, check My Checklists yourself. Stopping cannot undo a submitted import. Check My Imports before retrying.

### Maintenance

The extension uses the signed-in browser session and no account password, cookie permission or API token. Run `python docs/package-companion.py` after editing `docs/ebird-companion/` and include the resulting ZIP in the commit. The CSV stays in the source tab until the import. Session storage holds the two tab IDs, source document ID, job ID and phase to avoid a duplicate submission after a reload.

Build the site and install Python Playwright plus Chromium. From the repository root, supply the Bird ID password on standard input to `python docs/test-companion.py PATH_TO_BIRD_JPEG USERNAME`. The test loads the shipped ZIP into a temporary browser profile and checks region selection, CSV content and that automation stops after import. All eBird account requests go to local fixtures.

## eBird names

After sign-in, Bird ID reads the [English eBird taxonomy](https://api.ebird.org/v2/ref/taxonomy/ebird?fmt=json&locale=en&cat=species,hybrid,form,domestic) once per session. This public request contains no photo, location, credentials or search text. If it fails, retry the lookup. The page keeps predictions in memory and blocks both export and transfer until every name is verified.

The Japan model supplies scientific names. The worldwide model has only common names. The lookup accepts punctuation and spelling differences and uses the [2026 eBird update](https://ebird.org/news/2026-ebird-taxonomy-update) for old names and species splits. The codes in `assets/birds/label-changes.js` refer to current eBird records. Review this table when eBird splits or merges more species or the models change. Ambiguous predictions require a choice. Search by common name, scientific name or eBird code. The link under each name opens its eBird entry.

CSV rows use the official English name, with genus and species in separate columns when a binomial is available. Forms and hybrids use the official common name alone. The ZIP and companion receive the same English names. The extension requires no update for taxonomy changes.

Run `node --test docs/ebird-taxonomy.test.mjs` for offline lookup tests. The browser integration check also reads the live public taxonomy. The import pages are simulated.
