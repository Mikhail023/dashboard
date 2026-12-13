# Approved application icon

`лого.png` is the approved 1024×1024 source image. `build/icon.png` is the
Windows/Electron icon and is byte-for-byte identical to that source.
`build/icon.icns` is the macOS icon generated from the same image. Both builder
configurations point to these checked-in assets.

`npm run compile` runs `scripts/check-icons.mjs` before building. The hash check
prevents routine releases from silently replacing, padding, or shrinking the
approved artwork. Do not regenerate these assets during a normal application
update. If the owner approves a new logo, update all icon assets and the hashes
in the check script together.
