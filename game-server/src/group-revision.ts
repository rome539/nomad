// Only the live Zone opts into this fast path. Ordinary save objects may
// be edited freely and are always compared. No clocks or keys go on disk.
import type { GroupsState } from "./groups";
const revisions = new WeakMap<GroupsState, number>();
export function groupRevision(state: GroupsState): number { return revisions.get(state) ?? 0; }
export function groupsChanged(state: GroupsState): void {
  revisions.set(state, groupRevision(state) + 1);
}
