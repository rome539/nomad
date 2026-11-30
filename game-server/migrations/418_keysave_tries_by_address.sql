-- 418 WRONG PASSWORDS ARE COUNTED PER ADDRESS (2026-11-30). See src/keysave.ts.
--
-- The count of wrong passwords sat on the save itself, so anyone who knew a
-- wanderer's name could spend its five tries an hour and keep its owner out
-- for good; and the count was read, then written, so a burst of guesses sent
-- at once all read "none yet" and were all tried. Now each address that tries
-- a name keeps its own count, taken in the one statement that reads it. The
-- address is never stored: only a keyed hash of it.
CREATE TABLE IF NOT EXISTS keysave_tries (
  pubkey   TEXT NOT NULL,     -- the save being tried
  addr     TEXT NOT NULL,     -- keyed hash of the address trying it
  tries    INTEGER NOT NULL,  -- tries in the current hour, this one included
  tries_at INTEGER NOT NULL,  -- when that hour began (unix seconds)
  PRIMARY KEY (pubkey, addr)
);
