// TEST WHICH PLATE paintScene ASKS FOR.
//
//   node scripts/test-scene-torch.mjs
//
// Lifts paintScene and its tables out of public.ts and runs them against a DOM
// stub, then reads back the three things the function decides: the SCENE url,
// the SKY url, and the two tint classes. The torch is the case that motivated
// this — a carried flame swaps the ground and must leave the sky alone — but
// every branch it could have broken is checked alongside it, because the way a
// change like this fails is somewhere it was not aiming.
import fs from "node:fs"; import path from "node:path";
import { fileURLToPath } from "node:url";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const src = fs.readFileSync(path.join(HERE, "..", "src/public.ts"), "utf8");
const fn = (n) => { const i = src.indexOf("\nfunction " + n + "("); let d = 0;
  for (let k = src.indexOf("{", i); k < src.length; k++) { if (src[k] === "{") d++; else if (src[k] === "}" && --d === 0) return src.slice(i + 1, k + 1); } };
// WHAT paintScene ACTUALLY NEEDS, read off paintScene. The list of tables used
// to be typed by hand here, and it drifted every single time the client gained
// one — TORCH_HOURS and NO_GROUND_TINT both reached the page as references to
// something that did not exist. A lifted function knows its own dependencies:
// every table in this client is SHOUTED and every use of one indexes it, so
// they can simply be collected.
const lift = (n) => {
  const i = src.search(new RegExp("^var " + n + " = ", "m"));
  if (i < 0) throw new Error("no var " + n);
  const nl = src.indexOf("\n", i), brace = src.indexOf("{", i);
  if (brace < 0 || brace > nl) return src.slice(i, nl);              // a one-liner
  let d = 0;
  for (let k = brace; k < src.length; k++) {
    if (src[k] === "{") d++;
    else if (src[k] === "}" && --d === 0) return src.slice(i, src.indexOf(";", k) + 1);
  }
  throw new Error("unclosed " + n);
};
// FUNCTIONS TOO, AND RECURSIVELY. Tables were not the whole dependency: the
// client factored the sky choice into skyFile(), paintScene called it, and the
// lift brought neither the function nor the table it reads. So this walks —
// whatever the lifted code indexes or calls, it takes, then asks the same of
// what it just took. Mutable view state (lastSky, sceneEl, skyRoll) is the one
// thing it does not chase: the harness stubs those on purpose.
const fnSrc = (n) => {
  const i = src.indexOf("\nfunction " + n + "(");
  if (i < 0) return null;
  let d = 0;
  for (let k = src.indexOf("{", i); k < src.length; k++) {
    if (src[k] === "{") d++;
    else if (src[k] === "}" && --d === 0) return src.slice(i + 1, k + 1);
  }
  return null;
};
const depsFor = (body, self) => {
  // Weather has its own lifecycle test and is stubbed below; do not recurse
  // through its renderer into unrelated log/audio dependencies.
  const tables = [], fns = [], seen = new Set(['setWeather', 'fitMobRow', 'scapeSet', ...(self ? [self] : [])]);
  const walk = (code) => {
    const bare = code.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
    // ANY SHOUTED NAME, not only an indexed one. This matched NAME[...] alone,
    // so a table read as a bare value slipped through — MOB_LINE_DEFAULT is a
    // number, never indexed, and the page referred to something it had not
    // been given. A name with no declaration in the client is prose from a
    // comment or a string and is simply passed over.
    for (const m of bare.matchAll(/\b([A-Z][A-Z0-9_]{2,})\b/g)) {
      if (seen.has(m[1])) continue;
      seen.add(m[1]);
      if (src.search(new RegExp("^var " + m[1] + " = ", "m")) < 0) continue;
      tables.push(lift(m[1]));
    }
    for (const m of bare.matchAll(/\b([a-z][A-Za-z0-9_]*)\s*\(/g)) {
      if (seen.has(m[1])) continue;
      const body2 = fnSrc(m[1]);
      if (!body2) continue;                       // a stub, a built-in, or a local
      seen.add(m[1]); fns.push(body2); walk(body2);
    }
  };
  walk(body);
  return tables.concat(fns).join("\n");
};
const style = () => ({ setProperty() {} });
const sceneEl = { style: style(), className: "", setProperty() {} };
sceneEl.style.setProperty = () => {};
const skyEl = { style: style(), dataSky: "", setAttribute(k, v) { if (k === "data-sky") this.dataSky = v; }, removeAttribute() {}, getAttribute() { return null; } };
// The fog is drawn on a canvas inside the veil (2026-11-02); this one records what was drawn.
const fogCtx = { drew: [], clearRect() {}, drawImage(im) { this.drew.push(im.src); }, fillRect() {} };
const veilEl = { className: "", style: {}, dataset: {}, firstChild: { width: 0, height: 0, getContext: () => fogCtx } };
const fogMix = { values: "", setAttribute(k, v) { if (k === "values") this.values = v; } };
const mobsEl = { className: "", style: { setProperty(k, v) { this[k] = v; } }, dataset: {} };
// THE TIDE SHEET. A stub with no style bag throws the moment paintFlood sets the
// mask, and paintScene calls it on every layered paint — so leaving it out
// stopped the whole file rather than failing one check.
const floodEl = { className: "", style: style() };
const ctx = { snowEl: { className: "", style: {} } };
const code = [
  depsFor(fn("paintScene"), "paintScene"),
  'var viewMode = "image";',
  'var lastBand = "", lastSky = "", lastTerrain = "", lastRoomKey = "", lastPlace = "", lastTorch = false, lastNight = 0, lastLow = 0, skyRoll = 0;',
  'var lastSea = 0, lastCovered = false, weatherKind = "";',
  'var scapeRaw = null;', // audio has its own lifecycle checks in test-world-sound.mjs
  'function setWeather(kind) { weatherKind = kind; }',
  'function fitMobRow() {}', // geometry is covered by test-mobile-image.mjs
  'var scenePainted = "", sceneSeq = 0;',
  // The preloader is the one thing a stub cannot supply: on the page an Image
  // holds the old room up until the new plate has decoded. Here it lands at once,
  // which is the same path a cached picture takes.
  'function Image(){ this.complete = true; this.naturalWidth = 4; this.naturalHeight = 4; var u = ""; Object.defineProperty(this, "src", { get: function(){ return u; }, set: function(v){ u = v; this.onload && this.onload(); } }); }',
  'var BG_V = "0", SKY_V = "0", FOG_V = "0";',
  fn("paintScene"),
  // The lifted block declares its own elements from getElementById; the stubs win.
  "var fogVeilEl, snowLightEl; sceneEl = _scene; skyEl = _sky; mobsEl = _mobs; floodEl = _flood; fogVeilEl = _veil; snowLightEl = ctx.snowEl;",
  "ctx.paint = paintScene; ctx.pools = SKY_POOL; ctx.scenes = TERRAIN_SCENES; ctx.rooms = ROOM_PLATE;",
  "ctx.setSea = function(v){ lastSea = v; };",
  "ctx.flood = function(){ return FX_FLOOD; };",
  "ctx.weather = function(){ return weatherKind; };",
  "ctx.shelter = SHELTERED;",
  "var fogMasks = null; ctx.setMasks = function(m){ fogMasks = m; };",
  "var sceneFx; ctx.setFx = function(f){ sceneFx = f; };",
  "var lampLightEl, fxIndex; ctx.setLamp = function(el, idx){ lampLightEl = el; fxIndex = idx; };",
].join("\n");
new Function("ctx", "_scene", "_sky", "_mobs", "_flood", "_veil", "document", code)(
  ctx, sceneEl, skyEl, mobsEl, floodEl, veilEl, { getElementById: (id) => (id === "fogmixm" ? fogMix : null) });

const strip = (v) => (v || "").replace(/^url\(|\?v=\d+[-\dc]*\)$/g, "");
// A fresh room every time: paintScene remembers, and a test that leaned on the
// previous call's leftovers would pass for the wrong reason.
let room = 0;
function paint(sky, terrain, torch) {
  ctx.paint("mountain", sky, terrain, "room-" + room++, torch);
  return { scene: strip(sceneEl.style.backgroundImage), sky: strip(skyEl.style.backgroundImage),
           tint: sceneEl.className, mobs: mobsEl.className };
}

let fail = 0;
const t = (n, c, e) => { console.log((c ? "  ok   " : "  FAIL ") + n + (e ? "   " + e : "")); if (!c) fail++; };

console.log("a torch on painted ground");
let r = paint("night", "scree", 1);
t("takes the torch plate", r.scene === "/room-bg/scree-night-torch.webp", r.scene);
t("...under the ordinary night sky", r.sky === "/sky/night.webp", r.sky);
t("...with no dimming correction on it", r.tint === "", "class=" + r.tint);
t("...and the creatures in the firelight", r.mobs === "t-night-torch", r.mobs);

console.log("the same ground with the torch out");
r = paint("night", "scree", 0);
t("goes back to the dark plate", r.scene === "/room-bg/scree-night.webp", r.scene);
t("...same sky either way", r.sky === "/sky/night.webp", r.sky);
t("...and the creatures go dark with it", r.mobs === "t-night", r.mobs);

console.log("a ground with no torch plate cut yet");
// EVERY GROUND ON THE MOUNTAIN NOW HAS ONE. The gully was the last, so the
// fallback has no real example left to point at — and it is exactly the path
// that will run the day a new terrain lands with one photograph. So the table is
// held back for the length of this check and put straight back: the code under
// test is the real code, only the world is missing a plate.
{
  const held = ctx.scenes.gully;
  ctx.scenes.gully = "day night fog rain snow";
  r = paint("night", "gully", 1);
  t("keeps its plain night", r.scene === "/room-bg/gully-night.webp", r.scene);
  t("...and nothing on it is lit", r.mobs === "t-night", r.mobs);
  ctx.scenes.gully = held;
  r = paint("night", "gully", 1);
  t("and with the plate declared it lights", r.scene === "/room-bg/gully-night-torch.webp", r.scene);
}

console.log("a torch under the other night skies");
r = paint("moon", "cairn", 1);
t("full moon: torch ground, moon sky", r.scene === "/room-bg/cairn-night-torch.webp" && r.sky === "/sky/moon.webp", r.scene + " + " + r.sky);
t("...and no correction on a lit plate", r.tint === "", "class=" + r.tint);
r = paint("blood", "cairn", 1);
t("blood moon: torch ground, blood sky", r.scene === "/room-bg/cairn-night-torch.webp" && r.sky === "/sky/blood.webp", r.scene + " + " + r.sky);
r = paint("eclipse", "cairn", 1);
t("totality: torch ground, eclipse sky", r.scene === "/room-bg/cairn-night-torch.webp" && r.sky === "/sky/eclipse.webp", r.scene + " + " + r.sky);

console.log("the last of the evening — a light is struck before full dark");
// AN HOUR MAY OWN MORE THAN ONE PICTURE, so these ask which HOUR's sky is up
// rather than which file. Pinning the filename was fine while every hour had
// exactly one, and it broke the moment dusk got a second (dusk-2): the day count
// is hashed into the pool, so three of these started failing on a change that
// was entirely correct. What they are actually checking - and what their own
// names say - is that a torch at dusk leaves you under a DUSK sky rather than
// night's, and that holds whichever of the hour's pictures the day landed on.
const skyIs = (got, hour) => got === "/sky/" + hour + ".webp" || got.indexOf("/sky/" + hour + "-") === 0;
for (const hour of ["dusk", "dawn"]) {
  ctx.setMasks({ "snow-snowlight": 1 });
  r = paint(hour, "snow", 1);
  // DAWN WITH A TORCH IS DONE AS THE SNOW AT NIGHT IS (rome, 2026-10-28): the
  // dawn ground, graded, with the torch's light laid on it through its map.
  if (hour === "dawn") t("dawn: a torch keeps the dawn ground and shows the torch plate where its light falls",
    r.scene === "/room-bg/snow-day.webp" && r.tint === "t-dawn" && ctx.snowEl.className === "on plate" && /snow-snowlight/.test(ctx.snowEl.style.maskImage)
    && /snow-night-torch\.webp/.test(ctx.snowEl.style.backgroundImage),
    r.scene + " class=" + r.tint + " light=" + ctx.snowEl.className + " " + ctx.snowEl.style.backgroundImage);
  else {
    t(hour + ": the torch ground", r.scene === "/room-bg/snow-night-torch.webp", r.scene);
    t("...undimmed by the hour", r.tint === "", "class=" + r.tint);
  }
  ctx.setMasks(null);
  t("...under its own sky, not night's", skyIs(r.sky, hour), r.sky);
  // THE GROUND GOES BEFORE THE SKY DOES. Unlit, these two stand on the NIGHT
  // plate under their own sky — a dark hillside under a burning one — and not
  // on a noon photograph turned down.
  r = paint(hour, "snow", 0);
  // DAWN IS THE DAY GROUND, GRADED (rome, 2026-10-26); dusk stays on the night plate.
  t("...and its own ground when unlit", r.scene === (hour === "dawn" ? "/room-bg/snow-day.webp" : "/room-bg/snow-night.webp"), r.scene);
  // NO CORRECTION ON THE GROUND AT DUSK. The night plate is the right dark
  // ground for a dark hour; the sky behind it is what carries the evening.
  // DAWN IS LIFTED (rome, 2026-10-25): under either dawn sky the night floor
  // read too dark and too moonlit, so dawn grades it up and warms it.
  if (hour === "dusk") t("...and takes the plate raw", r.tint === "", "class=" + r.tint);
  else t("...and takes the dawn's grade", r.tint === "t-dawn", "class=" + r.tint);
  t("...under its own sky still", skyIs(r.sky, hour), r.sky);
}

console.log("a torch is not a weather");
for (const [sky, want] of [["day", "day"], ["rain", "day"], ["fog", "day"], ["snow", "snow"], ["after-rain", "day"]]) {
  r = paint(sky, "snow", 1);
  t("burning at " + sky + " changes nothing", r.scene === "/room-bg/snow-" + want + ".webp", r.scene);
}

console.log("a gate door");
r = paint("night", "gate:the-stell", 1);
t("takes its own torch plate", r.scene === "/room-bg/gate-the-stell-night-torch.webp", r.scene);
t("...under the night sky", r.sky === "/sky/night.webp", r.sky);
t("...uncorrected", r.tint === "", "class=" + r.tint);
r = paint("night", "gate:the-stell", 0);
t("and its dark one when unlit", r.scene === "/room-bg/gate-the-stell-night.webp", r.scene);

console.log("one sky, turned, is more than one sky");
{
  // Read off the table rather than counted here, so growing a pool never leaves
  // a stale number in a test — which is exactly what happened when night went
  // from three entries to four.
  // THE DAY IS HASHED INTO THE POOL, NOT AN INDEX INTO IT (rome, 2026-09-08),
  // so what is asserted here is a distribution rather than a sequence: every
  // entry gets used, none of them dominates, and there is no short period a
  // player could learn. Deterministic all the same — the same day gives the same
  // sky to everyone alive, which is the thing that may never be traded away.
  const pool = ctx.pools.night;
  const at = (d) => { ctx.paint("mountain", "night", "scree", "r" + d, 0, d);
    return strip(skyEl.style.backgroundImage) + "|" + (skyEl.style.transform || "-"); };
  const count = {};
  for (let d = 0; d < 800; d++) { const k = at(d); count[k] = (count[k] || 0) + 1; }
  const used = Object.keys(count), tally = Object.values(count);
  t("every entry in the pool gets used", used.length === pool.length, used.length + " of " + pool.length);
  t("...and none of them dominates", Math.min(...tally) > 800 / pool.length * 0.7
    && Math.max(...tally) < 800 / pool.length * 1.3, tally.join(" "));
  t("...on one file, turned", used.every((k) => k.indexOf("/sky/night.webp|") === 0), used.join(" "));
  // No short period: the old version repeated every pool.length days exactly.
  let repeats = 0;
  for (let d = 0; d < 400; d++) if (at(d) === at(d + pool.length)) repeats++;
  const chance = 400 / pool.length; // night is two since it was layered (2026-11-03): never turned over
  t("no cycle at the pool's own length", repeats > chance * 0.4 && repeats < chance * 1.6, repeats + "/400 match (chance is " + chance + ")");
  // ...and the same day is the same sky, every time it is asked.
  t("the same day always gives the same sky", at(37) === at(37) && at(37) === at(37));
  const now = at(37); at(38); t("...and asking again after a different day still agrees", at(37) === now);
  // ALL FOUR TURNS, and each a different arrangement: /y is not /xy, it is /xy
  // mirrored, which is why three variants was one short.
  const turns = new Set();
  for (let d = 0; d < 60; d++) {
    ctx.paint("mountain", "day", "scree", "t" + d, 0, d);
    turns.add(skyEl.style.transform || "none");
  }
  // THE DAY STAYS RIGHT SIDE UP (rome, 2026-10-23): plain and mirrored, never
  // turned over.
  t("a day is plain or mirrored, never upside down", turns.size === 2 && turns.has("none") && turns.has("scaleX(-1)"), [...turns].join("  "));

  // A CALENDAR SKY MAY NOT BE SWAPPED. Swapping is the move that can lie — a
  // full moon lights the ground and shuts a door, so its picture is a statement
  // about the world. Turning cannot lie and is a separate permission.
  for (const state of ["moon", "blood", "eclipse", "after-rain"]) {
    const files = [];
    for (let d = 0; d < 4; d++) {
      ctx.paint("mountain", state, "scree", "c" + state + d, 0, d);
      files.push(strip(skyEl.style.backgroundImage));
    }
    t(state + " is never swapped for another sky", new Set(files).size === 1, files.join(" "));
  }
  // ...and the three that MAY be turned, but only one way (2026-09-09). They were
  // never turned at all until now. Each has a subject — a full moon, a blood
  // moon, a corona — so the mirror is worth more here than in the cloud-only
  // pools, and a vertical turn is worth less than nothing: it drops that subject
  // to the bottom of the frame where the first ridgeline eats it.
  //
  // FOUR DAYS WAS NOT ENOUGH TO ASK THIS. The old check ran d=0..3 and wanted one
  // distinct transform; when the mirror was added, eclipse happened to land on
  // /x all four days and PASSED while moon and blood failed — the same rule,
  // graded differently by luck. Sixty days, and both halves asserted: the two
  // turns that are allowed must each actually appear, and the two that are not
  // must never appear at all.
  for (const locked of ["moon", "blood", "eclipse"]) {
    const got = new Set();
    for (let d = 0; d < 60; d++) {
      ctx.paint("mountain", locked, "scree", "k" + locked + d, 0, d);
      got.add(skyEl.style.transform || "none");
    }
    const only = [...got].every((v) => v === "none" || v === "scaleX(-1)");
    t(locked + " is mirrored and never flipped", only && got.size === 2, [...got].join(" "));
  }
  // The rain's skies stay right side up (rome, 2026-11-04): mirrored, never
  // turned over, after-rain and the three wet hours alike.
  for (const wet of ["after-rain", "wet-night", "wet-dusk", "wet-dawn"]) {
    const ar = new Set(); const arFiles = new Set();
    for (let d = 0; d < 60; d++) {
      ctx.paint("mountain", wet, "scree", "a" + wet + d, 0, d);
      ar.add(skyEl.style.transform || "none");
      arFiles.add(strip(skyEl.style.backgroundImage));
    }
    const upright = [...ar].every((v) => v === "none" || v === "scaleX(-1)");
    t(wet + " is mirrored and never turned over", upright && ar.size === 2, [...ar].join("  "));
    t("...without ever changing picture", arFiles.size === 1, [...arFiles].join(" "));
  }
}

console.log("the flag is sticky");
paint("night", "scree", 1);
ctx.paint(null, null, null, null);             // what applyView does
t("a repaint with no news keeps the flame", strip(sceneEl.style.backgroundImage) === "/room-bg/scree-night-torch.webp", strip(sceneEl.style.backgroundImage));
ctx.paint(null, null, null, null, 0);
t("and 0 puts it out", strip(sceneEl.style.backgroundImage) === "/room-bg/scree-night.webp", strip(sceneEl.style.backgroundImage));

console.log("the three rooms at the top of the mountain");
{
  const at = (place, sky, torch) => {
    ctx.paint("mountain", sky, "scree", "T" + place + sky + torch, torch, 0, place);
    return strip(sceneEl.style.backgroundImage) + "  " + (strip(skyEl.style.backgroundImage) || "no sky")
         + (sceneEl.className ? "  " + sceneEl.className : "");
  };
  // THE SUMMIT was painted as a snowfield by a room whose text says there is no
  // snow in it — it matched the "snow" terrain rule on its own description.
  t("the summit has its own plate", at("the-summit", "day", 0) === "/room-bg/the-summit-day.webp  /sky/day.webp",
    at("the-summit", "day", 0));
  t("...not the snowfield it used to borrow", at("the-summit", "day", 0).indexOf("snow") < 0);
  t("...and a torch lights it",
    at("the-summit", "night", 1) === "/room-bg/the-summit-night-torch.webp  /sky/night.webp",
    at("the-summit", "night", 1));
  t("...its weather is its own photograph, no sky behind",
    at("the-summit", "snow", 0) === "/room-bg/the-summit-snow.webp  no sky", at("the-summit", "snow", 0));
  // THE SUMMIT GATE matched "vent" on its warm air and was handed a scree slope.
  t("the gate room has its own plate", at("the-summit-gate", "night", 0) === "/room-bg/the-summit-gate-night.webp  /sky/night.webp",
    at("the-summit-gate", "night", 0));
  t("...at dusk it stands on its night ground", /^\/room-bg\/the-summit-gate-night\.webp  \/sky\/dusk(-\d+)?\.webp$/.test(at("the-summit-gate", "dusk", 0)),
    at("the-summit-gate", "dusk", 0));
  // THE LAST SHELTER is roofed: TWO conditions, and the weather stops outside.
  // It gave up its day plate (rome, 2026-09-09) because there is no hour at
  // which the inside of a hole under a rock is a daylit room — so the interior
  // is always dark and the hour is carried by the sky in the slot.
  t("the shelter is a dark room with a grey slot in the rain",
    at("the-last-shelter", "rain", 0) === "/room-bg/the-last-shelter-night.webp  /sky/after-rain.webp",
    at("the-last-shelter", "rain", 0));
  t("...and the rain does not tint it", sceneEl.className === "", "class=" + sceneEl.className);
  // NOON HAS ITS OWN PLATE NOW: the shelter was reshot with a day picture, so
  // the day is its day plate with the day sky in the slot.
  t("...at noon it is its day plate, with the day sky in the slot",
    at("the-last-shelter", "day", 0) === "/room-bg/the-last-shelter-day.webp  /sky/day.webp",
    at("the-last-shelter", "day", 0));
  t("...and the aftermath darkens it like the rest",
    at("the-last-shelter", "after-rain", 0) === "/room-bg/the-last-shelter-night.webp  /sky/after-rain.webp",
    at("the-last-shelter", "after-rain", 0));
  // walking out of a singular room must stop naming it
  ctx.paint("mountain", "day", "scree", "away", 0, 0, "");
  t("walking out of one drops it", strip(sceneEl.style.backgroundImage) === "/room-bg/scree-day.webp",
    strip(sceneEl.style.backgroundImage));
}

console.log("a room with a roof on it");
{
  // The Last Shelter is a hole under a fallen block. The world counts it
  // outdoors — it goes dark at night like the rest of the mountain — but the
  // PICTURE of the weather stops at the stone: rain cannot change a room with a
  // roof, only the light in the slot you see out of.
  const at = (sky, torch) => {
    ctx.paint("mountain", sky, "scree", "L" + sky + torch, torch, 0, "the-last-shelter");
    return { scene: strip(sceneEl.style.backgroundImage), sky: strip(skyEl.style.backgroundImage),
             tint: sceneEl.className, mobs: mobsEl.className };
  };
  let r = at("day", 0);
  t("its own plate is used, not the ground it stands on", r.scene === "/room-bg/the-last-shelter-day.webp", r.scene);
  t("...and a sky is drawn behind it for the slot", r.sky === "/sky/day.webp", r.sky);
  // WEATHER FROM UNDER A ROOF (rome, 2026-09-08). It takes no plate of its own,
  // but it is not nothing either: the room goes dark and the slot goes grey.
  for (const w of ["rain", "fog", "snow", "after-rain"]) {
    r = at(w, 0);
    t(w + " darkens the room to its night plate", r.scene === "/room-bg/the-last-shelter-night.webp", r.scene);
    t("...with the grey after-rain sky in the slot", r.sky === "/sky/after-rain.webp", r.sky);
    t("...and still no wash over the picture", r.tint === "" && r.mobs === "t-night", "tint=" + r.tint + " mobs=" + r.mobs);
    // a room dark enough to be drawn at night is a room a flame belongs in,
    // even though rain is not a torch hour out on the open hill
    r = at(w, 1);
    t("...and a torch lights it", r.scene === "/room-bg/the-last-shelter-night-torch.webp" && r.mobs === "t-night-torch",
      r.scene + " " + r.mobs);
  }
  // Out on the hill the aftermath is a bright grey DAY and keeps the day ground.
  ctx.paint("mountain", "after-rain", "scree", "wetday", 0, 0, "");
  t("outdoors the aftermath is still a day", strip(sceneEl.style.backgroundImage) === "/room-bg/scree-day.webp",
    strip(sceneEl.style.backgroundImage));
  // and none of this leaks outdoors: a torch in the rain on open ground does nothing
  ctx.paint("mountain", "rain", "scree", "wet", 1, 0, "");
  t("a torch in the rain outdoors still changes nothing",
    strip(sceneEl.style.backgroundImage) === "/room-bg/scree-day.webp", strip(sceneEl.style.backgroundImage));
  r = at("blood", 0);
  t("a blood moon does not redden the inside", r.tint === "" && r.mobs === "t-night", "tint=" + r.tint + " mobs=" + r.mobs);
  t("...on the night plate", r.scene === "/room-bg/the-last-shelter-night.webp", r.scene);
  r = at("night", 1);
  t("a torch lights it", r.scene === "/room-bg/the-last-shelter-night-torch.webp" && r.mobs === "t-night-torch",
    r.scene + " " + r.mobs);
  // and an unsheltered room plate is untouched by any of this
  ctx.rooms["_open"] = "day night";
  ctx.paint("mountain", "rain", "scree", "open", 0, 0, "_open");
  t("an open room plate still takes its weather", sceneEl.className === "t-rain", "class=" + sceneEl.className);
  delete ctx.rooms["_open"];
}

console.log("the hour turns while you stand still");
{
  // Same room, same ground, only the clock moved. The scene url does not change
  // between night and dawn (both stand on the night plate), so this is the case
  // where a repaint could quietly decide it had nothing to do.
  ctx.paint("mountain", "night", "scree", "still", 0, 0);
  const wasScene = strip(sceneEl.style.backgroundImage), wasSky = strip(skyEl.style.backgroundImage);
  ctx.paint(null, "dawn", null, null);
  // (dawn moved to the day plate, 2026-10-26: the ground changes with the hour now)
  t("the ground turns with it", strip(sceneEl.style.backgroundImage) === "/room-bg/scree-day.webp" && wasScene === "/room-bg/scree-night.webp", wasScene + " -> " + strip(sceneEl.style.backgroundImage));
  t("...and the sky follows the hour anyway",
    strip(skyEl.style.backgroundImage) === "/sky/dawn.webp" && wasSky === "/sky/night.webp",
    wasSky + " -> " + strip(skyEl.style.backgroundImage));
  ctx.paint(null, "day", null, null);
  t("...and on to day, which is a different ground", strip(sceneEl.style.backgroundImage) === "/room-bg/scree-day.webp",
    strip(sceneEl.style.backgroundImage));
  t("...with the day sky over it", strip(skyEl.style.backgroundImage) === "/sky/day.webp", strip(skyEl.style.backgroundImage));
}

console.log("where the creatures stand");
{
  // THE LINE IS A SHARE OF THE PICTURE BOX NOW, not of the window, so the style
  // reads calc(var(--picth) * 0.5500) rather than "55%". What the test is about
  // is unchanged - which line each ground stands on - so it reads the number
  // back out rather than being loosened to accept anything.
  const lineOf = (v) => {
    const m = /^calc\(var\(--picth\) \* ([\d.]+)\)$/.exec(String(v || ""));
    return m ? Math.round(parseFloat(m[1]) * 1000) / 10 : NaN;   // 0.5500 -> 55
  };
  const at = (terrain) => { ctx.paint("mountain", "night", terrain, "L" + terrain, 0, 0); return lineOf(mobsEl.style.top); };
  t("open ground keeps the camera lock", at("scree") === 55, at("scree"));
  // A corrie is a bowl seen from its edge: the nearest standing ground is lower
  // in the frame than the lock assumes (60 since the 2026-10-22 replates).
  t("the corrie rim stands lower", at("corrie-rim") === 60, at("corrie-rim"));
  t("...and so does the corrie floor", at("corrie-floor") === 60, at("corrie-floor"));
  t("walking back out restores the line", at("cairn") === 55, at("cairn"));
  // The line must be re-stated on every paint, not only when it changes.
  ctx.paint("mountain", "night", "corrie-rim", "Lx", 0, 0);
  ctx.paint("mountain", "night", "gatehouse", "Lg", 0, 0);
  t("the gatehouse does not inherit the corrie's line", lineOf(mobsEl.style.top) === 55, mobsEl.style.top);
}

console.log("no weather indoors");
r = paint("in", "gatehouse", 1);
t("the gatehouse ignores the torch", r.tint === "" && r.mobs === "", "class=" + r.tint + " mobs=" + r.mobs);

// ---- THE TIDE, WHICH IS A DIFFERENT PICTURE -------------------------------
console.log("the ground with the sea over it");
const at2 = (sea, sky, torch) => {
  ctx.setSea(sea);
  ctx.paint("mountain", sky, "causeway", "C" + sea + sky + torch, torch, 0, "", sea);
  return strip(sceneEl.style.backgroundImage);
};
t("a dry causeway is the dry plate", at2(0, "day", 0) === "/room-bg/causeway-day.webp", at2(0, "day", 0));
// THE PAINTED FLOOD PLATES ARE RETIRED (2026-11-11): under the sea the dry plate
// is painted and the water is drawn over it at the room's depth (FX_FLOOD).
t("...and under the sea it keeps the dry plate", at2(2, "day", 0) === "/room-bg/causeway-day.webp", at2(2, "day", 0));
t("...with the water drawn over it at the room's depth", ctx.flood() === 0.6, ctx.flood());
t("...deeper water stands higher", (at2(3, "day", 0), ctx.flood()) === 0.8, ctx.flood());
t("...at night too", at2(2, "night", 0) === "/room-bg/causeway-night.webp", at2(2, "night", 0));
t("...and with a torch in your hand", at2(2, "night", 1) === "/room-bg/causeway-night-torch.webp", at2(2, "night", 1));
t("walking out of the water goes back to the dry plate", at2(0, "night", 0) === "/room-bg/causeway-night.webp", at2(0, "night", 0));
t("...and the water is gone", ctx.flood() === 0, ctx.flood());
// A CONDITION WITH NO FLOOD TWIN FALLS BACK TO DRY rather than asking for a file
// that is not there. Snow has not been shot flooded; a hole in the world at
// that hour would be worse than a picture one state behind the prose.
t("an unshot condition keeps the dry plate", at2(2, "snow", 0) === "/room-bg/causeway-snow.webp", at2(2, "snow", 0));
t("...and rain over the flood is the day ground (layered weather)", at2(2, "rain", 0) === "/room-bg/causeway-day.webp", at2(2, "rain", 0));
// And a ground with no flood plates at all never looks for one.
ctx.setSea(3); ctx.paint("mountain", "day", "scree", "sc", 0, 0, "", 3);
t("a ground that was never shot flooded ignores the tide",
  strip(sceneEl.style.backgroundImage) === "/room-bg/scree-day.webp", strip(sceneEl.style.backgroundImage));
// The ford is the second ground shot flooded, and it exists to prove the table
// does the work rather than the causeway being special-cased somewhere.
ctx.setSea(2); ctx.paint("mountain", "day", "ford", "fd", 0, 0, "", 2);
t("the ford floods too", strip(sceneEl.style.backgroundImage) === "/room-bg/ford-day.webp" && ctx.flood() === 0.6, strip(sceneEl.style.backgroundImage) + " " + ctx.flood());
ctx.setSea(2); ctx.paint("mountain", "snow", "ford", "fs", 0, 0, "", 2);
t("...and keeps its dry plate at a condition nobody shot flooded", strip(sceneEl.style.backgroundImage) === "/room-bg/ford-snow.webp", strip(sceneEl.style.backgroundImage));

// THE TWO GROUNDS THAT NEVER FLOOD, and that is the thing being checked. The
// ferry and the staithe are in TERRAIN_PLATE and TERRAIN_SCENES like the other
// two, but absent from FLOOD_SCENES - so a room of theirs standing three ranks
// under the sea must still paint dry. A ground gets a flood twin by being named
// in that table and by nothing else, and the sea cave is the reason the rule is
// worth a test: it is under at every tide and is deliberately never listed.
ctx.setSea(3); ctx.paint("mountain", "day", "ferry", "fy", 0, 0, "", 3);
t("the ferry does not flood on screen, whatever the tide", strip(sceneEl.style.backgroundImage) === "/room-bg/ferry-day.webp", strip(sceneEl.style.backgroundImage));
ctx.setSea(3); ctx.paint("mountain", "night", "staithe", "st", 1, 0, "", 3);
t("nor does the staithe, torch and all", strip(sceneEl.style.backgroundImage) === "/room-bg/staithe-night-torch.webp", strip(sceneEl.style.backgroundImage));
ctx.setSea(0); ctx.paint("mountain", "snow", "staithe", "st2", 0, 0, "", 0);
t("and the staithe was shot for every condition, so snow is its own plate", strip(sceneEl.style.backgroundImage) === "/room-bg/staithe-snow.webp", strip(sceneEl.style.backgroundImage));

// THE BRIDGE IS THE ONE GROUND THAT CANNOT FLOOD BY DESIGN, not merely by not
// having been shot that way: its own region header says it is never drowned and
// never whole - four piers stand and the middle went into the water - so the
// deck is forty feet up and the tide is irrelevant to it. That is the whole
// bargain it trades against the causeway, and a flood plate here would be
// arguing with the map.
ctx.setSea(3); ctx.paint("mountain", "day", "bridge", "br", 0, 0, "", 3);
t("the bridge is forty feet up and never floods", strip(sceneEl.style.backgroundImage) === "/room-bg/bridge-day.webp" && ctx.flood() === 0, strip(sceneEl.style.backgroundImage) + " " + ctx.flood());
ctx.setSea(2); ctx.paint("mountain", "rain", "marsh", "ma", 0, 0, "", 2);
t("nor does the marsh, whatever the sea is doing", strip(sceneEl.style.backgroundImage) === "/room-bg/marsh-day.webp", strip(sceneEl.style.backgroundImage));
ctx.setSea(0); ctx.paint("mountain", "fog", "shell", "sh", 0, 0, "", 0);
t("and fog on the shell is its day ground under the veil", strip(sceneEl.style.backgroundImage) === "/room-bg/shell-day.webp" && veilEl.className === "f-day", strip(sceneEl.style.backgroundImage) + " " + veilEl.className);

// THE GROUND WITH NO DAYLIGHT, which is the case the terrain fallback was
// written for and had never met. Every terrain before this one was outdoors and
// owned a day plate, so falling back to a hardcoded "day" and falling back to
// "the one it always has" were the same answer and nobody could tell them
// apart. The sea cave tells them apart: it is a black interior lit by the torch
// in your hand, shot at night and at night with a torch and nothing else. Ask
// it for noon and the old code asked the edge for sea-cave-day.webp, which has
// never existed - a hole in the world at the one room that is already dark.
ctx.setSea(0); ctx.paint("mountain", "day", "sea-cave", "sc", 0, 0, "", 0);
t("a ground with no day plate falls back to its own first condition", strip(sceneEl.style.backgroundImage) === "/room-bg/sea-cave-night.webp", strip(sceneEl.style.backgroundImage));
ctx.setSea(0); ctx.paint("mountain", "day", "sea-cave", "sc2", 1, 0, "", 0);
t("...and a torch still lights it at any hour", strip(sceneEl.style.backgroundImage) === "/room-bg/sea-cave-night-torch.webp", strip(sceneEl.style.backgroundImage));
ctx.setSea(0); ctx.paint("mountain", "snow", "sea-cave", "sc3", 0, 0, "", 0);
t("...and weather does not reach inside it either", strip(sceneEl.style.backgroundImage) === "/room-bg/sea-cave-night.webp", strip(sceneEl.style.backgroundImage));
ctx.setSea(0); ctx.paint("mountain", "rain", "shore-road", "sr", 0, 0, "", 0);
t("rain on the shore road is its day ground, though it has a rain plate", strip(sceneEl.style.backgroundImage) === "/room-bg/shore-road-day.webp", strip(sceneEl.style.backgroundImage));

// THE CROSSING'S TWO DOORS, which are the first gates painted outside the hill.
// A gate does not arrive as a place - it comes in the TERRAIN slot with a
// "gate:" prefix on it, which is worth writing down because getting it wrong
// looks exactly like the gate not being wired: the room falls through to the
// band fallback and paints a hillside.
ctx.paint("mountain", "day", "gate:the-ferry-house", "gh1", 0, 0, "");
t("the ferry house is a painted gate now", strip(sceneEl.style.backgroundImage) === "/room-bg/gate-the-ferry-house-day.webp", strip(sceneEl.style.backgroundImage));
ctx.paint("mountain", "night", "gate:the-crossing-house", "gh2", 1, 0, "");
t("...and its twin takes a torch at night", strip(sceneEl.style.backgroundImage) === "/room-bg/gate-the-crossing-house-night-torch.webp", strip(sceneEl.style.backgroundImage));

// AND THE CRAB'S LAIR, a room plate with no daylight in it - the same shape of
// case the sea cave made for grounds, proving the ROOM branch handles it too.
// That branch already did, by a different route: it falls back to the plate's
// own first condition, and then counts a plate that resolved to "night" as dark
// enough for a flame. Two tables, two mechanisms, one answer.
ctx.paint("mountain", "day", "", "sp1", 0, 0, "the-salt-pool");
t("the salt pool has no day, so noon falls to its night", strip(sceneEl.style.backgroundImage) === "/room-bg/the-salt-pool-night.webp", strip(sceneEl.style.backgroundImage));
ctx.paint("mountain", "day", "", "sp2", 1, 0, "the-salt-pool");
t("...and a torch lights the cave at noon", strip(sceneEl.style.backgroundImage) === "/room-bg/the-salt-pool-night-torch.webp", strip(sceneEl.style.backgroundImage));
ctx.paint("mountain", "snow", "", "sp3", 0, 0, "the-salt-pool");
t("...and no weather reaches the back of it", strip(sceneEl.style.backgroundImage) === "/room-bg/the-salt-pool-night.webp", strip(sceneEl.style.backgroundImage));

// AND WHAT IS STANDING IN THE DARK IS DARK (rome, 2026-09-12). The plate went
// black at noon and the creature on it did not: mobHour is the sky OUTSIDE, the
// sky outside at noon is day, there is no rule for day, so the animal kept full
// afternoon brightness on a pitch-black cave floor and read as a cut-out
// pasted over it. Both branches had it and neither was covered, because the
// three dark plates in the game are the only places it can possibly show.
//
// The fix is the same sentence in both: a plate list with no DAY in it is a
// place daylight never reaches. No new table - one would drift from the plates.
ctx.setSea(0); ctx.paint("mountain", "day", "sea-cave", "dk1", 0, 0, "", 0);
t("a creature in the sea cave at NOON is lit by the cave, not the sky", mobsEl.className === "t-night", "mobs=" + mobsEl.className);
ctx.setSea(0); ctx.paint("mountain", "day", "sea-cave", "dk2", 1, 0, "", 0);
t("...and by the torch when one is carried", mobsEl.className === "t-night-torch", "mobs=" + mobsEl.className);
ctx.setSea(0); ctx.paint("mountain", "dawn", "sea-cave", "dk3", 0, 0, "", 0);
t("...and no hour outside reaches it at all", mobsEl.className === "t-night", "mobs=" + mobsEl.className);
ctx.paint("mountain", "day", "", "dk4", 0, 0, "the-salt-pool");
t("the crab stands in the dark at noon too", mobsEl.className === "t-night", "mobs=" + mobsEl.className);
ctx.paint("mountain", "day", "", "dk5", 1, 0, "the-salt-pool");
t("...and in the torchlight when you bring one", mobsEl.className === "t-night-torch", "mobs=" + mobsEl.className);
// THE GUARD ON THE FIX: it must key on the plate list, not on the region. Every
// crossing ground that HAS a day plate keeps the hour it is actually standing in.
ctx.setSea(0); ctx.paint("mountain", "day", "shell", "dk6", 0, 0, "", 0);
// t-day is a class with no rule behind it, and that is on purpose: a sprite is
// painted for daylight, so at noon it wants no correction. The point of this
// case is that the shore still reports the HOUR rather than being forced dark.
t("a shore at noon is still a shore at noon", mobsEl.className === "t-day", "mobs=" + mobsEl.className);
ctx.setSea(0); ctx.paint("mountain", "night", "ferry", "dk7", 0, 0, "", 0);
t("...and the ferry at night takes the night, as it always did", mobsEl.className === "t-night", "mobs=" + mobsEl.className);

// AND THE BAND IS ON. This is the line that made eighty-four plates reachable:
// terrain resolves to "" for any band not in BANDS_WITH_PLATES, so until the
// crossing was named there every room in it asked for no picture and got none -
// the art had been shipping for a day and reaching nobody. Paint a crossing
// ground and a mountain ground the same way and both must answer.
ctx.setSea(0); ctx.paint("crossing", "day", "staithe", "bx1", 0, 0, "", 0);
t("a crossing room paints its own ground now", strip(sceneEl.style.backgroundImage) === "/room-bg/staithe-day.webp", strip(sceneEl.style.backgroundImage));
ctx.paint("mountain", "day", "scree", "bx2", 0, 0, "", 0);
t("...and the mountain is unchanged beside it", strip(sceneEl.style.backgroundImage) === "/room-bg/scree-day.webp", strip(sceneEl.style.backgroundImage));
// AND THE ROAD, WHICH SHIPPED DARK. Its forty-two plates went out cut,
// installed and declared in TERRAIN_SCENES, and no player saw one of them: the
// band was not in BANDS_WITH_PLATES and the three grounds were not in
// TERRAIN_PLATE, so every road room asked for no picture exactly the way the
// crossing's had. The case above was written the day that was fixed for the
// crossing and it did not generalise, so here is the road's own.
ctx.paint("road", "day", "the-kept-road", "rd1", 0, 0, "", 0);
t("a road room paints the road", strip(sceneEl.style.backgroundImage) === "/room-bg/the-kept-road-day.webp", strip(sceneEl.style.backgroundImage));
ctx.paint("road", "night", "the-cart-ruts", "rd2", 0, 0, "", 0);
t("...and the ruts at night", strip(sceneEl.style.backgroundImage) === "/room-bg/the-cart-ruts-night.webp", strip(sceneEl.style.backgroundImage));
ctx.paint("road", "day", "the-frost-heaved-paving", "rd3", 0, 0, "", 0);
t("...and the frost-heaved stretch", strip(sceneEl.style.backgroundImage) === "/room-bg/the-frost-heaved-paving-day.webp", strip(sceneEl.style.backgroundImage));
// BORROWING IS FINE. WEARING ANOTHER REGION'S FACE IS NOT (rome, 2026-09-21).
//
// The first cut of ROAD_RULES sent 122 of the road's 196 rooms to other bands'
// grounds, which is most of the region - a tidal causeway with mooring posts
// and a coastal salt-works hamlet, inland. The second cut swung to zero, which
// throws away plates that are honestly the same country.
//
// Six are allowed, and each was judged by LOOKING at the plate rather than at
// its name: alder is a wet wood of thin stems standing in water, which is the
// postern carr exactly; cairn is stony upland grazing, which is the drove;
// fold is a drystone stock pen; reed is a reed bed with a path through it;
// marsh is flat wet grazing; scree is loose broken stone, and the Scree Run is
// literally that. The ones kept out failed the same test by eye - beck is a
// mountain waterfall into a plunge pool, glass is volcanic slag, works has the
// sea behind it, causeway is open water on both sides.
//
// So this is a whitelist, not a ban: a SEVENTH borrow has to be somebody's
// decision, taken with the picture in front of them.
{
  const zd = fs.readFileSync(path.join(HERE, "..", "src/zone-data.ts"), "utf8");
  const j = zd.indexOf("export const ROAD_RULES");
  const rules = eval(zd.slice(zd.indexOf("= [", j) + 2, zd.indexOf("\n];", j) + 2));
  const named = [...new Set(rules.map((r) => r[0]))];
  // The road's own pictures: its three ages, and the four grounds painted for it on 2026-10-27.
  const ROAD_OWN = ["the-kept-road", "the-frost-heaved-paving", "the-cart-ruts", "road-oaks", "road-hedges", "road-moor", "road-gill"];
  // ...and a seventh, rome's yes 2026-12-07: shore-road, a paved way along a pebble
  // shore, for the Wagonway's three rooms on the shore (Stone Yard, Staithe Road, Staithe).
  const ALLOWED_BORROW = ["alder", "cairn", "fold", "reed", "marsh", "scree", "shore-road"];
  const foreign = named.filter((n) => !ROAD_OWN.includes(n) && !ALLOWED_BORROW.includes(n));
  t("the road borrows only the seven grounds that are the same country",
    foreign.length === 0, foreign.length ? "also wears " + foreign.join(" ") : named.join(" "));
}
// A ground with no plate in a band that HAS plates falls to that band's own
// stand-in rather than to nothing - the crossing's is the shingle shore.
ctx.paint("crossing", "day", "no-such-ground", "bx3", 0, 0, "", 0);
t("an unpainted crossing ground falls back to the shore, not to bare colour", strip(sceneEl.style.backgroundImage) === "/room-bg/shell-day.webp", strip(sceneEl.style.backgroundImage));

// THE TWELFTH GROUND. The crossing has a hamlet round its gatehouse - eleven
// working buildings inside a block six squares by seven - and for a day they
// stood on the staithe's wet shingle, because that rule had been widened from
// "the working SHORE" to "anything people made". Those are different places.
ctx.paint("crossing", "day", "works", "wk1", 0, 0, "", 0);
t("the built strand has its own ground", strip(sceneEl.style.backgroundImage) === "/room-bg/works-day.webp", strip(sceneEl.style.backgroundImage));
ctx.paint("crossing", "night", "works", "wk2", 1, 0, "", 0);
t("...and a torch in the yard at night", strip(sceneEl.style.backgroundImage) === "/room-bg/works-night-torch.webp", strip(sceneEl.style.backgroundImage));
ctx.setSea(0);

t("the gatehouse ignores the torch", r.tint === "" && r.mobs === "", "class=" + r.tint + " mobs=" + r.mobs);

// A ROOF HIDES THE SKY ONLY OVER A ROOM'S OWN PLATE (rome, 2026-10-22: the
// Carter's Rest showed black where the sky should be). A roofed room with no
// plate of its own borrows the open ground outside it, which was cut for a
// sky, so the sky stays behind it; an interior plate is opaque and drops it.
ctx.paint("road", "night", "paving", "covered-road", 0, 0, "", 0, 0, true);
t("a roofed road on borrowed ground keeps its sky", !!skyEl.style.backgroundImage);
ctx.paint("mountain", "night", "scree", "kept", 0, 0, "the-kept-room", 0, 0, true);
t("a roofed room with its own plate has no sky layer", !skyEl.style.backgroundImage);
ctx.paint(null, null, null, null);
t("repainting a roof retains its cover", !skyEl.style.backgroundImage);
ctx.paint("road", "day", "paving", "open-road", 0, 0, "", 0, 0, false);
t("walking outside restores the sky", !!skyEl.style.backgroundImage);
// A SEALED ROOM WITH A WINDOW TAKES ITS HOUR FROM THE NIGHT FLAG (2026-10-23:
// the Lodge Loft was noon at every hour, because a roof's sky name is "in").
ctx.paint("den", "in", "", "loft-n", 0, 0, "the-lodge-loft", 0, 0, true, 1);
t("a window room is its night plate at night", strip(sceneEl.style.backgroundImage) === "/room-bg/the-lodge-loft-night.webp", strip(sceneEl.style.backgroundImage));
t("...with the night sky in its window", /\/sky\/night/.test(skyEl.style.backgroundImage), skyEl.style.backgroundImage);
ctx.paint("den", "in", "", "loft-d", 0, 0, "the-lodge-loft", 0, 0, true, 0);
t("...and its day plate by day", strip(sceneEl.style.backgroundImage) === "/room-bg/the-lodge-loft-day.webp", strip(sceneEl.style.backgroundImage));
// BEHIND THE MOON DOOR IS ONE PLACE (2026-10-23): the four rooms past the glade
// paint the glade's own plate, not plain wood ground.
for (const room of ["the-white-ride", "the-gnawed-stand", "the-picked-bones", "the-grey-lie"]) {
  ctx.paint("wood", "moon", "oak", "mg-" + room, 0, 0, room, 0, 0, false, 1);
  t(room + " paints the Moon Glade", strip(sceneEl.style.backgroundImage) === "/room-bg/the-moon-glade-night.webp", strip(sceneEl.style.backgroundImage));
}

// A ROOFED ROOM ON BORROWED GROUND KEEPS ITS SKY (rome, 2026-10-25: the
// Marshal's Lodging was black over the siege lines). Its picture is the open
// ground outside, cut for a sky, so the sky stays behind it.
for (const room of ["the-marshals-lodging", "the-mine-mouth", "the-cider-house"]) {
  ctx.paint("out", "in", "", "borrow-" + room, 0, 0, room, 0, 0, true, 0);
  t(room + " keeps a sky behind its borrowed ground", !!skyEl.style.backgroundImage, strip(sceneEl.style.backgroundImage));
}
// ...and the Village Smithy is a gate now (mig 366), with its own gate picture.
ctx.paint("out", "day", "gate:the-village-smithy", "smithy-gate", 0, 0, "", 0, 0, true, 0);
t("the Village Smithy paints its own gate picture", strip(sceneEl.style.backgroundImage) === "/room-bg/gate-the-village-smithy-day.webp" && !!skyEl.style.backgroundImage, strip(sceneEl.style.backgroundImage));
ctx.paint("den", "in", "", "loft-own", 0, 0, "the-lodge-loft", 0, 0, true, 1);
t("...a room with its own window plate still takes its sky through the window", /\/sky\//.test(skyEl.style.backgroundImage));

// RAIN AND FOG ARE LAID OVER THE GROUND (rome, 2026-10-25). Every room, even
// one with rain and fog plates of its own, stands on the hour's keyed ground
// under the after-rain cloud, graded for the hour, with the rain falling or the
// fog's veil over it. Snow keeps its own plate.
ctx.scenes.gully = "day night night-torch fog rain snow";
for (const [w, n, low, ground, tint, sky, mobs, veil] of [
  ["fog", 0, 0, "day", "t-fog", "fog", "t-fog", "f-day"],
  ["fog", 1, 0, "night", "", "wet-night", "t-night", "f-night"],
  // a foggy dawn's ground takes the dawn lift (rome, 2026-10-26)
  ["fog", 0, 1, "day", "t-dawn", "wet-dawn", "t-wet-dawn", "f-dawn"],
  ["fog", 0, 2, "night", "", "wet-dusk", "t-wet-dusk", "f-dusk"],
  ["rain", 0, 0, "day", "t-rain", "rain", "t-rain", ""],
  // rain after dark takes a wet grade on the night plate (rome, 2026-10-26: too bright)
  ["rain", 1, 0, "night", "t-rain-dark", "rain-night", "t-night", ""],
  // rain at dawn: dawn's ground under the cloud's shadow, and the rain's own sky - never the clear dawn sky (rome, 2026-10-26)
  ["rain", 0, 1, "day", "t-rain-dawn", "wet-dawn", "t-wet-dawn", ""],
  // rain at dusk: dusk's ground under the same cloud shadow (rome, 2026-10-26)
  ["rain", 0, 2, "night", "t-rain-dusk", "wet-dusk", "t-wet-dusk", ""],
]) {
  ctx.paint("mountain", w, "gully", w + n + low, 0, 0, "", 0, 0, false, n, low);
  const hr = n ? "night" : low === 1 ? "dawn" : low === 2 ? "dusk" : "day";
  const got = [strip(sceneEl.style.backgroundImage), sceneEl.className, strip(skyEl.style.backgroundImage), skyEl.dataSky, mobsEl.className, veilEl.className].join(" | ");
  t(w + " by " + hr + ": the " + ground + " ground, under the after-rain cloud graded " + sky,
    strip(sceneEl.style.backgroundImage) === "/room-bg/gully-" + ground + ".webp" && sceneEl.className === tint
    && strip(skyEl.style.backgroundImage) === "/sky/after-rain.webp" && skyEl.dataSky === sky
    && mobsEl.className === mobs && veilEl.className === veil, got);
}
// A TORCH IN THE RAIN STAYS UNDER THE CLOUD (rome, 2026-10-28).
// (At dawn the torch's light is laid on the dawn ground, under the dawn's rain shadow.)
for (const [n, low, ground, tint] of [[1, 0, "night-torch", "t-rain-dark"], [0, 1, "day", "t-rain-dawn"], [0, 2, "night-torch", "t-rain-dusk"]]) {
  ctx.paint("mountain", "rain", "gully", "rain-torch" + n + low, 1, 0, "", 0, 0, false, n, low);
  t("a torch in the rain by " + (n ? "night" : low === 1 ? "dawn" : "dusk") + " keeps the cloud's shadow on the floor",
    strip(sceneEl.style.backgroundImage) === "/room-bg/gully-" + ground + ".webp" && sceneEl.className === tint, strip(sceneEl.style.backgroundImage) + " " + sceneEl.className);
}
// ...and with the effects running the shadow is theirs, lifted where the plate
// is lit, so the plate takes no grade and the torch keeps its strength.
let fxCloud = null;
ctx.setFx({ prepare(s, tn, done) { done({}); }, paint(s, tn, p, c) { fxCloud = c; return true; }, stop() {} });
for (const [n, low, k] of [[1, 0, .62], [0, 2, .58]]) {
  ctx.paint("mountain", "rain", "gully", "rain-torch-fx" + n + low, 1, 0, "", 0, 0, false, n, low);
  t("with effects, a torch in the rain by " + (n ? "night" : low === 1 ? "dawn" : "dusk") + " leaves the torch plate undimmed and hands the shadow to the effects",
    sceneEl.className === "" && fxCloud === k, sceneEl.className + " cloud=" + fxCloud);
}
ctx.paint("mountain", "rain", "gully", "rain-fx-day", 1, 0, "", 0, 0, false, 0, 0);
t("...and no shadow is handed over by day", fxCloud === 1, "cloud=" + fxCloud);
ctx.setFx(undefined);
t("the effects lift the cloud's shadow where the plate is lit", /k \*= mix\(cloud, 1\., smoothstep\(/.test(src));
// THE GATE LANTERNS BURN AS BRIGHT WITHOUT YOUR TORCH (rome, 2026-10-28).
{
  const inner = { style: {} }, lamp = { className: "", style: {}, firstChild: inner };
  ctx.setLamp(lamp, { "gate-gate-night": { t: [[0.86, 0.35, 0.33]] } });
  ctx.setMasks({ "gate-gate-snowlight": 1 });
  // [sky, night, low light, torch, the layer's class, what it shows]: the
  // torch plate's own lantern, the same everywhere and with or without a torch
  const L = "gate-gate-night-torch";
  for (const [w, n, low, torch, want, shows] of [
    ["night", 1, 0, 0, "on", L], ["moon", 1, 0, 0, "on", L], ["blood", 1, 0, 0, "on", L], ["eclipse", 1, 0, 0, "on", L],
    ["dusk", 0, 2, 0, "on", L], ["dawn", 0, 1, 0, "on", L], ["dawn", 0, 1, 1, "on", L],
    ["rain", 1, 0, 0, "on", L], ["rain", 0, 2, 0, "on", L], ["rain", 0, 1, 0, "on", L], ["rain", 0, 1, 1, "on", L], ["rain", 0, 0, 0, "on", L], ["rain", 0, 0, 1, "on", L],
    ["snow", 1, 0, 0, "on", L], ["snow", 0, 2, 0, "on", L], ["snow", 0, 1, 0, "on", L], ["snow", 1, 0, 1, "on", L],
    ["fog", 0, 1, 0, "on", L], ["wet-dawn", 0, 0, 0, "on", L], ["wet-dawn", 0, 0, 1, "on", L],
    ["night", 1, 0, 1, "", ""], ["rain", 1, 0, 1, "", ""],
  ]) {
    ctx.paint("mountain", w, "gate:gate", "lamp-" + w + n + low + torch, torch, 0, "", 0, 0, false, n, low);
    t("a gate's lantern in " + w + (n ? " at night" : low === 2 ? " at dusk" : low === 1 ? " at dawn" : w === "rain" ? " by day" : "") + (torch ? " with a torch is the torch's own picture" : " without one is the torch plate's lantern"),
      lamp.className === want && (!want || /radial-gradient/.test(lamp.style.maskImage) && /gate-gate-snowlight/.test(inner.style.maskImage) && (inner.style.backgroundImage || "").includes(shows)),
      strip(sceneEl.style.backgroundImage) + " | " + lamp.className + " | " + inner.style.backgroundImage);
  }
  t("...and in the snow at night the lantern lies over the torch's light, under the flame's",
    /<div id="snowlight"[^>]*><canvas><\/canvas><\/div>\s*<div id="handlight" aria-hidden="true"><canvas><\/canvas><\/div>\s*<div id="lamplight"[^>]*><i><\/i><\/div>\s*<canvas id="scene-fx"/.test(src));
  t("...and a room painted before the light maps arrived is painted again when they do",
    /fogMasks = m;[\s\S]{0,400}if \(paintScene\.last\) paintScene\.apply\(null, paintScene\.last\);/.test(src)
    && /paintScene\.last = Array\.prototype\.slice\.call\(arguments\)/.test(src));
  ctx.paint("mountain", "day", "gate:gate", "lamp-day", 0, 0, "", 0, 0, false, 0, 0);
  t("...and by day it is not lit", lamp.className === "", lamp.className);
  ctx.setLamp(undefined, undefined); ctx.setMasks(null);
}
ctx.paint("mountain", "rain", "gully", "rain-falls", 0, 0, "", 0, 0, false, 1, 0);
t("the rain still falls after dark", ctx.weather() === "rain", ctx.weather());
ctx.paint("mountain", "fog", "gully", "fog-torch", 1, 0, "", 0, 0, false, 1, 0);
t("a torch in night fog lights the ground, under the veil", strip(sceneEl.style.backgroundImage) === "/room-bg/gully-night-torch.webp" && veilEl.className === "f-night", strip(sceneEl.style.backgroundImage) + " " + veilEl.className);
ctx.paint("mountain", "day", "gully", "clear", 0, 0, "", 0, 0, false, 0, 0);
t("and when it clears the veil goes", veilEl.className === "", veilEl.className);
// A ROOF WHOSE PICTURE IS THE OUTSIDE SHOWS THE OUTSIDE: at dawn the night
// ground with its sky, and in fog the same ground under the veil.
ctx.paint("out", "dawn", "", "ml-dawn", 0, 0, "the-marshals-lodging", 0, 0, true, 0, 1);
t("the Lodging at dawn is the dawn ground under a sky", strip(sceneEl.style.backgroundImage) === "/room-bg/siege-lines-day.webp" && !!skyEl.style.backgroundImage, strip(sceneEl.style.backgroundImage));
ctx.paint("out", "fog", "", "ml-fogdawn", 0, 0, "the-marshals-lodging", 0, 0, true, 0, 1);
t("...and in fog at dawn the same ground, under the dawn veil", strip(sceneEl.style.backgroundImage) === "/room-bg/siege-lines-day.webp" && veilEl.className === "f-dawn", strip(sceneEl.style.backgroundImage) + " " + veilEl.className);
ctx.paint("den", "fog", "", "loft-fog", 0, 0, "the-lodge-loft", 0, 0, true, 0, 0);
t("...but a room with its own window plate has no fog inside it", veilEl.className === "", veilEl.className);

// THE DAWN GROUND (rome, 2026-10-25): lifted on the night plate under every dawn sky, lamps still lit.
t("the dawn ground has its grade, the day plate dimmed", /#scene\.t-dawn \{ filter: brightness\(0?\.\d+\)/.test(src));
ctx.paint("mountain", "dawn", "gate:sally-port", "dawn-gate", 0, 0, "", 0);
t("...at a gate too, on its day plate", strip(sceneEl.style.backgroundImage) === "/room-bg/gate-sally-port-day.webp" && sceneEl.className === "t-dawn", strip(sceneEl.style.backgroundImage) + " " + sceneEl.className);
t("...and its lanterns keep burning", /\bdawn: 1/.test(src.match(/var FX_UNDER_TINT = \{([^}]*)\}/)[1]));

// RAIN BY DAY DARKENS THE WHOLE PICTURE ALIKE (rome, 2026-10-26: the tops of the
// trees and buildings stayed light over a floor-only gradient).
const rainDay = src.match(/#scene\.t-rain  \{ filter: brightness\(([\d.]+)\)/);
t("daytime rain's grade carries the dark itself", rainDay && Number(rainDay[1]) <= .6, rainDay && rainDay[1]);
t("...with no gradient laid over part of the frame", !/#fogveil\.f-wet/.test(src));

// THE TORCHES BURN IN GRADED WEATHER (rome, 2026-10-25).
const underTint = src.match(/var FX_UNDER_TINT = \{([^}]*)\}/)[1];
for (const g of ["fog", "rain"]) t("the torches burn under " + g, new RegExp("\\b" + g + ": 1").test(underTint), underTint);
for (const g of (src.match(/#scene\.t-((?:fog|rain|snow)-[a-z]+) \{/g) || []).map((m) => m.slice(9, -2))) t("every weather grade the page draws keeps its torches: " + g, underTint.includes('"' + g + '"'));

// SNOW BY THE HOUR (rome, 2026-10-25): its own plate, graded.
for (const [n, low, want, mobs] of [[1, 0, "t-snow-night", "t-night"], [0, 1, "t-snow-dawn", "t-wet-dawn"], [0, 2, "t-snow-dusk", "t-wet-dusk"]]) {
  ctx.paint("mountain", "snow", "gully", "snow" + n + low, 0, 0, "", 0, 0, false, n, low);
  t("snow " + (n ? "night" : low === 1 ? "dawn" : "dusk") + " is its own plate, graded " + want, strip(sceneEl.style.backgroundImage) === "/room-bg/gully-snow.webp" && sceneEl.className === want && mobsEl.className === mobs, sceneEl.className + " / " + mobsEl.className);
}
ctx.paint("mountain", "snow", "gully", "snow-noon", 0, 0, "", 0, 0, false, 0, 0);
t("noon snow is untouched", !/t-snow-/.test(sceneEl.className), sceneEl.className);
for (const [g, sk] of [["snow-night", "wet-night"], ["snow-dawn", "wet-dawn"], ["snow-dusk", "wet-dusk"]]) {
  const a = src.match(new RegExp("#scene\\." + "t-" + g + " \\{ filter: ([^}]*); \\}"));
  const b = src.match(new RegExp('#sky\\[data-sky="' + sk + '"\\]  ?\\{ filter: ([^}]*); \\}'));
  t(g + " is the " + sk + " sky's grade, word for word", a && b && a[1] === b[1], a && a[1]);
}

// THE GATES STAND THEIR NOMADS ON THE PAVING (rome, 2026-10-25): at the
// Weeper's Arch a nomad stood into the wall on the default line.
for (const g of ["gate", "sally-port", "the-ferry-house", "the-crossing-house"]) {
  ctx.paint("out", "day", "gate:" + g, "gl-" + g, 0, 0, "", 0);
  t("the nomads at " + g + " stand out on the yard", Number(mobsEl.dataset.floorLine) >= 62, mobsEl.dataset.floorLine);
}
// THE ARCH IS NO GATE NOW (mig 366) and keeps its gate picture as a room, with
// its people still out on the paving rather than walking into the wall.
ctx.paint("out", "day", "lane", "wa-room", 0, 0, "weeper-arch", 0);
t("the Weeper's Arch, a room now, paints its own picture", strip(sceneEl.style.backgroundImage) === "/room-bg/gate-weeper-arch-day.webp", strip(sceneEl.style.backgroundImage));
t("...and stands its nomads out on the paving", Number(mobsEl.dataset.floorLine) >= 62, mobsEl.dataset.floorLine);

// THE FOG BY DISTANCE (rome, 2026-10-26: the veil by height looked wrong). A
// plate with a fog mask (scripts/plate-fog.py) has the fog laid through it; a
// torch plate takes its night plate's; a plate without one keeps the veil.
ctx.setMasks({ "gully-day": 1, "gully-night": 1 });
ctx.paint("mountain", "fog", "gully", "fm-day", 0, 0, "", 0, 0, false, 0, 0);
t("fog by day is laid through the plate's own mask", veilEl.className === "f-day masked" && /^\/room-fog\/gully-day\.webp\?v=\d+[-\dc]*$/.test(veilEl.dataset.mask) && /gully-day\.webp/.test(fogCtx.drew[fogCtx.drew.length - 1]), veilEl.className + " " + veilEl.dataset.mask);
ctx.paint("mountain", "fog", "gully", "fm-torch", 1, 0, "", 0, 0, false, 1, 0);
t("...a torch at night takes the night plate's mask", veilEl.className === "f-night masked" && /gully-night\.webp/.test(veilEl.dataset.mask) && /gully-night\.webp/.test(fogCtx.drew[fogCtx.drew.length - 1]), veilEl.className + " " + veilEl.dataset.mask);
ctx.paint("mountain", "fog", "scree", "fm-none", 0, 0, "", 0, 0, false, 0, 0);
t("...a plate without a mask keeps the veil", veilEl.className === "f-day" && !veilEl.dataset.mask, veilEl.className + " " + veilEl.dataset.mask);
t("...and the creatures stand in it, mixed toward the fog's colour", mobsEl.style["--mobfog"] === "url(#fogmix)" && /^0\.\d+ 0 0 0 0\.\d+ /.test(fogMix.values) && fogMix.values.split(" ")[0] !== "1", mobsEl.style["--mobfog"] + " " + fogMix.values);
ctx.paint("mountain", "rain", "gully", "fm-rain", 0, 0, "", 0, 0, false, 0, 0);
t("...not in the rain", mobsEl.style["--mobfog"] === "", mobsEl.style["--mobfog"]);
t("...and rain is never masked", veilEl.className === "" && !veilEl.dataset.mask, veilEl.className + " " + veilEl.dataset.mask);
ctx.paint("mountain", "day", "gully", "fm-clear", 0, 0, "", 0, 0, false, 0, 0);
t("...and when it clears the mask goes too", veilEl.className === "" && !veilEl.dataset.mask, veilEl.className + " " + veilEl.dataset.mask);
ctx.setMasks(null);

// THE TORCH ON THE SNOW (rome, 2026-10-26): snow has no torch picture, so the
// torch's light is laid over the snow from the ground's own light map.
ctx.setMasks({ "gully-snowlight": 1 });
ctx.paint("mountain", "snow", "gully", "sl-night", 1, 0, "", 0, 0, false, 1, 0);
t("a torch in the snow at night lights the snow", strip(sceneEl.style.backgroundImage) === "/room-bg/gully-snow.webp" && ctx.snowEl.className === "on" && /room-fog\/gully-snowlight\.webp/.test(ctx.snowEl.style.maskImage) && /gully-snow\.webp/.test(ctx.snowEl.style.backgroundImage), ctx.snowEl.className + " " + ctx.snowEl.style.maskImage);
t("...and what stands in it is in the firelight", mobsEl.className === "t-night-torch", mobsEl.className);
ctx.paint("mountain", "snow", "gully", "sl-dusk", 1, 0, "", 0, 0, false, 0, 2);
t("...at dusk too", ctx.snowEl.className === "on");
ctx.paint("mountain", "snow", "gully", "sl-dark", 0, 0, "", 0, 0, false, 1, 0);
t("...not with the torch out", ctx.snowEl.className === "" && ctx.snowEl.style.maskImage === "", ctx.snowEl.className);
ctx.paint("mountain", "snow", "gully", "sl-noon", 1, 0, "", 0, 0, false, 0, 0);
t("...nor at noon", ctx.snowEl.className === "", ctx.snowEl.className);
ctx.paint("mountain", "night", "gully", "sl-clear", 1, 0, "", 0, 0, false, 1, 0);
t("...and a clear night keeps its own torch plate", ctx.snowEl.className === "" && /gully-night-torch\.webp/.test(strip(sceneEl.style.backgroundImage)), strip(sceneEl.style.backgroundImage));
ctx.setMasks(null);

// EVERY ROOF WITH A WINDOW SHOWS THE SKY OUTSIDE IT (rome, 2026-10-26: the
// Lodge Loft showed no dawn, no dusk, no rain). The server now sends a roofed
// room the real sky with the covered flag; the window shows it, and the floor
// stays dry. Every sheltered room with daylight in its picture, every sky.
const windows = Object.keys(ctx.rooms).filter((r) => ctx.shelter[r] && (" " + ctx.rooms[r] + " ").includes(" day "));
t("there are window rooms to check", windows.length >= 10 && windows.includes("the-lodge-loft"), windows.length + "");
const skyOf = { dawn: /\/sky\/dawn/, dusk: /\/sky\/dusk/, moon: /\/sky\/moon/, night: /\/sky\/night/, rain: /\/sky\/after-rain/, fog: /\/sky\/after-rain/, snow: /\/sky\/after-rain/ };
const bad = [];
for (const room of windows) for (const [sky, n, low] of [["dawn", 0, 1], ["dusk", 0, 2], ["moon", 1, 0], ["night", 1, 0], ["rain", 0, 0], ["rain", 1, 0], ["fog", 0, 0], ["fog", 0, 1], ["snow", 0, 0]]) {
  ctx.paint("den", sky, "", "win-" + room + sky + n + low, 0, 0, room, 0, 0, true, n, low);
  const got = strip(skyEl.style.backgroundImage);
  const wet = sky === "rain" || sky === "fog" || sky === "snow";
  const want = wet ? (n ? (sky === "rain" ? "rain-night" : "wet-night") : low === 1 ? "wet-dawn" : low === 2 ? "wet-dusk" : sky === "snow" ? "after-rain" : sky) : null;
  // The den's overcast picture has the grey day painted in its window: no sky behind it.
  const painted = /-overcast\.webp/.test(strip(sceneEl.style.backgroundImage));
  if ((!painted && (!skyOf[sky].test(got) || (want && skyEl.dataSky !== want))) || veilEl.className || ctx.weather())
    bad.push(room + " " + sky + (n ? " night" : low ? " low" + low : "") + ": sky=" + got + " grade=" + skyEl.dataSky + " veil=" + veilEl.className + " falling=" + ctx.weather());
}
t("every window shows the sky outside, dry inside", bad.length === 0, bad.slice(0, 4).join(" | "));

// A CAVE MOUTH TAKES THE WOOD'S RAIN (rome, 2026-12-01: raining in the wood, and the
// Heave stood in clear day). The server sends a mouth the wood's sky with the covered
// flag; the ground takes the wood's rain grade, and nothing falls in under the roof.
ctx.paint("cave", "rain", "cave-mouths", "the-heave", 0, 0, "", 0, 0, true, 0, 0);
t("a cave mouth in the wood's rain is its day ground", /cave-mouths-day\.webp/.test(strip(sceneEl.style.backgroundImage)), strip(sceneEl.style.backgroundImage));
t("...in the wood's rain grade", / t-rain( |$)/.test(" " + sceneEl.className), sceneEl.className);
t("...with no rain falling under the roof", !ctx.weather(), String(ctx.weather()));
ctx.paint("cave", "day", "cave-mouths", "the-heave", 0, 0, "", 0, 0, true, 0, 0);
t("...and a clear day keeps no tint", !/ t-(rain|after-rain)( |$)/.test(" " + sceneEl.className), sceneEl.className);

// ---- THE TIDE, DRAWN OVER THE GROUND -------------------------------------
console.log(fail ? "\n" + fail + " FAILED" : "\nall good");
process.exit(fail ? 1 : 0);
