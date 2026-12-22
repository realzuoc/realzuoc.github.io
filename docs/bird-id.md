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
