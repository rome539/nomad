// TAKE THE SKY'S PINK OFF PLATES ALREADY INSTALLED (key-sky.mjs takeCastOut).
//
//   node scripts/clean-plates.mjs <out folder>            # every cut plate that needs it, written there
//   node scripts/clean-plates.mjs <out folder> <name>...  # only these
//
// A plate already cleaned comes back a shade off for being saved again: that is not counted, so it
// is skipped rather than saved, and worn, a second time.
// It never writes over public/room-bg: look at what comes out, then copy it in and give the
// plates a new version in public.ts (BG_V, or sceneRevision).
import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { takeCastOut } from "./key-sky.mjs";

const FROM = fileURLToPath(new URL("../public/room-bg/", import.meta.url));
const FEWEST = 100, SEEN = 24; // this many pixels moved by this much, for a plate to be worth writing again
const [to, ...only] = process.argv.slice(2);
if (!to || path.resolve(to) === path.resolve(FROM)) { console.error("usage: node scripts/clean-plates.mjs <out folder, not room-bg> [name...]"); process.exit(2); }
fs.mkdirSync(to, { recursive: true });
sharp.cache(false);
const names = fs.readdirSync(FROM).filter((f) => /-(day|night|night-torch)(-flood)?\.webp$/.test(f) && !f.startsWith("reed-") && (!only.length || only.includes(f.slice(0, -5))));
const work = async () => {
  for (let f; (f = names.shift());) {
    const { data, info } = await sharp(FROM + f).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const was = Buffer.from(data);
    takeCastOut(data, info.width, info.height);
    let n = 0;
    for (let p = 0; p < data.length; p += 4) if (data[p + 3] !== was[p + 3] || Math.max(Math.abs(data[p] - was[p]), Math.abs(data[p + 1] - was[p + 1]), Math.abs(data[p + 2] - was[p + 2])) > SEEN) n++;
    if (n < FEWEST) continue;
    await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).webp({ quality: 92, alphaQuality: 100 }).toFile(path.join(to, f));
    console.log(String(n).padStart(6), f);
  }
};
await Promise.all([work(), work(), work()]);
