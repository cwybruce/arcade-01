// The screenshot scenes behind ?shot=title|play|power|over. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (look ahead each way the drone could move, keep clear of debris, chase
// the lowest shard when that is safe), so the frame is what a short game really
// looks like and the same seed always gives the same frame.
import { DRONE, FIELD, STEP } from './config.js';
import { EVENT_OVER, KIND_DEBRIS } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const TITLE_SECONDS = 6;
const PLAY_SECONDS = 46;
const POWER_SECONDS = 90;
const OVER_LIMIT_SECONDS = 600;
/**
 * How far ahead, in seconds, the autopilot checks each way it could move: the play
 * scene's pilot looks well ahead and keeps all its credits; the game-over scene's
 * looks only a moment ahead, so it is caught out once the rocks speed up, as a
 * hurried player is.
 */
const HORIZON_PLAY = 0.7;
const HORIZON_OVER = 0.22;
const SAMPLE = 1 / 30;
const DIRECTIONS = [0, -1, 1];
/** Extra room, each side, it keeps between the drone and a rock. */
const MARGIN = 12;

/** Seconds until moving in `direction` (-1, 0, 1) runs the drone into debris; Infinity when it never does. */
function timeToHit(state, direction, horizon) {
  const drone = state.drone;
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    const x = Math.min(FIELD.width - DRONE.width, Math.max(0, drone.x + direction * DRONE.speed * t));
    for (let index = 0; index < state.items.length; index += 1) {
      const item = state.items[index];
      if (!item.active || item.kind !== KIND_DEBRIS) continue;
      const y = item.y + item.speed * t;
      if (y + item.size > drone.y && y < drone.y + DRONE.height && item.x < x + DRONE.width + MARGIN && item.x + item.size > x - MARGIN) return t;
    }
  }
  return Infinity;
}

/** Of the safe ways to move, the one toward the lowest shard (or the centre); else the one hit last. */
function autopilot(state, horizon) {
  const drone = state.drone;
  let shard = null;
  for (let index = 0; index < state.items.length; index += 1) {
    const item = state.items[index];
    if (item.active && item.kind !== KIND_DEBRIS && (shard === null || item.y > shard.y)) shard = item;
  }
  const target = shard === null ? FIELD.width / 2 : shard.x + shard.size / 2;
  const centre = drone.x + DRONE.width / 2;
  const wanted = target > centre + 8 ? 1 : target < centre - 8 ? -1 : 0;
  let best = wanted;
  let bestTime = timeToHit(state, wanted, horizon);
  for (let index = 0; index < DIRECTIONS.length && bestTime !== Infinity; index += 1) {
    const time = timeToHit(state, DIRECTIONS[index], horizon);
    if (time > bestTime) {
      bestTime = time;
      best = DIRECTIONS[index];
    }
  }
  return best;
}

/**
 * Set `world` to the named scene (title, play, power or over; any other name is
 * title) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'power' && name !== 'over') {
    for (let index = 0; index < TITLE_SECONDS / STEP; index += 1) world.step(STEP, 0, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'power') {
    // Play until a power-up is live on screen (or the clock runs out): the frame
    // then shows the shield/magnet/slow chip under the credits.
    for (let index = 0; index < POWER_SECONDS / STEP; index += 1) {
      world.step(STEP, autopilot(world.state, HORIZON_PLAY), false);
      const s = world.state;
      if ((s.shield || s.magnetTime > 0 || s.slowTime > 0) && s.score > 300) break;
      if (s.lives === 0) break;
    }
    const over = world.state.lives === 0;
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  const limit = name === 'over' ? OVER_LIMIT_SECONDS : PLAY_SECONDS;
  const horizon = name === 'over' ? HORIZON_OVER : HORIZON_PLAY;
  for (let index = 0; index < limit / STEP; index += 1) {
    if (world.step(STEP, autopilot(world.state, horizon), false) & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
