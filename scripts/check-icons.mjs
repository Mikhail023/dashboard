import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

// Keep the approved artwork filling the complete square icon canvas across builds.
const approved = new Map([
  [
    "лого.png",
    "a29c133090df32b32bc08707abf353a7107a541dc5ce5c94bf851fa048cac39d",
  ],
  [
    "build/icon.png",
    "a29c133090df32b32bc08707abf353a7107a541dc5ce5c94bf851fa048cac39d",
  ],
  [
    "build/icon.icns",
    "3eb6d9cbfde5df8ce91700d1789659c00b860213f6138fdd064f7d1885656fa3",
  ],
]);

for (const [path, expected] of approved) {
  const bytes = readFileSync(path);
  const actual = createHash("sha256").update(bytes).digest("hex");
  if (actual !== expected)
    throw new Error(
      `Approved app icon changed: ${path}. Update the locked icon only after explicit design approval.`,
    );
  if (path.endsWith(".png")) {
    const width = bytes.readUInt32BE(16);
    const height = bytes.readUInt32BE(20);
    if (width !== 1024 || height !== 1024)
      throw new Error(`${path} must remain a full-square 1024×1024 PNG.`);
  }
}
if (!readFileSync("лого.png").equals(readFileSync("build/icon.png")))
  throw new Error("Windows and source PNG icons must match exactly.");
console.log("Approved Dashboard app icon verified.");
