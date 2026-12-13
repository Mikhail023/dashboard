import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

// Keep the approved artwork filling the complete square icon canvas across builds.
const approved = new Map([
  [
    "лого.png",
    "8017cee7b4eb6c4f5b358a1118c49be3e044d2762792a8940cd483030e3de294",
  ],
  [
    "build/icon.png",
    "8017cee7b4eb6c4f5b358a1118c49be3e044d2762792a8940cd483030e3de294",
  ],
  [
    "build/icon.icns",
    "ea93cd9c7bf82056aad0124a8d21c3f936505725cb04640c1fe5206001003af7",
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
