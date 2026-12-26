-- UNTHANK IS LAID OUT AS A TOWN (2026-12-25).
--
-- It was one long street with a tail of lanes, and nine of its houses were ways
-- through: the only road from one part of the town to another ran in at somebody's
-- door and out at the back. Now the lanes run behind the street and join it in
-- several places, and every house stands off them with one door of its own. The
-- alehouse alone has two, front and yard, and nobody need use it to get by.
--
-- All forty-six rooms keep their names and their words. One is new, the Church
-- Walk, from the shops down to the churchyard. The seven ways out of the town to
-- the road, the fields and the farms are where they were, and are not touched here.
-- Matches regions/the-north-road-1, the-north-road-3 and north-unthank.

INSERT INTO rooms (id, zone, name, description, is_entry, is_safe, region, is_spawn, map_x, map_y, map_z) VALUES
  ('the-church-walk', 'door', 'The Church Walk', 'The way goes down from the shops to the yews, wide enough for a cart and for the people who walk behind it, which is what it was made for. A flint wall runs along it with the alehouse chimney built into it, so that a yard or two of the wall is warm to the hand all year. People stop there on the way back.', 0, 0, 'north', 0, 5, -10, 0);

DELETE FROM exits WHERE room_id IN (
  'the-west-bar', 'the-bar-loft', 'the-west-street', 'unthank-pound', 'the-skinners-lane', 'the-skin-yard',
  'the-shut-shops', 'unthank-churchyard', 'the-named-graves', 'the-town-green', 'unthank-reeves-house',
  'the-alehouse', 'the-alehouse-yard', 'unthank-gatehouse', 'the-town-well', 'the-washing-lane',
  'the-tenter-ground', 'the-garden-lane', 'the-physic-garden', 'the-herb-gate', 'the-bonesetters',
  'the-drove-corner', 'the-lamp-court', 'the-lamplighters-house', 'the-cats-wall', 'the-bakers-step',
  'the-bakehouse', 'the-east-street', 'the-carters-halt', 'the-smithless-forge', 'the-timber-lane',
  'the-timber-yard', 'the-wrights-shop', 'the-newer-houses', 'the-newcomers-street', 'the-strangers-row',
  'the-east-bar', 'the-anvil-yard', 'the-smiths-house', 'the-linen-lines', 'the-little-green',
  'the-shared-house', 'the-pump-court', 'the-posts-lane', 'the-north-lane', 'the-cabbage-ends')
 AND to_room IN (
  'the-west-bar', 'the-bar-loft', 'the-west-street', 'unthank-pound', 'the-skinners-lane', 'the-skin-yard',
  'the-shut-shops', 'unthank-churchyard', 'the-named-graves', 'the-town-green', 'unthank-reeves-house',
  'the-alehouse', 'the-alehouse-yard', 'unthank-gatehouse', 'the-town-well', 'the-washing-lane',
  'the-tenter-ground', 'the-garden-lane', 'the-physic-garden', 'the-herb-gate', 'the-bonesetters',
  'the-drove-corner', 'the-lamp-court', 'the-lamplighters-house', 'the-cats-wall', 'the-bakers-step',
  'the-bakehouse', 'the-east-street', 'the-carters-halt', 'the-smithless-forge', 'the-timber-lane',
  'the-timber-yard', 'the-wrights-shop', 'the-newer-houses', 'the-newcomers-street', 'the-strangers-row',
  'the-east-bar', 'the-anvil-yard', 'the-smiths-house', 'the-linen-lines', 'the-little-green',
  'the-shared-house', 'the-pump-court', 'the-posts-lane', 'the-north-lane', 'the-cabbage-ends');

INSERT INTO exits (room_id, dir, to_room, key_item) VALUES
('the-west-bar', 'north', 'the-bar-loft', NULL),
('the-west-bar', 'east', 'the-west-street', NULL),
('the-bar-loft', 'south', 'the-west-bar', NULL),
('the-west-street', 'west', 'the-west-bar', NULL),
('the-west-street', 'east', 'unthank-pound', NULL),
('unthank-pound', 'north', 'the-skinners-lane', NULL),
('unthank-pound', 'west', 'the-west-street', NULL),
('unthank-pound', 'east', 'the-shut-shops', NULL),
('the-skinners-lane', 'north', 'the-skin-yard', NULL),
('the-skinners-lane', 'south', 'unthank-pound', NULL),
('the-skin-yard', 'south', 'the-skinners-lane', NULL),
('the-skin-yard', 'east', 'the-tenter-ground', NULL),
('the-shut-shops', 'south', 'the-church-walk', NULL),
('the-shut-shops', 'west', 'unthank-pound', NULL),
('the-shut-shops', 'east', 'the-town-green', NULL),
('the-church-walk', 'north', 'the-shut-shops', NULL),
('the-church-walk', 'south', 'unthank-churchyard', NULL),
('unthank-churchyard', 'north', 'the-church-walk', NULL),
('unthank-churchyard', 'west', 'the-named-graves', NULL),
('unthank-churchyard', 'east', 'the-alehouse-yard', NULL),
('the-named-graves', 'east', 'unthank-churchyard', NULL),
('the-town-green', 'north', 'unthank-reeves-house', NULL),
('the-town-green', 'south', 'the-alehouse', NULL),
('the-town-green', 'west', 'the-shut-shops', NULL),
('the-town-green', 'east', 'unthank-gatehouse', NULL),
('unthank-reeves-house', 'south', 'the-town-green', NULL),
('the-alehouse', 'north', 'the-town-green', NULL),
('the-alehouse', 'south', 'the-alehouse-yard', NULL),
('the-alehouse-yard', 'north', 'the-alehouse', NULL),
('the-alehouse-yard', 'west', 'unthank-churchyard', NULL),
('unthank-gatehouse', 'north', 'the-town-well', NULL),
('unthank-gatehouse', 'west', 'the-town-green', NULL),
('unthank-gatehouse', 'east', 'the-drove-corner', NULL),
('the-town-well', 'north', 'the-washing-lane', NULL),
('the-town-well', 'south', 'unthank-gatehouse', NULL),
('the-town-well', 'east', 'the-lamp-court', NULL),
('the-washing-lane', 'south', 'the-town-well', NULL),
('the-washing-lane', 'west', 'the-garden-lane', NULL),
('the-washing-lane', 'east', 'the-cats-wall', NULL),
('the-tenter-ground', 'west', 'the-skin-yard', NULL),
('the-tenter-ground', 'east', 'the-garden-lane', NULL),
('the-garden-lane', 'north', 'the-physic-garden', NULL),
('the-garden-lane', 'west', 'the-tenter-ground', NULL),
('the-garden-lane', 'east', 'the-washing-lane', NULL),
('the-physic-garden', 'north', 'the-herb-gate', NULL),
('the-physic-garden', 'south', 'the-garden-lane', NULL),
('the-physic-garden', 'east', 'the-bonesetters', NULL),
('the-herb-gate', 'south', 'the-physic-garden', NULL),
('the-bonesetters', 'west', 'the-physic-garden', NULL),
('the-drove-corner', 'north', 'the-lamp-court', NULL),
('the-drove-corner', 'west', 'unthank-gatehouse', NULL),
('the-drove-corner', 'east', 'the-east-street', NULL),
('the-lamp-court', 'north', 'the-cats-wall', NULL),
('the-lamp-court', 'south', 'the-drove-corner', NULL),
('the-lamp-court', 'west', 'the-town-well', NULL),
('the-lamp-court', 'east', 'the-lamplighters-house', NULL),
('the-lamplighters-house', 'west', 'the-lamp-court', NULL),
('the-cats-wall', 'south', 'the-lamp-court', NULL),
('the-cats-wall', 'west', 'the-washing-lane', NULL),
('the-cats-wall', 'east', 'the-bakers-step', NULL),
('the-bakers-step', 'north', 'the-bakehouse', NULL),
('the-bakers-step', 'west', 'the-cats-wall', NULL),
('the-bakers-step', 'east', 'the-timber-lane', NULL),
('the-bakehouse', 'south', 'the-bakers-step', NULL),
('the-east-street', 'west', 'the-drove-corner', NULL),
('the-east-street', 'east', 'the-carters-halt', NULL),
('the-carters-halt', 'north', 'the-smithless-forge', NULL),
('the-carters-halt', 'west', 'the-east-street', NULL),
('the-carters-halt', 'east', 'the-newer-houses', NULL),
('the-smithless-forge', 'south', 'the-carters-halt', NULL),
('the-timber-lane', 'north', 'the-timber-yard', NULL),
('the-timber-lane', 'west', 'the-bakers-step', NULL),
('the-timber-lane', 'east', 'the-anvil-yard', NULL),
('the-timber-yard', 'north', 'the-wrights-shop', NULL),
('the-timber-yard', 'south', 'the-timber-lane', NULL),
('the-wrights-shop', 'south', 'the-timber-yard', NULL),
('the-newer-houses', 'north', 'the-newcomers-street', NULL),
('the-newer-houses', 'west', 'the-carters-halt', NULL),
('the-newer-houses', 'east', 'the-east-bar', NULL),
('the-newcomers-street', 'north', 'the-anvil-yard', NULL),
('the-newcomers-street', 'south', 'the-newer-houses', NULL),
('the-newcomers-street', 'east', 'the-strangers-row', NULL),
('the-strangers-row', 'south', 'the-east-bar', NULL),
('the-strangers-row', 'west', 'the-newcomers-street', NULL),
('the-strangers-row', 'east', 'the-linen-lines', NULL),
('the-east-bar', 'north', 'the-strangers-row', NULL),
('the-east-bar', 'west', 'the-newer-houses', NULL),
('the-anvil-yard', 'north', 'the-smiths-house', NULL),
('the-anvil-yard', 'south', 'the-newcomers-street', NULL),
('the-anvil-yard', 'west', 'the-timber-lane', NULL),
('the-smiths-house', 'south', 'the-anvil-yard', NULL),
('the-linen-lines', 'west', 'the-strangers-row', NULL),
('the-linen-lines', 'east', 'the-little-green', NULL),
('the-little-green', 'north', 'the-shared-house', NULL),
('the-little-green', 'west', 'the-linen-lines', NULL),
('the-little-green', 'east', 'the-pump-court', NULL),
('the-shared-house', 'south', 'the-little-green', NULL),
('the-pump-court', 'west', 'the-little-green', NULL),
('the-pump-court', 'east', 'the-north-lane', NULL),
('the-posts-lane', 'west', 'the-north-lane', NULL),
('the-north-lane', 'north', 'the-cabbage-ends', NULL),
('the-north-lane', 'west', 'the-pump-court', NULL),
('the-north-lane', 'east', 'the-posts-lane', NULL),
('the-cabbage-ends', 'south', 'the-north-lane', NULL);

UPDATE rooms SET map_x = 7, map_y = -12 WHERE id = 'the-town-well';
UPDATE rooms SET map_x = 6, map_y = -13 WHERE id = 'the-garden-lane';
UPDATE rooms SET map_x = 6, map_y = -14 WHERE id = 'the-physic-garden';
UPDATE rooms SET map_x = 6, map_y = -15 WHERE id = 'the-herb-gate';
UPDATE rooms SET map_x = 7, map_y = -14 WHERE id = 'the-bonesetters';
UPDATE rooms SET map_x = 8, map_y = -12 WHERE id = 'the-lamp-court';
UPDATE rooms SET map_x = 9, map_y = -12 WHERE id = 'the-lamplighters-house';
UPDATE rooms SET map_x = 8, map_y = -13 WHERE id = 'the-cats-wall';
UPDATE rooms SET map_x = 9, map_y = -13 WHERE id = 'the-bakers-step';
UPDATE rooms SET map_x = 9, map_y = -14 WHERE id = 'the-bakehouse';
UPDATE rooms SET map_x = 10, map_y = -11 WHERE id = 'the-carters-halt';
UPDATE rooms SET map_x = 10, map_y = -12 WHERE id = 'the-smithless-forge';
UPDATE rooms SET map_x = 10, map_y = -13 WHERE id = 'the-timber-lane';
UPDATE rooms SET map_x = 10, map_y = -14 WHERE id = 'the-timber-yard';
UPDATE rooms SET map_x = 10, map_y = -15 WHERE id = 'the-wrights-shop';
UPDATE rooms SET map_x = 12, map_y = -12 WHERE id = 'the-strangers-row';
UPDATE rooms SET map_x = 11, map_y = -13 WHERE id = 'the-anvil-yard';
UPDATE rooms SET map_x = 11, map_y = -14 WHERE id = 'the-smiths-house';
UPDATE rooms SET map_x = 13, map_y = -12 WHERE id = 'the-linen-lines';
UPDATE rooms SET map_x = 14, map_y = -12 WHERE id = 'the-little-green';
UPDATE rooms SET map_x = 14, map_y = -13 WHERE id = 'the-shared-house';
UPDATE rooms SET map_x = 15, map_y = -12 WHERE id = 'the-pump-court';
UPDATE rooms SET map_x = 16, map_y = -12 WHERE id = 'the-north-lane';
UPDATE rooms SET map_x = 16, map_y = -13 WHERE id = 'the-cabbage-ends';
