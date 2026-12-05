// CUT A FINISHED SPRITE SHEET into the pose PNGs the strip builder reads.
//
//   node scripts/cut-mob-sheet.mjs <sheet.png> <creature-id> <pose> <pose> …
//
// e.g.
//   node scripts/cut-mob-sheet.mjs ~/Desktop/hill-wolf.png hill-wolf \
//        idle move-a move-b attack rest death
//
// Writes output/mountain-mobs/<creature-id>/<pose>.png, one per cell, in the
// sheet's reading order: left to right, top row then bottom. Then run
// build-mob-strips.mjs and audit-mob-strips.mjs.
//
// THE GRID IS THE CONTRACT. The prompt asks for strict columns x rows with
// generous gutters and nothing crossing a cell boundary, so the cut is a plain
// grid divide - far more reliable than hunting silhouettes, and it fails loudly
// (an empty cell) rather than quietly stealing a leg from the next frame.
// Columns are inferred from the pose count: 6 -> 3x2, 8 -> 4x2, 4 -> 2x2.
//
// MAGENTA IS KEYED BY HUE, not by matching one colour: alpha drops wherever
// min(r-g, b-g) > 30. That survives the compression fringing a flat #FF00FF
// test would leave behind as a magenta halo. The same amount is then subtracted
// from red and blue, which is what stops a pink rim on white fur.
import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

sharp.cache(false);

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "../..");
// --defringe: see the edge pass below. Off unless asked for.
const DEFRINGE = process.argv.includes("--defringe");
// --soft: see the key below. Off unless asked for.
const SOFT = process.argv.includes("--soft");
const [sheetArg, id, ...poses] = process.argv.slice(2).filter((a) => a !== "--defringe" && a !== "--soft");

if (!sheetArg || !id || !poses.length) {
  console.error("usage: node scripts/cut-mob-sheet.mjs <sheet.png> <creature-id> <pose> <pose> …");
  process.exit(2);
}
const sheet = sheetArg.startsWith("~") ? path.join(process.env.HOME, sheetArg.slice(1)) : path.resolve(sheetArg);
if (!fs.existsSync(sheet)) { console.error("no such sheet: " + sheet); process.exit(2); }

// The eye marker, and the width of the net thrown round it. Both are stated here
// rather than derived: the colour is a contract with the prompt, and the
// tolerance is what lets a compressed edge still be recognised as the marker.
// THE EYE KEY, AND HOW WIDE TO READ IT.
//
// 110 was too tight, and the way it failed was the worst kind: it found ONE of a
// creature's two eyes. rome, on the refuge man - both his eyes are not red when
// he moves. They were not. The sheets do not draw the pair in one flat colour;
// the far eye sits in shade a shade paler, around rgb(112,208,192), which is 128
// from the key and so fell outside. Half his frames walked with one coal lit and
// one cold, and nothing reported it, because as far as the cutter knew it had
// found an eye and was done.
//
// 200 takes the pale one on every frame that shows two. Measured rather than
// picked: across five hollow creatures the marker count grows gently from 110 to
// 200 and then jumps - the refuge man goes 195px to 866px between 200 and 240 -
// which is the point where it stops finding eyes and starts finding clothes.
const EYE = [0, 208, 208], EYE_TOL = 200;
// The smallest share of the cell's biggest eye, BY PIXEL COUNT, that still
// counts as an eye. Measured across the eight crossing sheets: a real pair sits
// within about a third of each other (the refuge man's death is 30 and 28, his
// attack 21 and 13), while the strays are 1, 2 and 6 pixels against a 21px eye.
const EYE_SPECK = 0.3;
// How much wider than tall a blob must be before it is read as two eyes joined
// rather than one eye drawn side-on. See the note at the split itself.
const EYE_PAIR = 2.0;
let eyeTotal = 0, eyeBlobs = 0;

const COLS = { 4: 2, 6: 3, 8: 4, 9: 3, 12: 4, 14: 4, 16: 4, 18: 6 }[poses.length]; // 16 = 4x4 and 14 = 4x4 with two empty cells, 18 = 6x3: the drakes on one sheet, so every frame is one animal (2026-12-05)
if (!COLS) { console.error(poses.length + " poses — expected 4, 6, 8, 9, 12, 14, 16 or 18"); process.exit(2); }
const ROWS = Math.ceil(poses.length / COLS);

const meta = await sharp(sheet).metadata();
const cw = Math.floor(meta.width / COLS), ch = Math.floor(meta.height / ROWS);
console.log(`${meta.width}x${meta.height} → ${COLS}x${ROWS} grid, cells ${cw}x${ch}`);

// FOLLOW THE FIGURES, NOT THE GRID.
//
// The sheet is asked for as a strict grid and does not come back as one. The
// generator lays each pose out where it likes, and a pose with its wings fully
// open is simply WIDER than a quarter of the sheet - so it runs past the line,
// and on the eagle owl's top row the gliding bird began 62px inside the cell of
// the bird beside it. Dividing the width by four and cutting cut wings off.
//
// But an overlap is not a collision. Those two owls share a column and never
// touch a pixel of each other: keyed against the magenta, the row holds four
// separate connected pieces, one per bird, each whole. So the cut is taken from
// the PIECES - the COLS biggest components in the row, ordered left to right -
// and each pose is extracted at its own piece's bounding box. Overlapping poses
// come out entire because the boxes are allowed to overlap.
//
// Everything downstream is unchanged: the box may still contain a slice of a
// neighbour, and the existing component pass keeps the main silhouette and drops
// what touches the border, which is what it was already written to do.
//
// Two ways this can be wrong, both fall back to an even divide with a warning:
// a creature drawn in genuinely separate pieces would be read as two poses, and
// a row where one pose failed to render would promote a stray bit. Both show up
// as a smallest piece that is tiny next to the largest.
// A CLEAR SHEET IS KEYED BY ITS OWN ALPHA (rome, 2026-10-27: the barrow-wight,
// the cantor and the drowned thing were drawn on transparency, not magenta).
// The generator leaves a faint haze round every figure, alpha under 32, and it
// reaches the cell edges: counted as creature it joined every pose to its
// borders and called nine frames in ten clipped. Below the floor it is
// background. A magenta sheet is opaque everywhere, so this never touches one.
const ALPHA_FLOOR = 32;
const sheetRaw = await sharp(sheet).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const SW = sheetRaw.info.width, SH = sheetRaw.info.height, SC = sheetRaw.info.channels;
// A SHEET DRAWN ON REAL TRANSPARENCY IS NEVER KEYED (2026-11-25). The magenta key
// is a hue test, and it takes anything pink or red-violet whatever is behind it:
// on the pale salamander's clear sheet it would have cut the pink gills away just
// as it did on magenta. So when a good share of the sheet is already empty, the
// background is the alpha and the hue key is not run at all.
let clearPx = 0;
for (let i = 3; i < sheetRaw.data.length; i += SC * 7) if (sheetRaw.data[i] < ALPHA_FLOOR) clearPx++;
const CLEAR_SHEET = clearPx / (sheetRaw.data.length / (SC * 7)) > 0.2;
if (CLEAR_SHEET) console.log("  a clear sheet: the background is its alpha, no magenta key");
// A SOLID GREEN SHEET IS KEYED BY GREEN (2026-11-25). A creature with pink in it
// is drawn on #00FF00 (mob-prompt.mjs GREEN_BG), and the key is the same hue test
// turned round: alpha drops wherever min(g-r, g-b) > 30, and the green spill on an
// edge comes off the green channel. The sheet says which it is by its own border.
let bR = 0, bG = 0, bB = 0, bN = 0;
for (let x = 0; x < SW; x += 5) for (const y of [0, SH - 1]) { const i = (y * SW + x) * SC; bR += sheetRaw.data[i]; bG += sheetRaw.data[i + 1]; bB += sheetRaw.data[i + 2]; bN++; }
const GREEN_SHEET = !CLEAR_SHEET && bG / bN > 150 && bR / bN < 110 && bB / bN < 110;
if (GREEN_SHEET) console.log("  a green sheet: keyed by green, not magenta");
// how far a pixel leans toward the ground's colour (above 30 is ground)
const spillOf = (r, g, b) => GREEN_SHEET ? Math.min(g - r, g - b) : Math.min(r - g, b - g);
const sInk = (x, y) => {
  const i = (y * SW + x) * SC;
  return sheetRaw.data[i + 3] >= ALPHA_FLOOR && (CLEAR_SHEET || spillOf(sheetRaw.data[i], sheetRaw.data[i + 1], sheetRaw.data[i + 2]) <= 30);
};
const boxes = [];            // boxes[row][col] = {x0,x1}
for (let r = 0; r < ROWS; r++) {
  const y0 = r * ch, y1 = Math.min(SH, y0 + ch) - 1, RH = y1 - y0 + 1;
  const lab = new Int32Array(SW * RH).fill(-1), st = new Int32Array(SW * RH);
  const found = [];
  for (let q = 0; q < SW * RH; q++) {
    const qx = q % SW, qy = (q / SW) | 0;
    if (lab[q] >= 0 || !sInk(qx, y0 + qy)) continue;
    const gid = found.length; let n = 0, minX = SW, maxX = 0, sp = 0;
    st[sp++] = q; lab[q] = gid;
    while (sp) {
      const c = st[--sp], cx = c % SW, cy = (c / SW) | 0;
      n++; if (cx < minX) minX = cx; if (cx > maxX) maxX = cx;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= SW || ny >= RH) continue;
        const nq = ny * SW + nx;
        if (lab[nq] >= 0 || !sInk(nx, y0 + ny)) continue;
        lab[nq] = gid; st[sp++] = nq;
      }
    }
    found.push({ n, minX, maxX });
  }
  const inRow = Math.min(COLS, poses.length - r * COLS);
  const big = found.sort((p, q) => q.n - p.n).slice(0, inRow).sort((p, q) => p.minX - q.minX);
  const usable = big.length === inRow && big[big.length - 1].n >= big[0].n * 0.15;
  if (!usable) {
    console.log(`  row ${r + 1}: could not read ${inRow} figures from the artwork - falling back to an even divide`);
    boxes.push(Array.from({ length: inRow }, (_, k) => ({ x0: k * cw, x1: (k + 1) * cw - 1 })));
    continue;
  }
  const PAD = 6;
  boxes.push(big.map((g) => ({ x0: Math.max(0, g.minX - PAD), x1: Math.min(SW - 1, g.maxX + PAD) })));
  const over = big.some((g, k) => k && g.minX <= big[k - 1].maxX);
  if (over) console.log(`  row ${r + 1}: poses overlap on the sheet - cut from the figures, not the grid`);
}

const outDir = path.join(REPO, "output/mountain-mobs", id);
fs.mkdirSync(outDir, { recursive: true });

let bad = 0;
for (let i = 0; i < poses.length; i++) {
  const col = i % COLS, row = Math.floor(i / COLS);
  const bx = boxes[row][col];
  // A POSE THAT REACHES UP OUT OF ITS CELL KEEPS WHAT IT REACHED WITH (rome,
  // 2026-10-18: the skeleton's raised sword lost its point in the alert frame).
  // Rows are cut on the grid line, so a blade held over the head went into the
  // cell above and the sweep there threw it out as somebody else's stray. Ink
  // crossing the line is followed in the sheet: if it runs down deep into THIS
  // cell it is this pose's, and the cut starts above its highest pixel; if it
  // runs up deep into the cell above, it is that pose reaching down, and the
  // line stays where it is.
  let up = 0;
  if (row > 0) {
    const line = row * ch, lo = Math.max(0, line - (ch >> 1)), hi = Math.min(SH - 1, line + (ch >> 1));
    const BW = bx.x1 - bx.x0 + 1, BH = hi - lo + 1, seen = new Uint8Array(BW * BH), st = new Int32Array(BW * BH);
    for (let x = bx.x0; x <= bx.x1; x++) {
      const q0 = (line - lo) * BW + (x - bx.x0);
      if (seen[q0] || !sInk(x, line) || !sInk(x, line - 1)) continue;
      let sp = 0, top = line, bot = line; st[sp++] = q0; seen[q0] = 1;
      while (sp) {
        const c = st[--sp], cx = c % BW, cy = (c / BW) | 0, y = lo + cy;
        if (y < top) top = y; if (y > bot) bot = y;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = cx + dx, ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= BW || ny >= BH) continue;
          const nq = ny * BW + nx;
          if (seen[nq] || !sInk(bx.x0 + nx, lo + ny)) continue;
          seen[nq] = 1; st[sp++] = nq;
        }
      }
      if (bot - line > line - top) up = Math.max(up, line - top + 6);
    }
    up = Math.min(up, row * ch);
    if (up) console.log("     " + poses[i] + ": reaches " + (up - 6) + "px up into the cell above - cut taller to keep it");
  }
  const cell = await sharp(sheet)
    .extract({ left: bx.x0, top: row * ch - up, width: bx.x1 - bx.x0 + 1, height: ch + up })
    .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { data, info } = cell;
  let kept = 0;
  for (let p = 0; p < data.length; p += 4) {
    if (data[p + 3] < ALPHA_FLOOR) { data[p] = data[p+1] = data[p+2] = data[p+3] = 0; continue; }
    if (CLEAR_SHEET) { kept++; continue; } // nothing to key: what has alpha is the creature
    const r = data[p], g = data[p + 1], b = data[p + 2];
    const spill = spillOf(r, g, b);
    // THIN THINGS SURVIVE THE KEY (--soft, 2026-10-20). Anything past 30 of
    // spill went, and on the keeper of the holding that was his fingers: two or
    // three pixels wide, pale, and every one of them half the magenta behind it,
    // so the hands came out as nails floating in air. Soft reads such a pixel as
    // a MIX - the figure over pure magenta - takes the magenta's share as the
    // pixel's transparency, and puts back the colour that was under it. Only what
    // is nearly all magenta still goes.
    if (SOFT && spill > 30 && GREEN_SHEET) {
      const a = 1 - spill / 255;
      if (a < 0.2) { data[p] = data[p+1] = data[p+2] = data[p+3] = 0; continue; }
      data[p] = Math.max(0, Math.min(255, Math.round(r / a)));
      data[p+1] = Math.max(0, Math.min(255, Math.round((g - 255 * (1 - a)) / a)));
      data[p+2] = Math.max(0, Math.min(255, Math.round(b / a)));
      data[p+3] = Math.round(255 * a);
      kept++; continue;
    }
    if (SOFT && spill > 30) {
      const a = 1 - spill / 255;
      if (a < 0.2) { data[p] = data[p+1] = data[p+2] = data[p+3] = 0; continue; }
      data[p] = Math.max(0, Math.min(255, Math.round((r - 255 * (1 - a)) / a)));
      data[p+1] = Math.max(0, Math.min(255, Math.round(g / a)));
      data[p+2] = Math.max(0, Math.min(255, Math.round((b - 255 * (1 - a)) / a)));
      data[p+3] = Math.round(255 * a);
      kept++; continue;
    }
    if (spill > 30) { data[p] = data[p+1] = data[p+2] = data[p+3] = 0; continue; }
    if (spill > 0 && GREEN_SHEET) data[p+1] = Math.max(0, g - spill);
    else if (spill > 0) { data[p] = Math.max(0, r - spill); data[p+2] = Math.max(0, b - spill); }
    kept++;
  }
  // ...AND THEN THROW AWAY WHAT BELONGS TO THE NEXT CELL.
  //
  // The prompt asks for generous gutters with nothing crossing a cell boundary,
  // and the grid divide trusts that. A generator does not always honour it: on
  // the dancer's sheet the death pose's black tail tip reached left into the
  // middle cell, so the leap frame shipped with a detached blob hanging under a
  // creature in mid-air. It is not a near miss either - it is the tail of a
  // DIFFERENT pose, drawn at a different place on the ground, and in motion it
  // reads as a piece of the animal coming off.
  //
  // So each cell is reduced to its own silhouette: label the opaque pixels into
  // connected components and keep the largest. This is the same rule the studies
  // folder's prepare.py already applied before these sheets were ever cut here,
  // and it carries the same known cost - a genuinely DETACHED prop would be
  // dropped with the strays. That is why anything sizeable enough to be real is
  // kept and merely reported: under a twentieth of the main body is litter, and
  // anything above it is somebody's decision to look at.
  const W = info.width, H = info.height;
  const lab = new Int32Array(W * H).fill(-1);
  const sizes = [];
  const stack = new Int32Array(W * H);
  for (let q = 0; q < W * H; q++) {
    if (data[q * 4 + 3] === 0 || lab[q] >= 0) continue;
    const id_ = sizes.length; let n = 0, sp = 0;
    stack[sp++] = q; lab[q] = id_;
    while (sp) {
      const c = stack[--sp]; n++;
      const cx = c % W, cy = (c / W) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const nq = ny * W + nx;
        if (lab[nq] >= 0 || data[nq * 4 + 3] === 0) continue;
        lab[nq] = id_; stack[sp++] = nq;
      }
    }
    sizes.push(n);
  }
  let main = 0;
  for (let k = 1; k < sizes.length; k++) if (sizes[k] > sizes[main]) main = k;
  // WHAT REACHED IN FROM NEXT DOOR TOUCHES THE EDGE, and that is the test worth
  // having. A size threshold alone is a guess and it guessed wrong here: the
  // piece hanging under the dancer's leap was a fifth of the animal - far too
  // big to call litter - and it was still the tail of the pose in the NEXT cell.
  // A creature drawn inside its own cell with the gutters the prompt asks for
  // does not touch the cell border; something crossing the boundary does, by
  // definition, because it entered through it. So a component that is not the
  // main silhouette AND meets an edge is somebody else's, whatever its size.
  const edge = new Uint8Array(sizes.length);
  for (let x = 0; x < W; x++) { const a = lab[x], b = lab[(H - 1) * W + x]; if (a >= 0) edge[a] = 1; if (b >= 0) edge[b] = 1; }
  for (let y = 0; y < H; y++) { const a = lab[y * W], b = lab[y * W + W - 1]; if (a >= 0) edge[a] = 1; if (b >= 0) edge[b] = 1; }
  const junk = (k) => k !== main && (edge[k] || sizes[k] < sizes[main] / 20);
  // ...AND THE SAME TEST TURNED ON THE CREATURE ITSELF, which is the half that
  // was missing. The block above uses "touches a side edge" to recognise a
  // NEIGHBOUR'S limb reaching in, and the reasoning holds just as well the other
  // way: if the MAIN silhouette meets a side edge then this animal has been cut
  // off at the cell line, and the missing part is over in the next cell where
  // nothing can retrieve it.
  //
  // Found by rome on five birds at once (2026-09-18): every glide frame had its
  // wings sliced at both edges, because a fully spread wingspan does not fit a
  // 512 cell at the body scale the perched poses were drawn at. The sheets
  // reported nothing but "swept N stray bits" - the sweep was busy deleting the
  // neighbour's wingtip while this bird's own wingtip went in the bin with it.
  // A left or right edge is never legitimate. The bottom is (feet stand on it).
  let clipL = 0, clipR = 0;
  for (let y = 0; y < H; y++) {
    if (lab[y * W] === main) clipL++;
    if (lab[y * W + W - 1] === main) clipR++;
  }
  let dropped = 0, held = 0, fromNextCell = 0;
  for (let k = 0; k < sizes.length; k++) {
    if (k === main) continue;
    if (!junk(k)) { held++; continue; }            // sizeable, interior: somebody's decision
    if (edge[k] && sizes[k] >= sizes[main] / 20) fromNextCell++;
    dropped += sizes[k];
  }
  if (dropped) {
    for (let q = 0; q < W * H; q++) {
      const l = lab[q];
      if (l >= 0 && junk(l)) data[q * 4] = data[q * 4 + 1] = data[q * 4 + 2] = data[q * 4 + 3] = 0;
    }
    kept -= dropped;
  }
  // THE EYES ARE A SECOND KEY, INSIDE THE CREATURE.
  //
  // On a blood moon every HOLLOW thing's eyes come up red — one night in every
  // 9.2 days — and that cannot be a CSS filter, because a filter treats every
  // pixel the same. Nor can it be a second sheet: a second generation is a
  // different individual, so the creature would quietly change on red nights.
  //
  // So the dead are drawn with their eyes in flat #00D0D0 and it is split off
  // here, exactly the way the magenta ground is. Two files come out of one cell
  // and they share a coordinate frame by construction, which is the whole point:
  // an overlay cut from the same pixels can never drift from what it sits on.
  //
  // Cyan was picked by measurement, not taste. It cannot trip the background key
  // (min(r-g,b-g) is -208), and the nearest pixel in all 61 shipped strips is 181
  // away, so nothing already drawn collides with it.
  //
  // THE CYAN STAYS. It was proposed here as a key to be replaced with a clouded
  // grey, and that was wrong about the creature: rome drew these with cold pale
  // eyes on purpose and that IS what a drowned thing looks like on an ordinary
  // night. The cyan is the base look, not a placeholder.
  //
  // So the split is not "marker out, real colour in" - it is TWO LOOKS OF THE
  // SAME EYE. The base keeps its cyan, and the layer written beside it holds the
  // same pixels in red, to be laid over the top on a blood moon, when the game
  // says every hollow thing's eyes come up "two coals the colour of the moon
  // above". Cold normally, red on the red nights, and nothing else changes.
  let eyes = null, eyeN = 0;
  if (EYE) {
    const buf = Buffer.alloc(W * H * 4, 0);
    for (let q = 0; q < W * H; q++) {
      const o = q * 4;
      if (data[o + 3] < 24) continue;
      const d = Math.abs(data[o] - EYE[0]) + Math.abs(data[o + 1] - EYE[1]) + Math.abs(data[o + 2] - EYE[2]);
      if (d > EYE_TOL) continue;
      eyeN++;
      const k = 1 - d / EYE_TOL;                       // 1 at the core, 0 at the rim
      // The overlay must COVER the cyan underneath it, not blend with it, so the
      // core is fully opaque and only the rim carries the eye's own soft edge.
      buf[o] = 255; buf[o + 1] = Math.round(64 * (1 - k)); buf[o + 2] = Math.round(44 * (1 - k));
      buf[o + 3] = Math.round(255 * Math.min(1, k * 1.6));
    }
    if (eyeN) eyes = buf;
  }

  // THE ROSE RIM ON A YELLOW EDGE (--defringe). The despill above only acts when
  // red AND blue both stand over green, which is what magenta bleed looks like on
  // a grey or brown edge. On an olive or straw edge the drawn blue is already
  // under green, so a pixel with some magenta in it fails that test and keeps a
  // rosy cast: the fowler's reed strands shipped with a red rim. So an edge pixel
  // (within 2px of the cut-out) that is redder than the solid paint just inside
  // it takes that paint's colour, at its own brightness - the ink outline stays.
  if (DEFRINGE) {
    const w = info.width, h = info.height, a = (x, y) => (x < 0 || y < 0 || x >= w || y >= h) ? 0 : data[(y * w + x) * 4 + 3];
    const edge = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (a(x, y) < 15) continue;
      out: for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (a(x + dx, y + dy) < 15) { edge[y * w + x] = 1; break out; }
    }
    const lum = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b;
    let fixed = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!edge[y * w + x]) continue;
      const o = (y * w + x) * 4, r = data[o], g = data[o + 1], b = data[o + 2];
      let sr = 0, sg = 0, sb = 0, n = 0;
      for (let R = 3; R <= 6 && !n; R += 3)
        for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
          const X = x + dx, Y = y + dy;
          if (X < 0 || Y < 0 || X >= w || Y >= h || edge[Y * w + X] || a(X, Y) < 200) continue;
          const q = (Y * w + X) * 4; sr += data[q]; sg += data[q + 1]; sb += data[q + 2]; n++;
        }
      if (!n) continue;
      sr /= n; sg /= n; sb /= n;
      const warm = (rr, gg, bb) => rr - (gg + bb) / 2;
      if (warm(r, g, b) <= warm(sr, sg, sb) + 10) continue;   // no redder than what is inside it
      const k = lum(r, g, b) / Math.max(1, lum(sr, sg, sb));
      data[o] = Math.min(255, Math.round(sr * k)); data[o + 1] = Math.min(255, Math.round(sg * k)); data[o + 2] = Math.min(255, Math.round(sb * k));
      fixed++;
    }
    // ...and the strands too thin to have any solid paint inside them, and the
    // gaps between strands where the background showed through: anything left
    // with a strong rose cast (red well over green, blue not far under it - which
    // brown never is) takes the colour of the nearest paint that is not rose.
    const rose = (q) => data[q + 3] >= 15 && data[q] - data[q + 1] > 30 && data[q + 2] - data[q + 1] > -8;
    const was = Uint8Array.from({ length: w * h }, (_, k) => rose(k * 4) ? 1 : 0);
    let rosed = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!was[y * w + x]) continue;
      const o = (y * w + x) * 4;
      let sr = 0, sg = 0, sb = 0, n = 0;
      for (let R = 2; R <= 8 && !n; R += 2)
        for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
          const X = x + dx, Y = y + dy;
          if (X < 0 || Y < 0 || X >= w || Y >= h || was[Y * w + X] || a(X, Y) < 15) continue;
          const q = (Y * w + X) * 4; sr += data[q]; sg += data[q + 1]; sb += data[q + 2]; n++;
        }
      if (!n) { data[o] = Math.round((data[o + 1] + data[o + 2]) / 2 + 10); continue; }
      sr /= n; sg /= n; sb /= n;
      const k = lum(data[o], data[o + 1], data[o + 2]) / Math.max(1, lum(sr, sg, sb));
      data[o] = Math.min(255, Math.round(sr * k)); data[o + 1] = Math.min(255, Math.round(sg * k)); data[o + 2] = Math.min(255, Math.round(sb * k));
      rosed++;
    }
    if (i === 0 || fixed || rosed) console.log("     " + poses[i] + ": defringed " + fixed + " edge pixels, " + rosed + " rose");
  }

  const pct = kept / (info.width * info.height) * 100;
  const file = path.join(outDir, poses[i] + ".png");
  await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toFile(file);
  // AND THEN IT HAS TO GLOW, WHICH A BLUR CANNOT DO.
  //
  // The eye a generator draws is about eight pixels across in a 512 cell, and on
  // screen that is four. Recoloured red it is red, and it is not "two coals the
  // colour of the moon above" - it is a red pixel. The first attempt blurred the
  // marker and screened it back, which looks right in a file viewer and vanishes
  // in the game: a blur spreads the SAME few hundred pixels of light over a much
  // larger area, so the wider it reaches the dimmer it gets. Energy is conserved
  // and that is exactly the wrong property here.
  //
  // So the halo is DRAWN, not derived. Each eye is found as a blob of marker
  // pixels, reduced to a centre and a radius, and a disc is painted around it at
  // several times that radius with its own falloff and its own brightness -
  // neither of which is bounded by how much ink the eye had to begin with.
  //
  // Baked at cut time rather than filtered at runtime, because the creature and
  // its eyes share ONE element so a single background-position steps them
  // together, and any filter on that element would bloom the whole animal.
  if (eyes) {
    const lab2 = new Int32Array(W * H).fill(-1), st2 = new Int32Array(W * H);
    const blobs = [];
    for (let q = 0; q < W * H; q++) {
      if (eyes[q * 4 + 3] < 24 || lab2[q] >= 0) continue;
      const id2 = blobs.length; let n = 0, sx = 0, sy = 0, sp = 0;
      let bx0 = W, bx1 = 0, by0 = H, by1 = 0;
      st2[sp++] = q; lab2[q] = id2;
      while (sp) {
        const c = st2[--sp]; n++; sx += c % W; sy += (c / W) | 0;
        const cx2 = c % W, cy2 = (c / W) | 0;
        if (cx2 < bx0) bx0 = cx2; if (cx2 > bx1) bx1 = cx2;
        if (cy2 < by0) by0 = cy2; if (cy2 > by1) by1 = cy2;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = cx2 + dx, ny = cy2 + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const nq = ny * W + nx;
          if (lab2[nq] >= 0 || eyes[nq * 4 + 3] < 24) continue;
          lab2[nq] = id2; st2[sp++] = nq;
        }
      }
      // TWO EYES THAT TOUCH ARE STILL TWO EYES.
      //
      // The marker for each eye is a handful of pixels, and when a head turns
      // three-quarter on they come close enough to join into one component. This
      // then painted ONE disc, centred between the eyes, with a radius taken from
      // their COMBINED area - so the refuge man walked with a single fat coal in
      // the middle of his face on every frame where his head was turned, and with
      // two proper eyes on the frames where it was not. Half his walk cycle.
      //
      // A pair of eyes side by side is much wider than it is tall; one eye is
      // roughly round. So a blob wider than it is tall by half again is split down
      // the middle and each half kept as its own eye, with its own centre and its
      // own radius. Anything rounder is left exactly as it was.
      const bw = bx1 - bx0 + 1, bh = by1 - by0 + 1;
      // ...BUT ONE EYE IS NOT TWO, AND 1.5 WAS TOO EAGER (rome, 2026-09-21).
      // Measured across the eight crossing sheets, a single eye runs 5x5, 6x5
      // and 6x4 - that last is a ratio of exactly 1.50, so the test split it and
      // painted two coals side by side on a face that has one eye showing. On
      // every profile frame in the region that is a coal hanging in the air
      // beside the nose. A genuinely merged PAIR is far wider than this: it is
      // two eyes plus the gap between them, which cannot come out under 2.
      if (bw >= bh * EYE_PAIR && n >= 4) {
        const mid = (bx0 + bx1) / 2;
        for (const side of [0, 1]) {
          let ln = 0, lsx = 0, lsy = 0;
          for (let qq = 0; qq < W * H; qq++) {
            if (lab2[qq] !== id2) continue;
            const qx = qq % W;
            if ((side === 0) !== (qx <= mid)) continue;
            ln++; lsx += qx; lsy += (qq / W) | 0;
          }
          if (ln) blobs.push({ x: lsx / ln, y: lsy / ln, r: Math.max(2, Math.sqrt(ln / Math.PI)), n: ln });
        }
      } else {
        blobs.push({ x: sx / n, y: sy / n, r: Math.max(2, Math.sqrt(n / Math.PI)), n: n });
      }
    }
    // A SPECK IS NOT AN EYE (rome, 2026-09-21: the refuge man's blood eyes are
    // wrong when he walks).
    //
    // Every component found above was painted as a coal, with a radius floored
    // at 2 and the full drawn halo around it - so a stray pixel or two of
    // near-key colour anywhere on the face became a second eye. Measured on the
    // refuge man: his move-b carries one real eye of 21px AND a blob of TWO, his
    // turn-from-the-wall one of ONE. On a head drawn in profile, where there is
    // only one real eye to anchor against, that speck reads as a coal hanging in
    // the air beside his nose - which is exactly what it looked like, on every
    // profile frame the crossing has.
    //
    // So a blob has to be a real share of the biggest one in its own cell to be
    // drawn. Relative rather than absolute, because the marker is a handful of
    // pixels on a small creature and a good deal more on a large one - the eel
    // cutter's eyes run 32-58px against the refuge man's 21 - and a fixed floor
    // would either keep his specks or drop somebody's real eye.
    // ...MEASURED ON PIXELS, NOT ON THE RADIUS. The radius is floored at 2 so a
    // single stray pixel still paints something visible, which means a 2px speck
    // and a 21px eye come back with almost the same r and a test on r keeps
    // both. The count is the thing that actually separates them.
    if (blobs.length > 1) {
      const big = Math.max(...blobs.map((b) => b.n));
      const keep = blobs.filter((b) => b.n >= big * EYE_SPECK);
      if (keep.length !== blobs.length)
        console.log("     " + poses[i] + ": dropped " + (blobs.length - keep.length)
          + " speck(s) too small to be an eye");
      blobs.length = 0; blobs.push(...keep);
    }
    // REACH is what makes it read as light rather than as paint. Seven radii out
    // is roughly a third of a head, which is what a lit eye does to a dark face.
    const REACH = 7;
    for (const bl of blobs) {
      const R = bl.r * REACH, R2 = R * R;
      const x0 = Math.max(0, Math.floor(bl.x - R)), x1 = Math.min(W - 1, Math.ceil(bl.x + R));
      const y0 = Math.max(0, Math.floor(bl.y - R)), y1 = Math.min(H - 1, Math.ceil(bl.y + R));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const dx = x - bl.x, dy = y - bl.y, d2 = dx * dx + dy * dy;
        if (d2 > R2) continue;
        const t = 1 - Math.sqrt(d2) / R;
        const a = Math.round(255 * Math.pow(t, 2.2) * 0.95);
        const o = (y * W + x) * 4;
        if (a <= eyes[o + 3]) continue;
        eyes[o] = 255;
        eyes[o + 1] = Math.round(40 + 150 * (1 - t));
        eyes[o + 2] = Math.round(28 + 120 * (1 - t));
        eyes[o + 3] = a;
      }
    }
    // ...AND THE COAL ITSELF, WHICH MUST STAY RED. This was written as a near
    // white centre on the reasoning that the hottest part of a light is white -
    // true of a flame and wrong here. The eye is small, so at screen size the
    // white core is most of what you see, and the whole thing reads pale pink
    // with a red smudge round it instead of a red eye. It also buries the cyan
    // the creature is drawn with, which is the look on every other night.
    //
    // So the centre is RED, kept just bright enough to be the brightest thing in
    // the frame without going white, and the cyan beneath is left to show at the
    // rim rather than being stamped over edge to edge.
    // ...AND IT HAS TO COVER THE WHOLE EYE, RIM INCLUDED.
    //
    // This painted only the pixels that matched the marker within EYE_TOL, and
    // an eye is drawn anti-aliased: its outer ring is cyan blending into bone,
    // which is outside the tolerance, is never labelled, and so never got the
    // red. Measured on the shipped tide warden: 145 cyan pixels in the frame and
    // only 112 covered - 23% of every eye stayed CYAN on a blood moon, sitting
    // as a ring around a red centre. At sprite size that does not read as a rim,
    // it reads as pixels missing out of the eye.
    //
    // The detection stays tight (a loose tolerance runs away into the art - 110
    // finds 115 pixels here, 300 finds 3673). Instead the found mask is GROWN by
    // a couple of pixels, which can only ever expand around an eye that was
    // already located, and covers the blend ring it sits in.
    const CORE_GROW = 2;
    let core = new Uint8Array(W * H);
    for (let q = 0; q < W * H; q++) if (lab2[q] >= 0) core[q] = 1;
    for (let pass = 0; pass < CORE_GROW; pass++) {
      const grown = core.slice();
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const q = y * W + x;
        if (core[q]) continue;
        if ((x > 0 && core[q - 1]) || (x < W - 1 && core[q + 1]) ||
            (y > 0 && core[q - W]) || (y < H - 1 && core[q + W])) grown[q] = 1;
      }
      core = grown;
    }
    for (let q = 0; q < W * H; q++) {
      if (!core[q]) continue;
      const o = q * 4;
      eyes[o] = 255; eyes[o + 1] = 46; eyes[o + 2] = 32; eyes[o + 3] = 242;
    }
    await sharp(eyes, { raw: { width: W, height: H, channels: 4 } })
      .png().toFile(path.join(outDir, poses[i] + ".eyes.png"));
    if (!eyeBlobs) eyeBlobs = 0;
    eyeBlobs += blobs.length;
  }
  // ...AND A FRAME WITH NO EYES IN IT MUST NOT KEEP THE LAST ONES (rome,
  // 2026-09-21: the bridge mason lit up on the frame where his back is turned,
  // and the fowler on the one where he is lying face down).
  //
  // The block above only WRITES an eye layer when it finds a marker, which is
  // right - and it left the old file alone when it found none, which is not. A
  // redraw that turns a pose away from the viewer produces no new overlay, so
  // the one from the PREVIOUS drawing survives on disk at the previous frame's
  // size and in the previous frame's position, and the strip builder packs it:
  // the mason's idle was 230x443 of man wearing a 447x432 pair of eyes. Both
  // were the exact frames rome named, which is what a stale file looks like from
  // the outside - eyes floating on the back of a head.
  //
  // The overlay is only ever valid for the cut that made it, so a cut that finds
  // nothing has to say so by removing what is there.
  else {
    const stale = path.join(outDir, poses[i] + ".eyes.png");
    if (fs.existsSync(stale)) {
      fs.unlinkSync(stale);
      console.log("     " + poses[i] + ": no eye in this frame - removed the overlay left by the last cut");
    }
  }
  eyeTotal += eyeN;
  const warn = pct < 2 ? "  \u2190 ALMOST EMPTY, check the sheet" : pct > 85 ? "  \u2190 barely keyed, is the background magenta?" : "";
  if (warn) bad++;
  const strays = dropped ? "  swept " + (sizes.length - 1 - held) + " stray bit" + ((sizes.length - 1 - held) === 1 ? "" : "s")
    + (fromNextCell ? " (" + fromNextCell + " reaching in from the next cell)" : "") : "";
  const big = held ? "  \u2190 " + held + " DETACHED PIECE" + (held === 1 ? "" : "S") + " kept, look at this frame" : "";
  if (big) bad++;
  // EIGHT PIXELS, not two. Once the boundaries snap to the sheet's real gaps
  // (above) what is left at a border is usually the outline itself grazing it,
  // which nobody can see at sprite size. A severed wing is tens of pixels. Two
  // was crying wolf on nine sheets that were fine.
  const TOL = 8;
  const clip = (clipL > TOL || clipR > TOL)
    ? "  \u2190 CLIPPED AT THE CELL EDGE: " + [clipL > TOL ? "left " + clipL + "px" : "", clipR > TOL ? "right " + clipR + "px" : ""]
        .filter(Boolean).join(" and ") + ". The drawing runs past its cell and the rest is unrecoverable - REGENERATE the sheet" : "";
  if (clip) bad++;
  console.log("  " + poses[i].padEnd(18) + pct.toFixed(1).padStart(5) + "% creature" + strays + big + warn + clip);
}
// THE ORDER THE SHEET WAS READ IN, written down beside the art.
//
// Without this the strip builder has only the order the creature ALREADY had,
// and appends anything new to the end. That is right for adding a frame to a
// creature nobody is redrawing, and wrong for every sheet redrawn whole: rome
// draws eight cells in a deliberate order, and the strip came back with his
// locomotion shuffled to positions six and seven. He has raised it twice.
//
// It is the SHEET's order because the sheet is what a person looks at. Nothing
// in the game reads a frame by position - poses are looked up by name - so this
// costs the client nothing and buys back the one reader that does care.
fs.writeFileSync(path.join(outDir, "sheet-order.json"),
  JSON.stringify({ cut: new Date().toISOString().slice(0, 10), poses }, null, 1));
console.log("\nwrote " + poses.length + " poses to output/mountain-mobs/" + id + "/");
if (eyeTotal) console.log("     + an EYES layer: " + eyeBlobs + " eyes found, " + eyeTotal + " marker pixels, glow drawn at 7 radii");
else if (EYE) console.log("     no eye marker found — if this one is HOLLOW its sheet was drawn without it");
console.log("next: node scripts/build-mob-strips.mjs " + id + " --patch");
console.log("      node scripts/audit-mob-strips.mjs");
if (bad) process.exit(1);
