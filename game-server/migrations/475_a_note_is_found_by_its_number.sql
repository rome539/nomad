-- 475: A NOTE IS FOUND BY ITS NUMBER (2026-12-31). A job's note, parcel or find is
-- deleted by the id written on it, wherever it is kept, and that read every item
-- anybody owns. Only the few things that carry an id are in this index, so nothing
-- else costs any more to write.
CREATE INDEX IF NOT EXISTS idx_player_items_journal
  ON player_items (journal_id) WHERE journal_id != '';
