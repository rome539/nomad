// The boss badges' pictures (NIP-58, src/badges.ts): each boss's own sprite,
// its idle frame (frame 0 on every strip), trimmed and set square on a clear
// ground. Writes public/badge/<id>.png (1024) and public/badge/<id>-256.png.
// Run again after a boss is redrawn: node scripts/make-badge-art.mjs
import sharp from "sharp";
import { readFileSync, mkdirSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;
const pub = root + "public/";
const src = readFileSync(root + "src/public.ts", "utf8");
// the boss ids, read from BOSS_BADGES in src/badges.ts
const list = readFileSync(root + "src/badges.ts", "utf8").match(/BOSS_BADGES[^{]*\{([\s\S]*?)\n\};/)[1];
const ids = [...list.matchAll(/^\s*"([a-z-]+)":/gm)].map((m) => m[1]);
mkdirSync(pub + "badge", { recursive: true });

for (const id of ids) {
  const m = src.match(new RegExp(`\\n\\s*"${id}":\\s*\\{\\s*n:\\s*(\\d+)`));
  if (!m) throw new Error(`no MOB_ANIM row for ${id}`);
  const n = Number(m[1]);
  const file = pub + "mob/" + id + ".webp";
  const meta = await sharp(file).metadata();
  const fw = Math.floor(meta.width / n);
  const frame = await sharp(file).extract({ left: 0, top: 0, width: fw, height: meta.height }).png().toBuffer();
  const cut = await sharp(frame).trim().toBuffer({ resolveWithObject: true });
  const side = Math.ceil(Math.max(cut.info.width, cut.info.height) * 1.12);
  const square = await sharp({ create: { width: side, height: side, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: cut.data, left: Math.floor((side - cut.info.width) / 2), top: Math.floor((side - cut.info.height) / 2) }])
    .png().toBuffer();
  await sharp(square).resize(1024, 1024).png({ palette: true, quality: 90, compressionLevel: 9 }).toFile(pub + "badge/" + id + ".png");
  await sharp(square).resize(256, 256).png({ palette: true, quality: 90, compressionLevel: 9 }).toFile(pub + "badge/" + id + "-256.png");
  console.log(id, `${n} frames, cut ${cut.info.width}x${cut.info.height}`);
}

// Old blood (badges.ts OLD_BLOOD): the wanderer with the torch, from the cards.
for (const [size, name] of [[1024, "old-blood.png"], [256, "old-blood-256.png"]]) {
  await sharp(pub + "card-bg/nomad.jpg").resize(size, size, { fit: "cover" }).png({ compressionLevel: 9 }).toFile(pub + "badge/" + name);
}
console.log("old-blood from card-bg/nomad.jpg");
