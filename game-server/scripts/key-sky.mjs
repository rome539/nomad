// THE SKY CUT ITSELF, on raw RGBA, apart from the tool so a test can run it.
//
// ABOVE THE LAND everything magenta goes, however faint, and the pink comes off
// what is left: the small sky gaps in a tree's leaves come out blurred, and left
// in they read as pink specks. BELOW THE LAND nothing goes but true sky and the
// fringe touching it (a window, a gap under an arch), and purple flowers out on
// the ground keep their shape and their colour.
//
// The land starts under the lowest row that is still a real run of sky.
const SKY = 150;       // near-pure magenta: real skies read 197+, flowers under 60
const FRINGE = 30;     // compression fringe
const RIM = 3;         // how far below the land a skyline's pink is taken off
const SKY_ROW = 0.05;  // the share of a row that makes it still sky, not a window

// A GROUND WITH NOTHING PINK ON IT (the reeds): any pink left anywhere is sky seen
// through a gap, so how much sky is mixed into each pixel is worked out and taken
// back out. More than half sky is a hole; less keeps the colour of the stem.
const STEM = 0.88;     // a stem's lesser of red and blue, against its green, at most
export function takePinkOut(data, w, h) {
  let cut = 0;
  for (let p = 0; p < w * h * 4; p += 4) {
    if (!data[p + 3]) continue;
    const r = data[p], g = data[p + 1], b = data[p + 2];
    const sky = (Math.min(r, b) - STEM * g) / 250;
    if (sky <= 0.012) continue;
    if (sky > 0.5) { data[p] = data[p + 1] = data[p + 2] = data[p + 3] = 0; cut++; continue; }
    // held at 255: the tool hands this a plain buffer, where 256 comes round to black
    data[p] = Math.min(255, Math.max(0, (r - 250 * sky) / (1 - sky)));
    data[p + 1] = Math.min(255, g / (1 - sky));
    data[p + 2] = Math.min(255, Math.max(0, (b - 250 * sky) / (1 - sky)));
  }
  return cut;
}

// ...and the red the sky leaves on the stems beside it, after the cut: within a few
// pixels of a hole, a rose-brown goes back to the reeds' own tan, no lighter. Lit
// orange has almost no blue in it, so torchlight on a stem is never taken for it.
const BESIDE = 14;
function takeRoseOut(data, w, h) {
  const n = w * h, near = new Uint8Array(n);
  for (const [step, len, lines] of [[1, w, h], [w, h, w]]) {
    const seen = step === 1 ? null : near.slice();
    for (let l = 0; l < lines; l++) {
      const from = step === 1 ? l * w : l;
      for (const dir of [1, -1]) {
        let since = BESIDE + 1;
        for (let k = 0; k < len; k++) {
          const i = from + step * (dir === 1 ? k : len - 1 - k);
          since = (seen ? seen[i] : !data[i * 4 + 3]) ? 0 : since + 1;
          if (since <= BESIDE) near[i] = 1;
        }
      }
    }
  }
  // Farther off, down to the lowest gap, only what is plainly rose.
  let low = n - 1;
  while (low >= 0 && data[low * 4 + 3]) low--;
  for (let i = 0; i < n; i++) {
    const p = i * 4;
    if (!data[p + 3] || (!near[i] && i > low)) continue;
    const r = data[p], g = data[p + 1], b = data[p + 2];
    if (r <= (near[i] ? 1.12 : 1.2) * g || b <= (near[i] ? 0.7 : 0.78) * g) continue;
    const tan = Math.min(0.3 * r + 0.59 * g + 0.11 * b, g * 1.1);
    data[p] = Math.min(255, 1.12 * tan); data[p + 1] = Math.min(255, tan); data[p + 2] = 0.7 * tan;
  }
}

// THE PINK A CUT LEAVES BEHIND (2026-12-28), on every plate, new or installed.
//
// Two kinds. SPECKS: a gap low between far trunks, under the last real run of sky and touching
// none of it, was kept whole as if it were a flower. A bright one is a hole; a faint one goes
// back to the colour round it. Only within GAPS of sky already cut: a small flower low on the
// ground is a flower. A ground with flowers has thousands of pink pixels, and is left alone. EDGES: sky mixed into a twig leaves it red once the purple is taken
// off, for the green it lost is not put back. Beside a hole a rose-brown takes the hue of what is
// round it and keeps its own light. Where the ground inside is that colour too (a heather
// thatch, a red post) it is the thing's own, and stays.
const SPECK = 40, FAINT = 12, HOLE = 60, FLOWERS = 0.001;
const EDGE = 6, OWN = 0.25, GAPS = 40;
const BY_SPECK = 14;   // a blurred gap colours this much round it
// a berry or a red water plant is far redder than it is blue, and has a true red in it; a leaf
// the cast has reddened has none
const trueRed = (r, g, b) => r > 2.5 * g && r > 90 && b < 0.45 * r;
const red = (r, g, b) => r > 1.9 * g && b < 0.6 * r && r > 60;
const rosy = (r, g, b) => r + g + b > 45 && ((r > 1.12 * g + 4 && b > 0.86 * g) || (r > 1.32 * g + 4 && b > 0.74 * g));
// sums over a square, off a running table
function table(w, h, of) {
  const t = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) for (let x = 0, row = 0; x < w; x++) { row += of(y * w + x); t[(y + 1) * (w + 1) + x + 1] = t[y * (w + 1) + x + 1] + row; }
  return (x, y, d) => {
    const x0 = Math.max(0, x - d), x1 = Math.min(w, x + d + 1), y0 = Math.max(0, y - d), y1 = Math.min(h, y + d + 1), k = w + 1;
    return t[y1 * k + x1] - t[y0 * k + x1] - t[y1 * k + x0] + t[y0 * k + x0];
  };
}
// pink outright: a brown roof is a little rosy all through, and must not excuse a pink ridge
const pinker = (r, g, b) => r > 1.2 * g + 4 && b > 0.95 * g;

export function takeCastOut(data, w, h) {
  const n = w * h, spill = (i) => Math.min(data[i * 4], data[i * 4 + 2]) - data[i * 4 + 1];
  let holes = 0, changed = 0, pink = 0, bright = 0;
  for (let i = 0; i < n; i++) {
    if (!data[i * 4 + 3]) { holes++; continue; }
    const s = spill(i);
    if (s > 18) pink++;
    if (s > SPECK) bright++;
  }
  if (!holes) return 0;
  const speck = new Uint8Array(n), was = new Uint8Array(n);
  if (bright && pink < n * FLOWERS) {
    const stack = [], cut = table(w, h, (i) => data[i * 4 + 3] ? 0 : 1);
    for (let i = 0; i < n; i++) if (data[i * 4 + 3] && spill(i) > 18 && cut(i % w, (i / w) | 0, GAPS)) { speck[i] = 1; stack.push(i); }
    while (stack.length) {
      const i = stack.pop(), x = i % w;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && !speck[j] && data[j * 4 + 3] && spill(j) > FAINT) { speck[j] = 1; stack.push(j); }
    }
    for (let i = 0; i < n; i++) {
      if (!speck[i]) continue;
      was[i] = 1;
      const p = i * 4, s = spill(i);
      changed++;
      if (s > HOLE) { data[p] = data[p + 1] = data[p + 2] = data[p + 3] = 0; speck[i] = 0; } else { data[p] -= s; data[p + 2] -= s; }
    }
  }
  const at = (i) => [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]];
  const hole = table(w, h, (i) => data[i * 4 + 3] ? 0 : 1);
  const gap = table(w, h, (i) => was[i]);
  const berry = table(w, h, (i) => data[i * 4 + 3] && trueRed(...at(i)) ? 1 : 0);
  const own = (i) => red(...at(i)) && berry(i % w, (i / w) | 0, 5) > 2;
  const rose = new Uint8Array(n), near = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (data[i * 4 + 3]) { rose[i] = rosy(...at(i)) && !own(i) ? 1 : 0; near[i] = hole(i % w, (i / w) | 0, EDGE) > 0 || gap(i % w, (i / w) | 0, BY_SPECK) > 0 ? 1 : 0; }
  const inside = table(w, h, (i) => data[i * 4 + 3] && !near[i] ? 1 : 0), insideRose = table(w, h, (i) => rose[i] && !near[i] ? 1 : 0), insidePink = table(w, h, (i) => rose[i] && !near[i] && pinker(...at(i)) ? 1 : 0);
  // what the hue is taken from: anything here that is not rose, and has light enough to have one
  const good = (i) => data[i * 4 + 3] && !rose[i] && !speck[i] && data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2] > 90;
  const count = table(w, h, (i) => good(i) ? 1 : 0), sum = [0, 1, 2].map((c) => table(w, h, (i) => good(i) ? data[i * 4 + c] : 0));
  const out = [];
  for (let i = 0; i < n; i++) {
    if (!data[i * 4 + 3] || !(speck[i] || (rose[i] && near[i]))) continue;
    const x = i % w, y = (i / w) | 0;
    if (!speck[i]) { const all = inside(x, y, 30); if (all > 60 && (pinker(...at(i)) ? insidePink : insideRose)(x, y, 30) > OWN * all) continue; }
    let hue = [1.15, 1, 0.72];
    for (const d of [10, 30, 80]) { const c = count(x, y, d); if (c >= 24) { hue = sum.map((f) => f(x, y, d) / c); break; } }
    hue = [hue[0], hue[1], Math.min(hue[2], 1.25 * hue[1])];   // never a blue speck for a pink one
    const [r, g, b] = at(i), k = (0.3 * r + 0.59 * g + 0.11 * b) / Math.max(1, 0.3 * hue[0] + 0.59 * hue[1] + 0.11 * hue[2]);
    out.push(i, ...hue.map((v) => Math.min(255, Math.round(v * k))));
  }
  for (let q = 0; q < out.length; q += 4) { const p = out[q] * 4; data[p] = out[q + 1]; data[p + 1] = out[q + 2]; data[p + 2] = out[q + 3]; changed++; }
  return changed;
}

export function keySky(data, w, h, noPink = false) {
  const n = w * h;
  const first = noPink ? takePinkOut(data, w, h) : 0;
  const spill = new Int16Array(n);
  for (let i = 0; i < n; i++) {
    const p = i * 4;
    spill[i] = Math.min(data[p] - data[p + 1], data[p + 2] - data[p + 1]);
  }
  let land = 0;
  for (let y = 0; y < h; y++) {
    let c = 0;
    for (let x = 0; x < w; x++) if (spill[y * w + x] > SKY) c++;
    if (c >= w * SKY_ROW) land = y + 1;
  }
  const gone = new Uint8Array(n);
  const stack = [];
  for (let i = 0; i < n; i++) {
    if (spill[i] > SKY || (i < land * w && spill[i] > FRINGE)) { gone[i] = 1; stack.push(i); }
  }
  while (stack.length) {
    const i = stack.pop(), x = i % w;
    for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
      if (j >= 0 && j < n && !gone[j] && spill[j] > FRINGE) { gone[j] = 1; stack.push(j); }
    }
  }
  let cut = first;
  const near = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (!gone[i]) continue;
    cut++;
    const x = i % w, y = (i - x) / w;
    for (let dy = Math.max(0, y - RIM); dy <= Math.min(h - 1, y + RIM); dy++)
      for (let dx = Math.max(0, x - RIM); dx <= Math.min(w - 1, x + RIM); dx++) near[dy * w + dx] = 1;
  }
  for (let i = 0; i < n; i++) {
    const p = i * 4;
    if (gone[i]) { data[p] = data[p + 1] = data[p + 2] = data[p + 3] = 0; continue; }
    if ((near[i] || i < land * w) && spill[i] > 0) {
      data[p] = Math.max(0, data[p] - spill[i]);
      data[p + 2] = Math.max(0, data[p + 2] - spill[i]);
    }
  }
  if (noPink) takeRoseOut(data, w, h);
  else takeCastOut(data, w, h);
  return cut;
}
