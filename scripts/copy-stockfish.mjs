import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const destDir = path.join(root, "public", "stockfish");
const srcDir = path.join(root, "node_modules", "stockfish.js");

if (!fs.existsSync(srcDir)) {
  console.warn("[copy-stockfish] node_modules/stockfish.js not found yet, skipping.");
  process.exit(0);
}

fs.mkdirSync(destDir, { recursive: true });

const filesToCopy = ["stockfish.wasm.js", "stockfish.wasm", "stockfish.js"];
let copied = 0;

for (const file of filesToCopy) {
  const srcPath = path.join(srcDir, file);
  if (fs.existsSync(srcPath)) {
    fs.copyFileSync(srcPath, path.join(destDir, file));
    copied++;
  }
}

console.log(`[copy-stockfish] Copied ${copied} Stockfish engine files to public/stockfish/`);
