// The boss badges' pictures (NIP-58, src/badges.ts): each boss's own sprite,
// its idle frame (frame 0 on every strip), trimmed and set square on a clear
// ground. Writes public/badge/<id>.png (1024) and public/badge/<id>-256.png.
// Run again after a boss is redrawn: node scripts/make-badge-art.mjs [id ...]
import sharp from "sharp";
import { readFileSync, mkdirSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;
const pub = root + "public/";
const src = readFileSync(root + "src/public.ts", "utf8");
// the boss ids, read from BOSS_BADGES in src/badges.ts
const list = readFileSync(root + "src/badges.ts", "utf8").match(/BOSS_BADGES[^{]*\{([\s\S]*?)\n\};/)[1];
const ids = [...list.matchAll(/^\s*"([a-z-]+)":/gm)].map((m) => m[1]);
mkdirSync(pub + "badge", { recursive: true });
// A badge drawn from another frame than the standing one, by the frame's name
// in the strip's MOB_ANIM row (rome, 2026-12-04: the hound asleep on its stair).
const BADGE_FRAME = { "three-hound": "rest", "two-hound": "rest", "the-drake": "bite", "the-pale-drake": "bite",
  "the-alderman": "look-down-the-road", "the-huntsman": "blow-the-horn", "the-quarry-master": "sight-along-the-wall" };
// Ids named on the command line draw only those badges (and skip old blood);
// none named draws every one.
const only = process.argv.slice(2);
for (const bad of only) if (!ids.includes(bad)) throw new Error(`${bad} is not in BOSS_BADGES`);

for (const id of only.length ? only : ids) {
  const m = src.match(new RegExp(`\\n\\s*"${id}":\\s*\\{\\s*n:\\s*(\\d+)`));
  if (!m) throw new Error(`no MOB_ANIM row for ${id}`);
  const n = Number(m[1]);
  const file = pub + "mob/" + id + ".webp";
  const meta = await sharp(file).metadata();
  const fw = Math.floor(meta.width / n);
  let at = 0;
  if (BADGE_FRAME[id]) {
    const row = src.match(new RegExp(`\\n\\s*"${id}":\\s*\\{[^\\n]*?f:\\s*(\\{[^}]*\\})`));
    at = row ? JSON.parse(row[1])[BADGE_FRAME[id]] : undefined;
    if (typeof at !== "number") throw new Error(`no ${BADGE_FRAME[id]} frame for ${id}`);
  }
  const frame = await sharp(file).extract({ left: at * fw, top: 0, width: fw, height: meta.height }).png().toBuffer();
  const cut = await sharp(frame).trim().toBuffer({ resolveWithObject: true });
  const side = Math.ceil(Math.max(cut.info.width, cut.info.height) * 1.12);
  const square = await sharp({ create: { width: side, height: side, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: cut.data, left: Math.floor((side - cut.info.width) / 2), top: Math.floor((side - cut.info.height) / 2) }])
    .png().toBuffer();
  await sharp(square).resize(1024, 1024).png({ palette: true, quality: 90, compressionLevel: 9 }).toFile(pub + "badge/" + id + ".png");
  await sharp(square).resize(256, 256).png({ palette: true, quality: 90, compressionLevel: 9 }).toFile(pub + "badge/" + id + "-256.png");
  console.log(id, `frame ${at} of ${n}, cut ${cut.info.width}x${cut.info.height}`);
}

// Old blood (badges.ts OLD_BLOOD): the wanderer with the torch, from the cards.
if (!only.length) for (const [size, name] of [[1024, "old-blood.png"], [256, "old-blood-256.png"]]) {
  await sharp(pub + "card-bg/nomad.jpg").resize(size, size, { fit: "cover" }).png({ compressionLevel: 9 }).toFile(pub + "badge/" + name);
}
if (!only.length) console.log("old-blood from card-bg/nomad.jpg");
