import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

// Keep the approved full-square artwork intact across all release builds.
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
  const actual = createHash("sha256").update(readFileSync(path)).digest("hex");
  if (actual !== expected)
    throw new Error(
      `Approved app icon changed: ${path}. Update the locked icon only after explicit design approval.`,
    );
}
console.log("Approved Dashboard app icon verified.");
