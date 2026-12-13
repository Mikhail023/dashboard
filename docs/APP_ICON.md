# Approved application icon

`лого.png` is the approved 1024×1024 square source image. Its original light
background outside the logo artwork has been filled to the edge with the logo's
orange-to-red colors; no white margin remains. `build/icon.png` is the
Windows/Electron icon and is byte-for-byte identical to that source.
`build/icon.icns` is generated from the same 1024×1024 image for macOS. Both
builder configurations point to these checked-in assets.

`npm run compile` runs `scripts/check-icons.mjs` before building. The check
locks the approved image hashes, verifies the PNG dimensions and ensures the
Windows artwork remains byte-for-byte identical. Routine app updates cannot
silently replace, pad, or shrink the artwork. Only change the icon assets and
locked hashes together after the owner approves a new logo.
