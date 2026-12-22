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

## Bird ID Companion

The optional extension drives the English eBird website in a separate tab. It uses the browser’s current eBird account. It has no cookie permission, API token, account password or background upload service.

### Installation and use

1. On desktop Chrome or Edge, download [Bird ID Companion](https://realzuoc.github.io/assets/birds/ebird-companion.zip). Extract the ZIP into a folder you will keep.
2. Open `chrome://extensions` or `edge://extensions`, enable Developer mode, select **Load unpacked**, and choose the extracted folder containing `manifest.json`. To update, replace that folder’s contents and click the extension’s reload button.
3. Sign in to the intended eBird account and use English. Reload [Bird ID](https://realzuoc.github.io/bird-id/), sign in, and add one outing. Check species, date, location, GPS, and effort. Attach only original media you have the right to share.
4. For a new checklist, leave the existing ID empty. For an outing already in eBird, enter its S-number to skip import and confirm the checklist in the eBird tab. Check the review box and click **Send to eBird**.
5. Leave both tabs open. On a first upload, handle the [media license](https://support.ebird.org/en/support/solutions/articles/48000952192-cornell-media-licensing-agreement) yourself. Resolve any species, location or account prompts. If asked, open the correct outing in the same tab. Look for the expected thumbnails and **Saved** before clicking **Done**.

The companion follows [Record Format import](https://support.ebird.org/en/support/solutions/articles/48000907878-upload-spreadsheet-data-to-ebird) and [Manage Media](https://support.ebird.org/en/support/solutions/articles/48000825713-uploading-media). eBird recommends direct entry for small lists. No official write API is involved. The helper relies on visible controls and cannot verify server acceptance. Browser or eBird changes can interrupt the transfer.

**Recovery.** Stop the transfer if the account or checklist is wrong. Changing tabs, stopping, or signing out cannot undo an import or an upload already made. Check My Imports, My Checklists and the media thumbnails before starting over. For missing media, use the existing ID and only the missing photos. Never repeat a new import merely because the photos are missing. If the form differs, use the CSV and original files manually.

### Maintenance

The unpacked extension source is in `docs/ebird-companion/`. Run `python docs/package-companion.py` after changing it and include the resulting ZIP in the commit. The ZIP contains the four extension files only. The browser keeps photo data in memory in the originating tab. The extension stores the two tab IDs, originating document ID, job ID, checklist ID, phase and attempted species names in session storage. Each new import and media group is claimed before delivery, which prioritizes avoiding duplicate submissions over automatic retries.

Build the site and install Python Playwright plus its Chromium browser for the integration check. From the repository root, supply the Bird ID password on standard input to `python docs/test-companion.py PATH_TO_BIRD_JPEG USERNAME`. The test loads the shipped ZIP into a temporary browser profile. It routes eBird requests to local test pages, checks CSV and image bytes, and exercises failure and cancellation paths. It never validates a real eBird account or creates a real checklist.
