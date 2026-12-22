# Maintaining Bird ID

GitHub Pages serves the sign-in screen and an encrypted bundle. A browser needs the private owner file and credentials to open the current tool. The browser does not persist the key, credentials, or decrypted tool across reloads. Protect the owner file like a password and keep a private backup away from the repository. Anyone who obtains that file can try passwords offline. A short password offers little protection if the file leaks.

This protects the current bundle on a static host. Previous public releases remain in Git history. There is no server-side account, recovery service, or session revocation. Keep the hosting account and all scripts on this origin trusted. Photos and checklist data stay in the browser until the user exports them.

## Editing the tool

Use Node 22.7 or newer. The helper takes a password on standard input. Use a new private directory outside the checkout for every unpack. The five source files include the HTML, app, model worker, record formatter and tests. Keep all five outside the public checkout. The following Bash commands assume you are in the repository root.

```bash
read -r -p "Full path to owner file: " owner
read -r -p "Username: " username
read -r -s -p "Password: " password
printf '\n'
private="$(mktemp -d)"
printf '%s' "$password" | node docs/bird-id.mjs unpack "$private" "$owner" "$username"
printf 'Edit the source in %s\n' "$private"
```

After editing, run the tests and repack from the same shell.

```bash
node --test "$private/bird-id.test.mjs" &&
  printf '%s' "$password" | node docs/bird-id.mjs pack "$private" "$owner" "$username"
unset password
```

The helper generates a fresh salt and IV each time. Only the encrypted file at `assets/birds/tool.bin` should change when repacking. Confirm a local Jekyll build loads the sign-in screen, rejects incorrect inputs, identifies a test photo after sign-in, and returns to a blank login on sign-out. Keep plaintext edits and any new owner file outside Git and the Jekyll source tree.
