import { RoomEdges, targetBuffer } from "./room-edges";
import type { World } from "./world";
import type { ZoneDO } from "./zone";

// Bare exits only. Creature-specific door, flood and crawl rules live in routes.ts.
type Exits = World["exits"];
const MAX_ROWS = 64;

class Graph {
  readonly index = new Map<string, number>();
  readonly names: string[] = [];
  readonly edges: RoomEdges;
  readonly incoming: RoomEdges;

  constructor(readonly exits: Exits) {
    const out: number[] = [], incoming: number[] = [];
    const targets = targetBuffer(exits);
    let cursor = 0;
    const slot = (name: string) => {
      let i = this.index.get(name);
      if (i === undefined) {
        i = this.names.length;
        this.names.push(name);
        this.index.set(name, i);
        out.push(0);
        incoming.push(0);
      }
      return i;
    };
    exits.forEach((ways, from) => {
      const source = slot(from);
      out[source] = ways.length;
      for (let i = 0; i < ways.length; i++) {
        const target = slot(ways[i].to_room);
        targets[cursor++] = target;
        incoming[target]++;
      }
    });
    this.edges = new RoomEdges(out);
    this.incoming = new RoomEdges(incoming);
    const next = this.incoming.offsets.slice();
    cursor = 0;
    exits.forEach((ways, from) => {
      const source = this.index.get(from)!;
      let pos = this.edges.offsets[source];
      for (let i = 0; i < ways.length; i++) {
        const target = targets[cursor++];
        this.edges.rooms[pos++] = target;
        this.incoming.rooms[next[target]++] = source;
      }
    });
  }
}

// A synchronous walk uses the queue as its ordered result. Only touched
// slots need resetting. Zero means unseen, one means the starting room.
class Walk {
  private readonly queue: Uint16Array | Uint32Array;
  private readonly steps: Uint16Array | Uint32Array;
  private count = 0;

  constructor(private readonly graph: Graph) {
    const size = graph.names.length;
    const BufferType = size <= 65535 ? Uint16Array : Uint32Array;
    this.queue = new BufferType(size);
    this.steps = new BufferType(size);
  }

  get bytes(): number { return this.queue.byteLength + this.steps.byteLength; }

  run(start: number, depth: number, edgesByRoom = this.graph.edges): void {
    const { steps, queue } = this;
    for (let i = 0; i < this.count; i++) steps[queue[i]] = 0;
    queue[0] = start;
    steps[start] = 1;
    this.count = 1;
    for (let head = 0; head < this.count; head++) {
      const at = queue[head], next = steps[at];
      if (next - 1 >= depth) break;
      const end = edgesByRoom.offsets[at + 1];
      for (let i = edgesByRoom.offsets[at]; i < end; i++) {
        const to = edgesByRoom.rooms[i];
        if (steps[to]) continue;
        steps[to] = next + 1;
        queue[this.count++] = to;
      }
    }
  }

  get(name: string): number | undefined {
    const i = this.graph.index.get(name);
    return i === undefined || !this.steps[i] ? undefined : this.steps[i] - 1;
  }

  *keys(): IterableIterator<string> {
    for (let i = 0; i < this.count; i++) yield this.graph.names[this.queue[i]];
  }
}

interface Search {
  get(room: string): number | undefined;
  keys(): IterableIterator<string>;
}

export class RoomDistances {
  readonly usage = { distanceHits: 0, distanceMisses: 0, distanceBuilds: 0, distanceReuses: 0 };
  private graph?: Graph;
  // Forward rows use room indices. Reverse rows use the next block of indices.
  private readonly rows = new Map<number, Walk>();
  private lastSource = -1;
  private scratch?: Walk;
  private allocatedBytes = 0;
  private rowBytes = 0;

  private allocate(graph: Graph): Walk {
    const walk = new Walk(graph);
    this.rowBytes = walk.bytes;
    this.allocatedBytes += this.rowBytes;
    return walk;
  }

  // Only the typed array payloads. No graph construction or cache warming.
  memoryStats() {
    // The rows and scratch walk share one graph and one element width.
    const distanceBytes = this.rows.size * this.rowBytes + (this.scratch?.bytes ?? 0);
    return { distanceRows: this.rows.size, distanceBytes, distanceAllocBytes: this.allocatedBytes };
  }

  clear(): void {
    this.graph = undefined;
    this.rows.clear();
    this.rowBytes = 0;
    this.lastSource = -1;
    this.scratch = undefined;
  }

  private graphFor(exits: Exits): Graph {
    if (this.graph?.exits !== exits) {
      this.clear();
      this.graph = new Graph(exits);
      this.usage.distanceBuilds++;
    }
    return this.graph;
  }

  distance(exits: Exits, from: string, to: string): number {
    if (from === to) return 0;
    const graph = this.graphFor(exits);
    const source = graph.index.get(from), target = graph.index.get(to);
    if (source === undefined || target === undefined) return Infinity;
    const reverseKey = graph.names.length + target;
    const repeatSource = source === this.lastSource;
    this.lastSource = source;
    const backward = this.rows.get(reverseKey);
    if (backward) { this.usage.distanceHits++; return backward.get(from) ?? Infinity; }
    const forward = this.rows.get(source);
    if (forward) { this.usage.distanceHits++; return forward.get(to) ?? Infinity; }
    this.usage.distanceMisses++;

    // Many creatures hear the same sound. Walk incoming exits once from
    // that sound so one-way paths stay directed. A creature comparing several
    // destinations also gets a forward row on its second miss.
    let row: Walk;
    if (this.rows.size === MAX_ROWS) {
      const oldest = this.rows.keys().next().value!;
      row = this.rows.get(oldest)!;
      this.rows.delete(oldest);
      this.usage.distanceReuses++;
    } else row = this.allocate(graph);
    row.run(repeatSource ? source : target, Infinity, repeatSource ? graph.edges : graph.incoming);
    this.rows.set(repeatSource ? source : reverseKey, row);
    return row.get(repeatSource ? to : from) ?? Infinity;
  }

  // The caller consumes the result immediately. A nested search gets a
  // separate buffer, and a changed graph never takes an old buffer back.
  search<T>(z: ZoneDO, from: string, depth: number, choose: (rooms: Search) => T): T {
    const graph = this.graphFor(z.world!.exits);
    const start = graph.index.get(from);
    if (start === undefined) return choose(z.nearby(from, depth));
    const walk = this.scratch ?? this.allocate(graph);
    this.scratch = undefined;
    try {
      walk.run(start, depth);
      return choose(walk);
    } finally {
      if (this.graph === graph) this.scratch = walk;
    }
  }
}

// Synchronous movement searches borrow storage on both clocks. Ordinary nearby()
// results can be retained by the caller, including across awaits.
export function searchRooms<T>(z: ZoneDO, from: string, depth: number, choose: (rooms: Search) => T): T {
  return z.roomDists && z.world?.exits
    ? z.roomDists.search(z, from, depth, choose)
    : choose(z.nearby(from, depth));
}
