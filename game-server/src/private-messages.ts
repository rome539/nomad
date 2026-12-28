import { verifyEvent } from "nostr-tools";
import type { ZoneDO } from "./zone";
import type { Session } from "./zone-types";

// Resolve a name first; the text never enters this protocol unencrypted.
// Each resolution authorizes one signed ciphertext for one nearby recipient.
export class PrivateMessages {
  private pending = new Map<string, { to: string; until: number }>();
  handle(z: ZoneDO, session: Session, frame: any): void {
    const now = Date.now();
    for (const [id, p] of this.pending) if (p.until <= now) this.pending.delete(id);
    const id = frame.id;
    if (typeof id !== "string" || !/^[0-9a-f-]{36}$/.test(id)) return;
    const key = session.pubkey + ":" + id;
    const reply = (data: object) => session.ws.send(JSON.stringify({ v: 0, id, ...data }));
    const fail = (why?: string) => reply({ t: "tell-error", error: why ?? "Your quiet word could not reach them. Both players need an updated client and a place by the fire." });
    if (frame.t === "tell-key") this.pending.delete(key); // a failed retry must not authorize the old recipient
    if (!session.sealedTell || !z.outOfWorld(session)) return fail();
    if (frame.t === "tell-key") {
      if (typeof frame.who !== "string" || frame.who.length > 64 || this.pending.size >= 1024) return fail();
      // "tell Wren, hello" is how people write it: the mark after a name is not the name.
      const who = frame.who.toLowerCase().replace(/[,:]+$/, "");
      // A unique prefix may be an offline player's full name. The client
      // encrypts immediately on resolution, so never guess the recipient.
      let target: Session | undefined;
      let prefix = false;
      if (who) for (const other of z.sessions.values()) {
        if (other.pubkey === session.pubkey || !z.outOfWorld(other)) continue;
        const name = other.name.toLowerCase();
        if (name === who) {
          if (target) return fail("More than one player has that name.");
          target = other;
        } else if (name.startsWith(who)) prefix = true;
      }
      if (!target) return fail(prefix ? "Use their full name for a quiet word." : "Nobody here by that name.");
      if (!target.sealedTell) return fail();
      this.pending.set(key, { to: target.pubkey, until: now + 60_000 });
      return reply({ t: "tell-key", to: target.pubkey, name: target.name });
    }
    const pending = this.pending.get(key);
    this.pending.delete(key);
    if (!pending) return fail();
    const target = z.sessions.get(pending.to);
    const event = frame.event;
    if (!target?.sealedTell || !z.outOfWorld(target) || !event || event.kind !== 24915 || event.pubkey !== session.pubkey
        || typeof event.content !== "string" || event.content.length > 4096
        || !Number.isSafeInteger(event.created_at) || Math.abs(now / 1000 - event.created_at) > 60
        || !Array.isArray(event.tags) || event.tags.length > 8
        || event.tags.filter((t: unknown) => Array.isArray(t) && t[0] === "p").length !== 1
        || !event.tags.some((t: unknown) => Array.isArray(t) && t[0] === "p" && t[1] === pending.to)) return fail();
    try { if (!verifyEvent(event)) return fail(); } catch { return fail(); }
    target.ws.send(JSON.stringify({ v: 0, t: "sealed-tell", name: session.name, event }));
    reply({ t: "tell-sent", name: target.name });
  }
}
