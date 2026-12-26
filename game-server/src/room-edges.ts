// Temporary destination indices for the two passes over the same exit map.
// Resolve each destination name only once, in the counting pass.
export function targetBuffer(exits: ReadonlyMap<string, readonly unknown[]>): Uint32Array {
  let count = 0;
  exits.forEach(list => count += list.length);
  return new Uint32Array(count);
}

// Each room's neighbours occupy one contiguous range. Fill in exit iteration
// order so equal-distance searches still visit rooms in the same order.
export class RoomEdges {
  readonly offsets: Uint32Array;
  readonly rooms: Uint32Array;

  constructor(counts: readonly number[]) {
    const offsets = this.offsets = new Uint32Array(counts.length + 1);
    for (let i = 0; i < counts.length; i++) offsets[i + 1] = offsets[i] + counts[i];
    this.rooms = new Uint32Array(offsets[counts.length]);
  }
}
