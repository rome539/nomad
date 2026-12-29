// THE FAR NORTH (2026-12-26; new-countries-plan.md, "Further north and the Lower Lake"): the
// four hundred rooms round the edges of the first north country, and what each is made of, by
// its own words. Rooms only. north-places.ts and north-ground.ts spread these into the north's
// lists, so every table that knows the road knows these; north-names.ts puts them on the map.
//
// EACH OF THEM IS A LAND OF ITS OWN (FAR_LANDS). They are all in the north, and the north's
// animals draw a home on any ground of it that suits them: a pack of the Fells would be on the
// road in a week, and the moss's voles on the farms. So what is born to one keeps to it
// (landOf, asked by groups.pickHome).
const list = (s: string): string[] => s.trim().split(/\s+/).map((r) => "the-" + r);

export const FAR_LANDS: Record<string, string[]> = {
  walledhill: list(`gap-in-the-wall first-field corner-field cripple-hole leaning-wall through-stones nettle-field shut-field
    bracken-field two-gateways narrow-field clearance-heap tumbled-corner bank-field crab-tree hare-smoot
    moss-topped-wall middle-field fold slab-stile fern-wall bitten-turf raised-wall thorn-field long-slab lane-gap
    badger-wall walled-thorn field-with-no-gate sinking-wall picked-field robbers-stack waiting-corner wet-trough
    upright-stones walls-core last-pen walls-end-field`),
  oldpark: list(`broken-pale pollards browsing-line salters-leap antler-tree park-pond plane-lawn fern-lawn roaring-stand kennel-court
    fallen-lodge long-chase park-gate`),
  oxfields: list(`turbary-gate long-furrow turning-strip barley-piece stone-boat bean-stooks ox-ground seed-plots muck-heap`),
  moss: list(`first-plank ash-poles sag cotton-heads log-raft black-pools forked-plank peat-islands causeway-end brushwood-road
    sundew-bed handrail laid-trunk drove-edge bog-oak wet-stair sounding-boards turf-raft mended-planks pole-markers
    old-cutting tar-pot midge-water moors-shoulder boulder-planks sour-corner bloodwort-bed swallowed-fence
    rust-springs bog-edge green-lawn trembling-ground drowned-birches butter-hole heather-tussocks peat-face
    slough-hole sunk-cart sucking-pools rushes leather-shoes iron-pan dark-seep`),
  furze: list(`furze-door first-turning prickled-bend three-mouths blind-gorse common-side scorched-gorse way-out swept-way seed-tick
    red-rag low-tunnel turned-rag long-crawl hidden-floor same-place yellow-room thorn-gate dropped-pack hollow-bush
    dead-rags crooked-path rabbit-doors drove-gap beasts-bed`),
  carr: list(`wet-edge stilt-roots snapped-alder burners-platform leaning-trunks rooted-mud boars-trough sows-bank mud-steps
    black-channel tussock-sedge carr-gate`),
  meadows: list(`meadow-hatch deep-grass vole-runs trout-bend hay-meadow slow-bend polished-bank yellow-bank reed-margin island-thorn
    backwater old-withy stepping-place watermint`),
  openwater: list(`peat-water snag-water pad-water jettys-reach shelving-water pasture-water gatepost-water islands-back turning-water
    pike-water quiet-reach shoal-water beaver-water barrel-water plumb-water long-reach grey-acre clear-lane sunk-cairn stake-net brown-edge middle-water corked-lines foam-road standing-mast kitchen-side smooth-water cold-seam ivy-water shelfs-edge old-mooring whitened-water furrows drowned-lane barge-berth dams-slack hedge-water`),
  lowerlake: list(`boulder-water silt-fan drift-pile carried-gate red-shallows long-sill kettle-hole quay-water wall-tops sunk-yard
    root-water sunk-orchard bottle-bank still-arm gravel-bars millwheel heron-post long-brown-water reed-end
    south-shoal chapel-water foot-of-the-lake plank-drift ridge-tiles chimney-water paved-ford hearthstones drowned-well three-carts timber-float old-channel sand-boils sunk-ropewalk wide-brown undercut eel-beds wall-water trough-water spoon-springs
    overhang-water pastures-drowned-end sheltered-water`),
  sandclimb: list(`slipping-sand marram-hold sand-brow buried-pines fire-black-heath lizard-wall rowan-turn gravel-chute slate-steps
    dry-fall resting-stone bilberry-slope rock-ribs echo-cut harebell-crag fell-edge`),
  valleyclimb: list(`upper-shoulder hand-cut-path juniper-bend stream-head boulder-garden steep-turf leaning-stone shelf-of-bones
    second-stone first-grass carriers-step knee-stones bare-neck stones-approach`),
  goatroad: list(`goat-gate first-leg low-bend built-corner hurdle-rest drip-bend steep-leg milk-stone high-bend gorse-leg last-pull
    top-hurdle`),
  huts: ["inside-the-cheese-hut", "inside-the-middle-hut", "inside-the-far-hut", ...list(`trodden-green lower-hut milking-stand kid-pen middle-hut cheese-hut hay-rick leaders-post far-hut salt-stone
    outfield-wall billy-pen stone-pens lookout-rock upper-spring old-hut-green old-hut`)],
  fells: list(`downs-last-turf lee-rock farthest-cairn clint-field threaded-scree table-rock bleached-ledges hare-flat
    scraped-boulder ash-tree-cliff bog-cotton-dip split-pavement buzzard-crag middle-fell whin-sill rock-basin
    fox-rocks pebble-fish bare-mile windbreak thin-grass lying-thorns turf-stripes sleepers fell-crossroads
    gryke-garden overhung-ledge stone-rings slab-path mossy-cleft long-boulder curlew-ground pale-stones birch-side
    hare-gap grit-slope limestone-stair ringing-rock corner-crag bent-birches`),
  birches: list(`woods-grey-edge white-stand pine-crown quiet-end beard-lichens lynx-log peeled-birches mushroom-rings root-lane
    split-boulder-birch goat-fence bowing-ferns calving-lawn ant-city heart-of-the-birches low-branches cut-clearing
    rock-birches woodpeckers-tree slots fallen-pine whispering-stand bark-pit brown-stream sap-trees hinds-bed
    bilberry-floor stags-rub timber-slide thrush-stone lower-birches elbow-birches leaf-drift bracket-tree
    grown-over-gate`),
  tarns: list(`slate-channel cress-runnel hung-pool bank-tarn black-lip two-tarns rod-rest walking-fence north-tarn mussel-stones
    holt shingle-beach cold-ledges long-tarn bogbean-pool cairned-shore whirl-tarn tarn-bridge otter-ground peat-edge
    hanging-ferns eye hooked-rock stained-tarn silent-shore reflected-stone deep-tarn lower-tarn quartz-pool last-tarn
    slick-rocks dark-inlet watching-shore drained-tarn stepped-falls stones-in-sight`),
  stones: list(`avenue fallen-pillar outer-bank north-stone lichen-face grave-slab leaning-pair west-post offering-ground hollow-stone
    low-row burnt-stone trodden-ring marked-turf inner-stones rings-mouth middle-of-the-ring broken-altar
    cracked-stone shorn-grass counting-stones rubbed-stone long-lying-stone beast-backed-stones heel-stone
    buried-stone stone-quarry lower-bank ravens-crack robbed-ground`),
};
const LAND = new Map<string, string>(Object.entries(FAR_LANDS).flatMap(([land, rooms]) => rooms.map((r): [string, string] => [r, land])));
// the open water is more of the same lake, and the three ways up are one hill to a goat
const SAME: Record<string, string> = { openwater: "", sandclimb: "climbs", valleyclimb: "climbs", goatroad: "climbs" };
/** ...and the one stretch of it: the three ways up do not join, so an animal keeps to the one it lives on. */
export const stretchOf = (room: string): string => LAND.get(room) ?? "";
/** Which of them a room is in, or "" for the country that was there before. */
export function landOf(room: string): string { const l = LAND.get(room) ?? ""; return SAME[l] ?? l; }
/** The farms' three banks with rabbit holes in them (2026-12-29). To a rabbit they are a land of their own: those of
 *  the farms keep to the farms, and those of the downs are not given a hole there. To anything else they are fields. */
export const FARM_BANKS = list("wind-hedge bramble-bank south-hedge");

/** The two waters, by the boat that is on each (boat.ts). */
export const OPEN_WATER = FAR_LANDS.openwater!, LOWER_LAKE = FAR_LANDS.lowerlake!;

/** Kind by kind, as NORTH_GROUND is. mire: off the moss's planks. */
export const FAR_GROUND: Record<string, string[]> = {
  wet: list(`first-plank ash-poles sag cotton-heads log-raft black-pools forked-plank peat-islands causeway-end brushwood-road
    sundew-bed handrail laid-trunk bog-oak wet-stair sounding-boards turf-raft mended-planks pole-markers old-cutting
    tar-pot midge-water boulder-planks sour-corner bloodwort-bed swallowed-fence rust-springs bog-edge green-lawn
    trembling-ground drowned-birches butter-hole heather-tussocks peat-face slough-hole sunk-cart sucking-pools rushes
    leather-shoes iron-pan dark-seep wet-edge stilt-roots leaning-trunks rooted-mud boars-trough mud-steps
    black-channel tussock-sedge vole-runs polished-bank reed-margin backwater slow-bend sinking-wall`),
  heath: list(`moors-shoulder fire-black-heath rowan-turn gravel-chute slate-steps dry-fall resting-stone bilberry-slope lizard-wall`),
  dune: list(`slipping-sand marram-hold sand-brow buried-pines`),
  green: list(`drove-edge meadow-hatch deep-grass trout-bend hay-meadow yellow-bank island-thorn old-withy stepping-place watermint
    broken-pale salters-leap park-pond plane-lawn roaring-stand park-gate upper-shoulder hand-cut-path juniper-bend
    stream-head steep-turf leaning-stone second-stone first-grass carriers-step knee-stones stones-approach goat-gate first-leg low-bend built-corner
    hurdle-rest drip-bend steep-leg milk-stone high-bend gorse-leg last-pull top-hurdle trodden-green hay-rick
    salt-stone outfield-wall lookout-rock upper-spring old-hut-green`),
  crag: list(`rock-ribs echo-cut harebell-crag fell-edge boulder-garden shelf-of-bones bare-neck`),
  wood: list(`snapped-alder burners-platform carr-gate pollards browsing-line antler-tree fern-lawn long-chase`),
  thicket: list(`furze-door first-turning prickled-bend three-mouths blind-gorse common-side scorched-gorse way-out swept-way seed-tick
    red-rag low-tunnel turned-rag long-crawl same-place yellow-room thorn-gate dropped-pack hollow-bush dead-rags
    crooked-path rabbit-doors drove-gap beasts-bed`),
  field: list(`turbary-gate long-furrow turning-strip barley-piece stone-boat bean-stooks ox-ground seed-plots muck-heap`),
  earth: list(`sows-bank badger-wall`),
  burrow: list(`rabbit-doors common-side way-out drove-gap beasts-bed yellow-room scorched-gorse plane-lawn park-gate broken-pale
    salters-leap downs-last-turf thin-grass turf-stripes sleepers whin-sill lee-rock`),
  park: list(`broken-pale pollards browsing-line salters-leap antler-tree park-pond plane-lawn fern-lawn roaring-stand long-chase
    park-gate`),
  parkhouse: list(`kennel-court fallen-lodge`),
  walls: list(`gap-in-the-wall first-field corner-field cripple-hole leaning-wall through-stones nettle-field shut-field
    bracken-field two-gateways narrow-field clearance-heap tumbled-corner bank-field crab-tree hare-smoot
    moss-topped-wall middle-field fold slab-stile fern-wall bitten-turf raised-wall thorn-field long-slab lane-gap
    badger-wall walled-thorn field-with-no-gate sinking-wall picked-field robbers-stack waiting-corner wet-trough
    upright-stones walls-core last-pen walls-end-field`),
  fell: list(`downs-last-turf lee-rock farthest-cairn clint-field threaded-scree table-rock bleached-ledges hare-flat
    scraped-boulder ash-tree-cliff bog-cotton-dip split-pavement buzzard-crag middle-fell whin-sill rock-basin
    fox-rocks pebble-fish bare-mile windbreak thin-grass lying-thorns turf-stripes sleepers fell-crossroads
    gryke-garden overhung-ledge stone-rings slab-path mossy-cleft long-boulder curlew-ground pale-stones birch-side
    hare-gap grit-slope limestone-stair ringing-rock corner-crag bent-birches`),
  birch: list(`woods-grey-edge white-stand pine-crown quiet-end beard-lichens lynx-log peeled-birches mushroom-rings root-lane
    split-boulder-birch goat-fence bowing-ferns calving-lawn ant-city heart-of-the-birches low-branches cut-clearing
    rock-birches woodpeckers-tree slots fallen-pine whispering-stand bark-pit brown-stream sap-trees hinds-bed
    bilberry-floor stags-rub timber-slide thrush-stone lower-birches elbow-birches leaf-drift bracket-tree
    grown-over-gate`),
  hut: ["inside-the-cheese-hut", "inside-the-middle-hut", "inside-the-far-hut", ...list(`lower-hut milking-stand kid-pen middle-hut cheese-hut leaders-post far-hut billy-pen stone-pens old-hut`)],
  tarn: list(`slate-channel cress-runnel hung-pool bank-tarn black-lip two-tarns rod-rest walking-fence north-tarn mussel-stones
    holt shingle-beach cold-ledges long-tarn bogbean-pool cairned-shore whirl-tarn tarn-bridge otter-ground peat-edge
    hanging-ferns eye hooked-rock stained-tarn silent-shore reflected-stone deep-tarn lower-tarn quartz-pool last-tarn
    slick-rocks dark-inlet watching-shore drained-tarn stepped-falls stones-in-sight`),
  stones: list(`avenue fallen-pillar outer-bank north-stone lichen-face grave-slab leaning-pair west-post offering-ground hollow-stone
    low-row burnt-stone trodden-ring marked-turf inner-stones rings-mouth middle-of-the-ring broken-altar
    cracked-stone shorn-grass counting-stones rubbed-stone long-lying-stone beast-backed-stones heel-stone
    buried-stone stone-quarry lower-bank ravens-crack robbed-ground`),
  furzefloor: list(`hidden-floor`),
  ducks: list(`still-arm reed-end south-shoal long-brown-water boulder-water pad-water quiet-reach pasture-water`),
  furze: list(`furze-door first-turning prickled-bend three-mouths blind-gorse common-side scorched-gorse way-out swept-way seed-tick
    red-rag low-tunnel turned-rag long-crawl same-place yellow-room thorn-gate dropped-pack hollow-bush dead-rags
    crooked-path rabbit-doors drove-gap beasts-bed`),
  beckside: list(`meadow-hatch deep-grass vole-runs trout-bend hay-meadow slow-bend polished-bank yellow-bank reed-margin island-thorn
    backwater old-withy stepping-place watermint`),
  stonesedge: list(`ravens-crack robbed-ground stone-quarry beast-backed-stones`),
  mire: list(`sour-corner bloodwort-bed swallowed-fence rust-springs bog-edge green-lawn trembling-ground drowned-birches
    butter-hole heather-tussocks peat-face slough-hole sunk-cart sucking-pools rushes leather-shoes iron-pan dark-seep`),
  gate: list(`broom-house carriage-house bridge-house`),
};
/** Water to drink at. */
export const FAR_WATER: string[] = list(`black-pools midge-water wet-stair wet-trough sinking-wall park-pond wet-edge black-channel vole-runs trout-bend
    slow-bend polished-bank yellow-bank reed-margin island-thorn backwater stepping-place watermint stream-head
    drip-bend bog-cotton-dip rock-basin pebble-fish curlew-ground mossy-cleft brown-stream slots upper-spring
    trodden-green slate-channel cress-runnel hung-pool bank-tarn black-lip two-tarns rod-rest walking-fence north-tarn
    mussel-stones holt shingle-beach cold-ledges long-tarn bogbean-pool cairned-shore whirl-tarn tarn-bridge
    otter-ground peat-edge hanging-ferns eye hooked-rock stained-tarn silent-shore reflected-stone deep-tarn
    lower-tarn quartz-pool last-tarn slick-rocks dark-inlet watching-shore stepped-falls`);
/** Something grows. */
export const FAR_FORAGE: string[] = list(`cotton-heads heather-tussocks rushes bloodwort-bed moors-shoulder drove-edge furze-door common-side scorched-gorse
    way-out yellow-room rabbit-doors drove-gap beasts-bed seed-tick crooked-path barley-piece bean-stooks ox-ground
    turning-strip first-field narrow-field bracken-field nettle-field crab-tree bank-field bitten-turf hare-smoot
    fern-wall field-with-no-gate thorn-field picked-field last-pen middle-field broken-pale pollards browsing-line
    salters-leap park-pond plane-lawn fern-lawn long-chase roaring-stand park-gate stilt-roots snapped-alder
    leaning-trunks rooted-mud boars-trough sows-bank tussock-sedge carr-gate meadow-hatch deep-grass vole-runs
    hay-meadow slow-bend polished-bank reed-margin backwater old-withy watermint marram-hold fire-black-heath
    rowan-turn bilberry-slope rock-ribs harebell-crag fell-edge upper-shoulder hand-cut-path juniper-bend steep-turf
    goat-gate first-leg low-bend gorse-leg downs-last-turf lee-rock clint-field bleached-ledges hare-flat
    bog-cotton-dip middle-fell whin-sill bare-mile thin-grass turf-stripes sleepers gryke-garden stone-rings
    curlew-ground pale-stones birch-side limestone-stair bent-birches woods-grey-edge beard-lichens root-lane
    bowing-ferns calving-lawn low-branches cut-clearing rock-birches slots whispering-stand hinds-bed bilberry-floor
    stags-rub lower-birches leaf-drift trodden-green lower-hut hay-rick outfield-wall lookout-rock old-hut-green
    cress-runnel bogbean-pool otter-ground lower-tarn pad-water pike-water still-arm reed-end south-shoal`);
/** Sounds as the fen does. */
export const FAR_LEVELS: string[] = list(`first-plank ash-poles sag cotton-heads log-raft black-pools forked-plank peat-islands causeway-end brushwood-road
    sundew-bed handrail laid-trunk bog-oak wet-stair sounding-boards turf-raft mended-planks pole-markers old-cutting
    tar-pot midge-water sour-corner bloodwort-bed swallowed-fence rust-springs bog-edge green-lawn trembling-ground
    drowned-birches butter-hole heather-tussocks peat-face slough-hole sunk-cart sucking-pools rushes leather-shoes
    iron-pan dark-seep sinking-wall slow-bend reed-margin backwater bogbean-pool lower-tarn`);
/** Running water you can hear. */
export const FAR_RUN: string[] = list(`wet-stair wet-trough trout-bend stepping-place watermint island-thorn stream-head drip-bend brown-stream upper-spring
    slate-channel stepped-falls`);
/** Water coming off rock. */
export const FAR_DRIP: string[] = list(`mossy-cleft hanging-ferns`);
/** Timber that talks. */
export const FAR_CREAK: string[] = list(`log-raft brushwood-road sounding-boards turf-raft drift-pile billy-pen`);
/** You can see from them. */
export const FAR_VANTAGE: string[] = list(`through-stones farthest-cairn middle-fell bare-mile lying-thorns ash-tree-cliff sand-brow fell-edge upper-shoulder
    bare-neck lower-birches lookout-rock hung-pool`);
/** Roofed. */
export const FAR_INDOORS: string[] = ["inside-the-cheese-hut", "inside-the-middle-hut", "inside-the-far-hut", ...list(`old-hut`)];
/** Fished, and it runs. */
export const FAR_BECK_FISH: string[] = list(`trout-bend slow-bend yellow-bank reed-margin backwater`);
/** Fished, and it does not. */
export const FAR_TARN_FISH: string[] = list(`rod-rest north-tarn long-tarn hooked-rock deep-tarn lower-tarn`);
/** Still enough to give a face back. */
export const FAR_STILL: string[] = list(`black-pools park-pond quiet-reach still-arm deep-tarn north-tarn`);
const floors = (kind: string, rooms: string[]): [string, string][] => rooms.map((r) => [r, kind]);
/** What a step lands on. */
export const FAR_FLOOR: Record<string, string> = Object.fromEntries([
  ...floors("wood", list(`first-plank ash-poles sag cotton-heads log-raft black-pools forked-plank peat-islands causeway-end brushwood-road
    sundew-bed handrail laid-trunk bog-oak wet-stair sounding-boards turf-raft mended-planks pole-markers old-cutting
    tar-pot midge-water boulder-planks peat-water snag-water pad-water jettys-reach shelving-water pasture-water
    gatepost-water islands-back turning-water pike-water quiet-reach shoal-water beaver-water barrel-water plumb-water long-reach grey-acre clear-lane sunk-cairn stake-net brown-edge middle-water corked-lines foam-road standing-mast kitchen-side smooth-water cold-seam ivy-water shelfs-edge old-mooring whitened-water furrows drowned-lane barge-berth dams-slack
    hedge-water boulder-water silt-fan drift-pile carried-gate red-shallows long-sill kettle-hole quay-water wall-tops
    sunk-yard root-water sunk-orchard bottle-bank still-arm gravel-bars millwheel heron-post long-brown-water reed-end
    south-shoal chapel-water foot-of-the-lake plank-drift ridge-tiles chimney-water paved-ford hearthstones drowned-well three-carts timber-float old-channel sand-boils sunk-ropewalk wide-brown undercut eel-beds wall-water trough-water spoon-springs
    overhang-water pastures-drowned-end sheltered-water`)),
  ...floors("mud", list(`sour-corner bloodwort-bed swallowed-fence rust-springs bog-edge green-lawn trembling-ground drowned-birches
    butter-hole heather-tussocks peat-face slough-hole sunk-cart sucking-pools rushes leather-shoes iron-pan dark-seep
    sinking-wall wet-trough roaring-stand wet-edge stilt-roots snapped-alder leaning-trunks rooted-mud boars-trough
    mud-steps black-channel tussock-sedge carr-gate reed-margin backwater slots timber-slide black-lip peat-edge
    silent-shore drained-tarn`)),
  ...floors("grass", list(`moors-shoulder drove-edge gap-in-the-wall first-field corner-field cripple-hole leaning-wall through-stones
    nettle-field shut-field bracken-field two-gateways narrow-field clearance-heap tumbled-corner bank-field crab-tree
    hare-smoot moss-topped-wall middle-field fold slab-stile fern-wall bitten-turf raised-wall thorn-field long-slab
    lane-gap badger-wall walled-thorn field-with-no-gate picked-field robbers-stack waiting-corner upright-stones
    walls-core last-pen walls-end-field broken-pale browsing-line salters-leap park-pond plane-lawn fern-lawn
    long-chase park-gate meadow-hatch deep-grass vole-runs trout-bend hay-meadow slow-bend polished-bank yellow-bank
    island-thorn old-withy watermint slipping-sand marram-hold sand-brow buried-pines fire-black-heath lizard-wall
    rowan-turn bilberry-slope fell-edge upper-shoulder hand-cut-path juniper-bend stream-head boulder-garden
    steep-turf leaning-stone second-stone first-grass carriers-step knee-stones stones-approach goat-gate first-leg low-bend built-corner hurdle-rest
    steep-leg gorse-leg last-pull top-hurdle downs-last-turf hare-flat bog-cotton-dip middle-fell bare-mile thin-grass
    turf-stripes sleepers fell-crossroads stone-rings mossy-cleft curlew-ground pale-stones birch-side calving-lawn
    trodden-green lower-hut kid-pen middle-hut cheese-hut hay-rick leaders-post far-hut outfield-wall billy-pen
    stone-pens upper-spring old-hut-green cress-runnel otter-ground eye reflected-stone lower-tarn watching-shore
    avenue fallen-pillar outer-bank north-stone lichen-face grave-slab leaning-pair west-post offering-ground
    hollow-stone low-row burnt-stone trodden-ring marked-turf inner-stones middle-of-the-ring broken-altar
    cracked-stone shorn-grass counting-stones rubbed-stone long-lying-stone beast-backed-stones heel-stone
    buried-stone lower-bank ravens-crack robbed-ground`)),
  ...floors("leaves", list(`furze-door first-turning prickled-bend three-mouths blind-gorse common-side scorched-gorse way-out swept-way seed-tick
    red-rag low-tunnel turned-rag long-crawl hidden-floor same-place yellow-room thorn-gate dropped-pack hollow-bush
    dead-rags crooked-path rabbit-doors drove-gap beasts-bed pollards antler-tree burners-platform sows-bank
    woods-grey-edge white-stand pine-crown quiet-end beard-lichens lynx-log peeled-birches mushroom-rings root-lane
    split-boulder-birch goat-fence bowing-ferns ant-city heart-of-the-birches low-branches cut-clearing rock-birches
    woodpeckers-tree fallen-pine whispering-stand bark-pit sap-trees hinds-bed bilberry-floor stags-rub thrush-stone
    lower-birches elbow-birches leaf-drift bracket-tree grown-over-gate`)),
  ...floors("", ["inside-the-cheese-hut", "inside-the-middle-hut", "inside-the-far-hut", ...list(`turbary-gate long-furrow turning-strip barley-piece stone-boat bean-stooks ox-ground seed-plots muck-heap kennel-court
    fallen-lodge stepping-place slate-steps dry-fall resting-stone rock-ribs echo-cut shelf-of-bones bare-neck
    drip-bend milk-stone high-bend lee-rock farthest-cairn clint-field table-rock bleached-ledges scraped-boulder
    ash-tree-cliff split-pavement buzzard-crag whin-sill rock-basin fox-rocks pebble-fish windbreak lying-thorns
    gryke-garden overhung-ledge slab-path long-boulder hare-gap limestone-stair ringing-rock corner-crag bent-birches
    milking-stand salt-stone lookout-rock old-hut slate-channel hung-pool bank-tarn two-tarns rod-rest walking-fence
    north-tarn holt cold-ledges long-tarn bogbean-pool cairned-shore whirl-tarn tarn-bridge hanging-ferns hooked-rock
    stained-tarn deep-tarn quartz-pool last-tarn slick-rocks dark-inlet stepped-falls stones-in-sight rings-mouth
    stone-quarry`)]),
  ...floors("scree", list(`gravel-chute harebell-crag threaded-scree grit-slope mussel-stones shingle-beach`)),
  ...floors("wet", list(`brown-stream`)),
]);
export const MOSS = new Set(FAR_LANDS.moss!);
/** Deep enough for a slough to lie in. */
export const MOSS_MUD: string[] = list(`green-lawn trembling-ground slough-hole sucking-pools rushes dark-seep rust-springs bog-edge sunk-cart leather-shoes`);
/** One of the band on the Walled Hill: it raids no farm, and lets nobody by. */
export const robber = (c: { templateId: string; home?: string; roomId: string }): boolean => c.templateId === "reiver" && landOf(c.home ?? c.roomId) === "walledhill";
