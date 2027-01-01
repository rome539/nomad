-- 477: THE SIEGE LADDER IS CLIMBED (2027-01-01). It said up, and came in on the street. The window it
-- leans on is upstairs now, right over the ladder; behind it there is a landing, and a stair down to
-- a kitchen that opens on the Wall Lane (two new rooms). Nothing else has moved.
-- What scripts/build-rooms.mjs wrote from regions/goodleave-1 and -2, less the rooms that did not change.

UPDATE rooms SET name = 'The Wall Lane', description = 'The lane runs down along the back of the town wall, tight as a drain, with house doors on one side and huge damp stones on the other. The stones have been written on in chalk, sums, long ones, each getting smaller toward the end.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -7, map_y = -4, map_z = 0 WHERE id = 'the-wall-lane';
DELETE FROM exits WHERE room_id = 'the-wall-lane';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-wall-lane', 'west', 'the-lanes-meeting', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-wall-lane', 'south', 'the-narrow-kitchen', NULL);

INSERT INTO rooms (id, zone, name, description, is_entry, is_safe, region, is_spawn, map_x, map_y, map_z) VALUES
  ('the-narrow-kitchen', 'door', 'The Narrow Kitchen', 'A kitchen one table wide, with the back of the town wall for its far side. A boxed-in stair comes down into the corner. The table and both benches were dragged up against the stair door, and then, by the tracks in the floor, dragged away from it again, and put back where they belong, with the benches tucked in.', 0, 0, 'goodleave', 0, -7, -3, 0);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-narrow-kitchen', 'north', 'the-wall-lane', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-narrow-kitchen', 'up', 'the-box-stair', NULL);

UPDATE rooms SET name = 'The Ladder Window', description = 'An upstairs window in the town wall, with its shutters stove in and the spiked top of a ladder resting on the sill. The room has been turned over. Whoever came in by the window did not get far; there is a helmet on the floor, and the marks of heels.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -7, map_y = -2, map_z = 1 WHERE id = 'the-ladder-window';
DELETE FROM exits WHERE room_id = 'the-ladder-window';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-ladder-window', 'down', 'the-ladder-wall', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-ladder-window', 'north', 'the-box-stair', NULL);

INSERT INTO rooms (id, zone, name, description, is_entry, is_safe, region, is_spawn, map_x, map_y, map_z) VALUES
  ('the-box-stair', 'door', 'The Box Stair', 'The back of the same house, where a stair goes down between two walls of boards, steep as a ladder and shut in like a cupboard. The marks of heels come across the landing and go over the top step. Every step below it has a chip out of its edge, always on the same side.', 0, 0, 'goodleave', 0, -7, -3, 1);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-box-stair', 'south', 'the-ladder-window', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-box-stair', 'down', 'the-narrow-kitchen', NULL);
