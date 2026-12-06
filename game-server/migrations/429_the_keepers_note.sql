-- THE KEEPER'S NOTE (2026-12-06, jobs.ts).
--
-- Work taken off the keeper's board comes written on a scrap of paper, and the
-- note is the job: whoever holds it does the work and is paid for it, and the
-- keeper burns it when it is settled. Lose it, or die with it, and the work goes
-- with it, to whoever picks it up. 'read note' says what it asks.
INSERT INTO item_templates (id, name, description, rarity, barter, weight) VALUES
  ('job-note', 'a note in the keeper''s hand',
   'A scrap of paper folded small, written close in the keeper''s cramped hand: what he wants done, and where. He will burn it when the work is settled. Read it to see what it asks.',
   'common', 0, 0);
