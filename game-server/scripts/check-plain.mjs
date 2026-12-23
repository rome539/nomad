// THE BUILT SERVER FILE IS PLAIN LETTERS. One character past U+00FF anywhere in
// it (a long dash in a comment is enough) makes the engine hold the whole file
// at two bytes a letter, twice the memory. Strings are safe, the bundler writes
// those as escapes; comments and regexes are copied as they stand. The page is
// one long string of its own, so the same goes for what it holds.
//
// Runs before every deploy. In a comment write "-"; in the page write \\u2014.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

// A package's own comment has math letters in it. Only its comment lines change,
// and an install puts them back, so this is done here each time.
const curve = join(root, "node_modules/@noble/curves/abstract/curve.js");
const was = readFileSync(curve, "utf8");
const plain = { "\u{1D44A}": "W", "\u{1D45B}": "n", "\u2212": "-" };
const now = was.split("\n").map((l) => (/^\s*\*/.test(l) ? l.replace(/[\u{1D44A}\u{1D45B}\u2212]/gu, (c) => plain[c]) : l)).join("\n");
if (now !== was) writeFileSync(curve, now);

const out = mkdtempSync(join(tmpdir(), "nomad-plain-"));
let built;
try {
  execFileSync("npx", ["wrangler", "deploy", "--dry-run", "--outdir", out], { cwd: root, stdio: ["ignore", "ignore", "inherit"] });
  built = readFileSync(join(out, "index.js"), "utf8");
} finally {
  rmSync(out, { recursive: true, force: true });
}
const wide = built.split("\n").filter((l) => /[^\x00-\xff]/.test(l));
if (wide.length) {
  console.error(`check-plain: ${wide.length} line(s) of the built file hold a character that doubles its memory:`);
  for (const l of wide.slice(0, 10)) console.error("  " + l.trim().slice(0, 140));
  process.exit(1);
}
console.log(`check-plain: OK - ${(built.length / 1e6).toFixed(2)}M letters, all plain`);
