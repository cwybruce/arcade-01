// Starlight Salvage — the world: one drone, falling shards, debris and power-ups.
// Pure simulation, no drawing and no DOM: it steps in fixed 1/60 s slices and reports
// what happened as event bits, so the main loop, the autopilot and the screenshots
// all drive the exact same rules.

import {
  COMBO, DEBRIS, DRONE, FIELD, LIVES, PARTICLE_POOL, POPUP_POOL, POOL_SIZE,
  POWERUP, SHARD, WAVE,
} from './config.js';

export const KIND_SHARD = 'shard';
export const KIND_CORE = 'core';
export const KIND_DEBRIS = 'debris';
export const KIND_POWERUP = 'powerup';

export const POWER_SHIELD = 'shield';
export const POWER_MAGNET = 'magnet';
export const POWER_SLOW = 'slow';
export const POWER_TYPES = [POWER_SHIELD, POWER_MAGNET, POWER_SLOW];

export const EVENT_CATCH = 1;
export const EVENT_CORE = 2;
export const EVENT_HIT = 4;
export const EVENT_SHIELD_BLOCK = 8;
export const EVENT_POWERUP = 16;
export const EVENT_WAVE = 32;
export const EVENT_OVER = 64;
export const EVENT_MISS = 128;

const GROUND_MISS_Y = FIELD.groundY + 30;

/** A falling thing, reused from a fixed pool so the game never allocates mid-play. */
function blankItem() {
  return {
    active: false, kind: KIND_SHARD, power: null,
    x: 0, y: 0, size: 20, speed: 0, spin: 0, angle: 0, wobble: 0, wobblePhase: 0,
  };
}

function blankParticle() {
  return { active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 0, size: 0, color: '#ffffff' };
}

function blankPopup() {
  return { active: false, x: 0, y: 0, life: 0, maxLife: 0, text: '', color: '#ffffff', size: 20 };
}

export function createWorld(random) {
  const items = Array.from({ length: POOL_SIZE }, blankItem);
  const particles = Array.from({ length: PARTICLE_POOL }, blankParticle);
  const popups = Array.from({ length: POPUP_POOL }, blankPopup);

  const state = {
    score: 0,
    combo: 0,
    bestCombo: 0,
    multiplier: 1,
    lives: LIVES,
    wave: 1,
    waveTime: 0,
    elapsed: 0,
    shield: false,
    shieldTime: 0,
    magnetTime: 0,
    slowTime: 0,
    shake: 0,
    flash: 0,
    drone: { x: FIELD.width / 2 - DRONE.width / 2, y: FIELD.groundY - DRONE.height - 6, invulnerable: 0, tilt: 0, thrust: 0 },
    items,
    particles,
    popups,
  };

  let shardTimer = 0.5;
  let debrisTimer = 1.4;
  let powerTimer = 5.0;

  function spawnParticle(x, y, vx, vy, life, size, color) {
    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      if (p.active) continue;
      p.active = true;
      p.x = x; p.y = y; p.vx = vx; p.vy = vy;
      p.life = life; p.maxLife = life; p.size = size; p.color = color;
      return;
    }
  }

  function burst(x, y, count, colors, speed, size) {
    for (let i = 0; i < count; i += 1) {
      const angle = random.range(0, Math.PI * 2);
      const v = random.range(speed * 0.3, speed);
      spawnParticle(x, y, Math.cos(angle) * v, Math.sin(angle) * v - 40,
        random.range(0.35, 0.8), random.range(size * 0.6, size * 1.3), random.pick(colors));
    }
  }

  function addPopup(x, y, text, color, size) {
    for (let i = 0; i < popups.length; i += 1) {
      const p = popups[i];
      if (p.active) continue;
      p.active = true;
      p.x = x; p.y = y; p.text = text; p.color = color; p.size = size;
      p.life = 1.0; p.maxLife = 1.0;
      return;
    }
  }

  function spawnItem(kind) {
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (item.active) continue;
      const waveScale = Math.min(state.wave, WAVE.max);
      item.active = true;
      item.kind = kind;
      item.power = null;
      item.angle = random.range(0, Math.PI * 2);
      item.spin = random.range(-1.6, 1.6);
      item.wobblePhase = random.range(0, Math.PI * 2);
      if (kind === KIND_DEBRIS) {
        item.size = random.range(DEBRIS.minSize, DEBRIS.maxSize);
        item.speed = DEBRIS.speed + DEBRIS.speedPerWave * (waveScale - 1) + random.range(-DEBRIS.speedJitter, DEBRIS.speedJitter);
        item.x = random.range(10, FIELD.width - 10 - item.size);
        item.wobble = random.range(0, 26);
      } else if (kind === KIND_POWERUP) {
        item.size = POWERUP.size;
        item.speed = POWERUP.speed;
        item.x = random.range(20, FIELD.width - 20 - item.size);
        item.wobble = 0;
        item.power = random.pick(POWER_TYPES);
      } else {
        const big = kind === KIND_CORE;
        item.size = big ? SHARD.bigSize : SHARD.size;
        item.speed = SHARD.speed + SHARD.speedPerWave * (waveScale - 1) + random.range(-SHARD.speedJitter, SHARD.speedJitter);
        item.x = random.range(10, FIELD.width - 10 - item.size);
        item.wobble = random.range(0, 18);
      }
      item.y = -item.size - random.range(0, 40);
      return item;
    }
    return null;
  }

  /** Catch one falling thing with the drone's claw. Returns the event bits it caused. */
  function catchItem(item) {
    item.active = false;
    const drone = state.drone;
    const cx = item.x + item.size / 2;
    const cy = item.y + item.size / 2;
    if (item.kind === KIND_SHARD || item.kind === KIND_CORE) {
      const base = item.kind === KIND_CORE ? SHARD.bigPoints : SHARD.points;
      state.combo += 1;
      state.bestCombo = Math.max(state.bestCombo, state.combo);
      state.multiplier = Math.min(COMBO.maxMultiplier, 1 + Math.floor(state.combo / COMBO.perMultiplier));
      const gained = base * state.multiplier;
      state.score += gained;
      burst(cx, cy, item.kind === KIND_CORE ? 18 : 10,
        item.kind === KIND_CORE ? ['#6ef3ff', '#b8fbff', '#ffffff'] : ['#ffd76a', '#ffefb0', '#ffffff'], 260, 4);
      addPopup(cx, cy - 14, `+${gained}`, item.kind === KIND_CORE ? '#6ef3ff' : '#ffd76a', 22);
      if (state.combo > 1 && state.combo % COMBO.perMultiplier === 0) {
        addPopup(drone.x + DRONE.width / 2, drone.y - 34, `COMBO x${state.multiplier}!`, '#ff9de2', 26);
      }
      return item.kind === KIND_CORE ? EVENT_CORE : EVENT_CATCH;
    }
    if (item.kind === KIND_POWERUP) {
      if (item.power === POWER_SHIELD) {
        state.shield = true;
        state.shieldTime = POWERUP.shieldSeconds;
        addPopup(cx, cy - 14, 'SHIELD UP', '#7aa8ff', 24);
      } else if (item.power === POWER_MAGNET) {
        state.magnetTime = POWERUP.magnetSeconds;
        addPopup(cx, cy - 14, 'MAGNET!', '#d08cff', 24);
      } else {
        state.slowTime = POWERUP.slowSeconds;
        addPopup(cx, cy - 14, 'SLOW TIME', '#7dffb0', 24);
      }
      burst(cx, cy, 16, ['#ffffff', '#d08cff', '#7dffb0'], 220, 4);
      return EVENT_POWERUP;
    }
    return 0;
  }

  /** A debris rock reaches the drone. Shield eats it, else a credit is lost. */
  function hitByDebris(item) {
    item.active = false;
    const drone = state.drone;
    const cx = item.x + item.size / 2;
    const cy = item.y + item.size / 2;
    if (state.shield) {
      state.shield = false;
      state.shieldTime = 0;
      state.combo = 0;
      state.multiplier = 1;
      burst(cx, cy, 20, ['#7aa8ff', '#b8ccff', '#ffffff'], 300, 4);
      addPopup(cx, cy - 14, 'SHIELD DOWN', '#7aa8ff', 22);
      return EVENT_SHIELD_BLOCK;
    }
    state.lives -= 1;
    state.combo = 0;
    state.multiplier = 1;
    state.shake = 14;
    state.flash = 0.35;
    drone.invulnerable = DRONE.invulnerable;
    burst(cx, cy, 30, ['#ff5a4e', '#ffb14e', '#ffffff'], 380, 5);
    addPopup(drone.x + DRONE.width / 2, drone.y - 40, state.lives > 0 ? 'HULL HIT!' : 'HULL BREACH!', '#ff6b5e', 28);
    if (state.lives <= 0) return EVENT_HIT | EVENT_OVER;
    return EVENT_HIT;
  }

  function stepParticles(dt) {
    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 320 * dt;
    }
    for (let i = 0; i < popups.length; i += 1) {
      const p = popups[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      p.y -= 46 * dt;
    }
  }

  /**
   * Advance the world one fixed step. `move` is -1..1 steering. In attract mode the
   * drone drifts on its own and nothing can hurt it; items still fall for the backdrop.
   */
  function step(dt, move, attract) {
    const drone = state.drone;
    const slowFactor = state.slowTime > 0 ? POWERUP.slowFactor : 1;
    state.elapsed += dt;

    // The drone: keyboard steers at full speed, mouse steers proportionally.
    const speed = DRONE.speed * (attract ? 0.35 : 1);
    const steer = attract ? Math.sin(state.elapsed * 0.5) * 0.6 : move;
    drone.x = Math.max(0, Math.min(FIELD.width - DRONE.width, drone.x + steer * speed * dt));
    drone.tilt = Math.max(-0.18, Math.min(0.18, steer * 0.18));
    drone.thrust = Math.abs(steer) > 0.05 ? 1 : 0.4;
    if (drone.invulnerable > 0) drone.invulnerable -= dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - 42 * dt);
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt);

    // Thruster sparkle while moving.
    if (Math.abs(steer) > 0.05 && random.chance(0.5)) {
      spawnParticle(drone.x + DRONE.width / 2 + random.range(-14, 14), drone.y + DRONE.height,
        random.range(-20, 20), random.range(60, 140), 0.3, 3, '#7ef0ff');
    }

    // Wave clock: a new wave every WAVE.seconds, with a banner and a fanfare event.
    let events = 0;
    if (!attract) {
      state.waveTime += dt;
      if (state.waveTime >= WAVE.seconds) {
        state.waveTime -= WAVE.seconds;
        state.wave = Math.min(state.wave + 1, WAVE.max + 4);
        addPopup(FIELD.width / 2, 190, `WAVE ${state.wave}`, '#ff9de2', 44);
        addPopup(FIELD.width / 2, 232, state.wave > WAVE.max ? 'MAXIMUM DENSITY' : 'FASTER — MORE DEBRIS', '#9aa5c4', 20);
        events |= EVENT_WAVE;
      }
    }

    // Power-up timers tick down.
    if (state.shieldTime > 0) {
      state.shieldTime -= dt;
      if (state.shieldTime <= 0) state.shield = false;
    }
    if (state.magnetTime > 0) state.magnetTime -= dt;
    if (state.slowTime > 0) state.slowTime -= dt;

    // Spawning: faster and denser as the waves climb.
    const waveScale = Math.min(state.wave, WAVE.max);
    shardTimer -= dt;
    if (shardTimer <= 0) {
      spawnItem(random.chance(SHARD.bigChance) ? KIND_CORE : KIND_SHARD);
      shardTimer = Math.max(SHARD.minInterval, SHARD.interval * Math.pow(SHARD.intervalScale, waveScale - 1)) * random.range(0.7, 1.3);
    }
    debrisTimer -= dt;
    if (debrisTimer <= 0) {
      spawnItem(KIND_DEBRIS);
      debrisTimer = Math.max(DEBRIS.minInterval, DEBRIS.interval * Math.pow(DEBRIS.intervalScale, waveScale - 1)) * random.range(0.7, 1.3);
    }
    powerTimer -= dt;
    if (powerTimer <= 0) {
      spawnItem(KIND_POWERUP);
      powerTimer = POWERUP.interval + random.range(-POWERUP.intervalJitter, POWERUP.intervalJitter);
    }

    // Falling things: magnet bends shards toward the drone, slow-time bends gravity.
    const droneCx = drone.x + DRONE.width / 2;
    const droneCy = drone.y + DRONE.height / 2;
    const catchTop = drone.y - 6;
    const catchBottom = drone.y + DRONE.height;
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (!item.active) continue;
      item.y += item.speed * slowFactor * dt;
      item.angle += item.spin * dt;
      const wobbleX = Math.sin(state.elapsed * 2.2 + item.wobblePhase) * item.wobble;
      const ix = item.x + wobbleX;
      if (state.magnetTime > 0 && (item.kind === KIND_SHARD || item.kind === KIND_CORE || item.kind === KIND_POWERUP)) {
        const dx = droneCx - (ix + item.size / 2);
        const dy = droneCy - (item.y + item.size / 2);
        const dist = Math.hypot(dx, dy);
        if (dist < POWERUP.magnetRadius && dist > 1) {
          const pull = 520 * (1 - dist / POWERUP.magnetRadius);
          item.x += (dx / dist) * pull * dt;
          item.y += (dy / dist) * pull * dt * 0.6;
        }
      }
      const itemCx = ix + item.size / 2;
      const itemBottom = item.y + item.size;
      const itemTop = item.y;
      // The claw catches anything that overlaps the drone's catch box.
      if (itemBottom > catchTop && itemTop < catchBottom && itemCx > drone.x - 6 && itemCx < drone.x + DRONE.width + 6) {
        if (item.kind === KIND_DEBRIS) {
          if (attract) {
            item.active = false;
            burst(itemCx, item.y + item.size / 2, 10, ['#ff5a4e', '#ffb14e'], 200, 4);
            continue;
          }
          if (drone.invulnerable <= 0) events |= hitByDebris(item);
          else item.active = false;
        } else {
          events |= catchItem(item);
        }
        if (events & EVENT_OVER) break;
        continue;
      }
      // Anything that reaches the floor is gone; a missed shard breaks the combo.
      if (item.y > GROUND_MISS_Y) {
        item.active = false;
        if (!attract && (item.kind === KIND_SHARD || item.kind === KIND_CORE)) {
          if (state.combo >= 5) addPopup(itemCx, FIELD.groundY - 24, 'COMBO LOST', '#9aa5c4', 18);
          state.combo = 0;
          state.multiplier = 1;
          events |= EVENT_MISS;
        }
      }
    }

    stepParticles(dt);
    return events;
  }

  function reset() {
    random.reset();
    for (const item of items) item.active = false;
    for (const p of particles) p.active = false;
    for (const p of popups) p.active = false;
    state.score = 0;
    state.combo = 0;
    state.bestCombo = 0;
    state.multiplier = 1;
    state.lives = LIVES;
    state.wave = 1;
    state.waveTime = 0;
    state.elapsed = 0;
    state.shield = false;
    state.shieldTime = 0;
    state.magnetTime = 0;
    state.slowTime = 0;
    state.shake = 0;
    state.flash = 0;
    state.drone.x = FIELD.width / 2 - DRONE.width / 2;
    state.drone.y = FIELD.groundY - DRONE.height - 6;
    state.drone.invulnerable = 0;
    state.drone.tilt = 0;
    state.drone.thrust = 0;
    shardTimer = 0.5;
    debrisTimer = 1.4;
    powerTimer = 5.0;
  }

  return { state, step, reset, spawnParticle, burst, addPopup };
}
