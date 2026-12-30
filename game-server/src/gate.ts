// The gate-keeping subsystem, lifted out of the ZoneDO monolith: the bench
// trades (forge, and later salvage/repair), the keeper's hatch (barter), and
// the keeping (lockbox/vault/seal). These are free functions taking the ZoneDO
// instance as `z`; behavior is identical to when they were methods — only the
// seam moved. `import type` for ZoneDO keeps this a compile-time reference, so
// there's no runtime import cycle.
import { handleLoadout } from "./loadouts";
import { noteKept } from "./keysave";
import { SIG_DOES, SIG_NAME } from "./legendary";
import * as invites from "./invites";
import type { ZoneDO } from "./zone";
import { MAX_BATCH_ROWS, SECRET_INPUT } from "./security";
import type { Session } from "./zone-types";
import type { Region } from "./world";
import { playerFoodHeal } from "./world";
import { provokeGrudges } from "./ai";
import { loadContainer } from "./containers";
import { handful, heldRows, escrowRows, looseCount, kindRows, loadHeld, many, stackRows, unlaid } from "./stacks";
import { moveItems, settleItems, type Delivery, type Place, type Move } from "./gate-ledger";
import { nowSec } from "./util";
import { type ForgeRecipe, type CarriedItem, type ItemTemplate, parseTraits, insertLoot, voidMint, removeItemRow, setEquipped, setItemCondition, setContainer, withdrawContainer, mintClaim, setMintEvent, setItemLoreId, deedsCreate, deedsOwner, hasTrait, mapInkCount, journalLoad } from "./world";
import { isGameKeyConfigured, signLootEvent } from "./signing";
import { uuid, randInt, chance, pick, rand } from "./rng";
import * as events from "./events";
import * as works from "./works";
import * as supply from "./supply";
import * as jobs from "./jobs";
import * as trades from "./trades";
import * as farmWork from "./farm-work";
import * as lore from "./lore";
import { cap, shortName, nameMatches, roundTender, rollShopCondition, heartWord, foodWord, isNight, isBloodMoon, isFullMoon, moonPhase, eclipsePhase, skyBand, halfFrac } from "./zone-util";
import { SCRAP_ID, ROCK_ID, FORGE_STOCK, SMELTS, IRON_ID, salvageYield, repairCost, mendFor, PRICE_WORD, forgeCost, STUFF_WORD, SMELT_SCRAP_PER_IRON, NO_SALVAGE, VICE_LOSES, PACK_CAP, PACK_FOOD_CAP, LOCKBOX_CAP, VAULT_CAP, RICH_TENDER, KEEPER_LEARN_SALES, WORTH_MARK_AT, GEAR_FAILING_AT, JOURNAL_ITEM, SALVAGE_YIELD, REPAIR_COST, MATERIAL_READ, WEAPON_CLASS_READ, WEAPON_CLASS_TRAIT, TRAIT_DOES, TRAIT_COUNTED, materialOf, traitAdj, LANTERN_ITEM, LANTERN_MEND_IRON, isLantern, lumpMs, PAST_MENDING, DEEP_HEART,
  ALTAR_ROOMS, HEART_FRESH_SEC,
  TOLL_STONES, WHETSTONE_ROOMS, WHET_GAIN, WHET_CAP, FORGE_ROOMS, TORCH_BURN_MS,
  FENCE_OUT_MIN_MS, FENCE_OUT_MAX_MS, GLUT_FREE, GLUT_FLOOR, GLUT_EASE_MS, GLUT_EASE_SHARE, CIGARETTES, FENCE_LAST_ONE_ODDS, FENCE_CHURN_MIN_MS, FENCE_CHURN_MAX_MS, FENCE_ABSENT_FRACTION, FENCE_ALWAYS, FENCE_MATS, SHOP_LEANS, SHOP_LEAN_OFF_WEIGHT, SHOP_LEAN_MAT_MULT, TORCH_ITEM,
  DICE_RULES,
  MAP_ITEMS, NOT_A_BOOK, FULL_MAP, DETAILED_MAP, SLOT_WORD,
  GATEHOUSE_BARRED, GATEHOUSE_NOARG, gatehouseFeast, FEAST_LINES, LORE_LINE, GATEHOUSE_AMBIENCE, GATEHOUSE_ROOM, GATEHOUSE_BAND_AMBIENCE, DEEP_ROOMS, BOX_WORD, SOUP_ITEM, SOUP_WARM_MS, FOOD_KEEPS , MAP_BAND_OF, DEN_CAP,
  GATEHOUSE_RAIN, GATEHOUSE_AFTER_RAIN, GATEHOUSE_FOG, GATEHOUSE_COLD, GATEHOUSE_CROWS, GATEHOUSE_NIGHT, GATEHOUSE_DAY,
  BOARD_MAX_LEN, BOARD_LIFE_MS, BOARD_CAP,
  POSES, COURTESIES, WAVE_ARMED, DANCE_ALONE, DANCE_ALONE_ROOM, KEEN_EMPTY_SELF, KEEN_EMPTY_ROOM, SING_SELF, SING_ROOM,
  JOB_NOTE, KEEPER_NODS, KEEPER_NODS_BUSY, KEEPER_NOD_ODDS, KEEPER_NOD_EVERY_MS, REGION_LABELS, HARD_FROST, MOON_FULL_EVERY, HAMLET_ROOMS, HAMLET_CAPTIONS } from "./zone-data";
import * as den from "./den";
import * as carving from "./carving";
import * as inspect from "./inspect";
import * as spares from "./spares";
import * as light from "./light";
import { parse, type Command } from "./parser";
import { mapRegionOf, worldGrid, findOnPaper, foundLine } from "./lore";
import { MAP_QUARTERS } from "./detail";
import { dropCarried, describePlayer, lookOnPlayer, selfExamine, cmdCensus, cmdBeasts, cmdSkies, cmdNightVision, cmdInventory, keepingNamed, keepingLooked, emoteLine, harmonicaTune, holdsHarmonica } from "./verbs";

export async function cmdForge(z: ZoneDO, session: Session, arg: string): Promise<void> {
  const world = z.world!;
  const bar = z.benchGuard(session, "forge work");
  if (bar) return z.send(session, bar);
  const shut = worksBar(z, session);
  if (shut) return z.send(session, shut, "evt");
  if (!world.forgeRecipes.length) return z.send(session, "The brazier is cold and the recipe slate is blank.");
  const walkedIn = !z.outOfWorld(session);
  throughTheDoor(z, session); // the brazier is inside — the door comes first
  z.enterStep(session, "forging"); // then a lateral step to the bench
  if (walkedIn) z.send(session, "You push in out of the cold and stir the brazier to life.");
  // THE READING HALF, TYPED: the forge window's inspect and mend list in text.
  const insp = /^(inspect|read|mend|mending)\b\s*(.*)$/i.exec(arg);
  if (insp) return z.send(session, await benchReadLines(z, session, insp[2].trim()));
  if (!arg) {
    const lines = ["The bench's recipe book, chalked on slate:"];
    for (const r of [...world.forgeRecipes].sort((a, b) => a.scrap - b.scrap)) {
      const t = world.itemTemplates.get(r.itemId);
      if (!t) continue;
      lines.push(`  ${z.gearName(t.id)}${t.slot && SLOT_WORD[t.slot] ? ` · ${SLOT_WORD[t.slot]}` : ""}${z.itemStat(t)} [${t.rarity}] — ${recipeCostText(z, r)}`);
    }
    const pools = await z.gatePools(session);
    const iron = z.countLooseIn(pools, IRON_ID, session);
    const scrap = z.countLooseIn(pools, SCRAP_ID, session);
    lines.push(`(You have ${iron} iron and ${scrap} scrap between pack and keeping. 'forge <thing>' works one; 'look <thing>' reads what it is; 'forge inspect' reads your gear and what each mend costs; 'smelt' casts ${SMELT_SCRAP_PER_IRON} scrap into 1 iron. Salvage feeds the scrap pile. 'out' steps you back into the world.)`);
    return z.send(session, lines.join("\n"));
  }
  // part of a name that several recipes share is asked about before any iron is spent
  const chosen = await inspect.choose(z, session, arg, "forge", ["recipe"]);
  if (!chosen) return;
  if (chosen === "none" || chosen.kind !== "recipe") return z.send(session, "The bench doesn't know how to make that. ('forge' alone reads the slate.)");
  const recipe = chosen.recipe;
  const { ok, note } = await forgeCore(z, session, recipe);
  z.send(session, note, ok ? "forge" : undefined);
  if (ok) z.sendCtx(session);
}

// "10 leather + 2 wolf pelt", "1 iron + 5 split wood", "3 iron + 2 hyena fang".
// WHAT IT DOES, BEFORE IT IS YOURS (2026-12-08): a piece on the slate or the keeper's
// shelf reads its traits out as the bench does for one you own, so nobody spends iron
// or trophies to find out what a word meant. Typed, and the windows' Look, alike.
// In a window the first line goes (inWindow): the row already gives the name, kind, numbers and rarity.
function makeRead(z: ZoneDO, where: string, t: ItemTemplate, price: string, inWindow = false): string {
  return [inWindow ? "" : `${where}: ${z.gearName(t.id)}${t.slot && SLOT_WORD[t.slot] ? ` · ${SLOT_WORD[t.slot]}` : ""}${z.itemStat(t)}${t.slot ? ` [${t.rarity}]` : ""}.`,
    t.description, ...(t.slot ? traitsRead(t).map((o) => `  ${o.name}: ${o.does}`) : []), price].filter(Boolean).join("\n");
}
/** A piece the bench can make, read off the slate: its name, what it does, what it is, what it takes. */
export const slateRead = (z: ZoneDO, r: ForgeRecipe, inWindow = false): string => makeRead(z, "On the bench's slate", z.world!.itemTemplates.get(r.itemId)!, `It takes ${recipeCostText(z, r)}.`, inWindow);
/** The same for a thing on the keeper's shelf, and what he wants for it. */
export const stockRead = (z: ZoneDO, s: { itemId: string; cost: number }, inWindow = false): string => makeRead(z, "On the keeper's shelf", z.world!.itemTemplates.get(s.itemId)!, `He wants ${s.cost} in trade for it.`, inWindow);

// A trophy goes by its last word ("2 pelt"), except where that word is a metal
// the bench also counts: "3 iron + 3 iron" is a toll hook nobody can price.
export function trophyWord(name: string): string {
  const w = shortName(name);
  return w === "iron" ? name.toLowerCase().replace(/^(a|an|the) /, "") : w;
}
function recipeCostText(z: ZoneDO, r: ForgeRecipe): string {
  const cost = forgeCost(r.itemId, r.scrap);
  const parts: string[] = [];
  if (cost.iron) parts.push(`${cost.iron} iron`);
  if (cost.stuff) parts.push(`${cost.stuff.n} ${STUFF_WORD[cost.stuff.id] ?? cost.stuff.id}`);
  if (r.material) parts.push(`${r.materialQty} ${trophyWord(z.world!.itemTemplates.get(r.material)?.name ?? r.material)}`);
  return parts.join(" + ");
}

// Work one recipe: check pack room, scrap, and any material; consume and mint
// a fresh (unsealed) piece. Shared by the typed command and the forge modal.
// Returns the line to show and whether it actually came off the bench.
export async function forgeCore(
  z: ZoneDO,
  session: Session,
  recipe: ForgeRecipe,
): Promise<{ ok: boolean; note: string }> {
  const world = z.world!;
  const t = world.itemTemplates.get(recipe.itemId)!;
  if (!z.packRoom(session, recipe.itemId)) {
    return { ok: false, note: `Your pack is full (${z.packCap(session)} slots). Make room before you forge.` };
  }
  // The bench reaches the pack AND the gate's keeping (lockbox + vault). Recipes
  // are cut in IRON now (recipe.scrap holds the iron cost — the column kept its
  // old name); scrap is for the smelter and the mending vice.
  const pools = await z.gatePools(session);
  const cost = forgeCost(recipe.itemId, recipe.scrap);
  const haveIron = z.countLooseIn(pools, IRON_ID, session);
  if (haveIron < cost.iron) {
    return { ok: false, note: `${cap(t.name)} wants ${cost.iron} iron; you have ${haveIron} between pack and keeping. (Smelt scrap into iron: '${SMELT_SCRAP_PER_IRON} scrap = 1 iron'.)` };
  }
  if (cost.stuff) {
    const haveStuff = z.countLooseIn(pools, cost.stuff.id, session);
    if (haveStuff < cost.stuff.n) {
      return { ok: false, note: `${cap(t.name)} wants ${cost.stuff.n} ${STUFF_WORD[cost.stuff.id] ?? cost.stuff.id}; you have ${haveStuff} between pack and keeping. (The vice gives it back when you break down a piece made of it.)` };
    }
  }
  if (recipe.material) {
    const mt = world.itemTemplates.get(recipe.material);
    const haveMat = z.countLooseIn(pools, recipe.material, session);
    if (haveMat < recipe.materialQty) {
      return { ok: false, note: `${cap(t.name)} wants ${recipe.materialQty} of ${mt?.name ?? recipe.material} besides; you have ${haveMat}.` };
    }
  }
  if (cost.iron) await z.takeLooseAcross(session, IRON_ID, cost.iron);
  if (cost.stuff) await z.takeLooseAcross(session, cost.stuff.id, cost.stuff.n);
  if (recipe.material) await z.takeLooseAcross(session, recipe.material, recipe.materialQty);
  const id = uuid();
  await insertLoot(z.env.DB, id, session.pubkey, t.id, null);
  session.items.push({ rowId: id, itemId: t.id, serial: null, equipped: false, condition: 100 });
  gatehouseFeed(z, `${session.name} works the bench, hammer ringing off the gatehouse walls.`, session.pubkey); // gatehouse work stays in the gatehouse — the world outside the door doesn't hear the hammer
  return {
    ok: true,
    note: `${cost.stuff ? cap(STUFF_WORD[cost.stuff.id] ?? "stuff") + (cost.iron ? ", iron" : "") + ", the bench" : "Iron, the brazier's heat,"} and patience. ${z.gearName(t.id, cap(t.name))} comes off the bench, raw but true.${z.itemStat(t)} [${t.rarity}] (unclaimed — the gate can seal it)`,
  };
}

// ---- the forge as a modal: read the pack, show what the bench can make ----
// Same shape as the keeper's hatch — you step out of the world (untouchable),
// the brazier's yours, and each recipe shows its cost in gold when you can
// afford it, in blood when you can't. Crafting re-reads your pack each time.

export function forgeGuard(z: ZoneDO, session: Session): string | null {
  if (!z.world!.entryRooms.has(session.roomId)) return "The brazier and the bench live at the gates.";
  if (z.inCombat(session)) return "Not while something is trying to kill you.";
  if (!z.world!.forgeRecipes.length) return "The brazier is cold and the recipe slate is blank.";
  return null;
}

export async function handleForge(z: ZoneDO, session: Session, frame: any): Promise<void> {
  const world = z.world!;
  const action = frame?.action;
  if (action === "open") {
    const lateral = z.outOfWorld(session); // the brazier is a fixture of the gatehouse
    if (session.away && !lateral) return; // one step-out at a time (mid-dungeon crouch)
    const bar = forgeGuard(z, session);
    if (bar) return z.send(session, bar);
    const shut = worksBar(z, session);
    if (shut) return z.send(session, shut, "evt");
    // The front door rule: from the gate room this walks you INSIDE first (a
    // real, announced entry), then steps to the brazier. From inside, a lateral.
    throughTheDoor(z, session);
    z.enterStep(session, "forging");
    return sendForge(z, session);
  }
  if (!session.forging) return;
  if (action === "close") return leaveForge(z, session);
  // THE VICE, FROM THE SHEET. benchRepair exists already but looks only in the
  // pack, and this panel reads pack, lockbox and vault — so a mend button on a
  // vault row would have refused every time. Same lookup as the reading, so
  // anything the bench can show you it can also mend. repairCore is addressed
  // by rowId and spends across the keeping, so a piece in the vault mends in
  // place without being fetched first.
  if (action === "mend") {
    const pools = await z.gatePools(session);
    let carried: CarriedItem | undefined;
    for (const pool of pools) {
      carried = pool.find((c) => c.rowId === frame.row);
      if (carried) break;
    }
    if (!carried) return sendForge(z, session, "There's nothing like that to mend.");
    const note = await repairCore(z, session, carried);
    return sendForge(z, session, note, "forge");
  }
  if (action === "spare") return sendForge(z, session, await spares.pressed(z, session, String(frame.row ?? "")), "forge");
  if (action === "craft") {
    const recipe = world.forgeRecipes.find((r) => r.itemId === frame.row);
    if (!recipe) return sendForge(z, session, "The bench doesn't know how to make that.");
    const { ok, note } = await forgeCore(z, session, recipe);
    return sendForge(z, session, note, ok ? "forge" : undefined);
  }
}

export async function leaveForge(z: ZoneDO, session: Session): Promise<void> {
  session.forging = false;
  try { session.ws.send(JSON.stringify({ v: 0, t: "forge", open: false })); } catch {}
  // The brazier is a fixture of the gatehouse: bank it and you're still by the
  // fire. NEVER re-narrate the room you never left — a quiet line, same as closing
  // the bench (rome, 2026-07-15; the pack/hatch/brazier are modals, not doors).
  if (z.world!.entryRooms.has(session.roomId)) {
    session.stepText = true;
    z.send(session, "You bank the brazier and turn from the bench.");
    await z.sendGateCtx(session); // forging changed your iron/scrap — refresh the smelt chip
    return;
  }
  session.away = false;
  z.roomFeed(session.roomId, `${session.name} banks the brazier and steps back.`, session.pubkey, false);
  z.send(session, z.enterDescribe(session));
  z.sendCtx(session);
  z.refreshRoomCtx(session.roomId);
}

// ---- WHAT A PIECE TELLS YOU AT THE BENCH (rome, 2026-08-15) ---------------
//
// The forge could only ever tell you about gear it had not made yet. Everything
// the game knows about a piece you are already holding — what it is made of,
// what class of weapon it is, what its rolled traits actually do — was either
// scattered across `look` or never surfaced at all. The material law made that
// worse: decay now turns on a property of the item that nothing anywhere named.
//
// FACTS, IN PLAIN WORDS, NO ODDS (rome's call) — and NOT in a smith's, because
// there is no smith: the gate's keeper works the hatch, and the brazier is one
// you stir yourself. This is your own eye on the thing, in good light at last.
// It states what a piece is and what will become of it; it quotes no hours and
// no chances. Everything
// here is derived at read time from the same tables the sim uses, so the sheet
// cannot drift from the rules — there is no second copy of any of it.
/** Each trait a make has, and those this copy rolled, with what it does. */
function traitsRead(t: ItemTemplate, rolled?: Map<string, number>): { name: string; does: string }[] {
  const own: { name: string; does: string }[] = [];
  const seen = new Set<string>();
  const add = (tag: string, n: number) => {
    if (seen.has(tag)) return;
    const does = TRAIT_DOES[tag] ?? SIG_DOES[tag]; // a legendary's signature reads beside the rest (legendary.ts)
    if (!does) return; // structural oddities with no line of their own stay in the stat text
    seen.add(tag);
    const shown = SIG_DOES[tag] ? SIG_NAME : rolled?.has(tag) ? traitAdj(tag, t.id) : tag;
    own.push({ name: TRAIT_COUNTED.has(tag) || n > 1 ? `${shown} ${n}` : shown, does });
  };
  for (const [tag, n] of parseTraits(t.traits)) add(tag, n);
  for (const [tag, n] of (rolled ?? new Map<string, number>())) add(tag, n);
  return own;
}
function benchSheet(z: ZoneDO, c: CarriedItem, where: string, have: (id: string) => number, iron: number, spare = ""): Record<string, unknown> | null {
  const t = z.world!.itemTemplates.get(c.itemId);
  if (!t || !z.isGear(c.itemId)) return null;
  // ONE FACT LINE, then at most three short ones. The first cut of this stacked
  // a paragraph per piece and it was unreadable at any length of keeping: the
  // substance, the class and the numbers are all TAGS, and they belong on the
  // same line as each other rather than in three sentences that repeat verbatim
  // down the whole column.
  // THE LANTERN IS GEAR THAT IS NOT WORN. isGear lets it through (its condition
  // is real and meters the burns left in it), but it holds no slot, so the damp
  // loop skips it and its wear is spent oil rather than rust. Claiming a
  // material and a rot for it would be two lies in the first two lines.
  const burns = t.slot === "";
  const tags: string[] = burns ? [] : [materialOf(t.id)];
  if (t.slot === "weapon") {
    for (const k of Object.keys(WEAPON_CLASS_READ)) {
      if (WEAPON_CLASS_TRAIT[k]?.(t)) tags.push(WEAPON_CLASS_READ[k]);
    }
  }
  // ITS OWN TRAITS, EACH WITH WHAT IT DOES. The template's (what the smith made
  // it: reach, wall, riposte, mailward) and the roll's, in one list, because
  // from the reading side there is no difference between them. A count rides
  // along where the trait carries one, so pierce:2 reads as 2 rather than as a
  // bare word. This is the half that was missing: itemStat put "reach" among
  // the numbers as a bare tag, which names a trait without telling you a thing.
  const own = traitsRead(t, c.rolledMap);
  const pays = mendFor(t.id, t.rarity, c.condition, have);
  const whole = Math.round(c.condition) >= 100; // in whole numbers, as it is shown and priced
  const word = whole ? "sound" : (z.conditionWord(c.condition) || "little worn");
  return {
    id: c.rowId, name: z.displayName(c), rarity: t.rarity, slot: t.slot, where,
    cond: word, sealed: c.serial !== null, serial: c.serial,
    tags, stat: z.itemNumbers(t), own,
    damp: burns
      ? "It burns fat from its well; the wear is in the tin and the horn pane, and the bench mends that with forge iron."
      : MATERIAL_READ[materialOf(t.id)] ?? "",
    // ...spoken as the player would ever see them. These are internal tag
    // names - padded, wardhide, staunched - and the game has always shown the
    // ADJECTIVE instead (quilted, boiled, packed), material-aware since the
    // prose fix. Printing the tags would be leaking the schema into the panel.
    tell: z.rolledTell(c.itemId, c.rolledMap).trim(),
    // NOTHING MENDS STONE (rome, 2026-07-11): what a hammerstone spends on a
    // latch is spent for good, and repairCore refuses it. Offering the mend
    // here and having the vice turn it down is a button that lies.
    // The lantern is mended in forge iron, not scrap (rome, 2026-10-16).
    mend: whole || PAST_MENDING.has(c.itemId) ? "" : priceWords(mendCost(z, c)),
    // ...the other way to mend it, whole: a second one of the same (spares.ts)
    spare,
    // ...and whether you can pay it, so the button is honest before it is
    // pressed rather than refusing afterwards. Counted the way cmdRepair
    // spends: across pack and keeping both.
    canMend: !whole && !PAST_MENDING.has(c.itemId)
      && (isLantern(c.itemId) ? iron >= LANTERN_MEND_IRON : pays.cost.length > 0),
    // ...and what you have, when it is short of the price
    short: whole ? "" : shortOf(mendCost(z, c), (id) => id === IRON_ID ? iron : have(id)),
  };
}

/** What a piece's spare is called, if there is one among what is in reach. */
const spareReader = (z: ZoneDO, s: Session, from: CarriedItem[], kept: spares.Kept) => (c: CarriedItem): string => {
  const o = spares.spareFor(z, s, c, from, kept);
  return o ? spares.spareWord(z, o, kept) : "";
};

/** The forge window's inspect and mend list, said in text: every piece of gear in
 *  the pack, then the lockbox, then the vault, read the same as the window reads
 *  it (benchSheet), with what its mend costs and whether you can pay it. `want`
 *  narrows it to pieces by that name. */
async function benchReadLines(z: ZoneDO, session: Session, want: string): Promise<string> {
  const pools = await z.gatePools(session);
  const iron = z.countLooseIn(pools, IRON_ID, session);
  const held = new Map<string, number>();
  const have = (id: string): number => { let n = held.get(id); if (n === undefined) { n = z.countLooseIn(pools, id, session); held.set(id, n); } return n; };
  const out: string[] = [];
  const spareOf = spareReader(z, session, pools.flat(), await spares.keptRows(z, session));
  const places: [string, CarriedItem[]][] = [["In your pack:", pools[0]], ["In your lockbox:", pools[1]], ["In your vault:", pools[2]]];
  for (const [head, items] of places) {
    const rows: string[] = [];
    for (const c of items) {
      const r = benchSheet(z, c, "", have, iron, spareOf(c)) as null | { spare: string; name: string; slot: string; cond: string; sealed: boolean; serial: number | null; tags: string[]; stat: string; own: { name: string; does: string }[]; damp: string; tell: string; mend: string; short: string; canMend: boolean };
      if (!r) continue;
      if (want && !nameMatches(r.name, want)) continue;
      const facts = [...r.tags, r.stat].filter(Boolean).join(" · ");
      rows.push(`  ${r.name}${SLOT_WORD[r.slot] ? ` · ${SLOT_WORD[r.slot]}` : ""} — ${r.cond}${r.sealed ? `, sealed #${r.serial}` : ""}${facts ? `. ${facts}` : ""}`);
      for (const o of r.own) rows.push(`      ${o.name}: ${o.does}`);
      if (r.tell) rows.push(`      ${r.tell}`);
      if (r.damp) rows.push(`      ${r.damp}`);
      rows.push(r.mend ? `      Mend: ${r.mend}${r.short ? ` (${r.short})` : ""}.` : r.cond === "sound" ? "      Nothing to mend." : "      Nothing mends a loose stone.");
      if (r.spare) rows.push(`      Or use up your ${r.spare}, and it is sound again.`);
    }
    if (rows.length) out.push(head, ...rows);
  }
  if (!out.length) return want ? "You have nothing like that to read at the bench." : "You have no gear for the bench to read.";
  return ["Your gear, read at the bench:", ...out, "('repair <thing>' mends one, where it lies; 'repair <thing> with spare' uses up a second one.)"].join("\n");
}

export async function sendForge(z: ZoneDO, session: Session, note?: string, sfx?: string): Promise<void> {
  const world = z.world!;
  // Affordability counts the pack AND the gate's keeping, so what the modal
  // shows matches what the bench will actually spend.
  const pools = await z.gatePools(session);
  // Recipes are priced in IRON now; the modal's affordability currency is iron.
  // (Payload key stays `scrap` — the client reads it — but it carries the iron
  // count; the client labels it "iron".) The raw scrap count rides alongside.
  const scrap = z.countLooseIn(pools, IRON_ID, session);
  const scrapRaw = z.countLooseIn(pools, SCRAP_ID, session);
  // Every mend stuff counted once for the whole sheet, not once per piece.
  const stuffHeld = new Map<string, number>();
  const haveStuff = (id: string): number => {
    let n = stuffHeld.get(id);
    if (n === undefined) { n = z.countLooseIn(pools, id, session); stuffHeld.set(id, n); }
    return n;
  };
  const recipes = [...world.forgeRecipes]
    .sort((a, b) => a.scrap - b.scrap)
    .map((r) => {
      const t = world.itemTemplates.get(r.itemId);
      if (!t) return null;
      let material: { id: string; name: string; qty: number; have: number } | null = null;
      if (r.material) {
        const mt = world.itemTemplates.get(r.material);
        material = { id: r.material, name: trophyWord(mt?.name ?? r.material), qty: r.materialQty, have: z.countLooseIn(pools, r.material, session) };
      }
      const cost = forgeCost(r.itemId, r.scrap);
      const stuff = cost.stuff ? { id: cost.stuff.id, name: STUFF_WORD[cost.stuff.id] ?? cost.stuff.id, qty: cost.stuff.n, have: haveStuff(cost.stuff.id) } : null;
      const can = scrap >= cost.iron && (!stuff || stuff.have >= stuff.qty) && (!material || material.have >= material.qty);
      return {
        id: r.itemId, name: t.name, rarity: t.rarity, slot: t.slot, // the kind beside the name, as in the pack (SLOT_WORD)
        stat: z.itemStat(t).replace(/^ \(|\)$/g, ""),
        // WHAT THE PIECE IS (2026-12-07): the pack window reads a piece out and
        // the slate only priced it. 'look <piece>' says the same in the gatehouse.
        description: t.description ?? "",
        // `scrap` is the iron column the client has always read; it now
        // carries the iron THIS piece wants, which is 0 for a hide cloak.
        scrap: cost.iron, stuff, material, can,
      };
    })
    .filter((r) => r !== null);
  // ...and the reading half, off the SAME pools the bench spends from, so a
  // piece the vice can reach is a piece the sheet can read. Ordered pack first:
  // what is on you is what you are about to have to rely on.
  const spareOf = spareReader(z, session, pools.flat(), await spares.keptRows(z, session));
  const read = [
    ...pools[0].map((c) => benchSheet(z, c, "pack", haveStuff, scrap, spareOf(c))),
    ...pools[1].map((c) => benchSheet(z, c, "lockbox", haveStuff, scrap, spareOf(c))),
    ...pools[2].map((c) => benchSheet(z, c, "vault", haveStuff, scrap, spareOf(c))),
  ].filter((s) => s !== null);
  const payload = { v: 0, t: "forge", open: true, note: note ?? "", sfx: sfx ?? "", scrap, scrapRaw, recipes, read };
  try { session.ws.send(JSON.stringify(payload)); } catch {}
}

// Fresh connections start without a panel stance, as do legacy journals that
// predate panel persistence. Dismiss their stale browser UI so it cannot strand
// a player with dead buttons. Ordinary hibernation restores the stance from the
// body journal and deliberately does NOT call this: the same socket and browser
// are still open, and the player has not asked to leave their panel.
export function forceCloseGateUI(session: Session): void {
  for (const t of ["bench", "trade", "forge", "bounty"]) {
    try { session.ws.send(JSON.stringify({ v: 0, t, open: false })); } catch {}
  }
}

// ---- the keeper's board ----
// Work the keeper wants done (jobs.ts). It held trophy bounties until 2026-12-06;
// those go to an NPC of the new countries (ROADMAP). The window and the step-out
// keep their old name, "bounty", in the code and on the wire.

export function bountyGuard(z: ZoneDO, session: Session): string | null {
  if (!z.world!.entryRooms.has(session.roomId)) return "The keeper keeps his board at the gates.";
  if (z.inCombat(session)) return "Not while something is trying to kill you.";
  if (!jobs.boardHere(z, session).length) return "The board is bare. The keeper hasn't posted anything just now.";
  return null;
}

// THE WORK BOARD, TYPED (jobs.ts). Your own job is yours to read anywhere; the
// board itself, taking work on and settling it are at a gate that serves you,
// through the door like the rest of the gatehouse.
export async function cmdJobs(z: ZoneDO, session: Session, arg: string): Promise<void> {
  if (await trades.takesOrHands(z, session, arg)) return; // off whoever here it belongs to
  if (/^(list|here|all)?$/i.test(arg.trim()) && await trades.everybody(z, session)) return;
  if (await farmWork.job(z, session, arg)) return; // ...or beside one of the farmers (farm-work.ts)
  if (await trades.job(z, session, arg)) return; // beside one of the people of Unthank (trades.ts)
  if (!z.gateServes(session) || /^(drop|abandon|quit|give up)$/i.test(arg.trim())) {
    return z.send(session, await jobs.cmdJob(z, session, arg, false));
  }
  if (z.inCombat(session)) return z.send(session, "Not while something is trying to kill you.");
  const walkedIn = !z.outOfWorld(session);
  throughTheDoor(z, session);
  z.enterStep(session, "bountying");
  if (walkedIn) z.send(session, "You push in out of the cold and step up to the keeper's board.");
  z.send(session, await jobs.cmdJob(z, session, arg, true));
  z.sendCtx(session);
}

export async function handleBounty(z: ZoneDO, session: Session, frame: any): Promise<void> {
  const action = frame?.action;
  if (action === "open") {
    const lateral = z.outOfWorld(session); // the board is a fixture of the gatehouse
    if (session.away && !lateral) return; // one step-out at a time
    const bar = bountyGuard(z, session);
    if (bar) return z.send(session, bar);
    const shut = worksBar(z, session);
    if (shut) return z.send(session, shut, "evt");
    throughTheDoor(z, session);
    z.enterStep(session, "bountying");
    return sendBounty(z, session);
  }
  if (!session.bountying) return;
  if (action === "close") return leaveBounty(z, session);
  // THE WORK, FROM THE WINDOW: the same take, hand-in and drop as 'job' (jobs.ts)
  if (action === "job-take") {
    const job = jobs.boardHere(z, session).find((j) => j.id === String(frame.row ?? ""));
    return sendBounty(z, session, job ? await jobs.take(z, session, job) : "That job has come off the board.");
  }
  // ...on the note whose row was pressed, and no other
  if (action === "job-hand") return sendBounty(z, session, await jobs.handIn(z, session, String(frame.row ?? "")));
  if (action === "job-drop") return sendBounty(z, session, await jobs.drop(z, session, String(frame.row ?? "")));
  return sendBounty(z, session);
}

export async function leaveBounty(z: ZoneDO, session: Session): Promise<void> {
  session.bountying = false;
  try { session.ws.send(JSON.stringify({ v: 0, t: "bounty", open: false })); } catch {}
  if (z.world!.entryRooms.has(session.roomId)) {
    session.stepText = true;
    z.send(session, "You turn from the board and step back to the hatch.");
    await z.sendGateCtx(session);
    return;
  }
  session.away = false;
  z.roomFeed(session.roomId, `${session.name} turns from the board and steps back.`, session.pubkey, false);
  z.send(session, z.enterDescribe(session));
  z.sendCtx(session);
  z.refreshRoomCtx(session.roomId);
}

export async function sendBounty(z: ZoneDO, session: Session, note?: string): Promise<void> {
  const payload = { v: 0, t: "bounty", open: true, note: note ?? "", ...(await jobs.boardFrame(z, session)) };
  try { session.ws.send(JSON.stringify(payload)); } catch {}
}

// ---- the keeper at the gate: stock, trade, and his particular tastes ----
// He deals in kind: 'buy' names the want, 'offer' lays goods on the counter
// until the trade value is met. No change given, nothing bought outright,
// nothing sealed touched. What he privately prizes, he never says.

export function fenceGuard(z: ZoneDO, session: Session): string | null {
  if (!z.world!.entryRooms.has(session.roomId)) return "The keeper keeps to the gates.";
  if (z.inCombat(session)) return "The keeper wants no part of your fight. The hatch stays shut.";
  return null;
}

// ONE SHOP PER REGION (audit 5.1, rome 2026-12-11/19). Every gate of a region
// shares one keeper's shelf: one glut, one count of each material, one rotation.
// A mountain pelt sold on the mountain gluts the mountain; carried down to the
// road it pays full. The two gates by the Door have no region and are the Door's.
// The three maps (z.glut, z.fenceMats, z.fenceOut) are keyed "shop:item".
export function shopOf(z: ZoneDO, roomId: string): string {
  return z.world?.rooms?.get(roomId)?.region || "door";
}
/** Every shop the world's gates make. */
export function shops(z: ZoneDO): string[] {
  return [...new Set([...z.world!.entryRooms].map((g) => shopOf(z, g)))];
}
export const shopKey = (shop: string, itemId: string): string => `${shop}:${itemId}`;
/** Whether a shop's country makes or needs this (6.1): it leaves his shelf less, and he keeps more of it. */
export const leans = (shop: string, itemId: string): boolean => !!SHOP_LEANS[shop]?.has(itemId);
/** How many of a material a shop's shelf holds. */
export function matCap(shop: string, itemId: string): number {
  const cap = FENCE_MATS[itemId]!.cap;
  return leans(shop, itemId) ? Math.round(cap * SHOP_LEAN_MAT_MULT) : cap;
}
/** The item a shop key is for. */
const itemOfKey = (key: string): string => key.slice(key.indexOf(":") + 1);

// Whether the keeper is carrying a thing right now. An absent item isn't a
// "bare shelf" any more (rome, 2026-07-20) — it's simply not on offer until it
// cycles back.
export function inStock(z: ZoneDO, shop: string, itemId: string): boolean {
  // Off the shelf for a while (the rotation) beats everything; a material on
  // the shelf is in stock only while there is some of it left.
  if ((z.fenceOut.get(shopKey(shop, itemId)) ?? 0) > Date.now()) return false;
  const left = matLeft(z, shop, itemId);
  return left === null || left > 0;
}

// HOW MANY OF A MATERIAL HE HAS LEFT (mig 328), or null for anything that is
// not one. Counted lazily: whatever has come back since the last look is
// added now, a piece every everyMs, up to the cap. A fresh world starts full.
export function matLeft(z: ZoneDO, shop: string, itemId: string): number | null {
  const m = FENCE_MATS[itemId];
  if (!m) return null;
  const now = Date.now(), key = shopKey(shop, itemId), top = matCap(shop, itemId);
  const s = z.fenceMats.get(key) ?? { n: top, at: now };
  if (s.n >= top) { s.n = top; s.at = now; }
  else {
    const back = Math.floor((now - s.at) / m.everyMs);
    if (back > 0) { s.n = Math.min(top, s.n + back); s.at = s.n >= top ? now : s.at + back * m.everyMs; }
  }
  z.fenceMats.set(key, s);
  return s.n;
}
export function takeMat(z: ZoneDO, shop: string, itemId: string): void {
  const left = matLeft(z, shop, itemId);
  if (left === null) return;
  const s = z.fenceMats.get(shopKey(shop, itemId))!;
  if (s.n >= matCap(shop, itemId)) s.at = Date.now(); // the clock starts with the first one sold
  s.n = Math.max(0, s.n - 1);
  z.markSimDirty();
}

/** A material set aside and never paid out goes back on the shelf (jobs.ts). */
export function putMat(z: ZoneDO, shop: string, itemId: string, n = 1): void {
  const left = matLeft(z, shop, itemId);
  if (left === null) return;
  z.fenceMats.get(shopKey(shop, itemId))!.n = Math.min(matCap(shop, itemId), left + n);
  z.markSimDirty();
}

// The basics the keeper ALWAYS keeps: food, water, dressings, torches, scrap.
// Everything else — gear and oddments — rotates in and out.
export function fenceStaple(z: ZoneDO, itemId: string): boolean {
  const t = z.world!.itemTemplates.get(itemId);
  // The materials are not staples (rome, 2026-10-22): they run out (matLeft)
  // AND they rotate off the shelf like the gear, so they are not always there.
  return !!t && (!!t.edible || t.staunch > 0 || itemId === TORCH_ITEM || itemId === SOUP_ITEM || FENCE_ALWAYS.has(itemId));
}

// The shelf ROTATES (rome, 2026-07-20): the keeper doesn't stock his whole
// catalog at once — about a third of his gear/oddments simply aren't carried
// right now, and they cycle back over an hour or three. Each churn tops the
// absent count back up to the target as items return, so the offering keeps
// changing. Staples never rotate. (Supersedes the old "one customer buys him
// out every few hours" — that left him carrying nearly everything, always.)
//
// The clock lives on the ZoneDO and rides the sim meta (nextFenceChurnAt,
// 2026-08-20): a module-scope counter reset to 0 in every fresh isolate, so
// each eviction re-scheduled the shelf's rotation from scratch and a market
// that hibernated often could go effectively unrotated forever.
export function tickFence(z: ZoneDO, now: number): void {
  tickGlut(z, now); // the keeper moves his stacks on, on the same beat as his shelf
  for (const [key, at] of z.fenceOut) {
    if (now >= at || fenceStaple(z, itemOfKey(key))) z.fenceOut.delete(key); // it cycled back in (or is never off the shelf); on offer again
  }
  if (!z.nextFenceChurnAt) {
    z.nextFenceChurnAt = now + randInt(FENCE_CHURN_MIN_MS, FENCE_CHURN_MAX_MS);
    return;
  }
  if (now < z.nextFenceChurnAt) return;
  z.nextFenceChurnAt = now + randInt(FENCE_CHURN_MIN_MS, FENCE_CHURN_MAX_MS);
  const rotating = z.world!.fenceStock.filter((s) => !fenceStaple(z, s.itemId));
  const target = Math.round(rotating.length * FENCE_ABSENT_FRACTION);
  for (const shop of shops(z)) { // each region's shelf turns on its own (5.1), on the one clock
    const available = rotating.filter((s) => inStock(z, shop, s.itemId));
    const need = target - (rotating.length - available.length); // how many more to pull off the shelf
    for (let i = 0; i < need && available.length; i++) {
      // what his country makes and needs is picked off a quarter as often (6.1)
      const weights = available.map((s) => leans(shop, s.itemId) ? SHOP_LEAN_OFF_WEIGHT : 1);
      let r = rand() * weights.reduce((a, b) => a + b, 0), at = 0;
      while (at < available.length - 1 && (r -= weights[at]) >= 0) at++;
      const [gone] = available.splice(at, 1);
      z.fenceOut.set(shopKey(shop, gone.itemId), now + randInt(FENCE_OUT_MIN_MS, FENCE_OUT_MAX_MS)); // gone "for some time", then back
    }
  }
}

// THE FRONT DOOR RULE (rome, 2026-07-17): the hatch, the brazier and the bench
// are fixtures INSIDE the gatehouse — typing (or tapping) one from the gate
// room must not conjure a private step-out at the arch. This walks you through
// the door first: a real entry — announced on both sides, HUD flipped — and
// then the counter is a lateral step from the fire. No-op if you're already in.
// Combat is refused upstream (fence/bench/forge guards + the door's own rule).
/**
 * THE WORKS GUARD. One check, at the one chokepoint — the hatch, the bench, the
 * forge, the vault and the plain `in` all reach the gatehouse through
 * throughTheDoor, so a shut door shuts all of them at once and none of them can
 * be conjured from the gate room while the boards are up. Returns the refusal
 * to send, or null when the door opens as normal.
 */
export function worksBar(z: ZoneDO, session: Session): string | null {
  if (z.outOfWorld(session)) return null; // already inside — the works can't reach in and evict you twice
  return works.shutForWorks(z, session.roomId) ? works.worksRefusal() : null;
}

export function throughTheDoor(z: ZoneDO, session: Session): void {
  if (z.outOfWorld(session)) return;
  if (works.shutForWorks(z, session.roomId)) return z.send(session, works.worksRefusal(), "evt");
  z.enterStep(session, "gatehouse"); // away + inGatehouse; the gate hears the door shut
  z.sendStatus(session); // the HUD reads "The Gatehouse" the moment you're in
  gatehouseFeed(z, `${session.name} pushes in out of the cold.`, session.pubkey, "who");
  keeperNods(z, session);
}

export function cmdBarter(z: ZoneDO, session: Session): void {
  const world = z.world!;
  const bar = fenceGuard(z, session);
  if (bar) return z.send(session, bar);
  const shut = worksBar(z, session);
  if (shut) return z.send(session, shut, "evt");
  if (!world.fenceStock.length) return z.send(session, "The hatch is shuttered, and stays that way.");
  const walkedIn = !z.outOfWorld(session);
  throughTheDoor(z, session); // the hatch is inside — the door comes first
  z.enterStep(session, "trading"); // then a lateral step up to the counter
  if (walkedIn) z.send(session, "You push in out of the cold and step up to the keeper's hatch.");
  const lines = ["The keeper unshutters the hatch and lays out what he'll part with:"];
  const absent: string[] = [];
  const shop = shopOf(z, session.roomId); // this region's keeper (5.1)
  // On the same shelves as the window (SHELVES), cheapest first on each; the
  // headings only when more than one shelf has anything, as the vault list does.
  const onShelf = new Map<string, string[]>();
  for (const s of [...world.fenceStock].sort((a, b) => a.cost - b.cost)) {
    const t = world.itemTemplates.get(s.itemId);
    if (!t) continue;
    // What he isn't carrying is still named, without a price — you can't buy it,
    // but you can know it exists and come back for it.
    if (!inStock(z, shop, s.itemId)) { absent.push(t.name + (t.slot && SLOT_WORD[t.slot] ? ` (${SLOT_WORD[t.slot]})` : "")); continue; }
    const k = shelfOf(z, t.id);
    if (!onShelf.has(k)) onShelf.set(k, []);
    const left = matLeft(z, shop, s.itemId);
    onShelf.get(k)!.push(`  ${z.gearName(t.id)}${t.slot && SLOT_WORD[t.slot] ? ` · ${SLOT_WORD[t.slot]}` : ""}${z.itemStat(t)} [${t.rarity}] — ${s.cost} in trade${left !== null ? `, ${left} on the shelf` : ""}`);
  }
  const many = onShelf.size > 1;
  for (const [k, label] of SHELVES) {
    const rows = onShelf.get(k);
    if (!rows) continue;
    if (many) lines.push(`  — ${label.toLowerCase()} —`);
    lines.push(...rows);
  }
  if (absent.length) {
    lines.push(`Not carrying today: ${absent.join(", ")}. "They come and go," he says. "Check back."`);
  }
  lines.push("He deals in kind — bones, teeth, oddments. 'buy <thing>' starts a trade; 'offer <thing>' pays until he's square. He gives no change. ('out' steps you back into the world.)");
  return z.send(session, lines.join("\n"));
}

// Total tender a cart is asking for, honestly rounded.
export function cartCost(trade: { wants: { cost: number }[] }): number {
  return roundTender(trade.wants.reduce((sum, w) => sum + w.cost, 0));
}

// Name a want: opens the cart, or adds to it. The same thing can go on twice —
// 'buy linen dressing' twice buys two. Shared by the typed command and the modal.
// A COUNT PUTS THAT MANY ON AT ONCE (rome, 2026-10-20: the stock gets the same
// minus-count-plus as the kit window). 'buy 3 torch', or the modal's stepper;
// the stock is not counted, so any number up to BUY_COUNT_MAX goes on.
export const BUY_COUNT_MAX = 20;
export function startBuy(z: ZoneDO, session: Session, stock: { itemId: string; cost: number }, n = 1): string {
  const t = z.world!.itemTemplates.get(stock.itemId)!;
  let count = Math.max(1, Math.min(BUY_COUNT_MAX, Math.floor(n) || 1));
  const cart = session.buying ?? { wants: [], paid: 0, escrow: [] };
  // A material sells only as far as the shelf holds, counting what is already
  // on your side of the counter.
  const left = matLeft(z, shopOf(z, session.roomId), stock.itemId);
  if (left !== null) {
    const room = left - cart.wants.filter((w) => w.itemId === stock.itemId).length;
    if (room <= 0) return `The keeper shakes his head. "That's all the ${t.name.replace(/^(a|an|some)\s+/i, "")} I've got. More comes in."`;
    count = Math.min(count, room);
  }
  const fresh = cart.wants.length === 0;
  for (let i = 0; i < count; i++) cart.wants.push({ itemId: stock.itemId, cost: stock.cost });
  session.buying = cart;
  const total = cartCost(cart);
  const named = count > 1 ? `${t.name} (\u00d7${count})` : t.name;
  if (fresh && count === 1) {
    return `The keeper taps the counter: ${t.name} runs ${stock.cost} in trade. Offer what you carry — he'll say when he's square.`;
  }
  if (fresh) {
    return `The keeper taps the counter: ${named} runs ${total} in trade. Offer what you carry — he'll say when he's square.`;
  }
  return `The keeper sets ${named} beside the rest — ${cart.wants.length} things now, ${total} in trade all told. Offer until he's square.`;
}

export function cmdBuy(z: ZoneDO, session: Session, arg: string): void {
  const world = z.world!;
  const bar = fenceGuard(z, session);
  if (bar) return z.send(session, bar);
  // The works bar and the front door, same as cmdBarter (2026-08-20): `buy`
  // used to skip both, so a boarded gatehouse still opened its hatch to a
  // typed word, and enterStep put the player inside — untouchable — with no
  // door line and no works check.
  const shut = worksBar(z, session);
  if (shut) return z.send(session, shut, "evt");
  if (!arg) return z.send(session, "Buy what? 'barter' shows the keeper's stock.");
  const counted = /^(\d+)\s+(.+)$/.exec(arg.trim());
  const want = counted ? counted[2] : arg, n = counted ? parseInt(counted[1], 10) : 1;
  const stock = world.fenceStock.find((s) => {
    const t = world.itemTemplates.get(s.itemId);
    return t ? nameMatches(t.name, want) : false;
  });
  if (!stock) return z.send(session, "The keeper shrugs. He doesn't carry that.");
  if (!inStock(z, shopOf(z, session.roomId), stock.itemId)) {
    return z.send(session, "The keeper shakes his head. \"Not carrying that just now. Check back — it comes and goes.\"");
  }
  const walkedIn = !z.outOfWorld(session);
  throughTheDoor(z, session); // the hatch is inside — the door comes first
  z.enterStep(session, "trading"); // safe at the counter until you step away
  if (walkedIn) z.send(session, "You push in out of the cold and step up to the keeper's hatch.");
  z.send(session, startBuy(z, session, stock, n) + " ('offer nothing' walks away.)");
  z.sendCtx(session);
}

// Lay one thing on the counter — from the pack, the lockbox, or the vault
// (from: '' | 'lockbox' | 'vault'; nothing moves until he's square). All the
// keeper's judgement lives here; returns the line to show, however the offer
// arrived (typed or modal). He TAKES gate-sealed goods — and cracks the seal
// without ceremony when the trade closes (the mint is voided, honestly).
// HOW MANY GO ACROSS THE COUNTER IN ONE GESTURE (rome, 2026-08-02: "offer rat
// tails should offer up 10 at a time (to equal 1) if you have at least 10").
//
// Anything worth less than a whole unit of tender is handed over in a FISTFUL,
// not one at a time. A rat tail is 0.1, so ten of them are 1 — and paying for a
// 6-barter knife a tail at a time is sixty commands, which is not a trade, it is
// data entry. Derived from the price rather than listed, so the rule holds for
// whatever cheap thing gets written next; the rat tail is the only sub-unit good
// in the game today.
export function bundleSize(t: { barter?: number } | undefined): number {
  const b = t?.barter ?? 0;
  if (b <= 0 || b >= 1) return 1;
  return Math.max(1, Math.round(1 / b));
}

/** The real copies to lay down out of a keeping, never one already on the counter: a
 *  stack gives a fistful of its rows, anything else is itself. */
async function copiesOf(z: ZoneDO, session: Session, from: Place, pool: CarriedItem[]): Promise<CarriedItem[]> {
  const laid = session.buying?.escrow.map((e) => e.row) ?? [], out: CarriedItem[] = [];
  for (const c of pool) {
    if (many(c) > 1) out.push(...await stackRows(z, session.pubkey, from, c, bundleSize(z.world!.itemTemplates.get(c.itemId)), laid));
    else if (!laid.includes(c.rowId)) out.push(c);
  }
  return out;
}

// Lay a fistful on the counter. Stops early the moment the counter goes square —
// you never overpay because your hand was full — and reports once, with the
// running tally from the last one across, rather than ten near-identical lines.
export async function offerFistful(
  z: ZoneDO, session: Session, picks: CarriedItem[], from: Place,
): Promise<string> {
  const world = z.world!;
  const t = world.itemTemplates.get(picks[0].itemId);
  const want = Math.min(bundleSize(t), picks.length);
  let line = "";
  let laid = 0;
  for (let i = 0; i < want; i++) {
    if (i > 0 && !session.buying) break; // the trade closed on the last one
    line = await offerCore(z, session, picks[i], from);
    laid++;
    if (line.startsWith("The keeper waves") || line.startsWith("You'd have to")) break; // refused; don't shovel
  }
  if (laid <= 1) return line;
  return `You count out ${laid} onto the counter, a fistful of ${t?.name ?? "them"}. ${line}`;
}

// ONE ROW, ONE THING (2026-12-08): goods at the hatch go by kind and by what a copy
// fetches, and gear by everything else about it too, so the copy pressed is the copy sold.
const goodsKey = (z: ZoneDO, c: CarriedItem, w: number): string => `${c.itemId}|${w}${z.isGear(c.itemId) ? "|" + inspect.keyOf(z, "pack", c) : ""}`;
/** What tells this copy from its twin on that row; nothing for a plain sound one. */
function goodsTag(z: ZoneDO, session: Session, c: CarriedItem): string {
  if (!z.isGear(c.itemId)) return "";
  const tags = inspect.tagsOf(z, c.itemId, c);
  if (isLantern(c.itemId)) tags.push(light.wellCount(session.items.includes(c) ? light.wellOf(session, c) : c.fuel ?? 0, c.itemId));
  return tags.join(", ") === "sound" ? "" : tags.join(", ");
}

// WHAT ONE COPY FETCHES (rome, 2026-10-23: worn gear should be worth less than
// sound). Gear pays its barter scaled by its condition, and gear at the edge of
// failing (GEAR_FAILING_AT) fetches nothing. The chalked want doubles whatever
// is left. Everything that is not gear pays its barter flat.
/** `shop`: the region's keeper whose glut prices it; none for the usual worth, unglutted. */
export function goodsWorth(z: ZoneDO, c: CarriedItem, shop?: string): number {
  const t = z.world!.itemTemplates.get(c.itemId);
  const base = t?.barter ?? 0;
  if (base <= 0) return 0;
  let worth = base;
  if (z.isGear(c.itemId)) {
    if (c.condition <= GEAR_FAILING_AT) return 0;
    worth = base * Math.min(100, c.condition) / 100;
  }
  return roundTender(worth * (shop !== undefined ? glutMult(z, shop, c.itemId) : 1) * events.wantMult(z, c.itemId));
}

// THE MARKET ANSWERS (2026-10-25): what the keeper's stack of a kind does to
// his price for it. 1 until he holds more than GLUT_FREE, then in proportion,
// floored. Cigarettes are tender, not goods, and never glut.
export function glutMult(z: ZoneDO, shop: string, itemId: string): number {
  if (CIGARETTES.has(itemId)) return 1;
  const stack = z.glut.get(shopKey(shop, itemId)) ?? 0;
  return stack <= GLUT_FREE ? 1 : Math.max(GLUT_FLOOR, GLUT_FREE / stack);
}
// He moves some of every stack on, a twelfth and at least one, each GLUT_EASE_MS.
// Stepped, not continuous, so a price on the counter does not change under a
// hand that is reaching for it.
export function tickGlut(z: ZoneDO, now: number): void {
  if (!z.nextGlutAt) { z.nextGlutAt = now + GLUT_EASE_MS; return; }
  while (now >= z.nextGlutAt) {
    z.nextGlutAt += GLUT_EASE_MS;
    for (const [key, n] of z.glut) {
      const left = n - Math.max(1, Math.round(n * GLUT_EASE_SHARE));
      if (left > 0) z.glut.set(key, left); else z.glut.delete(key);
    }
  }
}
// One to four pips for a worth nobody has learned yet.
export function worthMark(worth: number): number {
  return 1 + WORTH_MARK_AT.filter((at) => worth >= at).length;
}
export function worthPips(mark: number): string {
  return "\u25cf".repeat(mark) + "\u25cb".repeat(4 - mark);
}
// The kinds this wanderer knows the price of: sold KEEPER_LEARN_SALES or more.
export async function keeperKnows(z: ZoneDO, pubkey: string): Promise<Set<string>> {
  const res = await z.env.DB.prepare("SELECT item_id FROM keeper_known WHERE pubkey = ? AND sold >= ?")
    .bind(pubkey, KEEPER_LEARN_SALES).all<{ item_id: string }>();
  return new Set((res.results ?? []).map((r) => r.item_id));
}

export async function offerCore(z: ZoneDO, session: Session, carried: CarriedItem, from: Place): Promise<string> {
  const world = z.world!;
  const trade = session.buying;
  if (!trade || trade.settling || trade.escrow.some(e => e.row === carried.rowId)) {
    return "That's already on the counter.";
  }
  const t = world.itemTemplates.get(carried.itemId)!;
  if ((t.barter ?? 0) <= 0) return `The keeper waves ${t.name} away. No use to him.`;
  // You can't sell what you're standing in. Both the modal and the typed offer
  // land here, so this one guard covers both — and the goods tally hides worn
  // pieces besides, so the modal never offers the button in the first place.
  // Same law as benchDrop ("that isn't loose in your pack"): take it off, then
  // deal. Stash and salvage silently unequip, but those keep the piece or its
  // metal — this hands it across a counter and it is GONE.
  if (carried.equipped) return `You'd have to take ${t.name} off first. The keeper deals in goods, not the clothes on your back.`;
  // The chalked want (events): the thing on the hatch counts double while
  // the chalk lasts — and his manner gives it away before any tally could.
  const wanted = events.wantMult(z, carried.itemId);
  const shop = shopOf(z, session.roomId);
  const worth = goodsWorth(z, carried, shop);
  if (worth <= 0) return `The keeper turns ${t.name} over and hands it back. It's past mending, and no use to him.`;
  trade.escrow.push({ row: carried.rowId, from });
  trade.paid = roundTender(trade.paid + worth);
  // His manner is the only appraisal anyone gets.
  let line: string;
  const glut = glutMult(z, shop, carried.itemId);
  if (wanted > 1) {
    line = `The keeper's hand closes over ${t.name} almost before you set it down — the very thing the chalk asks for.`;
  } else if (glut <= GLUT_FLOOR) {
    // HE SAYS SO (rome: the wariness and the market are said, never a rule on
    // screen). The only place the glut is ever told is across his counter.
    line = `The keeper looks at ${t.name}, and back over his shoulder at the stack of them already there. "I've more of these than I can move." He takes it for next to nothing.`;
  } else if (glut < 1) {
    line = `The keeper takes ${t.name}, but not like a man who needed one. There are others like it behind him.`;
  } else if (worth >= RICH_TENDER) {
    line = `The keeper goes very still. Then ${t.name} is gone beneath the counter, and his manner warms considerably.`;
  } else if (worth >= 5) {
    line = `The keeper's eyebrows climb. He makes ${t.name} disappear.`;
  } else if (worth >= 2) {
    line = `The keeper weighs ${t.name} in his palm and nods.`;
  } else {
    line = `The keeper turns ${t.name} over and grunts.`;
  }
  const cost = cartCost(trade);
  if (trade.paid < cost) return `${line} (${trade.paid} of ${cost}.)`;
  // Square. Re-tally the counter honestly (something offered may have been
  // dropped or moved since), then the goods change hands for good.
  //
  // ONE SETTLEMENT AT A TIME (2026-08-20). Two rapid offer frames — a modal
  // click and a typed offer, or a double-click — could both land past the
  // square check while the first settlement was mid-flight across its D1
  // awaits, and the second used to re-tally and settle again, minting the
  // bought goods twice off one counter. The flag is claimed BEFORE the first
  // await of the settle; the re-tally releases it again if the counter turns
  // out short, so a later offer can still square it properly.
  trade.settling = true;
  try {
    return await settleCounter(z, session, trade, line, cost);
  } catch (error) {
    // Leave a failed offer retryable. No item on the counter has been
    // removed locally until the database accepts the entire exchange.
    if (session.buying === trade) {
      trade.escrow = trade.escrow.filter(e => e.row !== carried.rowId);
      trade.paid = roundTender(trade.paid - worth);
    }
    throw error;
  } finally {
    trade.settling = false;
  }
}

async function settleCounter(z: ZoneDO, session: Session, trade: NonNullable<Session["buying"]>, line: string, cost: number): Promise<string> {
  const world = z.world!;
  // the very rows on the counter, wherever each still lies
  const boxed = trade.escrow.filter((e) => e.from);
  const readVault = async () => (await loadHeld(z, session.pubkey, ["vault"]))[0];
  const [onIt, vaultHeld] = await Promise.all([
    heldRows(z, session.pubkey, [...new Set(boxed.map((e) => e.from))], boxed.map((e) => e.row)),
    trade.wants.some((w) => !z.packRoom(session, w.itemId)) ? readVault() : undefined, // likely wanted for the overflow below
  ]);
  const onCounter: { entry: { row: string; from: string }; item: CarriedItem }[] = [];
  for (const e of trade.escrow) {
    const box = e.from ? onIt.get(e.row) : undefined;
    const item = e.from ? (box?.from === e.from ? box.item : undefined) : session.items.find((c) => c.rowId === e.row);
    // a piece put on since it was laid down is on your back, not the counter (B30)
    if (item && !item.equipped) onCounter.push({ entry: e, item });
  }
  trade.escrow = onCounter.map((o) => o.entry);
  const shop = shopOf(z, session.roomId);
  trade.paid = roundTender(onCounter.reduce((sum, o) => sum + goodsWorth(z, o.item, shop), 0));
  if (trade.paid < cost) {
    return `${line} The keeper re-counts and shakes his head — the counter's short. (${trade.paid} of ${cost}.)`;
  }
  // THE SHELF IS COUNTED AGAIN AT THE SQUARE (2026-12-06 review). A material is
  // held back only for your own cart, so two wanderers could each put the last
  // bar in theirs and both be sold it. Now what is not on the shelf any more
  // comes out of the cart before a single thing of yours is taken.
  const gone: string[] = [];
  for (const itemId of new Set(trade.wants.map((w) => w.itemId))) {
    const left = matLeft(z, shop, itemId);
    if (left === null) continue;
    const mine = trade.wants.filter((w) => w.itemId === itemId);
    if (mine.length <= left) continue;
    let drop = mine.length - left;
    for (let i = trade.wants.length - 1; i >= 0 && drop > 0; i--) if (trade.wants[i].itemId === itemId) { trade.wants.splice(i, 1); drop--; }
    gone.push(world.itemTemplates.get(itemId)?.name.replace(/^(a|an|some)\s+/i, "") ?? itemId);
  }
  if (gone.length) {
    const now = cartCost(trade);
    return `${line} The keeper turns to the shelf and stops. "Somebody's had the ${gone.join(" and the ")} off me since. That's gone." ${trade.wants.length ? `The rest comes to ${now} in trade. (${trade.paid} on the counter.)` : "There's nothing left on the counter for you, and he pushes your goods back."}`;
  }
  const payment = onCounter.map(({ item, entry }) => ({ item, from: entry.from }));
  const spent = new Set(payment.map(p => p.item.rowId));
  const pack = { ...session, items: session.items.filter(c => !spent.has(c.rowId)) };
  const soldKinds = new Map<string, number>();
  for (const { item } of payment) soldKinds.set(item.itemId, (soldKinds.get(item.itemId) ?? 0) + 1);
  const cracked = payment.some(p => p.item.serial !== null);
  const deliveries: Delivery[] = [];
  const spills: { id: string; jid?: string }[] = [];
  const slid: (string | (() => string))[] = [];
  const lastOnes: string[] = [];
  let vaultRows: CarriedItem[] | undefined;
  for (const w of trade.wants) {
    const bought = world.itemTemplates.get(w.itemId)!;
    // A WORD OF THE BOXES is not goods — the keeper sells what he's heard.
    // He names the room where a roaming strongbox sits RIGHT NOW (a locked one
    // when any is; a sprung one is still a mark worth walking toward — iron
    // rests, and the box refills where it hides). Spoken, not slid: nothing
    // enters the pack, so a full pack never spills a rumor on the floor.
    // THE SOUP IS EATEN WHERE IT IS BOUGHT: ladled out, drunk at the hatch, and
    // the warmth goes with you instead of a bowl into the pack.
    if (bought.id === SOUP_ITEM) {
      slid.push("a bowl of soup, eaten at the counter");
      continue;
    }
    if (bought.id === BOX_WORD) {
      slid.push("a word of the boxes — spoken, not sold twice");
      continue;
    }
    const jid = bought.id === JOURNAL_ITEM ? "jrn-" + uuid() : undefined;
    const condition = rollShopCondition(bought.slot);
    const got: CarriedItem = {
      rowId: uuid(), itemId: bought.id, serial: null, equipped: false, condition,
      journalId: jid, acquiredAt: nowSec(),
    };
    if (!z.packRoom(pack, bought.id)) {
      if (!jid) {
        // A vault payment frees its slots before the purchased goods arrive.
        vaultRows ??= (vaultHeld ?? await readVault())
          .filter(c => !spent.has(c.rowId)); // a stack is slot-free in the vault, spent or not
        if (z.hasRoom(vaultRows, bought.id, VAULT_CAP, "vault")) {
          got.condition = rollShopCondition(bought.slot);
          deliveries.push({ item: got, to: "vault" });
          vaultRows.push(got);
          slid.push(`${z.gearName(bought.id)}${z.itemStat(bought)} [${bought.rarity}] (pack full — into your vault)`);
          continue;
        }
      }
      spills.push({ id: bought.id, jid });
      slid.push(`${z.gearName(bought.id)}${z.itemStat(bought)} [${bought.rarity}] (pack and vault full — left on the stones outside the door, unsealed)`);
      continue;
    }
    if (isLantern(got.itemId)) got.fuel = lumpMs(got.itemId);
    pack.items.push(got);
    deliveries.push({ item: got, to: "" });
    const name = `${z.gearName(bought.id)}${z.itemStat(bought)} [${bought.rarity}]`;
    slid.push(() => got.serial === null ? name : `${name} (sealed #${got.serial})`);
  }

  await settleItems(z, session.pubkey, payment, soldKinds, deliveries, () => {
    session.items = pack.items;
    session.buying = undefined;
    for (const [itemId, n] of soldKinds) if (!CIGARETTES.has(itemId)) z.glut.set(shopKey(shop, itemId), (z.glut.get(shopKey(shop, itemId)) ?? 0) + n);
    for (const [itemId, n] of soldKinds) supply.takeIn(z, shop, itemId, n); // and what it is made of goes on his shelf (5.2)
    for (const w of trade.wants) {
      if (inStock(z, shop, w.itemId) && !fenceStaple(z, w.itemId) && !FENCE_MATS[w.itemId] && chance(FENCE_LAST_ONE_ODDS)) {
        z.fenceOut.set(shopKey(shop, w.itemId), Date.now() + randInt(FENCE_OUT_MIN_MS, FENCE_OUT_MAX_MS)); // off THIS region's shelf (5.1)
        const t = world.itemTemplates.get(w.itemId);
        if (t) lastOnes.push(t.name);
      }
      takeMat(z, shop, w.itemId);
      if (matLeft(z, shop, w.itemId) === 0) {
        const mt = world.itemTemplates.get(w.itemId);
        if (mt && !lastOnes.includes(mt.name)) lastOnes.push(mt.name);
      }
      if (w.itemId === SOUP_ITEM) {
        session.warmUntil = Date.now() + SOUP_WARM_MS;
        z.send(session, "The keeper ladles a bowl out of the pot at the back and pushes it through the hatch. You drink it standing there, and the heat of it goes all the way down and stays.");
      } else if (w.itemId === BOX_WORD) {
        z.send(session, jobs.boxWord(z), "study");
      }
    }
  }, spills.length ? { room: session.roomId, items: spills } : undefined);
  const change = trade.paid > cost ? " He gives no change." : "";
  const seals = cracked ? " He cracks the gate's seals without ceremony." : "";
  const goods = receiptGoods(slid.map(part => typeof part === "string" ? part : part()));
  // No per-purchase broadcast: an active shopper was flooding the whole gatehouse
  // with "X trades at the keeper's hatch." on every settle (rome, 2026-07-18).
  // Trading is a quiet act now, like sorting the bench — presence is the room's
  // own "X is here," and the one-time step-up line when they first walk in.
  const bare = lastOnes.length
    ? ` You took the last ${lastOnes.map((n) => n.replace(/^(a|an|some|the)\s+/i, "")).join(" and the last ")} he had; that shelf behind him stands bare.`
    : "";
  return `${line}${seals}\n${goods}${change} The keeper's wares carry the gate's mark already — sealed, and yours.${bare}`;
}

// ONE LINE PER KIND, WITH A COUNT (rome, 2026-10-22: a big order read out
// every bundle of wood one at a time, the length of the window).
export function receiptGoods(slid: string[]): string {
  const counts = new Map<string, number>();
  for (const l of slid) counts.set(l, (counts.get(l) ?? 0) + 1);
  const rows = [...counts].map(([l, n]) => n > 1 ? `${n} \u00d7 ${l}` : l);
  return rows.length === 1 && slid.length === 1
    ? `The keeper slides ${slid[0]} across the counter.`
    : `The keeper slides it all across the counter:\n  ${rows.join("\n  ")}`;
}

export async function cmdOffer(z: ZoneDO, session: Session, arg: string): Promise<void> {
  const world = z.world!;
  // THE TOLL STONES (2026-09-01). Pay the toll and the road forgets you — the
  // clerk's mark lets go in the field, the one place it otherwise never does
  // (rest at a gate was the only scrub). A token is spent ONLY when it buys
  // the forgetting; an unmarked wanderer keeps theirs, and nothing else the
  // stone is offered is ever taken.
  if (TOLL_STONES.has(session.roomId)) {
    if (!arg) {
      return z.send(session, session.markedUntil
        ? "The toll stone keeps its own account. Offer a toll-token, and the road forgets you here — the mark the clerk put on you lets go."
        : "The toll stone keeps its own account. Offer a toll-token, and the road forgets you here.");
    }
    if (!(/^toll/.test(arg) || nameMatches("a toll token", arg))) {
      return z.send(session, "The toll stone takes only the toll.");
    }
    const token = session.items.find((c) => c.itemId === "toll-token");
    if (!token) return z.send(session, "You carry no toll-token.");
    if (!session.markedUntil) {
      return z.send(session, "You are not marked. The road has no quarrel with you — keep your token.");
    }
    session.items.splice(session.items.indexOf(token), 1);
    await removeItemRow(z.env.DB, token.rowId);
    session.markedUntil = undefined;
    z.send(session, "You set the token down in the stone's hollow. The road takes it — and with it, its eye on you. You are unremarked again.", "gain");
    z.roomFeed(session.roomId, `${session.name} pays the toll, and the road lets them go.`, session.pubkey, false);
    z.sendCtx(session);
    return;
  }
  // THE SHRINE KEEPS THE COLD (2026-09-01). In an altar room, `offer` is the
  // shrine's verb — the keeper's trade never was, there is no hatch here. The
  // altar wants one thing: the deep heart, still cold — and what it gives is
  // time. The stone keeps the heart cold for you, one promise per wanderer, at
  // any of the shrine's stones, until you come for it (`take heart`). A spoiled
  // heart is refused untouched — the stone does not keep what is already gone —
  // and anything else is refused untouched too. Nothing is ever taken that was
  // not given for exactly this.
  if (ALTAR_ROOMS.has(session.roomId)) {
    if (!arg) {
      return z.send(session, z.altarHearts.has(session.pubkey)
        ? "The shrine already keeps a heart for you — one promise per wanderer. Take it from the stone before you lay down another."
        : "Offer what? The shrine keeps one promise per wanderer: a still-cold heart, kept until you come for it.");
    }
    const hearts = session.items.filter((c) => c.itemId === DEEP_HEART);
    const heartName = world.itemTemplates.get(DEEP_HEART)?.name ?? "";
    const asksHeart = /^heart/.test(arg) || nameMatches(heartName, arg);
    if (asksHeart && !hearts.length) return z.send(session, "You carry no heart of the deep.");
    const heart = asksHeart
      ? hearts.reduce((best, c) => ((c.acquiredAt ?? -Infinity) > (best.acquiredAt ?? -Infinity) ? c : best), hearts[0])
      : undefined;
    if (!heart) {
      const named = session.items.find((c) => nameMatches(world.itemTemplates.get(c.itemId)?.name ?? "", arg));
      if (!named) return z.send(session, "You are not carrying that.");
      return z.send(session, `You hold ${world.itemTemplates.get(named.itemId)?.name ?? "it"} out over the stone. The altar does not want it. It is waiting for a still-cold heart.`);
    }
    const cut = heart.acquiredAt;
    const fresh = cut !== undefined && Math.floor(Date.now() / 1000) - cut < HEART_FRESH_SEC;
    if (!fresh) {
      return z.send(session, "You hold the heart out over the stone. The altar does not want it — the cold has gone out of it, and the stone does not keep what is already gone.");
    }
    if (z.altarHearts.has(session.pubkey)) {
      return z.send(session, "The shrine already keeps a heart for you — one promise per wanderer. Take it from the stone before you lay down another.");
    }
    // The offering leaves the hand synchronously, before the D1 await — the
    // cook/cure guard: a racing second frame finds no heart and can never
    // spend the same one twice.
    session.items.splice(session.items.indexOf(heart), 1);
    await removeItemRow(z.env.DB, heart.rowId);
    z.altarHearts.add(session.pubkey);
    z.send(session, "You lay the heart on the stone. The stone goes cold under it — colder than the air — and the shrine keeps its promise: the heart will keep until you come for it.", "lore");
    z.roomFeed(session.roomId, `${session.name} lays a heart on the altar, and the stone keeps it.`, session.pubkey, false);
    z.roomSound(session.roomId, "A faint chime sounds {dir}.");
    z.creatureNoise(session.roomId);
    z.sendCtx(session); // replace offer heart with take heart immediately
    return;
  }
  const bar = fenceGuard(z, session);
  if (bar) return z.send(session, bar);
  const trade = session.buying;
  if (!trade) {
    return z.send(session, "You're not mid-trade. The keeper buys nothing outright — 'buy <thing>' first, then offer your goods against it.");
  }
  if (arg === "nothing" || arg === "stop" || arg === "cancel" || arg === "no") {
    session.buying = undefined;
    z.sendCtx(session);
    return z.send(session, "You wave the trade off. The keeper sweeps your goods back across the counter without a word.");
  }
  if (!arg) {
    // The window's goods column, as text (modal changes mirror text): what you
    // could lay down, each with its rough mark, or its price once you know it.
    const known = await keeperKnows(z, session.pubkey);
    const shop = shopOf(z, session.roomId);
    const lines = [`You've laid ${trade.paid} of ${cartCost(trade)} on the counter so far. What you could offer:`];
    const laidRows = trade.escrow.map((e) => e.row);
    const [lockbox, vault] = await loadHeld(z, session.pubkey, ["lockbox", "vault"], { laid: laidRows });
    const places: Array<[string, CarriedItem[]]> = [["pack", session.items.filter((c) => !laidRows.includes(c.rowId))], ["lockbox", lockbox], ["vault", vault]];
    for (const [place, pool] of places) {
      const rows = new Map<string, { name: string; tag: string; n: number; w: number; id: string; usual: number }>();
      for (const c of pool) {
        const t = z.world!.itemTemplates.get(c.itemId);
        if (!t || (t.barter ?? 0) <= 0 || c.equipped || unlaid(c) < 1) continue;
        const w = goodsWorth(z, c, shop);
        const key = goodsKey(z, c, w);
        const r = rows.get(key) ?? { name: z.isGear(t.id) ? z.displayName(c) : t.name, tag: goodsTag(z, session, c), n: 0, w, id: t.id, usual: goodsWorth(z, c) };
        r.n += unlaid(c); rows.set(key, r);
      }
      if (!rows.size) continue;
      lines.push(`  ${place}:`);
      for (const r of rows.values()) {
        // A known price under his stack reads with what it usually fetches
        // beside it (rome, 2026-10-25): the number you learned is still true,
        // he is just paying less for it today.
        const worth = r.w <= 0 ? "no use to him"
          : known.has(r.id) ? (r.usual > r.w ? `${r.w} (usually ${r.usual})` : String(r.w))
          : worthPips(worthMark(r.w));
        lines.push(`    ${r.name}${r.n > 1 ? ` (x${r.n})` : ""}${r.tag ? ` [${r.tag}]` : ""} \u2014 ${worth}`);
      }
    }
    if (lines.length === 1) lines.push("  nothing he'd take.");
    return z.send(session, lines.join("\n"));
  }
  // THE COPY MEANT (2026-12-08). It took the first that matched, so of two swords that
  // fetch the same the better one could go across. Copies that differ are asked about,
  // loose ones before what you have on. A stack still goes by the fistful.
  // a stack in a keeping is on the counter only when every piece of it is (inspect counts them)
  const laid = (c: CarriedItem) => c.n ? unlaid(c) < 1 : trade.escrow.some((e) => e.row === c.rowId);
  const hit = await inspect.choose(z, session, arg, "offer", ["pack", "lockbox", "vault", "equipped"],
    { prefer: (c) => c.kind === "owned" && c.place !== "equipped" && !laid(c.item) && (world.itemTemplates.get(c.item.itemId)?.barter ?? 0) > 0 });
  if (!hit) return;
  if (hit === "none" || hit.kind !== "owned") return z.send(session, "You carry nothing like that.");
  const from = hit.place === "lockbox" || hit.place === "vault" ? hit.place : "";
  const pool = from ? (await loadHeld(z, session.pubkey, [from]))[0] : session.items;
  const key = inspect.keyOf(z, "pack", hit.item);
  const batch = await copiesOf(z, session, from, pool.filter((c) => !!c.equipped === !!hit.item.equipped && inspect.keyOf(z, "pack", c) === key));
  if (session.buying !== trade) return; // the trade closed while the box was opened
  if (!batch.length) return z.send(session, "That's already on the counter.");
  z.send(session, await offerFistful(z, session, batch, from));
  z.sendCtx(session);
}

// ---- the keeper's hatch as a modal: step out of the world and trade ----
// Same shape as the bench: opening it makes you `away` (untouchable, out of
// sight), and while it's open the gatehouse quiet closes your wounds too.

export async function handleTrade(z: ZoneDO, session: Session, frame: any): Promise<void> {
  const world = z.world!;
  const action = frame?.action;
  if (action === "open") {
    const lateral = z.outOfWorld(session); // the hatch is a fixture of the gatehouse
    if (session.away && !lateral) return; // one step-out at a time (mid-dungeon crouch)
    const bar = fenceGuard(z, session);
    if (bar) return z.send(session, bar);
    const shut = worksBar(z, session);
    if (shut) return z.send(session, shut, "evt");
    if (!world.fenceStock.length) return z.send(session, "The hatch is shuttered, and stays that way.");
    // The front door rule: from the gate room this walks you INSIDE first (a
    // real, announced entry), then steps to the hatch — the modal never again
    // conjures a private step-out at the arch. From inside it's just a lateral.
    throughTheDoor(z, session);
    z.enterStep(session, "trading");
    return sendTrade(z, session);
  }
  if (!session.trading) return;
  if (action === "close") return leaveTrade(z, session);
  let note: string | undefined;
  const shop = shopOf(z, session.roomId); // this region's keeper (5.1)
  if (action === "buy") {
    if (typeof frame.row === "string" && !inStock(z, shop, frame.row)) {
      return sendTrade(z, session, "The keeper shakes his head — he isn't carrying that just now. It comes and goes; check back.");
    }
    const stock = world.fenceStock.find((s) => s.itemId === frame.row);
    note = stock ? startBuy(z, session, stock, Number(frame.n) || 1) : undefined;
  } else if (action === "offer") {
    if (!session.buying) {
      note = "Pick your want from the stock first.";
    } else {
      // The modal deals from any tab: pack, lockbox, or vault. Prefer an
      // unsealed copy — no point cracking a seal the trade doesn't need.
      const src: Place = frame.src === "lockbox" || frame.src === "vault" ? frame.src : "";
      const row = typeof frame.row === "string" ? frame.row : "", laid = session.buying.escrow.map((e) => e.row);
      const pool = src === "" ? session.items // out of a keeping only the kind pressed is asked for
        : await handful(z, session.pubkey, src, row, bundleSize(world.itemTemplates.get(row)), z.isGear(row) ? [] : laid);
      // The row names a worth as well as a kind (a worn copy and a sound one
      // are separate rows), so the button offers a copy of the row it is on.
      const rowWorth = typeof frame.w === "number" ? frame.w : undefined;
      // ...and for gear the very copy, or one nothing tells from it.
      const copy = typeof frame.copy === "string" ? pool.find((c) => c.rowId === frame.copy) : undefined; // gear: never in a stack
      const key = copy && inspect.keyOf(z, "pack", copy);
      const candidates = typeof frame.copy === "string" && !copy ? [] : pool.filter(
        (c) => c.itemId === row && !laid.includes(c.rowId) && (!key || inspect.keyOf(z, "pack", c) === key)
          && (rowWorth === undefined || goodsWorth(z, c, shop) === rowWorth),
      );
      // Same preference as the typed path: the spare before the worn one.
      const looseC = candidates.filter((c) => !c.equipped);
      const pickC = looseC.length ? looseC : candidates;
      // Same fistful law as the typed path — the button should not need ten
      // clicks to spend a pocket of rat tails.
      const ordered = [...pickC.filter((c) => c.serial === null), ...pickC.filter((c) => c.serial !== null)];
      note = ordered.length && !key && z.isGear(ordered[0].itemId) && !inspect.alike(z, ordered) ? "Those are not all alike. Say which. (refresh the page to see each one, or 'offer' it by name)"
        : ordered.length ? await offerFistful(z, session, ordered, src) : "You've nothing more like that to offer.";
    }
  } else if (action === "unbuy") {
    // Take one thing back off the cart (by its position). If that empties the
    // cart, it's the same as waving the whole trade off.
    const cart = session.buying;
    const idx = Number(frame.row);
    if (cart && Number.isInteger(idx) && idx >= 0 && idx < cart.wants.length) {
      const [dropped] = cart.wants.splice(idx, 1);
      const dt = world.itemTemplates.get(dropped.itemId);
      if (!cart.wants.length) {
        session.buying = undefined;
        note = "You clear the counter. The keeper sweeps your goods back without a word.";
      } else {
        note = `You take ${dt?.name ?? "it"} back off the counter. (${cartCost(cart)} in trade now.)`;
      }
    }
  } else if (action === "cancel") {
    if (session.buying) {
      session.buying = undefined;
      note = "You wave the trade off. The keeper sweeps your goods back across the counter.";
    }
  } else return;
  return sendTrade(z, session, note);
}

export async function leaveTrade(z: ZoneDO, session: Session): Promise<void> {
  session.trading = false;
  session.buying = undefined; // an unfinished trade sweeps back with you
  try { session.ws.send(JSON.stringify({ v: 0, t: "trade", open: false })); } catch {}
  // The hatch IS the gatehouse wall — step back from it and you're still inside.
  // Don't re-narrate the room you never left; a quiet line, same as the bench.
  if (z.world!.entryRooms.has(session.roomId)) {
    session.stepText = true;
    z.send(session, "You step back from the keeper's hatch.");
    await z.sendGateCtx(session); // a trade may have spent tender — refresh the chips
    return;
  }
  session.away = false;
  z.roomFeed(session.roomId, `${session.name} steps back from the hatch.`, session.pubkey, false);
  z.send(session, z.enterDescribe(session));
  z.sendCtx(session);
  z.refreshRoomCtx(session.roomId);
}

// THE KEEPER'S COUNTER SHELVES LIKE EVERYTHING ELSE (rome, 2026-10-20). It had
// its own four shelves - steel, kit, physic, sundries - and nothing else in the
// game sorts that way. Now it is the vault's five, read by the same test the
// vault window and the typed vault list use: gear, supplies, keys, food,
// trophies, in that order. The window and the typed 'barter' both read this.
export const SHELVES: [string, string][] = [["gear", "GEAR"], ["supplies", "SUPPLIES"], ["keys", "KEYS"], ["food", "FOOD"], ["trophies", "TROPHIES"]];
export function shelfOf(z: ZoneDO, itemId: string): string {
  const t = z.world!.itemTemplates.get(itemId);
  if (z.isKey(itemId)) return "keys";
  if (z.isTrophy(itemId)) return "trophies";
  if (z.isGear(itemId)) return "gear";
  if (t?.edible) return "food";
  return "supplies";
}
export async function sendTrade(z: ZoneDO, session: Session, note?: string): Promise<void> {
  const world = z.world!;
  const shop = shopOf(z, session.roomId); // this region's keeper (5.1)
  const kindOf = (t: { id: string }): string => shelfOf(z, t.id);
  const stock = [...world.fenceStock]
    .filter((s) => inStock(z, shop, s.itemId)) // bare shelves don't show a buy button
    .sort((a, b) => a.cost - b.cost)
    .map((s) => {
      const t = world.itemTemplates.get(s.itemId);
      return t ? {
        id: s.itemId, name: t.name, rarity: t.rarity, slot: t.slot, cost: s.cost, kind: kindOf(t),
        description: t.description ?? "",
        stat: z.itemStat(t).replace(/^ \(|\)$/g, "") + (matLeft(z, shop, s.itemId) !== null ? `${z.itemStat(t) ? " · " : ""}${matLeft(z, shop, s.itemId)} on the shelf` : ""),
      } : null;
    })
    .filter((s) => s !== null);
  // WHAT HE ISN'T CARRYING (rome, 2026-08-07). A third of the rotating catalog
  // is off the shelf at any moment, and dropping it silently meant an absent
  // thing and a thing that never existed looked identical — the shop read
  // smaller than it is and nothing told you to come back. Named and dimmed, with
  // no price and no button: it's a shelf you can't buy from, not a bare shelf.
  const gone = [...world.fenceStock]
    .filter((s) => !inStock(z, shop, s.itemId))
    .sort((a, b) => a.cost - b.cost)
    .map((s) => {
      const t = world.itemTemplates.get(s.itemId);
      return t ? { id: s.itemId, name: t.name, rarity: t.rarity, slot: t.slot, kind: kindOf(t) } : null;
    })
    .filter((s) => s !== null);
  // Your side of the counter, one tab per keeping: pack, lockbox, vault.
  // What he'd take, collapsed by kind AND by what a copy fetches, so a worn
  // sword and a sound one are two rows. Each row carries a rough mark (one to
  // four pips) until you have sold him enough of that kind to know its price,
  // and then the price itself (rome, 2026-10-23). Sealed goods trade too (he
  // cracks the seal when the deal closes), so the vault's wealth counts.
  const offered = new Set(session.buying?.escrow.map(e => e.row));
  const [known, [lockbox, vault]] = await Promise.all([
    keeperKnows(z, session.pubkey),
    loadHeld(z, session.pubkey, ["lockbox", "vault"], { laid: [...offered] }),
  ]);
  const tally = (pool: CarriedItem[], source: string) => {
    // Anchor each row at its FIRST appearance in the pool (Map insertion order),
    // then count only the copies not yet on the counter. Escrowed copies still
    // register the row's position, so laying one on the counter never reshuffles
    // the list — the row just decrements, and vanishes when its last copy is offered.
    const goods = new Map<string, { id: string; name: string; rarity: string; slot: string; kind: string; description: string; n: number; w: number; mark: number; price?: number; usual?: number; row?: string; tag?: string; look?: { source: string; row: string } }>();
    const copies = new Map<string, CarriedItem[]>();
    for (const c of pool) {
      const t = world.itemTemplates.get(c.itemId);
      if (!t || (t.barter ?? 0) <= 0) continue;
      if (c.equipped) continue; // what you're wearing isn't stock (rome, 2026-07-30) — take it off first, same law as 'drop'
      const w = goodsWorth(z, c, shop);
      const key = goodsKey(z, c, w);
      let g = goods.get(key);
      if (!g) {
        g = { id: t.id, name: t.name, rarity: t.rarity, slot: t.slot, kind: kindOf(t), description: t.description ?? "", n: 0, w, mark: w > 0 ? worthMark(w) : 0 };
        if (known.has(t.id)) {
          g.price = w;
          const usual = goodsWorth(z, c);
          if (usual > w) g.usual = usual; // under his stack: the window shows what it usually fetches too
        }
        // row: the first of them, on the counter or not, so the row keeps its place
        if (z.isGear(t.id)) { g.name = z.displayName(c); g.row = c.rowId; g.tag = goodsTag(z, session, c); }
        goods.set(key, g);
      }
      const free = source === "pack" ? (offered.has(c.rowId) ? 0 : 1) : unlaid(c);
      if (free > 0) {
        g.n += free;
        const group = copies.get(key);
        if (group) group.push(c);
        else copies.set(key, [c]);
      }
    }
    // a row of copies that are all one thing can be read as that thing; a row of
    // unlike copies that only fetch the same shows what they share
    for (const [key, of] of copies) if (inspect.alike(z, of)) goods.get(key)!.look = { source, row: of[0].rowId };
    return [...goods.values()].filter((g) => g.n > 0);
  };
  const goods = {
    pack: tally(session.items, "pack"),
    lockbox: tally(lockbox, "lockbox"),
    vault: tally(vault, "vault"),
  };
  // The cart: every want named, its running total, and what's paid so far.
  // `want` stays the payload key (the client reads it) but now carries a list.
  const buying = session.buying;
  const want = buying ? {
    items: buying.wants.map((w) => ({
      name: world.itemTemplates.get(w.itemId)?.name ?? w.itemId,
      rarity: world.itemTemplates.get(w.itemId)?.rarity ?? "common",
      cost: w.cost,
    })),
    cost: cartCost(buying),
    paid: buying.paid,
  } : null;
  const payload = {
    v: 0, t: "trade", open: true, note: note ?? "",
    stock, gone, goods, want,
  };
  try { session.ws.send(JSON.stringify(payload)); } catch {}
}

// ---- the bench's vice: break gear to scrap (salvage), mend wear (repair) ----

type SalvageOutput = { item: CarriedItem; to: "" | "lockbox" | "vault" };

// D1 batches commit together. Every statement requires the same original
// copy, owner, seal and location. A retry after commit therefore does nothing.
async function exchangeSalvage(db: D1Database, pk: string, source: CarriedItem,
    from: SalvageOutput["to"], outputs: SalvageOutput[]): Promise<boolean> {
  const batch = salvageWrites(db, pk, source, from, outputs), result = await db.batch(batch);
  return result[result.length - 1].results.length === 1;
}
/** The writes for one piece, the last of which says by what it returns whether it was still there. */
function salvageWrites(db: D1Database, pk: string, source: CarriedItem, from: SalvageOutput["to"], outputs: SalvageOutput[]): D1PreparedStatement[] {
  const match = "id = ? AND pubkey = ? AND item_id = ? AND container = ? AND signed_serial IS ?";
  const args = [source.rowId, pk, source.itemId, from, source.serial];
  const exists = "EXISTS (SELECT 1 FROM player_items WHERE " + match + ")";
  const now = Date.now();
  const insert = db.prepare("INSERT INTO player_items (id, pubkey, item_id, acquired_at, condition, rolled_traits, journal_id, fuel, container, container_at) " +
    "SELECT ?, ?, ?, ?, 100, '', '', 0, ?, ? WHERE " + exists);
  const batch = outputs.map(({item, to}) => insert.bind(item.rowId, pk, item.itemId, Math.floor(now / 1000), to, to ? now : null, ...args));
  if (source.serial !== null) batch.push(db.prepare("UPDATE mints SET voided_at = ? WHERE serial = ? AND " + exists)
    .bind(Math.floor(now / 1000), source.serial, ...args));
  batch.push(db.prepare("DELETE FROM player_items WHERE " + match + " RETURNING id").bind(...args));
  return batch;
}

// A BAR GOES BACK TO SCRAP (rome, 2026-12-28): the vice cuts a bar of iron down to the
// same scrap that went into it, so going back and forth gains nobody anything.
const viceGives = (itemId: string, rarity: string): Stuff[] => itemId === IRON_ID ? [{ id: SCRAP_ID, n: SMELT_SCRAP_PER_IRON }] : salvageYield(itemId, rarity);
const spokenFor = (session: Session, c: CarriedItem): boolean => !!session.buying?.escrow.some((e) => e.row === c.rowId);
const BARS_AT_ONCE = 20; // as many as the window moves in a press
/** `salvage iron`, `salvage 3 iron`, `salvage all bars`: how many bars were meant, or null if it was not bars. */
export function barsMeant(arg: string): number | "all" | null {
  const m = /^(?:(\d{1,3}|all|every|the|my|an?|one)(?: of)?(?: the| my)? )?(?:(?:forge )?irons?|(?:forge )?(?:iron )?bars?|bars? of (?:forge )?iron)(?: (\d{1,3}|all))?$/.exec(arg.trim().toLowerCase());
  if (!m) return null;
  const n = m[2] ?? m[1] ?? "1";
  return /^(all|every)$/.test(n) ? "all" : /^\d+$/.test(n) ? Number(n) : 1;
}
/** Bars into the vice: the pack's first, then out of the box and the vault, each one's scrap going back where it
 *  came from. "All" is all you carry: nobody means the whole vault by it. Null: there is no bar to be had. */
async function breakBars(z: ZoneDO, session: Session, want: number | "all"): Promise<Broken | null> {
  if (want === 0) return { line: "None, then." };
  const mine = session.items.filter((c) => c.itemId === IRON_ID && !spokenFor(session, c));
  const n = Math.min(BARS_AT_ONCE, want === "all" ? mine.length : want);
  const bars: { item: CarriedItem; from: "" | "lockbox" | "vault" }[] = mine.slice(0, n).map((item) => ({ item, from: "" }));
  const laid = session.buying?.escrow.map((e) => e.row) ?? [];
  for (const from of ["lockbox", "vault"] as const) if (bars.length < Math.max(1, n))
    bars.push(...(await kindRows(z, session.pubkey, from, IRON_ID, Math.max(1, n) - bars.length, laid)).map((item) => ({ item, from })));
  if (!bars.length) return null;
  if (want === "all" && !mine.length) return { line: "You carry no iron. Say how many ('salvage 3 iron') and it comes out of your lockbox or vault." };
  const short = (want === "all" ? mine.length : want) > bars.length ? bars.length === BARS_AT_ONCE ? " That is as many as go at once." : " That is all the iron you have." : "";
  if (bars.length === 1) {
    const b = bars[0]!, out = await (b.from ? boxedInVice(z, session, b.item, b.from) : inVice(z, session, b.item));
    return out.done ? { ...out, line: out.line + short } : out;
  }
  // All of them in one write. What the pack gives leaves it before anything is waited on, as in inVice.
  const box = bars.some((b) => b.from === "lockbox") ? (await loadHeld(z, session.pubkey, ["lockbox"]))[0] : [];
  const going = bars.filter((b) => !spokenFor(session, b.item) && (b.from || session.items.includes(b.item))), ids = new Set(going.map((b) => b.item.rowId));
  session.items = session.items.filter((c) => !ids.has(c.rowId));
  const pack = { ...session, items: session.items.slice() }, boxNow = box.filter((c) => !ids.has(c.rowId));
  const plan = going.map((b) => ({ ...b, outputs: Array.from({ length: SMELT_SCRAP_PER_IRON }, (): SalvageOutput => {
    const item = { rowId: uuid(), itemId: SCRAP_ID, serial: null, equipped: false, condition: 100 };
    const to = b.from === "" ? z.packRoom(pack, SCRAP_ID) ? "" : "vault" : b.from === "lockbox" && !z.hasRoom(boxNow, SCRAP_ID, LOCKBOX_CAP, "lockbox") ? "vault" : b.from;
    if (to === "") pack.items.push(item); else if (to === "lockbox") boxNow.push(item);
    return { item, to };
  }) }));
  let done = plan;
  if (plan.length) {
    const writes = plan.map((b) => salvageWrites(z.env.DB, session.pubkey, b.item, b.from, b.outputs));
    try {
      const result = await z.env.DB.batch<{ id: string }>(writes.flat());
      let last = -1;
      done = plan.filter((_, i) => result[last += writes[i]!.length]!.results.length === 1);
    } catch (error) { // the answer may be lost and the work done: what is in the ledger now is what happened
      const { results } = await z.env.DB.prepare("SELECT id FROM player_items WHERE pubkey = ? AND id IN (SELECT value FROM json_each(?))")
        .bind(session.pubkey, JSON.stringify(plan.flatMap((b) => [b.item.rowId, b.outputs[0]!.item.rowId]))).all<{ id: string }>();
      const there = new Set(results.map((r) => r.id));
      for (const b of plan) if (!b.from && there.has(b.item.rowId)) session.items.push(b.item);
      done = plan.filter((b) => there.has(b.outputs[0]!.item.rowId));
      if (!done.length) throw error;
    }
  }
  if (!done.length) return { line: "The iron has already gone." };
  for (const b of done) for (const o of b.outputs) if (!o.to) session.items.push(o.item);
  const cut = done.length, kept = done.filter((b) => b.from).length, boxes = new Set(done.map((b) => b.from).filter(Boolean)), shelved = done.some((b) => b.outputs.some((o) => o.to !== b.from));
  const from = [...boxes].map((b) => `the ${b}`).join(" and ");
  return { done: true, line: `You clamp the bars in the vice one after another and cut them down cold: ${cut} bar${cut === 1 ? "" : "s"}, ${priceWords([{ id: SCRAP_ID, n: cut * SMELT_SCRAP_PER_IRON }])}.`
    + (kept ? ` ${kept === cut ? "They" : kept} came out of ${from}, and the scrap goes back there.` : "")
    + (shelved ? " What there was no room for goes on the vault shelf." : "") + short };
}

// Break a piece of gear down in the bench vice. Shared by the typed command
// and the bench modal; returns the line to show either way.
interface Broken { line: string; done?: boolean; shelved?: boolean }
export const salvageCore = async (z: ZoneDO, session: Session, carried: CarriedItem): Promise<string> => (await inVice(z, session, carried)).line;
async function inVice(z: ZoneDO, session: Session, carried: CarriedItem): Promise<Broken> {
  const tmpl = z.world!.itemTemplates.get(carried.itemId)!;
  if (spokenFor(session, carried)) return { line: `${cap(tmpl.name)} is on the keeper's counter.` };
  if (tmpl.id === "loose-rock" || tmpl.id === "hammerstone") return { line: "It's a rock." };
  // The renewable rusted pick gives no scrap — the vice would be a bottomless
  // iron faucet otherwise (take → salvage → wait → repeat). More rust than metal.
  if (NO_SALVAGE.has(tmpl.id)) return { line: `The vice can make nothing of ${tmpl.name} — ${NO_SALVAGE.get(tmpl.id)}.` };
  if (tmpl.slot === "" && tmpl.id !== IRON_ID) return { line: `There's no salvage in ${tmpl.name}.` };
  const outs = viceGives(tmpl.id, tmpl.rarity);
  if (!outs.length) return { line: `There is nothing in ${tmpl.name} for the vice to pull apart. It's stone.` };
  // The vice cracks the seal itself now (rome: sealed gear gets every option an
  // unsealed piece has). The mint is voided honestly as the steel goes in — the
  // same release as a drop or a trade, just on the way to scrap.
  const wasSealed = carried.serial !== null;
  // The steel leaves the pack FIRST (the cook/cure guard, 2026-08-20): the old
  // order awaited the mint/equip writes before the splice, so a double frame
  // could splice(-1,1) an unrelated pack item and both frames grant scrap.
  const idx = session.items.indexOf(carried);
  if (idx === -1) return { line: "That's already gone from your pack." };
  session.items.splice(idx, 1);
  const outputs: SalvageOutput[] = [];
  const projected = { ...session, items: session.items.slice() };
  let shelved = false;
  try {
    for (const o of outs) for (let i = 0; i < o.n; i++) {
      const item = { rowId: uuid(), itemId: o.id, serial: null, equipped: false, condition: 100 };
      const to = z.packRoom(projected, o.id) ? "" : "vault";
      outputs.push({ item, to });
      if (to) shelved = true;
      else projected.items.push(item);
    }
    if (!await exchangeSalvage(z.env.DB, session.pubkey, carried, "", outputs)) return { line: "That's already gone from your pack." };
  } catch (error) {
    // A lost reply can follow a successful commit. Never restore a spent
    // item unless the database still has it in this pack.
    const original = await z.env.DB.prepare("SELECT id FROM player_items WHERE id = ? AND pubkey = ? AND container = ''")
      .bind(carried.rowId, session.pubkey).first();
    if (original) {
      session.items.splice(idx, 0, carried);
      throw error;
    }
    const first = outputs[0]?.item;
    if (!first || !await z.env.DB.prepare("SELECT id FROM player_items WHERE id = ? AND pubkey = ?")
      .bind(first.rowId, session.pubkey).first()) throw error;
  }
  for (const { item, to } of outputs) if (!to) session.items.push(item);
  const spill = shelved ? " What the pack can't carry of it goes on the vault shelf." : "";
  if (tmpl.id === IRON_ID) return { done: true, shelved, line: `You clamp the bar in the vice and cut it down cold. ${priceWords(outs)}.${spill}` };
  return { done: true, shelved, line: `You crank ${tmpl.name} into the vice and break it down.${wasSealed ? " The gate's seal cracks as it goes in." : ""} ${priceWords(outs)} for the pile.${viceLoses(tmpl.id)}${spill}` };
}

// WHAT THE VICE TAKES AND GIVES IS A NUMBER AND A STUFF (rome, 2026-12-28): "2 scrap iron, 1 leather".
type Stuff = { id: string; n: number };
const priceWords = (outs: Stuff[]): string => outs.map((o) => `${o.n} ${PRICE_WORD[o.id] ?? o.id}${o.id === ROCK_ID && o.n !== 1 ? "s" : ""}`).join(", ");
// What a whole mend of this piece takes.
const mendCost = (z: ZoneDO, c: CarriedItem): Stuff[] => isLantern(c.itemId)
  ? [{ id: IRON_ID, n: LANTERN_MEND_IRON }] : repairCost(c.itemId, z.world!.itemTemplates.get(c.itemId)!.rarity, c.condition);
/** "you have 1", when that is short of the price; "" when it is all there. */
function shortOf(cost: Stuff[], have: (id: string) => number): string {
  if (cost.every((o) => have(o.id) >= o.n)) return "";
  return "you have " + (cost.length === 1 ? have(cost[0]!.id) : priceWords(cost.map((o) => ({ id: o.id, n: have(o.id) }))));
}
/** A repair line, in the pack window and the bare 'repair' list: what it takes, and what you have if that is short of it. */
function mendLine(z: ZoneDO, c: CarriedItem, have: (id: string) => number): string {
  const cost = mendCost(z, c), short = shortOf(cost, have);
  return priceWords(cost) + (short ? ` (${short})` : "");
}

const viceLoses = (id: string): string => VICE_LOSES[id] ? " " + VICE_LOSES[id] : "";

// Bare `salvage` names what the vice would take apart: pack gear only, as the
// typed command reaches only the pack. A piece in use says so (rome, 2026-12-02).
export const viceTakes = (z: ZoneDO, c: CarriedItem): boolean => {
  const t = z.world!.itemTemplates.get(c.itemId);
  return !!t && (t.id === IRON_ID || t.slot !== "") && t.id !== "loose-rock" && t.id !== "hammerstone" && !NO_SALVAGE.has(t.id) && viceGives(t.id, t.rarity).length > 0;
};
export function salvageList(z: ZoneDO, session: Session): string {
  const can = session.items.filter((c) => viceTakes(z, c) && c.itemId !== IRON_ID), bars = session.items.filter((c) => c.itemId === IRON_ID).length;
  if (!can.length && !bars) return "Salvage what? Nothing in your pack is worth the vice.";
  return ["Salvage what? The vice could take apart:", ...can.map((c) => `  ${z.gearName(c.itemId)}${c.equipped ? " — in use" : ""}`),
    ...(bars ? [bars > 1 ? `  ${bars} bars of forge iron` : "  a bar of forge iron"] : [])].join("\n");
}

export async function cmdSalvage(z: ZoneDO, session: Session, arg: string): Promise<void> {
  const bar = z.benchGuard(session, "bench work");
  if (bar) return z.send(session, bar);
  if (!arg) return z.send(session, salvageList(z, session));
  const many = barsMeant(arg);
  // "bar" by itself may be a pinch bar: it is iron if there is iron on you, and asked about if there are both
  const iron = /iron/i.test(arg) || (session.items.some((c) => c.itemId === IRON_ID)
    && !(many === 1 && session.items.some((c) => c.itemId !== IRON_ID && viceTakes(z, c) && /\bbar\b/i.test(z.gearName(c.itemId)))));
  const cut = many !== null && iron ? await breakBars(z, session, many) : null;
  if (cut) {
    z.send(session, cut.line);
    if (cut.done) gatehouseFeed(z, `${session.name} works the bench vice, breaking something down.`, session.pubkey);
    return z.sendCtx(session);
  }
  // the vice gives nothing back: two that differ are asked about first
  const chosen = await inspect.choose(z, session, arg, "salvage", ["pack", "equipped"], { prefer: (c) => c.kind === "owned" && viceTakes(z, c.item) });
  if (!chosen) return;
  if (chosen === "none" || chosen.kind !== "owned") return z.send(session, "You carry nothing like that.");
  const line = await salvageCore(z, session, chosen.item);
  z.send(session, line);
  gatehouseFeed(z, `${session.name} works the bench vice, breaking something down.`, session.pubkey); // gatehouse work stays in the gatehouse
  z.sendCtx(session);
}

// Smelt scrap into iron: SMELT_SCRAP_PER_IRON scrap -> 1 iron bar. 'smelt' casts
// one; 'smelt N' casts N; 'smelt all' casts as many as the scrap allows. The
// brazier reaches the pack AND the gate's keeping, same as forge/salvage.
/** So much out of the pack and the keeping, for the fire: ironstone first, then scrap. What is on your back goes before what is put by. */
async function meltDown(z: ZoneDO, session: Session, n: number): Promise<void> {
  const carried = new Map(SMELTS.map((id) => [id, z.countLooseIn([session.items], id, session)]));
  for (const id of SMELTS) { const k = Math.min(n, carried.get(id)!); if (k) await z.takeLooseAcross(session, id, k); n -= k; }
  if (n <= 0) return;
  const pools = await z.gatePools(session);
  for (const id of SMELTS) { const k = Math.min(n, z.countLooseIn(pools, id, session)); if (k) await z.takeLooseAcross(session, id, k); n -= k; }
}
export async function cmdSmelt(z: ZoneDO, session: Session, arg: string): Promise<void> {
  // THE FIELD SMELT (2026-09-04). Three stripped smithies in the world can melt
  // even though none of them can shape — every anvil was carried off, and the
  // rooms say so. Scrap down to iron where you stand, off your own back and
  // nothing else: the gate's brazier reaches your keeping as well as your pack
  // and stays the better version. What this buys is PACK SPACE, five slots into
  // one, at the price of standing in the open working a fire while it happens.
  if (!z.outOfWorld(session) && FORGE_ROOMS.has(session.roomId)) {
    if (z.inCombat(session)) return z.send(session, "Not with something trying to kill you.");
    const lit = Date.now() < (z.groundTorch.get(session.roomId) ?? 0);
    if (!lit) {
      const torch = session.items.find((c) => c.itemId === TORCH_ITEM);
      if (!torch) {
        return z.send(session, "The hearth is cold and the bellows-block is dry-rotted but sound. It would take a flame to wake — a torch, one of yours, and it would hold long enough to work by.");
      }
      session.items.splice(session.items.indexOf(torch), 1);
      await removeItemRow(z.env.DB, torch.rowId);
      z.groundTorch.set(session.roomId, Date.now() + TORCH_BURN_MS);
      z.send(session, "You feed the torch into the old hearth and lean on the bellows until it takes. The fire comes up sullen and then properly, and the room is a smithy again for as long as it burns.", "gain");
      z.roomFeed(session.roomId, `${session.name} wakes the old forge, and the light of it comes up the walls.`, session.pubkey, false);
      z.refreshRoomCtx(session.roomId);
    }
    const inPack = session.items.filter((c) => SMELTS.includes(c.itemId)).length;
    const most = Math.floor(inPack / SMELT_SCRAP_PER_IRON);
    if (most < 1) {
      return z.send(session, `A bar takes ${SMELT_SCRAP_PER_IRON} scrap and you are carrying ${inPack}. Out here there is only what is on your back — the gate's brazier reaches your keeping, this reaches your hands.`);
    }
    let bars = 1;
    if (arg) {
      const want = arg.trim().toLowerCase() === "all" ? most : parseInt(arg, 10);
      if (Number.isFinite(want) && want >= 1) bars = Math.min(want, most);
    }
    // Never cast more than the pack can hold — a bar that spills on the floor of
    // an open smithy is a bar you smelted for whoever walks in next.
    let room = 0;
    while (room < bars && z.packRoom(session, IRON_ID)) {
      const id = uuid();
      await insertLoot(z.env.DB, id, session.pubkey, IRON_ID, null);
      session.items.push({ rowId: id, itemId: IRON_ID, serial: null, equipped: false, condition: 100 });
      room++;
    }
    if (!room) return z.send(session, `Your pack is full (${z.packCap(session)} slots). Make room before you cast.`);
    const spend = room * SMELT_SCRAP_PER_IRON;
    await meltDown(z, session, spend);
    z.send(session, `You rake the scrap into the hearth and work the bellows until it runs. ${room === 1 ? "A bar" : room + " bars"} of iron, cast in the ash and cooling — ${spend} scrap off your back, and the weight of it gone with them.`, "forge");
    z.roomFeed(session.roomId, `${session.name} works the bellows, and something runs molten in the old hearth.`, session.pubkey, false);
    z.creatureNoise(session.roomId); // a fire and a bellows in open country is an announcement
    z.sendCtx(session);
    z.markSimDirty();
    return;
  }
  const bar = z.benchGuard(session, "smelting");
  if (bar) return z.send(session, bar);
  const shut = worksBar(z, session);
  if (shut) return z.send(session, shut, "evt");
  const walkedIn = !z.outOfWorld(session);
  throughTheDoor(z, session); // the brazier is inside — the door comes first
  z.enterStep(session, "forging");
  if (walkedIn) z.send(session, "You push in out of the cold and stir the brazier to life.");
  if (!z.packRoom(session, IRON_ID)) {
    return z.send(session, `Your pack is full (${z.packCap(session)} slots). Make room before you smelt.`);
  }
  const pools = await z.gatePools(session), scrap = SMELTS.reduce((n, id) => n + z.countLooseIn(pools, id, session), 0);
  const maxBars = Math.floor(scrap / SMELT_SCRAP_PER_IRON);
  if (maxBars < 1) {
    return z.send(session, `Smelting a bar of iron takes ${SMELT_SCRAP_PER_IRON} scrap; you have ${scrap} between pack and keeping.`);
  }
  let bars = 1;
  if (arg) {
    const want = arg.trim().toLowerCase() === "all" ? maxBars : parseInt(arg, 10);
    if (Number.isFinite(want) && want >= 1) bars = Math.min(want, maxBars);
  }
  // WHERE THE SCRAP CAME FROM, SAID OUT LOUD (rome, 2026-08-15: had four scrap
  // and the brazier cast a bar anyway). It was right to — the brazier reaches
  // the keeping as well as the pack, and the count across both was five — but
  // only the REFUSAL ever said "between pack and keeping". On success the line
  // just reported the scrap spent, so a man watching four handfuls in his pack
  // turn into a bar was told nothing about the fifth leaving his vault.
  const fromPack = session.items.filter((c) => SMELTS.includes(c.itemId)).length;
  const spend = bars * SMELT_SCRAP_PER_IRON;
  const reached = Math.max(0, spend - fromPack);
  await meltDown(z, session, spend);
  for (let i = 0; i < bars; i++) {
    const id = uuid();
    await insertLoot(z.env.DB, id, session.pubkey, IRON_ID, null);
    session.items.push({ rowId: id, itemId: IRON_ID, serial: null, equipped: false, condition: 100 });
  }
  gatehouseFeed(z, `${session.name} works the bellows, smelting scrap down to iron.`, session.pubkey);
  z.send(session, `You rake the scrap into the brazier and work the bellows white-hot. ${bars === 1 ? "A bar" : bars + " bars"} of iron, cast and cooling — ${spend} scrap spent${reached ? `, ${reached} of it out of your keeping` : ""}.`, "forge");
  // The scrap is SPENT, so the cached gateSmeltable is stale — the same fault as
  // the 'cook <catch>' chip that outlived its catch (Lunapilot, 2026-09-14).
  // sendCtx only reads the cache; refreshGateStock is what recomputes it. Smelt
  // your last few scrap with the bare send and the 'smelt' chip stays on the
  // shelf, offering a melt you can no longer make, until you leave and return.
  await z.sendGateCtx(session);
}

// Mend a worn piece with scrap iron. Shared with the bench modal.
export async function repairCore(z: ZoneDO, session: Session, carried: CarriedItem): Promise<string> {
  const tmpl = z.world!.itemTemplates.get(carried.itemId)!;
  // The lantern is the one slotless mend (rome, 2026-07-11). Its fuel is fat
  // in its well now (rome, 2026-10-16), so what the bench mends is the lantern
  // itself - the sprung tin and the cracked pane - and it wants forge iron for
  // it, not scrap. Worn to nothing it will not light, but it is never gone.
  const lantern = isLantern(carried.itemId);
  // The stone is the anti-lantern: it wears like gear and NOTHING mends it
  // (rome, 2026-07-11) — every latch it beats open is spent for good.
  if (PAST_MENDING.has(carried.itemId)) return "The vice has no answer for stone. What it's spent, it's spent.";
  if (tmpl.slot === "" && !lantern) return `There's nothing to mend in ${tmpl.name}.`;
  // Sealed gear wears now (slowly) — so it can be mended now too. The seal is
  // title, not condition: hammering the wear out doesn't touch the serial.
  if (Math.round(carried.condition) >= 100) return lantern
    ? "The tin is tight and the pane is clear — this lantern wants nothing."
    : `${cap(tmpl.name)} is sound already.`;
  if (lantern) {
    const iron = z.countLooseIn(await z.gatePools(session), IRON_ID, session);
    if (iron < LANTERN_MEND_IRON) return `The mend wants ${priceWords(mendCost(z, carried))}; you have ${iron} between pack and keeping.`;
    await z.takeLooseAcross(session, IRON_ID, LANTERN_MEND_IRON);
    spares.mendedNow.add(session);
    carried.condition = 100;
    await setItemCondition(z.env.DB, carried.rowId, 100);
    return "You beat the sprung tin back true, set a new horn pane in the door and seat the wick. Sound again"
      + ((carried.fuel ?? 0) > 0 ? "." : " — though it will want fat before it gives you any light.")
      + ` (${priceWords([{ id: IRON_ID, n: LANTERN_MEND_IRON }])} used)`;
  }
  // The mend is paid in what the piece is made of (repairCost), plus a handful
  // of scrap for any iron in it. The vice reaches the pack AND the gate's
  // keeping (lockbox + vault), same as the forge — and loose stuff counts
  // whether or not a stray seal is on it.
  const pools = await z.gatePools(session);
  const { to, cost } = mendFor(tmpl.id, tmpl.rarity, carried.condition, (id) => z.countLooseIn(pools, id, session));
  if (!cost.length) {
    const cost = repairCost(tmpl.id, tmpl.rarity, carried.condition);
    return `The mend wants ${priceWords(cost)}; ${shortOf(cost, (id) => z.countLooseIn(pools, id, session))} between pack and keeping.`;
  }
  for (const o of cost) await z.takeLooseAcross(session, o.id, o.n);
  spares.mendedNow.add(session);
  carried.condition = to;
  await setItemCondition(z.env.DB, carried.rowId, carried.condition);
  const iron = cost.length > 1 ? ", then set the iron back in" : "";
  const done: Record<string, string> = {
    steel: `You hammer the wear out of ${tmpl.name} and file it true`,
    hide: `You cut the rotten leather out of ${tmpl.name}, stitch new in and work it supple${iron}`,
    cloth: `You patch ${tmpl.name} with linen and stitch it tight${iron}`,
    wood: `You pin new wood into ${tmpl.name} and shave it true${iron}`,
    stone: `You grind the broken edges off ${tmpl.name}, bed new rock into the gaps and dress it flat`,
    bone: `You set new horn into ${tmpl.name} and bind it fast${iron}`,
  };
  return `${done[materialOf(tmpl.id)] ?? done.steel}. ${to >= 100 ? `Sound again. (${priceWords(cost)} used)` : `That is all you had for it (${priceWords(cost)}). ${z.conditionWord(to) ? `It is still ${z.conditionWord(to)}` : "It is near sound"}, and wants ${priceWords(repairCost(tmpl.id, tmpl.rarity, to))} more.`}`;
}

// A piece the bench would mend: gear or the lantern, worn below whole, never a
// throwing stone. Judged in whole numbers, as condition is shown.
function mendable(z: ZoneDO, c: CarriedItem): boolean {
  const t = z.world!.itemTemplates.get(c.itemId);
  return !!t && (t.slot !== "" || isLantern(c.itemId)) && !PAST_MENDING.has(c.itemId) && Math.round(c.condition) < 100;
}
function wornLine(z: ZoneDO, c: CarriedItem): string {
  return `  ${z.gearName(c.itemId)} — ${z.conditionWord(c.condition) || "a little worn"}`;
}
export async function wantsMending(z: ZoneDO, session: Session): Promise<string> {
  const pack = session.items.filter((c) => mendable(z, c));
  const box = (await loadContainer(z, session.pubkey, "lockbox")).filter((c) => mendable(z, c));
  if (!pack.length && !box.length) return "Repair what? Nothing in your pack or lockbox wants mending.";
  const out = ["Repair what?"];
  const pools = await z.gatePools(session, [...FORGE_STOCK, ROCK_ID]), have = (id: string): number => z.countLooseIn(pools, id, session);
  if (pack.length) out.push("In your pack:", ...pack.map((c) => `${wornLine(z, c)}: ${mendLine(z, c, have)}`));
  if (box.length) out.push("In your lockbox:", ...box.map((c) => `${wornLine(z, c)}: ${mendLine(z, c, have)}`));
  return out.join("\n");
}

/** Would 'repair' mend this where you stand? The bench reaches your keeping; a whetstone
 *  only what is on you, and only up to a working edge. */
// What the stone works: gear, but never a loose stone (PAST_MENDING) or a lantern
// (a bench mend in iron), which it used to put right for nothing (B27).
const whettable = (z: ZoneDO, c: CarriedItem): boolean => z.isGear(c.itemId) && !PAST_MENDING.has(c.itemId) && !isLantern(c.itemId);
export function mendsHere(z: ZoneDO, session: Session, c: CarriedItem, onBody: boolean): boolean {
  if (!z.isGear(c.itemId) || z.inCombat(session)) return false;
  if (WHETSTONE_ROOMS.has(session.roomId) || den.hasWork(z, session, "whet")) return onBody && whettable(z, c) && Math.round(c.condition) < WHET_CAP;
  return !z.benchGuard(session, "bench work") && !PAST_MENDING.has(c.itemId) && Math.round(c.condition) < 100;
}

export async function cmdRepair(z: ZoneDO, session: Session, arg: string): Promise<void> {
  if (await spares.typed(z, session, arg)) return; // 'repair axe with spare': anywhere (spares.ts)
  // THE WHETSTONES (2026-09-01). A field-grade mending, no bench and no
  // scrap: the stone keeps a WORKING edge, not a good one — it takes a dull
  // piece up to WHET_CAP and no further. Past that, a piece wants the forge.
  // No clock, no state: the cap IS the law.
  // ...and the stone in your own den is one of them (mig 327).
  if (WHETSTONE_ROOMS.has(session.roomId) || den.hasWork(z, session, "whet")) {
    if (z.inCombat(session)) return z.send(session, "Not while something is trying to kill you.");
    if (!arg) {
      // Bare `repair` at the stone names what it can still work: pack gear
      // below the stone's cap. The stone never reaches the lockbox.
      const dull = session.items.filter((c) => whettable(z, c) && Math.round(c.condition) < WHET_CAP);
      return z.send(session, dull.length
        ? ["Repair what? The stone could put an edge back on:", ...dull.map((c) => wornLine(z, c))].join("\n")
        : "Repair what? Nothing in your pack is dull enough for the stone. (it keeps a working edge — it will not make good steel)");
    }
    const chosen = await inspect.choose(z, session, arg, "repair", ["equipped", "pack"],
      { prefer: (c) => c.kind === "owned" && whettable(z, c.item) && Math.round(c.item.condition) < WHET_CAP });
    if (!chosen) return;
    if (chosen === "none" || chosen.kind !== "owned") return z.send(session, "You carry nothing like that.");
    const carried = chosen.item;
    if (!whettable(z, carried)) return z.send(session, "The stone keeps an edge. It has nothing for that.");
    // In WHOLE numbers, as the condition is shown and saved (rome, 2026-10-23:
    // a glaive at 59.6 read 60, kept its repair chip, and a tap moved it 0.4
    // with the whole "an edge again" line). The stone judges what you see.
    const cond = Math.round(carried.condition);
    if (cond >= 100) return z.send(session, "It is already whole. The stone has nothing to give it.");
    if (cond >= WHET_CAP) return z.send(session, "It is already past what a stone can keep. It wants a forge.");
    carried.condition = Math.min(WHET_CAP, cond + WHET_GAIN);
    await setItemCondition(z.env.DB, carried.rowId, carried.condition);
    z.send(session, "You work the piece over the stone — long, even passes, and the old rhythm comes back by itself. It answers with an edge again. A working edge. (past this, it wants a forge)", "gain");
    z.roomFeed(session.roomId, `${session.name} works a piece over the stone, and the ring of it carries.`, session.pubkey, false);
    z.roomSound(session.roomId, "Steel sings on stone {dir}, over and over.");
    z.creatureNoise(session.roomId); // steel on stone is a dinner bell
    z.sendCtx(session); // the named repair chip ends at the whetstone cap
    return;
  }
  const bar = z.benchGuard(session, "bench work");
  if (bar) {
    const two = !z.inCombat(session) && arg && session.items.find((c) => nameMatches(z.world!.itemTemplates.get(c.itemId)?.name ?? "", arg) && spares.carriesSpare(z, session, c));
    return z.send(session, bar + (two ? ` But you have two of that. (repair ${shortName(z.world!.itemTemplates.get(two.itemId)!.name)} with spare)` : ""));
  }
  // Bare `repair` names what wants mending, in the pack and the lockbox only
  // (rome, 2026-12-02: the vault is too much to list; it is still mended by name).
  if (!arg) return z.send(session, await wantsMending(z, session));
  // The pack first, then the lockbox, then the vault: repairCore mends a boxed
  // piece where it rests. THE VAULT TOO (rome, 2026-11-28): the forge's mend
  // button reached a vault piece and the typed repair never did.
  // Copies that differ are asked about before anything is spent (inspect.ts).
  const chosen = await inspect.choose(z, session, arg, "repair", ["equipped", "pack", "lockbox", "vault"],
    { prefer: (c) => c.kind === "owned" && z.isGear(c.item.itemId) && !PAST_MENDING.has(c.item.itemId) && Math.round(c.item.condition) < 100 });
  if (!chosen) return;
  if (chosen === "none" || chosen.kind !== "owned") return z.send(session, "You have nothing like that to mend.");
  const carried = chosen.item;
  // The forge's voice when the iron actually took (rome, 2026-10-18: a mend
  // made no sound) - a refusal stays quiet.
  const was = carried.condition;
  const note = await repairCore(z, session, carried);
  z.send(session, note, carried.condition > was ? "forge" : undefined);
  z.sendCtx(session);
}

  // ---- extraction: the gate seals claims; the lockbox and vault keep them ----

  // The moment of relief: what you carried out, the dungeon marks as yours.
  // Sealed loot survives anything the dungeon does to you. (What another
  // wanderer does to you is not the dungeon's promise to keep.)
export async function cmdClaim(z: ZoneDO, session: Session, arg: string): Promise<void> {
    const world = z.world!;
    if (!z.gateServes(session)) {
      return z.send(session, z.gateRefusal(session, "The dungeon seals claims only at a gate — where you could still walk away."));
    }
    let toSeal: CarriedItem[];
    if (!arg || arg === "all" || arg === "everything") {
      // Seal all gear-and-valuables; trophies and the like carry no title.
      toSeal = session.items.filter((c) => c.serial === null && !z.stackable(c.itemId, c.serial, c.journalId));
      if (toSeal.length === 0) return z.send(session, "You carry nothing the gate can seal.");
    } else {
      const carried = z.findCarried(session, arg);
      if (!carried) return z.send(session, "You carry nothing like that.");
      if (carried.serial !== null) {
        return z.send(session, `The seal is already on it. (mint #${carried.serial})`);
      }
      if (z.stackable(carried.itemId, carried.serial, carried.journalId)) {
        return z.send(session, "Trophies and the like carry no title — the gate's lockbox keeps them, no seal needed.");
      }
      toSeal = [carried];
    }

    const lines: string[] = [];
    for (const carried of toSeal) {
      const tmpl = world.itemTemplates.get(carried.itemId)!;
      const serial = await sealOne(z, session, carried);
      lines.push(`The gate's cold iron takes the measure of ${z.gearName(tmpl.id)} — sealed. (mint #${serial})`);
    }
    lines.push("Sealed is TITLE, not armor: carried, it dies with you. Only the gate\u2019s lockbox and vault keep what death cannot.");
    z.send(session, lines.join("\n"));
    // Sealing behind the door is the gatehouse's business; at the open gate, the room's.
    if (z.outOfWorld(session)) gatehouseFeed(z, `${session.name} presses a claim at the gate. Iron hums.`, session.pubkey);
    else z.roomFeed(session.roomId, `${session.name} presses a claim at the gate. Iron hums.`, session.pubkey, false);
    z.sendCtx(session);
  }

  // Seal one carried item in place: mint its serial, sign the loot cert if the
  // game key is configured, and freeze its condition. Shared by `claim` and the
  // gatehouse bench. Returns the mint serial.
export async function sealOne(z: ZoneDO, session: Session, carried: CarriedItem): Promise<number> {
    const world = z.world!;
    const tmpl = world.itemTemplates.get(carried.itemId)!;
    const serial = await mintClaim(z.env.DB, carried.rowId, carried.itemId, tmpl.rarity, session.pubkey);
    carried.serial = serial;
    // THE ENGRAVING (077): the first sealing cuts the gate's mark into the
    // steel, and a deeds-ledger opens against it. Serials are title and crack
    // at every transfer; the mark endures — so when a MARKED piece is sealed
    // again by a new hand, the chain of owners grows. Only gear takes a mark.
    if (z.isGear(carried.itemId)) {
      if (!carried.loreId) {
        carried.loreId = uuid();
        await setItemLoreId(z.env.DB, carried.rowId, carried.loreId);
        await deedsCreate(z.env.DB, carried.loreId, carried.itemId, session.pubkey);
      } else {
        await deedsOwner(z.env.DB, carried.loreId, session.pubkey);
      }
    }
    // Snapshot its condition at the moment of sealing. Sealing no longer freezes
    // wear whole — sealed gear still ages, just far slower (SEALED_WEAR_MULT) —
    // and can be mended at the bench like anything else.
    if (z.isGear(carried.itemId)) await setItemCondition(z.env.DB, carried.rowId, carried.condition);
    if (isGameKeyConfigured(z.env)) {
      const ev = signLootEvent(z.env, {
        pubkey: session.pubkey,
        lootId: carried.rowId,
        itemId: carried.itemId,
        name: tmpl.name,
        rarity: tmpl.rarity,
        zone: world.zone,
        serial,
      });
      await setMintEvent(z.env.DB, serial, ev.id);
    }
    return serial;
  }

  // ---- the gatehouse bench: sort your pack out of the world's reach ----
  // You step out of sight (untouchable — no one and nothing can reach you),
  // and your pack, lockbox, and vault lie open together. One modal, all the
  // keeping, no clicking things one at a time under threat of a knife.

export async function handleBench(z: ZoneDO, session: Session, frame: any): Promise<void> {
    const world = z.world!;
    const action = frame?.action;
    const atGate = z.gateServes(session); // a boarded gate serves only those already inside
    if (action === "open") {
      // Block a second step-out only when you're crouched OUTSIDE the gatehouse
      // (a dungeon or a gate crouch). Standing inside the gatehouse the bench is
      // a fixture in reach, so opening it there is a lateral, always allowed.
      if (session.away && !z.inGatehouse.has(session.pubkey)) return;
      if (z.inCombat(session)) {
        return z.send(session, "Not while something is trying to kill you.");
      }
      // Opening your pack is a CROUCH, not a door: you sort in place and stand
      // back up right where you were — at a gate OR in the dungeon. It is NOT a
      // step into the gatehouse (rome, 2026-07-17: the inventory chip was walking
      // you in). Your pack is your own kit, not the keeper's counter — barter and
      // the forge still take you through the door, but the bench doesn't. The
      // vault and seal still show and work at a gate: the modal reads that off
      // your room, not off your being inside. The one exception: if you're
      // ALREADY in the gatehouse (walked in, or stepped over from the hatch), the
      // bench is a lateral there and closing keeps you by the fire.
      if (z.inGatehouse.has(session.pubkey)) {
        z.enterStep(session, "sorting"); // lateral to the fixture, still by the fire
      } else {
        enterBench(z, session); // a crouch in place — gate or dungeon, never the door
      }
      return sendBench(z, session);
    }
    if (!session.away) return; // every other action needs the bench already open
    if (action === "close") return leaveBench(z, session);
    if (typeof action === "string" && action.startsWith("loadout-")) {
      return sendBench(z, session, await handleLoadout(z, session, frame));
    }

    // A stack action arrives as ALL its rows in ONE frame. The client used to
    // fan a message per row, and those handlers interleaved at the D1 awaits
    // (loadContainer/setContainer aren't under the DO's storage input gate) — so
    // a mid-move sendBench could land a stale count on screen: rome's "weird
    // amount" drawing a stack out of the vault (2026-07-14). Now the whole pile
    // moves in THIS one handler, and we render ONCE at the end, from settled
    // state. (Legacy single-row `frame.row` still accepted, for safety.)
    // A LIGHT, LIT OR PUT OUT FROM THE WINDOW: the same 'light' and 'douse' you
    // can type, told which kind the row is (light.lightOffer), then the window
    // redrawn with the flame's new state.
    if (action === "douse") { await light.cmdDouse(z, session); return sendBench(z, session); }
    if (action === "light") {
      const c = typeof frame.rows?.[0] === "string" ? session.items.find((k) => k.rowId === frame.rows[0]) : undefined;
      const offer = c ? light.lightOffer(z, session, c) : null;
      if (!offer || offer.verb !== "light") return sendBench(z, session);
      await light.cmdLight(z, session, offer.arg);
      return sendBench(z, session);
    }
    if (Array.isArray(frame.rows) && frame.rows.length > MAX_BATCH_ROWS) return;
    const rows = Array.isArray(frame.rows)
      ? [...new Set<string>(frame.rows.filter((r: unknown): r is string => typeof r === "string" && r.length <= 128))]
      : (typeof frame.row === "string" && frame.row ? [frame.row] : []);
    // A STACK IN A KEEPING NAMES ONE ROW AND A COUNT (stacks.ts): the row the window
    // showed for it, and how many. If that row has gone since, nothing moves, so a
    // second press of the same button is still spent on the same pieces.
    const count = Math.min(frame.n ?? 0, MAX_BATCH_ROWS);
    const KNOWN = new Set(["stash", "vault", "seal", "take", "equip", "remove", "burn", "drop", "salvage", "repair", "spare", "stow", "fetch"]);
    if (!KNOWN.has(action) || !rows.length) return;
    const gateOnly = z.gateRefusal(session, "That's the gatehouse's work — reach a gate for the vault and the seal.");
    if (action === "stash" || action === "vault" || action === "take") {
      if (action === "vault" && !atGate) return sendBench(z, session, gateOnly);
      const moved = await transferStack(z, session, rows, action, count);
      return sendBench(z, session, moved.note, moved.changed ? "box" : "");
    }
    if (count > rows.length && action !== "fetch") rows.push(...await restOfStack(z, session, rows, count));
    const one = async (row: string): Promise<string | undefined> => {
      if (action === "seal") return atGate ? benchSeal(z, session, row) : gateOnly;
      // The den's shelf, from the same box. den.ts owns the law; this only routes.
      if (action === "stow") return den.benchStow(z, session, row);
      if (action === "equip") return benchEquip(z, session, row);
      if (action === "remove") return benchRemove(z, session, row);
      if (action === "burn") return benchBurn(z, session, row);
      if (action === "drop") return benchDrop(z, session, row);
      if (action === "salvage") return atGate ? benchSalvage(z, session, row) : gateOnly;
      if (action === "spare") return spares.pressed(z, session, row);
      return atGate ? benchRepair(z, session, row) : gateOnly; // "repair"
    };
    // The first thing to SAY wins the note (the pack-full stop, most often); the
    // successful moves are silent — the settled counts are the confirmation.
    const carriedState = () => JSON.stringify(session.items.map(c => [c.rowId, !!c.equipped]));
    const beforeSound = carriedState();
    spares.mendedNow.delete(session);
    let note = action === "fetch" ? await den.benchFetch(z, session, rows, count) : undefined; // a whole press at once
    if (action !== "fetch") for (const row of rows) {
      const n = await one(row);
      if (n !== undefined && note === undefined) note = n;
    }
    const mended = spares.mendedNow.has(session); // wherever it lies: the box and the vault too
    // A mend moves nothing worth hearing, so the item check below never gave it
    // a voice: the forge sounds when the iron actually took (rome, 2026-10-18).
    const cue = action === "repair" || action === "spare" ? (mended ? "forge" : "")
      : beforeSound !== carriedState() && ["equip", "remove", "drop", "stow", "fetch"].includes(action) ? "handle" : "";
    return sendBench(z, session, note, cue);
  }

  // Manage what you're wearing/wielding, right from the bench (always safe here,
  // so none of combat's armor/opening rules apply).
// TWO_HANDED steel wants both hands — the same refusal cmdEquip gives,
// missing from the window until 2026-07-22 (the modal let a two-handed weapon
// and a shield both read "equipped" at once — real inconsistent state, since
// block/load-law would both fire).
export function handRefusal(z: ZoneDO, session: Session, tmpl: { name: string; slot: string; traits?: string }): string | undefined {
  if (tmpl.slot === "weapon" && hasTrait(tmpl as any, "two-handed") && z.equippedItem(session, "shield")) {
    return `${tmpl.name[0].toUpperCase()}${tmpl.name.slice(1)} wants both hands — put up your shield first.`;
  }
  if (tmpl.slot === "shield") {
    const inHand = z.equippedItem(session, "weapon");
    if (inHand && hasTrait(inHand.tmpl, "two-handed")) return `Both your hands are full of ${inHand.tmpl.name}. Lower it first.`;
  }
  return undefined;
}

// OUT OF THE LOCKBOX AND INTO YOUR HAND (2026-11-07). The piece comes into the
// pack, and what it replaces goes back into the box in its place: a swap. With
// the pack full, the old one goes in first to make the room, and comes back to
// hand if the new one still cannot come out. Returns what to put away after the
// new one is taken up, if anything.
export async function boxToHand(z: ZoneDO, session: Session, boxed: CarriedItem): Promise<{ stop?: string; old?: CarriedItem; boxedAlready?: boolean }> {
  const tmpl = z.world!.itemTemplates.get(boxed.itemId);
  if (!tmpl) return { stop: "You aren't carrying that." };
  if (tmpl.slot === "") return { stop: `You can't wear or wield ${tmpl.name}.` };
  const bar = handRefusal(z, session, tmpl);
  if (bar) return { stop: bar };
  const old = z.equippedItem(session, tmpl.slot)?.carried;
  if (old && !z.packRoom(session, boxed.itemId)) {
    const full = await benchStore(z, session, old.rowId, "lockbox");
    if (full) return { stop: full };
    const stop = await benchTake(z, session, boxed.rowId);
    if (stop) {
      if (!await benchTake(z, session, old.rowId)) {
        const back = session.items.find((c) => c.rowId === old.rowId);
        if (back) { back.equipped = true; await setEquipped(z.env.DB, back.rowId, true); }
      }
      return { stop };
    }
    return { old, boxedAlready: true };
  }
  const stop = await benchTake(z, session, boxed.rowId);
  return stop ? { stop } : { old };
}

export async function benchEquip(z: ZoneDO, session: Session, row: string): Promise<string | undefined> {
    // Out of the lockbox: into the pack, and what it replaces back into the box.
    let putAway: CarriedItem | undefined;
    if (!session.items.some((c) => c.rowId === row)) {
      const boxed = (await heldRows(z, session.pubkey, ["lockbox"], [row])).get(row)?.item;
      if (boxed) {
        const got = await boxToHand(z, session, boxed);
        if (got.stop) return got.stop;
        if (!got.boxedAlready) putAway = got.old;
      }
    }
    const carried = session.items.find((c) => c.rowId === row);
    if (!carried) return "You aren't carrying that.";
    const tmpl = z.world!.itemTemplates.get(carried.itemId)!;
    if (tmpl.slot === "") return `You can't wear or wield ${tmpl.name}.`;
    if (carried.equipped) return undefined;
    const bar = handRefusal(z, session, tmpl);
    if (bar) return bar;
    const current = z.equippedItem(session, tmpl.slot);
    if (current && !putAway && z.gearSwapOverfills(session, carried, current.carried)) return `Your pack is full. Make room for ${z.displayName(current.carried)} before you change it.`; // B28
    if (current) {
      current.carried.equipped = false;
      await setEquipped(z.env.DB, current.carried.rowId, false);
    }
    carried.equipped = true;
    await setEquipped(z.env.DB, carried.rowId, true);
    if (putAway) await benchStore(z, session, putAway.rowId, "lockbox");
    return undefined;
  }

export async function benchRemove(z: ZoneDO, session: Session, row: string): Promise<string | undefined> {
    const carried = session.items.find((c) => c.rowId === row);
    if (!carried) return "You aren't carrying that.";
    if (!carried.equipped) return undefined;
    if (z.gearSwapOverfills(session, undefined, carried)) return `Your pack is full. Make room before you take off ${z.displayName(carried)}.`; // B28
    carried.equipped = false;
    await setEquipped(z.env.DB, carried.rowId, false);
    return undefined;
  }

  // The vice and the hammer, from the modal. Pack items only (the box and the
  // vault hand things back to the pack first); the cores do the real checks.
export async function benchSalvage(z: ZoneDO, session: Session, row: string): Promise<string | undefined> {
    const carried = session.items.find((c) => c.rowId === row);
    if (carried) return salvageCore(z, session, carried);
    // THE VICE REACHES THE KEEPING TOO (rome, 2026-10-16), as the mend and the
    // burn already did: a piece in the lockbox or the vault is broken down where
    // it rests, and its scrap goes back into that same box - the forge and the
    // brazier both reach it there.
    const held = (await heldRows(z, session.pubkey, ["lockbox", "vault"], [row])).get(row);
    if (held) return salvageBoxed(z, session, held.item, held.from as "lockbox" | "vault");
    return "You aren't carrying that.";
  }
const salvageBoxed = async (z: ZoneDO, session: Session, carried: CarriedItem, key: "lockbox" | "vault"): Promise<string> => (await boxedInVice(z, session, carried, key)).line;
async function boxedInVice(z: ZoneDO, session: Session, carried: CarriedItem, key: "lockbox" | "vault"): Promise<Broken> {
  const tmpl = z.world!.itemTemplates.get(carried.itemId)!;
  if (spokenFor(session, carried)) return { line: `${cap(tmpl.name)} is on the keeper's counter.` };
  if (tmpl.id === "loose-rock" || tmpl.id === "hammerstone") return { line: "It's a rock." };
  if (NO_SALVAGE.has(tmpl.id)) return { line: `The vice can make nothing of ${tmpl.name} — ${NO_SALVAGE.get(tmpl.id)}.` };
  if (tmpl.slot === "" && tmpl.id !== IRON_ID) return { line: `There's no salvage in ${tmpl.name}.` };
  const outs = viceGives(tmpl.id, tmpl.rarity);
  if (!outs.length) return { line: `There is nothing in ${tmpl.name} for the vice to pull apart. It's stone.` };
  const wasSealed = carried.serial !== null;
  const boxNow = key === "lockbox" ? (await loadHeld(z, session.pubkey, ["lockbox"]))[0].filter(c => c.rowId !== carried.rowId) : [];
  const outputs: SalvageOutput[] = [];
  let spilled = false;
  for (const o of outs) for (let i = 0; i < o.n; i++) {
    const item = { rowId: uuid(), itemId: o.id, serial: null, equipped: false, condition: 100 };
    const to = key === "lockbox" && !z.hasRoom(boxNow, o.id, LOCKBOX_CAP, "lockbox") ? "vault" : key;
    outputs.push({ item, to });
    if (to !== key) spilled = true;
    else if (key === "lockbox") boxNow.push(item);
  }
  if (!await exchangeSalvage(z.env.DB, session.pubkey, carried, key, outputs)) return { line: "That has already gone from the box." };
  const box = key === "vault" ? "the vault" : "the lockbox";
  const spill = spilled ? " What the lockbox can't hold of it goes on the vault shelf." : "";
  if (tmpl.id === IRON_ID) return { done: true, shelved: spilled, line: `You lift a bar out of ${box}, clamp it in the vice and cut it down cold. ${priceWords(outs)}, back into ${box}.${spill}` };
  return { done: true, shelved: spilled, line: `You lift ${tmpl.name} out of ${box}, crank it into the vice and break it down.${wasSealed ? " The gate's seal cracks as it goes in." : ""} ${priceWords(outs)} go back into ${box}.${viceLoses(tmpl.id)}${spill}` };
}

export async function benchRepair(z: ZoneDO, session: Session, row: string): Promise<string | undefined> {
    // The mend button sits on every column the bench shows (pack, lockbox,
    // vault), so the lookup must reach all three — the same pools the forge's
    // own mend searches (2026-08-20: a boxed row's mend button used to refuse
    // "You aren't carrying that" every time).
    let carried: CarriedItem | undefined = session.items.find((c) => c.rowId === row);
    if (!carried) {
      for (const pool of await z.gatePools(session)) {
        carried = pool.find((c) => c.rowId === row);
        if (carried) break;
      }
    }
    if (!carried) return "You aren't carrying that.";
    return repairCore(z, session, carried);
  }

  // Burn an unwanted thing — from pack, lockbox, or vault — gone for good. A
  // sealed thing's mint is voided as it burns (supply shrinks by one, honestly).
export async function benchBurn(z: ZoneDO, session: Session, row: string): Promise<string | undefined> {
    const inPack = session.items.find((c) => c.rowId === row);
    let carried = inPack;
    // A pack row leaves the pack FIRST (the cook/cure guard, 2026-08-20): the
    // old order awaited the container reads before the splice, so a double
    // frame could both resolve the same row and the loser's splice(-1,1) ate
    // an unrelated pack item.
    if (inPack) {
      const idx = session.items.indexOf(inPack);
      if (idx !== -1) session.items.splice(idx, 1);
    }
    if (!carried) {
      // And the den's shelf, now that it is a column of this modal — otherwise
      // the burn button sitting on every shelf row would refuse every time.
      const shelf = den.keepingHere(z, session);
      carried = (await heldRows(z, session.pubkey, ["lockbox", "vault", ...(shelf ? [shelf] : [])], [row])).get(row)?.item;
    }
    if (!carried) return "There's nothing like that to burn.";
    const tmpl = z.world!.itemTemplates.get(carried.itemId)!;
    await removeItemRow(z.env.DB, carried.rowId);
    if (carried.serial !== null) await voidMint(z.env.DB, carried.serial);
    return `You burn ${tmpl.name}. Nothing of it is left.`;
  }

  // Set ONE exact item on the floor from the inventory. Targets the rowId, so it
  // is never the "dropped both" ambiguity of a name — only a pack item drops
  // (you'd take a boxed thing out first), and the shared dropCarried does the
  // rest (seal cracks, wear and lore ride the floor, the room hears it).
export async function benchDrop(z: ZoneDO, session: Session, row: string): Promise<string | undefined> {
    const carried = session.items.find((c) => c.rowId === row && !c.equipped);
    if (!carried) return "That isn't loose in your pack to drop.";
    const msg = await dropCarried(z, session, carried);
    z.markSimDirty();
    return msg;
  }

export function enterBench(z: ZoneDO, session: Session): void {
    // A crouch in place — at a gate OR in the dungeon (rome, 2026-07-17: opening
    // your pack is NOT a step into the gatehouse; only barter/forge take the
    // door). You duck aside to sort what you carry, still in the world and in
    // reach, and stand back up right where you were. The lockbox rides with you;
    // the vault/seal still work at a gate off your room. Rest survives the crouch
    // — healing pauses while stepped out, resumes on close.
    session.away = true;
    session.target = null;
    z.roomFeed(session.roomId, `${session.name} crouches to dig through a lockbox.`, session.pubkey, false);
    z.refreshRoomCtx(session.roomId);
  }

export async function leaveBench(z: ZoneDO, session: Session): Promise<void> {
    // Closing the pack NEVER re-narrates the room you're standing in — the same
    // quiet line whether you're by the fire or out in the world (rome, 2026-07-15).
    // And it returns you exactly where you opened it: the pack is a modal, not a
    // door. Only 'in'/'out' moves you between the world and the gatehouse.
    session.sorting = false;
    try { session.ws.send(JSON.stringify({ v: 0, t: "bench", open: false })); } catch {}
    // "Am I behind the door?" is the DURABLE inGatehouse set, not a per-session
    // flag. A fray while the bench is open inside the gatehouse rebuilds the
    // session (benchInHouse lost), the reconnect restores `away` off inGatehouse,
    // and then closing the stale bench used to fall to the world branch below —
    // dropping `away` while inGatehouse stayed true: you'd hear the dungeon and
    // 'out' would swear you were already out (rome, 2026-07-19). inGatehouse
    // survives the fray (persisted, and the reconnect trusts it), so read that.
    if (z.inGatehouse.has(session.pubkey)) {
      // You opened it from INSIDE the gatehouse — you never left the fire. Stay
      // by it (still in text, the tavern still has you); just straighten up.
      session.stepText = true;
      z.send(session, "You straighten up, your kit sorted.");
      await z.sendGateCtx(session); // scrapping/burning at the bench may have moved your stock — refresh the chips
      return;
    }
    // You opened it out in the WORLD — at a gate, or crouched in the dungeon.
    // Straighten up right where you stand and rejoin the world; opening your pack
    // was never a step into the gatehouse.
    session.away = false;
    session.stepText = false;
    z.roomFeed(session.roomId, `${session.name} steps back, kit sorted.`, session.pubkey, false);
    await provokeGrudges(z, session, false); // the dungeon holds nothing here; no free hit for closing the bench
    z.send(session, "You straighten up, your kit sorted.");
    z.sendCtx(session);
    z.refreshRoomCtx(session.roomId);
  }

export async function benchStore(z: ZoneDO, session: Session, row: string, key: "lockbox" | "vault"): Promise<string | undefined> {
  return (await transferStack(z, session, [row], key === "lockbox" ? "stash" : "vault")).note;
}

function takeRefusal(z: ZoneDO, session: Session, entry: CarriedItem): string | undefined {
  if (z.foodCapped(session, entry.itemId)) return z.foodFullNote();
  if (z.torchCapped(session, entry.itemId)) return z.torchFullNote();
  if (z.dressingCapped(session, entry.itemId)) return z.dressingFullNote();
  if (!z.packRoom(session, entry.itemId)) return `Your pack is full (${z.packCap(session)} slots).`;
}

/** The pieces behind the one a window named: more real rows of the same stack, from the same keeping. */
async function restOfStack(z: ZoneDO, session: Session, rows: string[], count: number): Promise<string[]> {
  if (rows.some((r) => session.items.some((c) => c.rowId === r))) return []; // a pack stack names every row it has
  const shelf = den.keepingHere(z, session);
  const held = await heldRows(z, session.pubkey, ["lockbox", "vault", ...(shelf ? [shelf] : [])], rows, count);
  return [...held.keys()].filter((r) => !rows.includes(r));
}

// One command owns the zone queue. Plan in click order so later items see
// earlier moves, keeping the first refusal and every item that fits.
async function transferStack(z: ZoneDO, session: Session, rows: string[], action: "stash" | "vault" | "take", count = 0) {
  const atGate = z.gateServes(session);
  const to: Place = action === "take" ? "" : action === "vault" ? "vault" : "lockbox";
  const cfg = storeCfg(z, to || "lockbox");
  // The rows to move, wherever they lie, and the keeping they are going into (by
  // the stack: only its room is asked of it). What is in hand is already here.
  const away = rows.filter((row) => !to || !session.items.some((c) => c.rowId === row));
  const [stored, [into]] = await Promise.all([
    heldRows(z, session.pubkey, ["lockbox", "vault"], away, away.length === rows.length ? count : 0),
    to ? loadHeld(z, session.pubkey, [to]) : [[] as CarriedItem[]],
  ]);
  const pack = { ...session, items: session.items.slice() };
  const moves: Move[] = [];
  let note: string | undefined;
  for (const row of new Set([...rows, ...stored.keys()])) { // ...and the rest of the stack, if a count asked for it
    let from: Place = "";
    let item = to ? pack.items.find(c => c.rowId === row) : undefined;
    if (!item) {
      const held = stored.get(row), src = held?.from as "lockbox" | "vault" | undefined;
      if (held && src && !(to && (src === to || (src === "vault" && !atGate)))) { item = held.item; from = src; }
    }
    if (!item) {
      note ??= action === "take" ? "It isn't in the box or the vault." : "You aren't carrying that.";
      continue;
    }
    if (!atGate && (to === "vault" || from === "vault")) {
      note ??= z.gateRefusal(session, "The vault's door opens only at a gate.");
      continue;
    }
    if (to === "") {
      if (pack.items.some(c => c.rowId === row)) { note ??= "That item has already moved."; continue; }
      const refusal = takeRefusal(z, pack, item);
      if (refusal) { note ??= refusal; continue; }
    } else if (!z.hasRoom(into, item.itemId, cfg.cap, to)) {
      note ??= cfg.full;
      continue;
    }
    const dest = { ...item, equipped: false };
    if (to && z.isGear(dest.itemId)) dest.condition = Math.max(0, Math.round(dest.condition));
    if (!from) pack.items.splice(pack.items.indexOf(item), 1);
    (to ? into : pack.items).push(dest);
    moves.push({ item, from, dest, to });
  }
  if (moves.length) {
    await moveItems(z, session.pubkey, moves, () => {
      session.items = pack.items;
      if (action !== "take") noteKept(session);
    });
  }
  return { note, changed: moves.length > 0 };
}

export async function benchTake(z: ZoneDO, session: Session, row: string): Promise<string | undefined> {
    const atGate = z.gateServes(session);
    const held = (await heldRows(z, session.pubkey, ["lockbox", "vault"], [row])).get(row);
    if (!held) return "It isn't in the box or the vault.";
    if (held.from === "vault" && !atGate) return z.gateRefusal(session, "The vault's door opens only at a gate.");
    const refusal = takeRefusal(z, session, held.item);
    if (refusal) return refusal;
    if (!await withdrawContainer(z.env.DB, row, session.pubkey, held.from)) return "That item has already moved.";
    session.items.push(held.item);
    return undefined;
  }

export async function benchSeal(z: ZoneDO, session: Session, row: string): Promise<string | undefined> {
    // Seal what's on the body, or seal a piece resting in the lockbox in place —
    // the gate's iron reaches into the box. (Vault gear is already sealed.)
    let carried = session.items.find((c) => c.rowId === row);
    if (!carried) {
      carried = (await heldRows(z, session.pubkey, ["lockbox"], [row])).get(row)?.item;
    }
    if (!carried) return "You aren't carrying that.";
    if (carried.serial !== null) return "The seal is already on it.";
    if (z.stackable(carried.itemId, carried.serial, carried.journalId)) {
      return "Trophies and the like carry no title — the gate's lockbox keeps them, no seal needed.";
    }
    await sealOne(z, session, carried);
    return undefined;
  }

// Body-slot reading order — a worn set reads head-to-foot, and stowed gear of
// the same slot clusters instead of scattering.
const SLOT_RANK: Record<string, number> = { weapon: 0, shield: 1, helm: 2, armor: 3, cloak: 4, feet: 5 };

// One deterministic order for every bench column, so a stack always lands in the
// same place and the eye can find it (rome, 2026-07-18: "items are just out of
// order ... easy to lose track"). Kind first — worn gear, stowed gear,
// dressings, food, keys, tender, trophies — then gear by body-slot, then name,
// then seal serial so identical sealed pieces stay stable. The client's own
// section filters (ON YOU / IN THE PACK, BANKED / KEYS / FOOD / TROPHIES) ride
// on top of this and preserve it, so each section comes out sorted.
const kitRank = (e: any): number =>
  e.gear ? (e.equipped ? 0 : 1)
  : e.dressing ? 2 : e.food ? 3 : e.key ? 4 : e.trophy ? 6 : 5;
const sortKit = (arr: any[]): any[] => arr.sort((a, b) =>
  kitRank(a) - kitRank(b)
  || (a.slotRank ?? 9) - (b.slotRank ?? 9)
  || String(a.name).localeCompare(String(b.name))
  || (a.serial ?? 0) - (b.serial ?? 0));

// THE DEAL WINDOW SORTS LIKE THE BENCH (2026-12-20: its rows came in the order
// they were picked up). Same kind order as kitRank, then body slot, then name.
export function dealSort<T extends { itemId: string; name: string }>(z: ZoneDO, arr: T[]): T[] {
  const rankOf = (id: string): number => {
    const t = z.world!.itemTemplates.get(id);
    return z.isGear(id) ? 1 : (t?.staunch ?? 0) > 0 && !t?.edible ? 2 : t?.edible ? 3 : z.isKey(id) ? 4 : z.isTrophy(id) ? 6 : 5;
  };
  const slotOf = (id: string): number => SLOT_RANK[z.world!.itemTemplates.get(id)?.slot ?? ""] ?? 9;
  return arr.sort((a, b) => rankOf(a.itemId) - rankOf(b.itemId) || slotOf(a.itemId) - slotOf(b.itemId) || String(a.name).localeCompare(String(b.name)));
}

export async function sendBench(z: ZoneDO, session: Session, note?: string, sfx?: string): Promise<void> {
    const world = z.world!;
    // THE DEN'S SHELF IS A COLUMN OF THIS MODAL when you are standing under a
    // roof you may keep things in (den.ts). Nothing else about the modal changes
    // — same box, same buttons — and it is gone the moment you step outside.
    const [[lockbox, vault], shelf, keep] = await Promise.all([
      loadHeld(z, session.pubkey, ["lockbox", "vault"], { laid: session.buying?.escrow.map((e) => e.row) }), // by the stack
      den.shelfHere(z, session),
      den.keepHere(z, session), // the cold or the dead: a shelf with no roof
    ]);
    const shelfHeld = shelf?.held ?? keep?.held ?? [];
    const loadouts = await z.savedLoadouts(session.pubkey);
    const spareOf = spareReader(z, session, z.benchGuard(session, "bench work") ? session.items : [...session.items, ...lockbox, ...vault], spares.keptIn(loadouts)); // where a spare may come from (spares.ts)
    const atGate = z.gateServes(session);
    const counts = await lore.copyCounts(z, session, session.items, lockbox, vault, shelfHeld); // " (42 rooms)" after each map and journal, as the text list has it
    // Display only. Match countLooseIn for all repair prices in one pass,
    // and skip it entirely if there is no damaged gear to price.
    let stuff: Map<string, number> | undefined;
    const have = (id: string): number => {
      if (!stuff) {
        stuff = new Map();
        const laid = escrowRows(session);
        for (const pool of [session.items, lockbox, vault]) {
          for (let i = 0; i < pool.length; i++) {
            const c = pool[i];
            const n = looseCount(z, c, laid);
            if (n) stuff.set(c.itemId, (stuff.get(c.itemId) ?? 0) + n);
          }
        }
      }
      return stuff.get(id) ?? 0;
    };
    // Only the template and rolls contribute to heldStat. Keep rolled
    // copies independent and never reuse display data across redraws.
    const plainStats = new Map<string, string>();
    const statOf = (c: CarriedItem): string => {
      const rolled = c.rolledMap?.size;
      const cached = rolled ? undefined : plainStats.get(c.itemId);
      if (cached !== undefined) return cached;
      const text = z.heldStat(c).replace(/^ \(|\)$/g, "");
      if (!rolled) plainStats.set(c.itemId, text);
      return text;
    };
    const ser = (c: CarriedItem, stack: boolean, inPack: boolean) => {
      const t = world.itemTemplates.get(c.itemId);
      const gear = z.isGear(c.itemId);
      const o = inPack ? light.lightOffer(z, session, c) : null;
      return {
        row: c.rowId,
        description: c.itemId === JOB_NOTE ? jobs.noteRead(z, c) : t?.description ?? "", // the note reads out its work, as 'look note' does
        name: z.displayName(c) + (counts.get(c.rowId) ?? ""), // carries its rolled adjective, if any (099), and a copy's count
        rarity: t?.rarity ?? "common",
        slot: t?.slot ?? "",
        sealed: c.serial !== null,
        serial: c.serial,
        stack,
        trophy: z.isTrophy(c.itemId), // cut off a body - not food, not a key, not tender
        key: z.isKey(c.itemId),       // opens something: a cache's key, or the heart
        food: !!t?.edible,            // something you can eat - its own vault shelf, apart from the banked wealth
        dressing: (t?.staunch ?? 0) > 0 && !t?.edible, // binds a wound - sorts with the healing kit
        slotRank: SLOT_RANK[t?.slot ?? ""] ?? 9,       // body-slot order for gear, so worn kit reads head-to-foot
        gear,
        // What the bench can actually mend: the stone wears like gear but
        // nothing refills it (rome) - no repair button to bait a refusal.
        fix: gear && !PAST_MENDING.has(c.itemId),
        mend: atGate && gear && !PAST_MENDING.has(c.itemId) && Math.round(c.condition) < 100 ? mendLine(z, c, have) : "", // what a repair takes, on its own line
        // ...and whether the vice gives anything for it: stone gives nothing
        // (salvageYield), so no scrap button to bait that refusal either.
        salv: (gear || c.itemId === IRON_ID) && viceTakes(z, c),
        equipped: !!c.equipped,
        cond: gear ? c.condition : null,
        spare: gear && Math.round(c.condition) < 100 ? spareOf(c) : "",
        condWord: gear ? (z.conditionWord(c.condition) || "sound") : "",
        // The heart rots on the shelf like it rots in your hand - the vault is
        // cold storage for steel, not for meat. A banked heart reads as the
        // slime it is, instead of pretending to still be a key (rome, 2026-07-13).
        heart: c.itemId === DEEP_HEART ? heartWord(c.acquiredAt) : "",
        fresh: (t?.edible && !FOOD_KEEPS.has(c.itemId)) ? foodWord(c.acquiredAt, c.itemId) : "", // perishable food's age, "" while fresh (flavor)
        // The numbers and every trait, this copy's rolls (099) with the rest: the
        // name folds in only the FIRST of them, as an adjective.
        stat: statOf(c),
        // A light in the pack can be lit or put out from the window, the same
        // words the typed list prints (light.lightOffer). Pack only. A lantern put
        // away still says how much fat is in it (rome, 2026-10-31).
        ...(o ? { lite: o.verb, lit: o.lit, well: o.well ?? "" } : isLantern(c.itemId) ? { well: light.wellCount(c.fuel ?? 0, c.itemId) } : {}),
      };
    };
    // Fungibles collapse to one entry with a count: every row of it from the pack,
    // and from a keeping the oldest, which stands for the rest (restOfStack). The
    // grouped length IS the slot count (one per stack, one per loose item).
    const group = (items: CarriedItem[]) => {
      const out: any[] = [];
      const at = new Map<string, number>();
      for (const c of items) {
        const stack = z.stackable(c.itemId, c.serial, c.journalId);
        if (stack) {
          const key = inspect.stackKey(z, c); // fresh meat and rotten are two stacks
          const index = at.get(key);
          if (index !== undefined) {
            const e = out[index]; e.n += many(c); e.rows.push(c.rowId); continue;
          }
          at.set(key, out.length);
        }
        const e = ser(c, stack, items === session.items) as any; e.n = many(c); e.rows = [c.rowId];
        out.push(e);
      }
      return out;
    };
    const shelfRest = z.slotsUsed(shelfHeld.filter((c) => !z.isGear(c.itemId)), "lockbox");
    const payload = {
      v: 0, t: "bench", open: true, note: note ?? "", sfx: sfx ?? "",
      inGatehouse: z.inGatehouse.has(session.pubkey) && world.entryRooms.has(session.roomId),
      loadouts,
      sheet: z.sheetFor(session), // the paperdoll: gear worn + the combat math it adds up to
      atGate: z.gateServes(session), // vault + seal only shown at a gate that serves you (not a boarded one)
      // The shelf's own accounting is unlike every other column's, because its
      // law is unlike theirs: gear on it is UNLIMITED and everything else is
      // capped, so it reports two numbers rather than one out of a ceiling.
      den: shelf ? 1 : 0,
      keep: keep ? 1 : 0,
      denName: shelf ? z.world!.rooms.get(shelf.den.roomId)!.name : keep?.name ?? "",
      shelf: sortKit(group(shelfHeld)),
      shelfGear: shelfHeld.filter((c) => z.isGear(c.itemId)).length,
      shelfRest, denCap: den.denCap(shelf?.den),
      pack: sortKit(group(session.items)),
      // a lit torch is spent into your hand and is no longer a pack row, but it
      // can still be put out from here
      torchInHand: light.torchInHand(session),
      lockbox: sortKit(group(lockbox)),
      vault: sortKit(group(vault)),
      packCap: z.packCap(session), lockboxCap: LOCKBOX_CAP, vaultCap: VAULT_CAP,
      // Slot accounting is the SERVER's now, for every column: food rides free in
      // the pack, stacks 8-to-a-slot in the lockbox, and rides free in the vault -
      // none of which the client can get by counting rows. It just shows these.
      packUsed: z.slotsUsed(session.items, "pack"),
      lockboxUsed: z.slotsUsed(lockbox, "lockbox"),
      vaultUsed: z.slotsUsed(vault, "vault"),
      // The pack's food is a COUNT cap of its own, sitting apart from the slots.
      packFood: z.packFood(session), packFoodCap: PACK_FOOD_CAP,
      // What you weigh (2026-12-04): the whole load, the worn part and the pack's share.
      loadKg: Math.round(z.loadOf(session) * 10) / 10, wornKg: Math.round(z.wornWeight(session) * 10) / 10, packKg: Math.round(z.packWeight(session) * 10) / 10,
    };
    try {
      const encoded = JSON.stringify(payload);
      session.ws.send(encoded);
      if (z.activity) { z.activity.benchDraws++; z.activity.benchChars += encoded.length; }
    } catch {}
  }

  // Two tiers of keeping, one engine. The lockbox is the run closet (8 slots,
  // takes anything, sealed or raw); the vault is the bank (50 slots, sealed
  // gear plus raw fungibles — everything but unsealed gear). Both live at the
  // gate, both are beyond death's reach.
export function storeCfg(z: ZoneDO, key: "lockbox" | "vault") {
    if (key === "vault") {
      return {
        container: "vault", cap: VAULT_CAP, sealedOnly: true, kind: "vault", freeStacks: true,
        absent: "The vault's riveted door is set deep in the gatehouse. It is not here.",
        empty: "The vault stands open around nothing.",
        header: "The vault holds",
        full: `The vault is full. It holds ${VAULT_CAP} sealed things, and asks no more. (Trophies and the like cost it nothing.)`,
        put: (n: string) => `You lay ${n} in the vault. The iron door swings shut over it.`,
        feed: "swings the vault door, and seals it again.",
        takeEmpty: "Draw what out? ('vault' alone shows what it holds.)",
        holdsNot: "The vault holds nothing like that.",
        take: (n: string) => `You draw ${n} from the vault. It rides with you now — and so do its risks.`,
      };
    }
    return {
      container: "lockbox", cap: LOCKBOX_CAP, sealedOnly: false, kind: "lockbox", freeStacks: false,
      absent: "Your lockbox is set into the gatehouse wall. It is not here.",
      empty: "Your lockbox is bolted shut around nothing.",
      header: "Your lockbox holds",
      full: `Your lockbox is full. It holds ${LOCKBOX_CAP} things and holds them well. (The vault takes more, and seals what it takes.)`,
      put: (n: string) => `You drop ${n} in the iron box, and it clicks shut. Whatever happens to you, this is beyond it.`,
      feed: "opens an iron lockbox, and closes it.",
      takeEmpty: "Take what out? ('stash' alone shows the box.)",
      holdsNot: "The box holds nothing like that.",
      take: (n: string) => `You take ${n} back from the box. It rides with you now — and so do its risks.`,
    };
  }

export async function cmdStore(z: ZoneDO, session: Session, arg: string, key: "lockbox" | "vault"): Promise<void> {
    const world = z.world!;
    const cfg = storeCfg(z, key);
    // The lockbox rides with you — reach it anywhere. The vault is the bank, bolted
    // into the gatehouse; you can only deposit there at a gate.
    if (key === "vault" && !z.gateServes(session)) return z.send(session, z.gateRefusal(session, cfg.absent));
    const [held] = await loadHeld(z, session.pubkey, [cfg.container]);
    if (!arg) {
      if (held.length === 0) return z.send(session, cfg.empty);
      // Match the bench modal: fungibles collapse to one line with a count, and
      // the header counts SLOTS (what the cap is actually measured in), not rows.
      const lines = [`${cfg.header} (${z.slotsUsed(held, cfg.container as "lockbox" | "vault")}/${cfg.cap}):`];
      const counts = new Map<string, number>();
      for (const c of held) {
        if (z.stackable(c.itemId, c.serial, c.journalId)) counts.set(c.itemId, (counts.get(c.itemId) ?? 0) + many(c));
      }
      const stackLines: string[] = [];
      const trophyLines: string[] = [];
      const keyLines: string[] = [];
      for (const [id, n] of counts) {
        const t = world.itemTemplates.get(id);
        const line = `  ${t ? t.name : id}${n > 1 ? ` (x${n})` : ""}${z.itemStat(t)}`;
        (z.isKey(id) ? keyLines : z.isTrophy(id) ? trophyLines : stackLines).push(line);
      }
      const gearLines: string[] = [];
      for (const c of held) {
        if (z.stackable(c.itemId, c.serial, c.journalId)) continue; // stacked above
        const t = world.itemTemplates.get(c.itemId);
        // Sealed gear wears now (slower) — show the seal AND the wear together.
        const bits: string[] = [];
        if (c.serial !== null) bits.push(`sealed #${c.serial}`);
        if (t && t.slot !== "") bits.push(z.conditionWord(c.condition) || "sound");
        const tag = bits.length ? ` — ${bits.join(", ")}` : "";
        gearLines.push(`  ${t ? t.name : c.itemId}${z.heldStat(c)}${tag}`);
      }
      // In the vault the trophies settle to the BOTTOM (they cost it no slot);
      // everything else — sealed gear, food, keys, tender — reads first.
      if (cfg.freeStacks) {
        lines.push(...gearLines, ...stackLines);
        if (keyLines.length) lines.push("  — keys —", ...keyLines);
        if (trophyLines.length) lines.push("  — trophies —", ...trophyLines);
      } else {
        lines.push(...stackLines, ...keyLines, ...trophyLines, ...gearLines);
      }
      return z.send(session, lines.join("\n"));
    }
    // Bank/stash from the pack — or, for the vault, name a sealed thing resting
    // in the lockbox and send it straight in, no round-trip through the pack
    // (parity with the bench modal's lockbox → vault shortcut; gate-gated above).
    let carried = z.findCarried(session, arg);
    let fromContainer = false;
    if (!carried && key === "vault") {
      const [box] = await loadHeld(z, session.pubkey, ["lockbox"]);
      const found = box.find((c) => {
        const t = world.itemTemplates.get(c.itemId);
        return t ? nameMatches(t.name, arg) : false;
      });
      if (found) { carried = found; fromContainer = true; }
    }
    if (!carried) return z.send(session, "You carry nothing like that.");
    if (!z.hasRoom(held, carried.itemId, cfg.cap, cfg.container as "lockbox" | "vault")) return z.send(session, cfg.full);
    // ...and typed, the same: the vault seals unsealed gear on the way in.
    if (cfg.sealedOnly && carried.serial === null && !z.stackable(carried.itemId, carried.serial, carried.journalId)) {
      const serial = await sealOne(z, session, carried);
      z.send(session, `The gate's seal goes on it first — #${serial}.`);
    }
    const tmpl = world.itemTemplates.get(carried.itemId)!;
    // Flush its worn condition before it leaves the body, so the box/vault
    // holds the true value; setContainer clears the equipped flag.
    if (z.isGear(carried.itemId)) await setItemCondition(z.env.DB, carried.rowId, carried.condition);
    if (!fromContainer) { // came off the body/pack; a lockbox row just changes containers
      carried.equipped = false;
      session.items.splice(session.items.indexOf(carried), 1);
    }
    await setContainer(z.env.DB, carried.rowId, cfg.container);
    z.send(session, cfg.put(tmpl.name), "sfx-box");
    noteKept(session);
    // Banking at a gate happens behind the door (gatehouse); a mid-dungeon lockbox
    // crouch happens in the open. The witnesses follow: gatehouse folk, or the room.
    if (z.outOfWorld(session)) gatehouseFeed(z, `${session.name} ${cfg.feed}`, session.pubkey);
    else z.roomFeed(session.roomId, `${session.name} ${cfg.feed}`, session.pubkey, false);
    z.sendCtx(session);
  }

// ---- the dying hand ----
// Death drops everything carried, sealed included; that law does not move. What
// moves is ONE reflex before the dark: a wanderer going down shoves their chart
// and their book into the lockbox, and the box keeps what the stones would have
// taken.
//
// WHY THESE TWO AND NOTHING ELSE. Gear is replaceable, and losing it is the
// whole wager of a run — a sword costs a sword. A surveyor's map and a hunter's
// journal aren't loot, they're a RECORD, written a room and a kill at a time
// across many delves, and there is no counter anywhere that sells the hours
// back. Losing a half-inked chart costs you every descent that inked it.
//
// It is not free and it is not a promise:
//   - the lockbox must have a free slot. A full box saves nothing, and that is
//     the wanderer's own housekeeping, not the dungeon going soft.
//   - ONE chart and ONE book, the fullest of each. The reflex is for the record
//     you have been keeping, not a mule-load of spare copies ferried through
//     death.
//   - the room WATCHES it happen, so a killer standing over the body knows why
//     the chart isn't in the spill. The mercy is visible, not a silent theft
//     from whoever won the fight.
//
// "Fullest" is measured in the work that went into it, not in trade value.
async function chartWork(z: ZoneDO, victim: Session, c: CarriedItem): Promise<number> {
  // A finished chart holds no ink at all — it is complete by definition (mig
  // 182), so it outranks any partial copy.
  if (c.itemId === FULL_MAP) return Number.MAX_SAFE_INTEGER;
  if (!c.journalId) return 0; // a blank copy nobody has walked with yet
  const cached = victim.mapInk?.get(c.journalId);
  const inked = cached ? cached.size : await mapInkCount(z.env.DB, c.journalId);
  // Ink is the measure; the surveyor's hand only breaks a tie against a crude
  // copy, which draws the same rooms and lies about some of them.
  return inked * 10 + (c.itemId === DETAILED_MAP ? 1 : 0);
}

async function bookWork(z: ZoneDO, c: CarriedItem): Promise<number> {
  if (!c.journalId) return 0;
  const rows = await journalLoad(z.env.DB, c.journalId);
  // Species recorded is the real measure of a book; kills logged breaks ties
  // between two books that have met the same number of things.
  return rows.length * 1000 + rows.reduce((n, r) => n + r.kills, 0);
}

export async function deathStash(z: ZoneDO, victim: Session): Promise<string[]> {
  const world = z.world!;
  const charts = victim.items.filter((c) => MAP_ITEMS.has(c.itemId));
  // The book rail is the journalId minus the maps that share it (097) — same
  // test the kill-logger uses, so a new kind of book is covered the day it exists.
  const books = victim.items.filter((c) => c.journalId && !NOT_A_BOOK.has(c.itemId));
  if (!charts.length && !books.length) return [];

  let chart: CarriedItem | null = null, chartBest = -1;
  for (const c of charts) {
    const w = await chartWork(z, victim, c);
    if (w > chartBest) { chartBest = w; chart = c; }
  }
  let book: CarriedItem | null = null, bookBest = -1;
  for (const c of books) {
    const w = await bookWork(z, c);
    if (w > bookBest) { bookBest = w; book = c; }
  }

  const [held] = await loadHeld(z, victim.pubkey, ["lockbox"]);
  const saved: string[] = [];
  // THE WHY, WRITTEN DOWN (2026-11-07): a map and a book went onto a stiff body
  // with the box showing room, and nothing on record said why. Every dying hand
  // that carries one logs what it found and what it did with it.
  const why: string[] = [`charts=${charts.length}(${charts.map((c) => c.itemId).join("|")}) best=${chart?.itemId ?? "none"}:${chartBest}`,
    `books=${books.length}(${books.map((c) => c.itemId).join("|")}) best=${book?.itemId ?? "none"}:${bookBest}`,
    `box=${held.reduce((n, c) => n + many(c), 0)} rows/${z.slotsUsed(held, "lockbox")} slots of ${LOCKBOX_CAP}`];
  // The chart goes in first when only one slot is left. A book fills wherever
  // you fight; a chart only fills where you WALK, and walking somewhere new is
  // the slower half of this world to redo.
  for (const c of [chart, book]) {
    if (!c) continue;
    // Both are loose, single-slot things — if the first won't fit, neither will
    // the second, and the stones get them the way they always did.
    if (!z.hasRoom(held, c.itemId, LOCKBOX_CAP, "lockbox")) { why.push(`no room for ${c.itemId}`); break; }
    const at = victim.items.indexOf(c);
    if (at === -1) { why.push(`${c.itemId} not in hand`); continue; }
    victim.items.splice(at, 1);
    c.equipped = false;
    await setContainer(z.env.DB, c.rowId, "lockbox"); // container != '' — the death sweep no longer deletes the row
    held.push(c);
    saved.push(world.itemTemplates.get(c.itemId)?.name ?? c.itemId);
    why.push(`saved ${c.itemId}`);
  }
  console.log(`dying hand ${victim.name} in ${victim.roomId}: ${why.join("; ")}`);
  return saved;
}

// A COUNT ON THE KEEPING VERBS (rome, 2026-10-20: "we need a way to move
// quantity"; the window's stack count, typed). 'unvault 6 leather', 'vault all
// scrap', 'fetch 3 wood' - the same verb run that many times, stopping the
// moment it says something other than what the first move said (the pack is
// full, the stack ran out). Every confirmation it gives - to you, and the line
// the room or the gatehouse sees about you - folds into one, with the count.
export const KEEP_COUNT_MAX = 50;
export async function counted(z: ZoneDO, session: Session, arg: string, run: (arg: string) => Promise<void>): Promise<void> {
  const m = /^(\d+|all)\s+(.+)$/i.exec(arg.trim());
  const n = m ? (m[1].toLowerCase() === "all" ? KEEP_COUNT_MAX : Math.min(KEEP_COUNT_MAX, parseInt(m[1], 10))) : 1;
  if (!m || n <= 1) return run(m ? m[2] : arg);
  const rest = m[2], mine = session.name + " ";
  type Held = { kind: "send"; s: Session; text: string; cls?: string; speaker?: { name: string; pk: string } }
    | { kind: "feed"; args: Parameters<ZoneDO["roomFeed"]> };
  const held: Held[] = [];
  const send = z.send, feed = z.roomFeed;
  z.send = function (s, text, cls, speaker, sounds) {
    if (s === session || text.startsWith(mine)) held.push({ kind: "send", s, text, cls, speaker });
    else send.call(z, s, text, cls, speaker, sounds);
  };
  z.roomFeed = function (...args: Parameters<ZoneDO["roomFeed"]>) {
    if (typeof args[1] === "string" && args[1].startsWith(mine)) held.push({ kind: "feed", args });
    else feed.apply(z, args);
  };
  let first: string | undefined;
  try {
    for (let i = 0; i < n; i++) {
      const at = held.length;
      await run(rest);
      const said = held.slice(at).find((h) => h.kind === "send" && h.s === session) as { text: string } | undefined;
      if (!said) break;
      if (first === undefined) first = said.text;
      else if (said.text !== first) break;
    }
  } finally {
    z.send = send; z.roomFeed = feed;
  }
  // fold each run of the same line into one, marked with how many times it was said
  const key = (h: Held) => h.kind === "send" ? "s|" + h.s.pubkey + "|" + h.text + "|" + (h.cls ?? "") : "f|" + h.args[0] + "|" + h.args[1];
  const seen = new Map<string, number>(), order: Held[] = [];
  for (const h of held) { const k = key(h); if (!seen.has(k)) order.push(h); seen.set(k, (seen.get(k) ?? 0) + 1); }
  for (const h of order) {
    const times = seen.get(key(h))!, tail = times > 1 ? ` (\u00d7${times})` : "";
    if (h.kind === "send") send.call(z, h.s, h.text + tail, h.cls, h.speaker);
    else { const a = [...h.args] as Parameters<ZoneDO["roomFeed"]>; a[1] = a[1] + tail; feed.apply(z, a); }
  }
}
export async function cmdRetrieve(z: ZoneDO, session: Session, arg: string, key: "lockbox" | "vault"): Promise<void> {
    const world = z.world!;
    const cfg = storeCfg(z, key);
    if (key === "vault" && !z.gateServes(session)) return z.send(session, z.gateRefusal(session, cfg.absent));
    const [held] = await loadHeld(z, session.pubkey, [cfg.container]);
    if (held.length === 0) return z.send(session, cfg.empty);
    if (!arg) return z.send(session, cfg.takeEmpty);
    const entry = held.find((c) => {
      const t = world.itemTemplates.get(c.itemId);
      return t ? nameMatches(t.name, arg) : false;
    });
    if (!entry) return z.send(session, cfg.holdsNot);
    const tmpl = world.itemTemplates.get(entry.itemId)!;
    if (z.foodCapped(session, entry.itemId)) return z.send(session, z.foodFullNote());
    if (z.torchCapped(session, entry.itemId)) return z.send(session, z.torchFullNote());
    if (z.dressingCapped(session, entry.itemId)) return z.send(session, z.dressingFullNote());
    if (!z.packRoom(session, entry.itemId)) return z.send(session, `Your pack is full (${z.packCap(session)} slots). Make room first.`);
    if (!await withdrawContainer(z.env.DB, entry.rowId, session.pubkey, cfg.container)) return z.send(session, "That item has already moved.");
    delete entry.n; // one of the stack, in hand
    session.items.push(entry);
    z.send(session, cfg.take(tmpl.name), "gain sfx-box");
    z.sendCtx(session);
  }
// ============================================================================
// THE GATEHOUSE — the sanctuary behind the door
// ============================================================================
// Four doors, one fire. Whichever gate you came in by, `in` puts you in the
// SAME room: the keeper is one man and it is his house. Everyone who steps out
// of the dungeon lands next to everyone else who did.
//
// In here you are out of the world (no creature paths in, no blade reaches you)
// but you are PRESENT — the room names who's in it, and the input line is a
// mouth. Known verbs still command; anything else you type is simply spoken.
//
// And it never touches the wire: gatehouse talk is broadcast over the live
// sockets and nowhere else. No D1 row, no Nostr event, no relay. What's said
// behind the door stays behind the door.

// Everyone standing in the gatehouse, whichever door they used.
// THE KEEPER LOOKS UP (zone-data.KEEPER_NODS). Called on a real entry through
// the door, never on a lateral step to the hatch or the bench — he notices the
// DOOR, not you moving about a room he already knows you are in.
//
// It is deliberately a room line and not a line to the arrival: he does not
// greet anybody, and the person who just walked in reads it the same way as
// everyone already sitting there. That is the difference between a barman and
// a doorman, and it is the whole of what rome asked for when he said "soft".
export function keeperNods(z: ZoneDO, arrival: Session): void {
  const now = Date.now();
  if (now - z.keeperNodAt < KEEPER_NOD_EVERY_MS) return; // one room, one gesture at a time
  if (!chance(KEEPER_NOD_ODDS)) return;                  // and mostly, nothing
  z.keeperNodAt = now;
  // Anyone else already behind the door? Then the room is what he is minding,
  // and the door only gets the corner of his eye.
  const others = gatehouseFolk(z).filter((s) => s.pubkey !== arrival.pubkey).length;
  const line = pick(others > 0 ? KEEPER_NODS_BUSY : KEEPER_NODS);
  // "amb" is right here and wrong for his STORY: a gesture is scenery and may be
  // hushed for a new player under the tutorial, where losing the opening line of
  // a region's telling would be a real loss (see lore.keeperTells).
  // His nod is the room's turn: nobody hears the fire on top of it.
  for (const s of gatehouseFolk(z)) { z.send(s, line, "amb"); s.lastAmbientAt = now; }
}

export function gatehouseFolk(z: ZoneDO): Session[] {
  return [...z.sessions.values()].filter((s) => z.outOfWorld(s) && !s.linkdeadUntil && s.ws.readyState === 1);
}

// The tavern's only channel. In memory, over the sockets, gone when it's said.
export function gatehouseFeed(z: ZoneDO, text: string, exceptPubkey?: string, cls?: string, speaker?: { name: string; pk: string }, except2?: string): void {
  for (const s of gatehouseFolk(z)) {
    if (s.pubkey === exceptPubkey || (except2 && s.pubkey === except2)) continue;
    z.send(s, text, cls, speaker);
  }
}

export function gatehouseSay(z: ZoneDO, session: Session, raw: string): void {
  if (SECRET_INPUT.test(raw) || /^\s*login(?:\s|$)/i.test(raw)) return z.send(session, "Private keys are never spoken here. Refresh before signing in.");
  const msg = raw.trim().slice(0, 240);
  if (!msg) return;
  const line = `${session.name} says: ${msg}`;
  z.send(session, `You say: ${msg}`, "say");
  gatehouseFeed(z, line, session.pubkey, "say", { name: session.name, pk: session.pubkey });
  // The room hears it over the sockets, instantly — and that's the whole of
  // it now (rome, 2026-07-21), same drop as `say` out in the dark: no "gpub"
  // frame back to the speaker's client, nothing reaches a relay in any form.
}

// THE SLATE BY THE HATCH (rome, 2026-10-18): the keeper is the world's weather
// man - his gatehouses stand at every gate - and this is how he tells it: the
// sky chalked up ground by ground. He does not recite it; you read it (the slate
// was chosen over a spoken report, so nothing said aloud in here sets him off).
function skyWords(z: ZoneDO): Map<string, string[]> {
  const out = new Map<string, string[]>();
  const add = (b: string, w: string) => { const l = out.get(b) ?? []; if (!l.includes(w)) l.push(w); out.set(b, l); };
  const on = (id: string) => { const st = z.events.get(id); return st && st.phase !== "idle" && st.bands?.length ? st : null; };
  const rain = on("rain");
  if (rain) for (const b of rain.bands!) add(b, rain.phase === "telegraph" ? "rain coming" : rain.phase === "active" ? (rain.data === "settled" ? "rain, the long kind" : "showers") : "");
  const storm = on("storm");
  if (storm && (storm.phase === "telegraph" || storm.phase === "active")) add(storm.bands![0], "storm");
  const fog = on("fog");
  // COMING IS NOT HERE (2026-12-01 audit): fog, cold and wind were chalked up
  // through their warning too, a minute before any of it reached the ground.
  // Rain always had its "rain coming"; the other three say so the same way.
  if (fog && fog.phase !== "aftermath") for (const b of fog.bands!) add(b, fog.phase === "telegraph" ? "fog coming" : "fog");
  const snow = on("snow");
  if (snow && snow.phase !== "aftermath") for (const b of snow.bands!) add(b, snow.phase === "telegraph" ? "snow coming" : "snow falling");
  const cold = on("cold");
  if (cold && cold.phase !== "aftermath") {
    const frost = cold.data === HARD_FROST ? "hard frost" : "cold";
    for (const b of cold.bands!) add(b, cold.phase === "telegraph" ? frost + " coming" : frost);
    add("deep", cold.data === HARD_FROST ? "colder still" : "cold");
  }
  const wind = on("wind");
  if (wind && wind.phase !== "aftermath") for (const b of wind.bands!) add(b, wind.phase === "telegraph" ? "wind getting up" : "wind");
  const cloud = z.events.get("clouddown");
  if (cloud && cloud.phase === "active") add("mountain", "cloud down");
  if (z.snowUntil > Date.now()) add("mountain", "snow lying");
  // ...and lying where it is not falling any more (where it falls, "snow falling" says it).
  const falling = snow && snow.phase !== "aftermath" ? snow.bands! : [];
  for (const [b, until] of Object.entries(z.snowLow ?? {})) if (until > Date.now() && !falling.includes(b)) add(b, "snow lying");
  for (const [k, v] of z.events) {
    if (!k.startsWith("after:") || v.until <= Date.now()) continue;
    const b = k.slice(6);
    if (!(rain && rain.phase === "active" && rain.bands!.includes(b))) add(b, "wet");
  }
  for (const [b, l] of out) { const w = l.filter(Boolean); if (w.length) out.set(b, w); else out.delete(b); }
  return out;
}
export // What is overhead, the keeper's calendar (rome, 2026-10-18: the full moon and
// the blood one belong on the slate too - and as an estimate, not a count).
// The sun's state by day, the moon's by night, then roughly how far off the
// next full moon is. A full moon or a blood one is named when it is up.
function fullMoonIn(now = Date.now()): number { const p = moonPhase(now); return isFullMoon(now) ? 0 : MOON_FULL_EVERY - p; }
function moonWhen(now = Date.now()): string {
  const n = fullMoonIn(now);
  return n === 0 ? (isNight(now) ? "" : "full moon tonight")
    : n <= 2 ? "full moon soon" : n <= 5 ? "full moon a few nights off" : "full moon a long way off";
}
function overhead(now = Date.now()): string {
  const e = eclipsePhase(now);
  const sky = e === "telegraph" ? "the sun failing" : e === "active" ? "the sun gone out" : e === "aftermath" ? "the sun coming back"
    : !isNight(now) ? "day" : isBloodMoon(now) ? "a blood moon" : fullMoonIn(now) === 0 ? "full moon" : "night";
  const when = moonWhen(now);
  return when ? `${sky}; ${when}` : sky;
}
// THE HOUR (rome, 2026-10-21: the slate gave the sky but never the time of day).
// The day's five light bands as the sky draws them, and the night in thirds.
function hourWord(now = Date.now()): string {
  if (!isNight(now)) return ["dawn", "morning", "midday", "afternoon", "dusk"][skyBand(now)];
  const f = halfFrac(now);
  return f < 1 / 3 ? "evening" : f < 2 / 3 ? "the dead of night" : "the small hours";
}
// What the slate is, for `look slate`; what is on it is `slate` (slateText).
const SLATE_LOOK = "A slate on a nail beside the hatch, in a frame of split ash gone dark where hands have taken it down and hung it up again. The face is grey with chalk wiped and written over so often the old words still show through, and the keeper keeps the sky on it, ground by ground, in a square hand. ('slate' to read it)";
export function slateText(z: ZoneDO): string {
  const words = skyWords(z);
  // THE OUTSIDE ONLY (rome, 2026-11-19): no rows for the Halls or the Deep. The gates
  // are the open ground and Assart End is the wood, each on its ground's one row,
  // carrying the weather of both.
  const SLATE_SKIPS = new Set(["upper", "deep", "cave"]); // and the cave under the wood (2026-11-22): no weather reaches it
  const SLATE_PART_OF: Record<string, string> = { gate: "out", den: "wood" };
  const bands = events.weatherGrounds(z).bands;
  const grounds = [...new Set([...bands.map((b) => SLATE_PART_OF[b] ?? b)])]
    .filter((b) => !SLATE_SKIPS.has(b))
    .sort((a, b) => Object.keys(REGION_LABELS).indexOf(a) - Object.keys(REGION_LABELS).indexOf(b));
  const sky = (b: string) => [...new Set([...(words.get(b) ?? []),
    ...Object.entries(SLATE_PART_OF).filter(([, to]) => to === b).flatMap(([part]) => words.get(part) ?? [])])];
  const rows = grounds.map((b) => `  ${REGION_LABELS[b] ?? b} — ${(sky(b).length ? sky(b) : ["clear"]).join(", ")}`);
  return ["A slate hangs by the hatch with the sky chalked on it in the keeper's square hand, wiped and written over so often the old words still show through:",
    `  The hour — ${hourWord()}`, `  Overhead — ${overhead()}`, ...rows].join("\n");
}

// ---- THE BOARD ----
//
// Notices weather off after a week. Pruned on every read and every write rather
// than on a clock: the board is only ever looked at from in here, so there is
// nothing to sweep in the background and nothing to get out of step.
function boardLive(z: ZoneDO): { name: string; words: string; at: number }[] {
  const cut = Date.now() - BOARD_LIFE_MS;
  if (z.board.some((n) => n.at <= cut)) z.board = z.board.filter((n) => n.at > cut);
  return z.board;
}

// How old a notice is, in the only precision that matters. A warning's age is
// most of its worth — "the woodward's moved west" is worth acting on today and
// worth nothing next week — so every line wears its age where you can't miss it.
function boardAge(at: number): string {
  const mins = Math.floor((Date.now() - at) / 60_000);
  if (mins < 60) return mins <= 1 ? "just now" : `${mins} minutes back`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return hours === 1 ? "an hour back" : `${hours} hours back`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "a day back" : `${days} days back`;
}

// How many notices are actually readable right now — the chip builder is
// synchronous and must not be the thing that prunes, so it only counts.
export function boardCount(z: ZoneDO): number {
  const cut = Date.now() - BOARD_LIFE_MS;
  return z.board.reduce((n, x) => n + (x.at > cut ? 1 : 0), 0);
}

export function boardRead(z: ZoneDO, session: Session): void {
  const live = boardLive(z);
  if (!live.length) {
    return z.send(session, "A square of cork and boards by the hatch, studded all over with old pin-holes and holding nothing at all. Whatever was on it has been taken down or rotted off. ('post <words>' to pin one up)", "study");
  }
  const lines = [`Pinned to the board by the hatch, the newest at the top:`];
  const newestFirst = [...live].reverse();
  newestFirst.forEach((n, i) => {
    lines.push(`  ${i + 1}. "${n.words}"`);
    lines.push(`     — ${n.name}, ${boardAge(n.at)}`);
  });
  lines.push(`(${live.length} of ${BOARD_CAP}. 'post <words>' pins one; 'tear <number>' takes one down. Nothing here is checked by anybody.)`);
  z.send(session, lines.join("\n"), "study");
}

export async function boardPost(z: ZoneDO, session: Session, arg: string): Promise<void> {
  const words = arg.replace(/[\r\n\t]+/g, " ").replace(/"/g, "'").trim();
  if (!words) return z.send(session, `Post what? ('post <words>', up to ${BOARD_MAX_LEN} characters)`);
  if (words.length > BOARD_MAX_LEN) {
    return z.send(session, `${words.length} characters, and the scrap of paper takes ${BOARD_MAX_LEN}. Say it shorter.`);
  }
  const live = boardLive(z);
  live.push({ name: session.name, words, at: Date.now() });
  // The board is finite. A new notice crowds the oldest off the bottom — which
  // is the only pressure on it besides the week, and it means a busy board
  // forgets faster than a quiet one, exactly like a real one does.
  const crowded = live.length > BOARD_CAP ? live.splice(0, live.length - BOARD_CAP) : [];
  z.board = live;
  z.send(session, `You pin it up where it will be read: "${words}"`
    + (crowded.length ? ` The oldest notice comes down to make the room — ${crowded[0].name}'s, and nobody will miss it.` : ""), "study");
  gatehouseFeed(z, `${session.name} pins something to the board.`, session.pubkey);
  await z.persist();
}

export async function boardTear(z: ZoneDO, session: Session, arg: string): Promise<void> {
  const live = boardLive(z);
  if (!live.length) return z.send(session, "There is nothing on the board to take down.");
  const n = parseInt(arg.trim(), 10);
  if (!Number.isFinite(n) || n < 1 || n > live.length) {
    return z.send(session, `Tear which? They are numbered on the board — 'tear 1' through 'tear ${live.length}'.`);
  }
  // Numbered as READ: newest first. The list underneath is oldest-first.
  const gone = live[live.length - n];
  z.board = live.filter((x) => x !== gone);
  // ANYONE takes down ANYTHING. No ownership test on purpose — see zone-data
  // BOARD_*: the decay and this are the whole moderation story, and a wall you
  // need permission to clean is not the room's wall, it is somebody's.
  const mine = gone.name === session.name;
  z.send(session, mine
    ? `You take your own notice back down and put it in the fire: "${gone.words}"`
    : `You pull it off the board, pin and all: "${gone.words}" — ${gone.name}'s. It goes in the brazier.`, "study");
  gatehouseFeed(z, `${session.name} tears something off the board and drops it in the fire.`, session.pubkey);
  await z.persist();
}

/**
 * THE FIXTURES OF THE GATEHOUSE. Everything describeGatehouse names, and the
 * handful of words a player reaches for when they mean the room itself.
 *
 * Returns null for anything that isn't here, which is what sends the line back
 * to being speech — the mouth is still the default, this only stops the room's
 * OWN furniture being shouted at the fire.
 */
function gatehouseFixture(z: ZoneDO, session: Session, target: string): string | null {
  const t = target.toLowerCase().replace(/^(the|at|a)\s+/, "").trim();
  const is = (...words: string[]) => words.includes(t);

  // The wall chart. 'carve' and 'study' answer here too: the room's own line
  // names those two words, so they are what a player types when they mean the
  // wall — and being told to say them out loud instead is a small insult.
  if (is("wall", "chart", "wall chart", "plaster", "frame", "carve", "study", "marks", "scratches")) {
    const marks = [...z.wallOf(session.pubkey)].filter((r) => z.world!.rooms.has(r)).length;
    return marks === 0
      ? "A stretch of the wall by the door, plastered smooth and scored with an empty frame — corners, a scale, and nothing inside them. Other hands have been at it: chalk over chalk, none of it yours, none of it legible to you. Your own corner is bare. ('carve' what you've walked)"
      : `Plaster gone grey with handling, layered over with other people's chalk — and inside it, in your own hand, ${marks} halls. You can read yours and only yours; the rest is somebody else's walking, and it may as well be weather. ('study' to read your chart; 'carve' to add what you've walked)`;
  }
  // THE MAN, not his shutter. `look keeper` answered with the hatch's own
  // description — a slab of banded oak — which is not what anybody means when
  // they look at the person they have been trading with for weeks.
  if (is("keeper", "barman", "him", "man", "landlord")) {
    // AND THE MAN IS HOW YOU FIND THE GAME (rome, 2026-08-12). The bones used to
    // announce themselves with a chip in the tray, which is the wrong way round
    // for this room: everything else in the gatehouse is discovered by looking at
    // it, and a game of dice is something you notice a barman keeps, not a button
    // the world hands you. So he carries it, and the bowl's own state does the
    // teaching — an empty bowl says plainly that he has nothing to put up.
    // AND HE TELLS YOU HOW IT IS PLAYED. Naming the game without the rules is
    // what the chip's removal left behind: you learned a game existed and then
    // had to guess at it, or type 'dice' and be dealt into a hand you did not
    // understand. He is the only place a first-timer will look, so the rules
    // live here, read from the one table that also feeds the bowl and the
    // opening cast (DICE_RULES).
    const bowl = z.keeperBowl.length
      ? `Under his elbow there is a shallow bowl with five old bones in it, and ${z.keeperBowl.length === 1 ? "a trophy" : `${z.keeperBowl.length} trophies`} underneath them that he did not walk out and kill. He will roll you for them if you ask.`
      : "Under his elbow there is a shallow bowl with five old bones in it and nothing else. He will roll you for nothing if you ask, though he has nothing to put up against a stake just now.";
    return "You cannot see much of him and you never have: the hatch is at chest height and shut, and what shows is a pair of forearms, a rag going round the inside of a cup, and the top of a head bent over work that does not need doing. "
      + "He knows the sound of the door. He has never once asked your name, and he has never once got your order wrong.\n"
      + bowl + "\n"
      + DICE_RULES.map((l) => "  " + l).join("\n") + "\n"
      + "  'dice' takes them up against him for nothing; 'dice <trophy>' stakes one against his bowl.";
  }
  if (is("hatch", "shutter", "keepers hatch", "keeper's hatch", "counter")) {
    const want = wantedItem(z);
    return "A shutter of banded oak set into the far wall at chest height, closed. There is a worn place on the sill where hands have rested, and a deeper one where things have been slid across. Whoever is behind it does not open it to be looked at."
      + (want ? ` Chalked across the boards, in a hand that presses hard: WANTED ${isNight() ? "TONIGHT" : "TODAY"} — ${want.name}, double in trade.` : "")
      + " ('barter' opens it)";
  }
  if (is("slate", "weather slate", "keepers slate", "keeper's slate", "sky", "weather")) return SLATE_LOOK;
  if (is("board", "notices", "notice", "cork", "notice board", "posts")) {
    const live = boardLive(z);
    return live.length === 0
      ? "A square of cork and old boards hung beside the hatch, studded all over with pin-holes and holding nothing. ('post <words>' to pin one up)"
      : `A square of cork and old boards beside the hatch, ${live.length === 1 ? "holding a single notice" : `shingled with ${live.length} notices`}, pinned over each other at every angle. ('board' to read them)`;
  }
  if (is("bench", "seat")) {
    return "A long bench under the hatch, worn to a shine down the middle and gouged all along the front edge — a hundred people's boots, and a hundred people's knives, waiting for the same shutter to open.";
  }
  // The bones. 'dice' answers here for the same reason 'carve' does: the bowl is
  // named in the room, so it has to answer to being looked at.
  if (is("bones", "dice", "bowl", "gaming bowl", "wooden bowl")) {
    const bowl = z.keeperBowl.length;
    return "A shallow wooden bowl on the end of the bench with five old bones in it, yellowed and worn round at the corners, each one pipped by hand and none of them quite matching. "
      + (bowl === 0
        ? "There is nothing else in the bowl. Whatever the keeper had, somebody has already won it off him."
        : `Underneath them, ${bowl === 1 ? "one trophy" : `${bowl} trophies`}, cut off things that are dead and lost by people who sat where you are sitting.`)
      + " ('dice' to take them up)";
  }
  if (is("brazier", "coals", "fire", "flame", "embers", "hearth")) {
    return "An iron basket on three legs, standing in a dish of its own ash. The coals are low and orange and somebody keeps them that way — there is a scuttle beside it that never seems to empty. It is the only heat on this side of the door.";
  }
  if (is("door", "old door", "very old door", "dungeon", "gate")) {
    return "Oak that has gone almost black, banded and studded, hung in a frame far older than the boards. It is shut, and it is not locked — it does not need to be. Everything on the other side of it is the reason you came in here. ('out' opens it)";
  }
  if (is("room", "here", "around", "gatehouse", "inside", "place")) {
    return describeGatehouse(z, session);
  }
  return null;
}

// `arriving` is walking in (or coming back to it): the room and who is in it. The
// fixtures and what is pinned or carved on them wait for a look (rome, 2026-11-06).
export function describeGatehouse(z: ZoneDO, session: Session, arriving = false): string {
  const p = gatehouseParts(z, session, arriving);
  return [...p.head, ...p.fixtures, ...p.tail].join("\n");
}

// THE LOOK, IN THREE VOICES (rome, 2026-11-07): the room, then what hangs by
// the door and the hatch in the lore look, then who is here.
export function lookGatehouse(z: ZoneDO, session: Session): void {
  const p = gatehouseParts(z, session, false);
  z.send(session, p.head.join("\n"));
  if (p.fixtures.length) z.send(session, p.fixtures.join("\n"), "lore");
  z.send(session, p.tail.join("\n"));
}

function gatehouseParts(z: ZoneDO, session: Session, arriving: boolean): { head: string[]; fixtures: string[]; tail: string[] } {
  const others = gatehouseFolk(z).filter((s) => s.pubkey !== session.pubkey);
  // Titled exactly as the status bar names it, so the client's knownRooms map
  // recognises it and paints it gold like any other room. It IS a room.
  // WHICH KEEPER'S ROOM THIS IS (2026-08-21). The gate ROOM'S own region, the
  // same question GATE_TELLINGS asks — not regionOf(), which answers "gate" at
  // every threshold and would hand all fourteen doors the fortress's walls.
  const band = (z.world!.rooms.get(session.roomId)?.region ?? "") as Region;
  const head = [
    "The Gatehouse",
    GATEHOUSE_ROOM[band]
      ?? "A low room behind the gate, warm and close. The keeper's hatch is shut in the far wall; a bench runs under it, and the brazier keeps its coals. The dungeon is on the other side of a very old door, and it stays there.",
  ];
  // The feast the picture is dressed for, in the words too (zone-data GATEHOUSE_FEASTS).
  const feast = gatehouseFeast();
  // ...in the storied look, as the sky and the weather wear it (2026-12-17).
  if (feast && FEAST_LINES[feast]) head.push(LORE_LINE + FEAST_LINES[feast]);
  const fixtures: string[] = [];
  const lines: string[] = [];
  // The wall chart, plastered by the door: the players' own map, in whatever
  // state they've left it. The line grows with the wall.
  const marks = [...z.wallOf(session.pubkey)].filter((r) => z.world!.rooms.has(r)).length;
  if (!arriving) fixtures.push(marks === 0
    ? "By the door, a stretch of wall plastered smooth and scratched over with other people's chalk — none of it in a hand you can read. Your own corner is bare. ('carve' what you've walked)"
    : `By the door, the wall chart — and ${marks} halls of it are yours. ('study' it; 'carve' to add what you've walked)`);
  if (!arriving) fixtures.push("Beside the hatch hangs the keeper's slate, with the sky chalked on it. ('slate' to read it)");
  // The board, beside the hatch. Only spoken of when it has something on it: an
  // empty board is furniture, and the room already has enough of that.
  const notices = boardLive(z).length;
  if (notices > 0 && !arriving) {
    fixtures.push(notices === 1
      ? "One notice hangs on the board beside the hatch, pinned at a corner. ('board' to read it)"
      : `The board beside the hatch carries ${notices} notices, pinned over one another. ('board' to read them)`);
  }
  // The chalk, while it lasts. Same shape as the notices line — conditional, on
  // look, and the same words the entry rooms carry, because it is the same
  // chalk read from the inside of the same wall.
  const want = wantedItem(z);
  if (want) {
    lines.push(`Chalked across the shut hatch: wanted ${isNight() ? "tonight" : "today"} — ${want.name}, double in trade.`);
  }
  // Carvings set down by the fire stand here, as they would anywhere.
  if (!arriving) lines.push(...carving.roomLines(z, session));
  if (others.length === 0) {
    lines.push("You have it to yourself. The fire ticks.");
  } else {
    // The roll-call reads a posture the same way it reads a doze — it is the
    // only reason a posture is worth keeping in here rather than passing.
    const names = others.map((s) => s.name + (
      s.pose === "guard" ? " (watching the door)"
      : s.pose === "lean" ? " (leaning on the bar)"
      : s.pose === "crouch" ? " (down on their heels)"
      : s.pose === "point" ? ` (pointing at ${s.poseAt ?? "something"})`
      : s.resting ? " (dozing)" : ""));
    lines.push(names.length > 6
      ? `Here:\n${names.sort((a, b) => a.localeCompare(b)).map(name => "  " + name).join("\n")}`
      : names.length === 1 ? `${names[0]} is here.`
      : `Here: ${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}.`);
  }
  lines.push("(Anything you type in here is spoken aloud. 'out' returns you to the world.)");
  return { head, fixtures, tail: lines };
}

// In through the door. Idempotent; gate-only.
export async function enterGatehouse(z: ZoneDO, session: Session): Promise<void> {
  if (!z.world!.entryRooms.has(session.roomId)) {
    return z.send(session, "There's no door here. The gatehouse waits at a gate.");
  }
  // THE DOOR IS NOT AN ESCAPE HATCH. Every other way out of the world refuses
  // mid-fight (benchGuard), and this must too. Nothing in the dungeon can reach a
  // gate room — so the only blade that can be out here is another wanderer's, and
  // without this a man losing a duel walks through the door and keeps everything
  // he's carrying. You cannot leave a fight by leaving the world.
  if (z.inCombat(session)) {
    return z.send(session, "The door won't take you — not with steel out. Finish it, or run.");
  }
  // THE WORKS. Boarded over, and it stays boarded until they're done — checked
  // BEFORE the idempotent re-show below, but after it, in the sense that a
  // player already inside is never thrown out by their own 'in' (worksBar reads
  // outOfWorld and stands down).
  const boarded = worksBar(z, session);
  if (boarded) return z.send(session, boarded, "evt");
  // Already behind the door — 'in' is idempotent, just re-show it. Re-assert
  // `away` here too, so if the flag had drifted false under inGatehouse this
  // heals it (outOfWorld already trusts inGatehouse; this re-syncs the rest).
  if (z.outOfWorld(session)) { session.away = true; z.send(session, describeGatehouse(z, session, true)); return z.sendGateCtx(session); }
  z.enterStep(session, "gatehouse");
  z.sendStatus(session); // the HUD title becomes "The Gatehouse" the moment you're inside
  z.send(session, describeGatehouse(z, session, true));
  gatehouseFeed(z, `${session.name} pushes in out of the cold.`, session.pubkey, "who");
  keeperNods(z, session);
  await z.sendGateCtx(session); // seed the smelt/cure chip availability on entry
}

// The router: every frame typed by someone standing in the gatehouse. Known
// verbs command; the dungeon-facing ones are refused (the dungeon is outside);
// EVERYTHING ELSE IS SPEECH. That last line is the tavern.
// WHAT A LINE TYPED BY THE FIRE IS (rome, 2026-11-03: commands kept failing in
// here). In the gatehouse the input line is a mouth, so every line is either
// said or run, and this is the one place that decides which. handleGatehouse
// asks it first and obeys it; the regression suite runs every command word the
// parser knows through it, so a command can never quietly turn into speech.
export function gatehouseHeard(text: string): { say: string } | { cmd: Command } {
  const cmd = parse(text, false);
  // Not a verb we know? Then it wasn't meant as one. Say it.
  if (!cmd || "miss" in cmd) return { say: text };
  const v = cmd.verb;
  if (v === "say") return { say: cmd.how === "ask" ? text : cmd.arg }; // "ask him yourself" is all of it speech
  // There is nobody to follow out of a room with no ways out, so in here
  // "follow me" is a thing a person says.
  if (v === "follow") return { say: text };
  // ...and what can only be done out in the dungeon (go, attack, fish, listen...)
  // is a thing said in here, not turned away at the door (rome, 2026-11-07).
  // `get` still reaches the handler: your own carving by the fire can be taken up.
  if (GATEHOUSE_BARRED.has(v) && v !== "get") return { say: text };
  // A no-argument command carrying trailing words was a SENTENCE, not a command:
  // "i am trying to quit" is speech, not inventory; "who knows" is speech, not
  // the roster. Bare, they still command. This is the whole fix for a chat line's
  // first word (i / in / out / who / rest…) hijacking the message.
  // Judge that on the RAW text, not the parsed arg: the parser strips filler
  // words ("this", "that", "the"), so "smoke this" would otherwise arrive as a
  // bare `smoke` and light one when the player plainly meant to SAY "smoke this".
  // If ANY word follows the verb as typed, it's speech.
  const rawTail = text.trim().split(/\s+/).slice(1).join(" ");
  // `carve` is bare-only in here (the wall chart), but `carve rock` is the
  // carving, and a man can sit by the fire and work a stone as well as anywhere.
  if (v === "carve" && rawTail !== "" && carving.CARVE_ROCK.test(cmd.arg.trim())) return { cmd };
  // 'inv vault' names a keeping; any other words after it are talk.
  if (v === "inventory" && keepingNamed(rawTail)) return { cmd };
  if (GATEHOUSE_NOARG.has(v) && rawTail !== "") return { say: text };
  // "fill me in" is a man talking; "fill lantern" is a man with fat and a lantern.
  if (v === "fill" && !/^(lantern|lamp|well)?$/i.test(cmd.arg.trim()) && !/lantern|lamp/i.test(cmd.arg)) return { say: text };
  return { cmd };
}

export async function handleGatehouse(z: ZoneDO, session: Session, text: string): Promise<void> {
  const heard = gatehouseHeard(text);
  if ("say" in heard) return gatehouseSay(z, session, heard.say);
  const cmd = heard.cmd;
  const v = cmd.verb;
  // Keep the word off the common chat line, and the sound inside the door.
  if (v === "squink") {
    z.send(session, "The keeper stops counting. Without looking up, he slides a saucer of milk under the counter.", "sfx-echo");
    gatehouseFeed(z, "A small, odd sound from somewhere under the tables.", session.pubkey, "sfx-echo");
    return;
  }
  if (v === "invite") return invites.command(z, session, cmd.arg);
  if (v === "look" && await inspect.directed(z, session, cmd.arg, "study")) return; // 'look 2', 'look mint 12', 'look vault mace'
  const keeping = v === "look" ? keepingLooked(cmd.arg) : undefined; // 'look vault', 'look pack', 'look lockbox'
  if (keeping) return cmdInventory(z, session, keeping);
  if (v === "look" && await invites.read(z, session, cmd.arg)) return;
  // THE KEEPER'S NOTE READS BY THE FIRE TOO (2026-12-06): the gatehouse look went
  // straight to the paper's description, so the work on it only showed outside.
  if (v === "look" && await jobs.readNote(z, session, cmd.arg.trim())) return;
  // An emote by the fire is seen by the fire (the gatehouse is always lit).
  if (v === "emote") {
    if (!cmd.arg.trim()) return z.send(session, "emote <what you do>: the room sees your name, then your words.");
    const line = emoteLine(session.name, cmd.arg, gatehouseFolk(z).filter((s) => s.pubkey !== session.pubkey).map((s) => s.name));
    // Plain narration, as dance and wave are by the fire (rome, 2026-11-05): it
    // was sent as speech, which painted the name and the words like a said line.
    z.send(session, line);
    return gatehouseFeed(z, line, session.pubkey);
  }
  if (v === "carve" && cmd.arg.trim() && await carving.carveRock(z, session, cmd.arg)) return z.sendGateCtx(session);
  if (v === "enter") return z.send(session, "You're already inside.");
  if (v === "look") {
    const target = cmd.arg.trim();
    // Bare 'look' takes in the room. With a name, look at whoever's by the fire:
    // the gate roomId is shared, but gatehouse folk are OUT of the world, so the
    // dungeon's own player-lookup skips them — the fire keeps its own roll-call.
    if (!target) return lookGatehouse(z, session);
    // Yourself, same as out in the dark. It was the world's look that answered
    // this and the world's look never runs in here.
    if (/^(self|me|myself)$/i.test(target)) return z.send(session, selfExamine(z, session), "study");
    const who = gatehouseFolk(z).find((s) => s.pubkey !== session.pubkey && nameMatches(s.name, target));
    if (who) return z.send(session, describePlayer(z, session, who), "study");
    // One piece of what they wear: `look luna shield`, `look shield on luna`.
    const piece = lookOnPlayer(z, session, target, gatehouseFolk(z).filter((s) => s.pubkey !== session.pubkey));
    if (piece) return z.send(session, piece, "study");
    // A PERSON BEATS A THING IN YOUR POCKET. Your own kit is read before the
    // room's fixtures on purpose (a bar of forge iron in the vault should answer
    // `look forge` before the brazier does) — but that rule put an item called a
    // keeper's wrap in front of the keeper himself, and no wanderer typing
    // `look keeper` in a room with a man in it means their laundry.
    // Nobody keeps a person in their lockbox, so the man is looked up first;
    // every other fixture keeps the old order.
    if (/^(the\s+)?(keeper|barman|landlord)$/i.test(target.trim())) {
      const man = gatehouseFixture(z, session, target);
      if (man) return z.send(session, man, "study");
    }
    // Then your own things: at a gate the pack, lockbox and vault are all at your
    // elbow, so 'look flanged mace' reads it wherever you keep it.
    // A name that is also on the bench's slate names both, and more than one asks (inspect.ts).
    const things = await inspect.find(z, session, target, ["equipped", "pack", "lockbox", "vault", "recipe"]);
    if (things.some((c) => c.kind === "owned")) return inspect.answer(z, session, things, "study");
    // THE ROOM'S OWN THINGS. The gatehouse describes a hatch, a bench, a
    // brazier, a very old door and a wall chart, and until now not one of them
    // could be looked at: every `look keeper` and `look door` fell through to
    // the mouth and got said out loud instead (rome, 2026-08-09). A room that
    // names a thing has to answer for it.
    //
    // Read AFTER your own kit on purpose, so a name you own always wins — a bar
    // of forge iron in the vault answers `look forge` before the brazier does.
    const fixture = gatehouseFixture(z, session, target);
    // A close look is the world speaking: the lore look (rome, 2026-11-07).
    if (fixture) return fixture === describeGatehouse(z, session) ? lookGatehouse(z, session) : z.send(session, fixture, "lore");
    const carved = carving.lookPlaced(z, session, target);
    if (carved) return z.send(session, carved, "lore");
    // A PIECE ON THE BENCH'S SLATE (2026-12-07): what the forge window's Look reads.
    if (things.length) return inspect.answer(z, session, things, "study");
    // what the keeper has to sell, last: your own and the room's answer first ('look hatch torch' asks him)
    const sold = await inspect.find(z, session, target, ["stock"]);
    if (sold.length) return inspect.answer(z, session, sold, "study");
    // YOUR OWN NAME (rome, 2026-11-02). The fire's roll-call above skips you, so
    // `look irongate` from Irongate named nobody and was said out loud. Out in
    // the dark your name finds you; in here it finds you too. Last, so a thing
    // you own or a fixture that shares a word with your name still answers.
    if (session.name.toLowerCase().startsWith(target.toLowerCase())) return z.send(session, selfExamine(z, session), "study");
    // A LOOK AT NOTHING HERE IS A LOOK, NOT SPEECH (rome, 2026-12-07, from the look
    // audit: 'look quince' went out to the room as something you said). Speech is
    // 'say'; a look that finds nothing is told only to you, as it is out of doors.
    return z.send(session, "You see nothing like that here.");
  }
  // THE KEEPER'S BOOKS READ THE SAME BY THE FIRE (rome, 2026-10-17: skies did
  // nothing in here). This handler answers its own verbs and says the rest out
  // loud, so the census and the sky were being spoken at the room, not run.
  if (v === "census") return cmdCensus(z, session);
  if (v === "beasts") return cmdBeasts(z, session, cmd.arg);
  if (v === "skies") return cmdSkies(z, session);
  if (v === "nightvision") return cmdNightVision(z, session, cmd.arg);
  if (v === "who") { // who's by the fire, not who's in the dungeon
    const folk = gatehouseFolk(z);
    return z.send(session, folk.length === 1
      ? "You're the only one by the fire."
      : `By the fire — ${folk.length} people (including you):\n${folk.map((s) => s.name).sort((a, b) => a.localeCompare(b)).map(name => "  " + name).join("\n")}`);
  }
  // The wall chart: in here, carving means the wall, and studying means the wall.
  // (Out in the dark, carve still scratches a room and study still reads corpses.)
  if (v === "carve") return wallCarve(z, session);
  if (v === "study") return wallStudy(z, session, cmd.arg);
  // The board: the one thing said in here that outlives the saying. `post` and
  // `tear` take arguments so they must stay OUT of GATEHOUSE_NOARG (an explicit
  // command has to run, not be eaten as chat); bare `board` is IN it, so "board
  // up that door" is a sentence and not a read.
  if (v === "board") return boardRead(z, session);
  // THE SLATE IS READ BY ITS OWN WORD (rome, 2026-11-07): `slate` gives the sky
  // chalked on it, plain; `look slate` tells you what the slate is, as `look
  // chart` does the chart and `chart` shows the map.
  if (v === "slate") return z.send(session, slateText(z), "study");
  if (v === "post") return boardPost(z, session, cmd.arg);
  if (v === "tear") return boardTear(z, session, cmd.arg);
  // THE FIRE'S REST: 'rest' in here is its own kind — a deliberate doze by the
  // fire, truly safe, and wounds close at double time (FIRE_REST_REGEN_PER_TICK;
  // the dungeon's cold-stone rest keeps the slow rate and the open eye). Never
  // routed to cmdRest: that one reads the gate ROOM for menaces — a rat out by
  // the arch must not stop a nap that's behind a very old door.
  if (v === "rest") {
    if (session.resting) return z.send(session, "You're already settled in by the fire. Let it do its work.");
    session.resting = true;
    session.pose = undefined; // you cannot doze standing at the bar
    session.poseAt = undefined;
    session.poseRef = undefined;
    const hurt = session.hp < session.maxHp;
    z.send(session, hurt ? pick([
      "You drag a bench closer to the fire and let the warmth take the weight off. Wounds close quicker here than cold stone ever let them.",
      "You settle in by the coals, boots stretched to the heat, and let yourself actually sleep. The mending comes easy by a fire.",
      "You fold your coat for a pillow and doze by the brazier. Warmth does what the dark never would — the hurt unknots fast.",
    ]) : pick([
      "Nothing to mend, but the fire doesn't care. You settle in beside it and doze anyway.",
      "You stretch out by the coals, whole and warm, and let the fire tick you to sleep.",
      "You put your feet to the brazier and drift. In here, sleep costs nothing.",
    ]), "gain");
    gatehouseFeed(z, `${session.name} settles in by the fire to doze.`, session.pubkey);
    z.sendCtx(session); // the `rest` chip goes: you are already doing it
    return;
  }
  // ---- THE GESTURES, BY THE FIRE (rome, 2026-08-30) -----------------------
  // They must be handled HERE and cannot fall through to the world's dispatch,
  // because the gatehouse is not a room: its people are out of the world, so
  // roomFeed would carry a wave to whoever is standing in the dark outside the
  // arch and to nobody sitting at the bench. gatehouseFeed is the fire's only
  // channel, and this is the room where a greeting matters most — it is the one
  // place in the game two strangers meet without either of them being a threat.
  //
  // What each one becomes in here: the postures keep (the room's roll-call
  // reads them), the courtesies pass, and the three the world answers have
  // nothing to answer them — there is no circle turning by a fire, no stain on
  // this floor, and the marrow-song does not carry through a very old door. So
  // they take their ordinary form, which is the right one for a tavern anyway.
  if (v === "guard" || v === "lean" || v === "crouch") {
    const p = POSES[v]!;
    // The same word twice releases it, as it does out in the world.
    if (session.pose === v) {
      session.pose = undefined;
      session.poseAt = undefined;
      session.poseRef = undefined;
      z.send(session, p.end);
      gatehouseFeed(z, p.endRoom.replace("{name}", session.name), session.pubkey);
      return z.sendGateCtx(session);
    }
    session.resting = false;
    session.pose = v;
    session.poseAt = undefined;
    session.poseRef = undefined;
    z.send(session, p.self);
    gatehouseFeed(z, p.room.replace("{name}", session.name), session.pubkey);
    return z.sendGateCtx(session);
  }
  if (v === "wave" || v === "nod" || v === "brow" || v === "beckon" || v === "point") {
    const others = gatehouseFolk(z).filter((s) => s.pubkey !== session.pubkey);
    const arg = cmd.arg.trim();
    const mark = arg ? others.find((s) => nameMatches(s.name, arg)) : undefined;
    // An argument that names nobody by the fire was never a command — same law
    // as `look at his hair`, and the reason these are not in GATEHOUSE_NOARG.
    // POINT IS EXEMPT: it reaches the room's fixtures as well as its people, so
    // it has to do its own miss below. Bailing here was the whole of the bug —
    // `point door` was answered as speech before the fixtures were ever asked.
    if (arg && !mark && v !== "point") return gatehouseSay(z, session, text);
    if (v === "point") {
      // Bare `point` while already pointing lowers the hand, as out in the world.
      if (!arg && session.pose === "point") {
        session.pose = undefined;
        session.poseAt = undefined;
        session.poseRef = undefined;
        z.send(session, POSES.point!.end);
        gatehouseFeed(z, POSES.point!.endRoom.replace("{name}", session.name), session.pubkey);
        return z.sendGateCtx(session);
      }
      // A PERSON, OR ANY FIXTURE THE ROOM ANSWERS FOR (rome, 2026-08-30, from
      // in here: `point door` and `point keeper` both fell through and were said
      // out loud). The world's rule is that if `look <noun>` answers in a room
      // then `point <noun>` must too, and this room has a keeper, a hatch, a
      // bench, a brazier, a wall chart and a very old door that all answer a
      // look. gatehouseFixture is the same existence check `look` uses, so the
      // two can never disagree about what is in here.
      // A person, or any fixture the room answers for — resolved to one word,
      // so the arm below does not care which it was.
      const what = mark ? mark.name
        : arg && gatehouseFixture(z, session, arg) ? `the ${arg.replace(/^(the|at|a)\s+/i, "")}`
        : null;
      if (!what) return gatehouseSay(z, session, text);
      const pt = POSES.point!;
      const prev = session.pose === "point" ? session.poseAt : undefined;
      if (prev === what) { // the same thing twice puts the hand down
        session.pose = undefined;
        session.poseAt = undefined;
        session.poseRef = undefined;
        z.send(session, pt.end);
        gatehouseFeed(z, pt.endRoom.replace("{name}", session.name), session.pubkey);
        return z.sendGateCtx(session);
      }
      session.pose = "point";
      session.poseAt = what;
      // Only a person can leave the fire; the hatch, the bench and the very old
      // door are what the room is made of.
      session.poseRef = mark ? `p:${mark.pubkey}` : undefined;
      z.send(session, prev ? pt.move!.replace("{old}", prev).replace("{what}", what) : pt.self.replace("{what}", what));
      // The person on the end of it is told to their face either way.
      if (mark) {
        z.send(mark, prev
          ? `${session.name} takes their hand off ${prev} and swings it across toward you.`
          : `${session.name} puts a hand out toward you, and holds it there.`, "say");
      }
      gatehouseFeed(z,
        (prev ? pt.moveRoom!.replace("{old}", prev) : pt.room).replace("{name}", session.name).replace("{what}", what),
        session.pubkey, undefined, undefined, mark?.pubkey);
      return z.sendGateCtx(session);
    }
    if (v === "beckon") {
      if (!mark) return z.send(session, others.length ? "Beckon who?" : "You raise a hand, and there is no one here to take it up.");
      z.send(session, `You catch ${mark.name}'s eye and beckon them over.`);
      z.send(mark, `${session.name} catches your eye and beckons you over.`, "say");
      gatehouseFeed(z, `${session.name} beckons ${mark.name} over.`, session.pubkey, undefined, undefined, mark.pubkey);
      return;
    }
    const armed = v === "wave" && !!z.equippedItem(session, "weapon");
    const lines = armed ? WAVE_ARMED : COURTESIES[v]!;
    if (mark) {
      z.send(session, lines.selfAt.replace("{who}", mark.name));
      z.send(mark, lines.toldAt.replace("{name}", session.name), "say");
      gatehouseFeed(z, lines.roomAt.replace("{name}", session.name).replace("{who}", mark.name), session.pubkey, undefined, undefined, mark.pubkey);
      return;
    }
    z.send(session, lines.self);
    gatehouseFeed(z, lines.room.replace("{name}", session.name), session.pubkey);
    return;
  }
  if (v === "play") {
    // By the fire nothing sleeps, so it wakes nothing: it is just a tune, and
    // everybody on the benches hears it.
    if (!holdsHarmonica(session)) return z.send(session, "You have nothing to play.");
    const tune = harmonicaTune(session, cmd.arg);
    z.send(session, `You cup the harmonica in your hands and play ${tune.what}.\n  ♪ ${tune.tab} ♪`, tune.cls);
    gatehouseFeed(z, `${session.name} plays ${tune.what} on a harmonica.`, session.pubkey, tune.cls);
    return;
  }
  if (v === "whistle") {
    // Nothing sleeps in here, so there is nothing to wake — wakeListeners would
    // refuse it anyway (its first line returns on `away`). It is a noise by a
    // fire, and everybody looks up.
    z.send(session, "You put two fingers to your teeth and whistle, and it is far too loud for the room.", "sfx-whistle");
    gatehouseFeed(z, `${session.name} whistles — far too loud for the room.`, session.pubkey, "sfx-whistle");
    return;
  }
  if (v === "dance") {
    z.send(session, pick(DANCE_ALONE));
    gatehouseFeed(z, DANCE_ALONE_ROOM.replace("{name}", session.name), session.pubkey);
    return;
  }
  if (v === "keen") {
    z.send(session, KEEN_EMPTY_SELF);
    gatehouseFeed(z, KEEN_EMPTY_ROOM.replace("{name}", session.name), session.pubkey);
    return;
  }
  if (v === "sing") {
    z.send(session, pick(SING_SELF));
    gatehouseFeed(z, SING_ROOM.replace("{name}", session.name), session.pubkey);
    return;
  }
  // Your own carving, set down by this fire, can be taken up again. Anything
  // else `get` names is still out on the floor beyond the door.
  if (v === "get" && await carving.pickUp(z, session, cmd.arg)) return z.sendGateCtx(session);
  if (GATEHOUSE_BARRED.has(v)) return gatehouseSay(z, session, text); // a `get` that was not your carving: said
  await z.dispatch(session, cmd); // bench, vault, forge, hatch, kit, keys, the lot
  // Any of those may have changed the scrap/meat you hold (smelt, cure, salvage,
  // bank) — refresh the smelt/cure chip availability and re-push chips so they
  // never linger offering a deed you can no longer do.
  if (z.outOfWorld(session)) await z.sendGateCtx(session);
}

// A breath of the room, for people who sit a while. Same cadence rails as the
// dungeon's weather, and the same no-stutter law (never the same line twice
// running) — it just never says anything frightening. This is the ONLY thing you
// hear in here now: the dungeon's noise stops at the door, so the room's own
// quiet is all the atmosphere there is, and it has to carry the weight.
//
// THE POOL IS ASSEMBLED, NOT FIXED (rome, 2026-08-14). What is always true in
// here, plus the hour, plus whichever sky arc is actually running — so the roof
// only leaks while it is raining and the dark outside the door is only dark at
// night. The sky's share is small on purpose: four or five lines against fifteen
// or sixteen, which is about a quarter of what you hear while the weather is on.
// You are in here to be out of it, and the room should mostly still be the room.
//
// Read straight off phaseOf rather than events.raining(): those queries all gate
// on OUTDOOR_ROOMS, and the gatehouse is not a room at all — it is out of the
// world entirely. The arc itself is global (the sky pool claims every band at
// once), so the phase is the honest read for a roof standing under it.
export function gatehouseAmbient(z: ZoneDO, avoid?: string, roomId?: string): string {
  const pool = [...GATEHOUSE_AMBIENCE, ...(isNight() ? GATEHOUSE_NIGHT : eclipsePhase() === "active" ? [] : GATEHOUSE_DAY)];
  // The band's own walls, on top of the shared room (2026-08-21) — the keeper,
  // the fire and the bench belong to every gatehouse; the turf roof to one.
    const amBand = (roomId ? z.world!.rooms.get(roomId)?.region ?? "" : "") as Region;
  pool.push(...(GATEHOUSE_BAND_AMBIENCE[amBand] ?? []));
  // The weather on THIS door's ground, now that weather has a place.
  const wx = (id: string) => roomId ? events.wxPhase(z, id, roomId) : events.phaseOf(z, id);
  const rain = wx("rain");
  if (rain === "active") pool.push(...GATEHOUSE_RAIN);
  else if (rain === "aftermath") pool.push(...GATEHOUSE_AFTER_RAIN);
  if (wx("fog") === "active") pool.push(...GATEHOUSE_FOG);
  if (wx("cold") === "active") pool.push(...GATEHOUSE_COLD);
  if (events.phaseOf(z, "crows") === "active") pool.push(...GATEHOUSE_CROWS);
  // THE BIG SKIES HE TALKS ABOUT UNASKED (rome, 2026-10-18): a full moon, a red
  // one, the sun going out. Only while they are true, from the same calendar the
  // slate reads (overhead / moonWhen). Twice in the pool, so a night like that
  // gets said more than once over the fire.
  const up = overhead(), when = moonWhen();
  const sky: string[] = [];
  if (up.startsWith("a blood moon")) sky.push(`The keeper glances at the shutter. "Moon's red tonight," he says, to nobody. "The dead know it."`);
  // ...BUT NOT UNDER THE RAIN (2026-11-28): in the rain's grey the moon does not
  // light the ground (zone.isDark, events.wetSky), so he does not promise it.
  else if (up.startsWith("full moon")) sky.push(roomId && events.wetSky(z, roomId)
    ? `The keeper listens to the rain on the shutter. "Full moon up there somewhere," he says. "Not that it'll light anything through this."`
    : `The keeper looks up at the shutter as if he could see through it. "Full moon," he says. "The grounds'll be lit tonight."`);
  else if (up.startsWith("the sun coming back")) sky.push(`"There it comes back," the keeper says, of the sun, and goes back to his work.`);
  else if (up.startsWith("the sun")) sky.push(`The keeper stops wiping the counter and looks at the shutter. "Sun's going out," he says. "Don't ask me why."`);
  if (when === "full moon tonight") sky.push(`"Full moon tonight," the keeper says, mostly to the fire.`);
  else if (when === "full moon soon") sky.push(`The keeper counts something off on his fingers behind the hatch, and nods to himself. "Full moon soon."`);
  pool.push(...sky, ...sky);
  // THE CHALK, from the side of the hatch it is chalked ON. See wantedItem: the
  // one arc whose entire subject is this room's own furniture was the one arc
  // this room could not see.
  const want = wantedItem(z);
  if (want) {
    pool.push(
      `The keeper leans out of his hatch, adds a word to the chalk, and reads it back to himself. It still says ${want.name}.`,
      `Somebody at the bench nods at the chalked hatch. "${cap(want.name)}," they say, to nobody. "Of course it is."`,
    );
  }
  const fresh = pool.filter((l) => l !== avoid);
  return pick(fresh.length ? fresh : pool);
}

// WHAT THE CHALK ASKS FOR RIGHT NOW, or null. The want arc doubles an item's
// barter at the hatch (offerCore reads wantMult), and it announces itself as a
// clause on the room description at the ENTRY ROOMS — "chalked on the keeper's
// hatch: wanted tonight". But the gatehouse is out of the world, so it never
// gets a room description from skyClause, and the result was that standing at
// the chalked hatch was the one place in the game you could not read the chalk.
// You could sell into the double all night and never learn why he was keen.
export function wantedItem(z: ZoneDO): { name: string } | null {
  if (events.phaseOf(z, "want") !== "active") return null;
  return z.world!.itemTemplates.get(z.events.get("want")?.data ?? "") ?? null;
}

// A quiet word, one to one — leaning in at the bar. Only they hear it; the room
// doesn't. Gatehouse only: out in the dark there is nowhere to lean.
//
// Plaintext tells from older clients are refused; private-messages.ts routes ciphertext.
export function cmdTell(z: ZoneDO, session: Session, _arg: string): void {
  // Legacy clients must not deliver a plaintext private message. The browser
  // resolves a recipient then sends a signed ciphertext through sealed-tell.
  z.send(session, "Refresh your page to send an encrypted quiet word.");
}

// ---- THE WALL CHART: the players' own map ----
// The wall starts as bare plaster. Every wanderer who walks out and makes it
// back can 'carve' what they walked into it, and anyone can
// 'study' it and take the marks onto their own map. The dungeon gets charted,
// over weeks, by the people who died learning it — somebody's last run becomes
// the next arrival's first advantage.
//
// ONE law keeps it honest:
//   TESTIMONY, NOT INK — you can only set down rooms the server saw you stand
//   in this walk (session.visited). There is no freehand; the wall cannot lie.
//
// THE SECOND LAW IS GONE (rome, 2026-08-11: the wall should be fully markable,
// not just the gates). It used to read THE SHALLOW RING ONLY — the gates and
// the two doors behind them — on the reasoning that the deep was the
// surveyor's territory forever and the keeper had to keep eating.
//
// That was written when the world was the fortress and a ring two doors deep
// was a real fraction of it. It is now 744 rooms across six bands, and the
// ring covers a few dozen of them: the wall had stopped being a chart and
// become a doormat, and no amount of carving could ever change that. A
// communal map that cannot record the road, the wood, the Crossing or the
// deep is not a map anybody would walk to a gatehouse to read.
//
// What protects the keeper's trade is not a fence around the wall — it is what
// the wall COSTS. Every mark on it is somebody's walk, made in person, and
// survived: nobody carves the deep who has not come back out of the deep. A
// surveyor's map is bought in one transaction; this one is paid for in weeks,
// by everyone, and it is only ever as good as the people still walking.
export function wallGround(z: ZoneDO): Pick<ReadonlySet<string>, "has"> {
  // Membership only. Both callers finish filtering before any await.
  return z.world!.rooms;
}

export async function wallCarve(z: ZoneDO, session: Session): Promise<void> {
  const ring = wallGround(z);
  // Only what YOU walked THIS session — the wall takes testimony, not hearsay.
  // (A returning player re-walks before they can carve: what you set down is
  // what you remember from this walk, not a rumor of an old one.)
  const mine = z.wallOf(session.pubkey);
  const fresh: string[] = [];
  z.walkedOf(session.pubkey).forEach(r => { if (ring.has(r) && !mine.has(r)) fresh.push(r); });
  if (!fresh.length) {
    return z.send(session, mine.size
      ? "You read your memory against your own corner of the wall. Every hall you walked this time is already scratched there, in your hand."
      : "Bare plaster, and nothing walked yet worth setting down. Walk, come back alive, and carve what you found.");
  }
  // STRAIGHT TO D1, BEFORE ANYTHING ELSE CAN GO WRONG (mig 210). The marks used
  // to live only in the world's sim blob, which is why they have been lost
  // twice. One row per hall, append-only, in the database that holds the rest
  // of what a player owns — and a reseed does not touch it.
  // A rejected (or unacknowledged) batch must remain retryable. The
  // append-only INSERT OR IGNORE makes replaying a committed batch safe.
  await z.saveWall(session.pubkey, fresh);
  for (const r of fresh) mine.add(r);
  z.send(session, `You take up a nail and set down what you walked — ${fresh.length} hall${fresh.length === 1 ? "" : "s"} your chart did not have. It is yours: nobody else reads this hand, and you will not read theirs.`);
  gatehouseFeed(z, `${session.name} scratches at the wall chart, adding to their own hand.`, session.pubkey);
  z.markSimDirty(); // D1 is the wall's truth (saveWall); the sim copy can ride the tick flush
}

export function wallStudy(z: ZoneDO, session: Session, arg = ""): void {
  const world = z.world!;
  const ring = wallGround(z);
  // Omit marks for rooms removed by a migration, in insertion order.
  const marked: string[] = [];
  z.wallOf(session.pubkey).forEach(r => { if (ring.has(r)) marked.push(r); });
  if (!marked.length) {
    return z.send(session, "You find your own corner of the plaster, and it is bare — a frame scratched around nothing, waiting on you. Walk out, come back, and 'carve' what you found.");
  }
  // The same frame a real map sends, built the same way — truth, no lies —
  // but holding only what's been carved. Exits are drawn only between marked
  // rooms: the wall never names a hall nobody set down.
  const shown = new Set(marked);
  // THE WALL KNOWS THE NEW BANDS TOO (rome, 2026-08-02: "you broke the study
  // and carve features of the map inside the gatehouse").
  //
  // This table was the fortress's six keys and — unlike the surveyor's map,
  // which has always had a `?? regions.upper` fallback — an unguarded index, so
  // an unknown band threw and `study` came back "the dungeon stumbles."
  // Road and wood rooms have been carveable since the doors spread, and one of
  // them on the chart was enough to break the whole wall. Both halves are fixed
  // here — the missing bands, and the guard that means a band nobody has
  // written yet can never throw again. That guard matters more than ever now
  // that the wall takes the whole world (wallGround): every band can reach it.
  const regions: Record<string, { key: string; label: string; rooms: any[] }> = {
    gate: { key: "gate", label: "The Gates", rooms: [] },
    out: { key: "out", label: "The Open Ground", rooms: [] },
    sky: { key: "sky", label: "The Overworks", rooms: [] },
    upper: { key: "upper", label: "The Halls", rooms: [] },
    warrens: { key: "warrens", label: "The Warrens", rooms: [] },
    deep: { key: "deep", label: "The Deep", rooms: [] },
    road: { key: "road", label: "The Roads", rooms: [] },
    wood: { key: "wood", label: "The Wood", rooms: [] },
    den: { key: "den", label: "Assart End", rooms: [] }, // the old village (rome, 2026-11-04: renamed from the Dens)
    mountain: { key: "mountain", label: "The Mountain", rooms: [] },
    // The wall chart needs the Crossing for the same reason the surveyor's map
    // does - and here it matters twice over, because the ferry house IS a gate,
    // so the shallow ring around it is nothing BUT crossing rooms.
    crossing: { key: "crossing", label: "The Crossing", rooms: [] },
    cave: { key: "cave", label: "The Cave", rooms: [] }, // the cave under the wood (2026-11-22)
    north: { key: "north", label: "The North Road", rooms: [] }, // the first new country (2026-12-22)
    goodleave: { key: "goodleave", label: "Goodleave", rooms: [] },
  };
  for (const id of shown) {
    const room = world.rooms.get(id)!;
    const exits = (world.exits.get(id) ?? [])
      .filter((e) => shown.has(e.to_room))
      .map((e) => ({ dir: e.dir, to: e.to_room })); // light, as lore.mapRow
    // The wall chart is the WORST case for island-packing — the shallow ring
    // around eight gates in three bands is eight neighbourhoods that never
    // touch — so it wants the canonical grid most of all.
    const at = worldGrid(z).at.get(id);
    (regions[mapRegionOf(z, id)] ?? regions.upper).rooms.push(lore.mapRow({
      id, name: room.name, exits, here: id === session.roomId ? 1 : 0,
      gate: world.entryRooms.has(id) ? 1 : 0, // a door draws as a door on the wall too
      safe: world.safeRooms.has(id) && !world.entryRooms.has(id) ? 1 : 0, // ...and a bolthole as a bolthole
      band: MAP_BAND_OF[mapRegionOf(z, id)] ?? 1,
      q: HAMLET_CAPTIONS[id] ?? MAP_QUARTERS[id], // the room's quarter - see the same field in lore.sendMap
      hamlet: HAMLET_ROOMS.has(id) ? 1 : 0, // ...and a hamlet in the village's green, as on a carried map
      // (was WOOD_QUARTERS, which is a subset: the wall never captioned the east
      // road's four, the Crossing's seven or the open ground's four.)
      x: at?.x, y: at?.y, z: at?.z, // ...and on its floor, as the surveyor's map has it
    }));
  }
  // 'study find <place>': the wall's own search, as the map's (2026-12-06)
  const place = /^find\s+(.+)$/i.exec(arg.trim())?.[1] ?? "";
  const found = place ? findOnPaper(z, shown, place) : [];
  try {
    session.ws.send(JSON.stringify({
      v: 0, t: "map", detailed: 1, wall: 1, here: session.roomId, find: found[0],
      // Studied is kept: the marks light gold on your HUD, same law as a true map.
      reveal: marked.map((id) => world.rooms.get(id)!.name),
      bands: worldGrid(z).bands,
      regions: Object.values(regions).filter((r) => r.rooms.length),
    }));
  } catch {}
  if (place) return z.send(session, foundLine(z, found, place));
  z.send(session, `You study the wall chart — ${marked.length} hall${marked.length === 1 ? "" : "s"}, set down by whoever walked them. What you've read, you keep.`);
}
