// Starlight Salvage — the renderer: one canvas, everything drawn by hand.
// The HUD is always on screen during play: score at the top centre, credits in the
// top-left corner, the wave number top-right. Title, pause and game-over screens
// are drawn over the same live world.

import { DRONE, FIELD, LIVES, PALETTE, FONT } from './config.js';
import { KIND_CORE, KIND_DEBRIS, KIND_POWERUP, POWER_MAGNET, POWER_SHIELD, POWER_SLOW } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** A tiny local generator for the starfield, so the sky is the same every visit. */
function skyRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const rand = skyRandom(20261201);
  const stars = [];
  for (let i = 0; i < 150; i += 1) {
    stars.push({
      x: rand() * FIELD.width,
      y: rand() * FIELD.height * 0.86,
      radius: 0.6 + rand() * 1.7,
      phase: rand() * Math.PI * 2,
      speed: 0.6 + rand() * 2.2,
    });
  }
  // Slow-drifting nebula blobs, painted as soft radial gradients.
  const nebulae = [
    { x: 180, y: 130, radius: 300, color: PALETTE.nebulaA },
    { x: 1080, y: 240, radius: 340, color: PALETTE.nebulaB },
    { x: 640, y: 60, radius: 260, color: '#2a1e55' },
  ];

  function fitCanvas() {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    canvas.width = Math.round(FIELD.width * scale * (window.devicePixelRatio || 1));
    canvas.height = Math.round(FIELD.height * scale * (window.devicePixelRatio || 1));
    canvas.style.width = `${Math.round(FIELD.width * scale)}px`;
    canvas.style.height = `${Math.round(FIELD.height * scale)}px`;
  }

  function drawBackground(time) {
    const gradient = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, PALETTE.skyTop);
    gradient.addColorStop(1, PALETTE.skyBottom);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);

    for (const nebula of nebulae) {
      const glow = ctx.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.radius);
      glow.addColorStop(0, `${nebula.color}55`);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(nebula.x - nebula.radius, nebula.y - nebula.radius, nebula.radius * 2, nebula.radius * 2);
    }

    for (const star of stars) {
      const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(time * star.speed + star.phase));
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = '#dfe8ff';
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // The salvage floor: a glowing deck line the drone hovers over.
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.fillStyle = PALETTE.groundLine;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 3);
    ctx.fillStyle = 'rgba(126, 240, 255, 0.16)';
    ctx.fillRect(0, FIELD.groundY + 3, FIELD.width, 10);
  }

  /** The salvage drone: a little hover-craft with a claw, a dome and a thruster. */
  function drawDrone(state, time) {
    const drone = state.drone;
    const bob = Math.sin(time * 2.4) * 2;
    const blink = drone.invulnerable > 0 && Math.floor(time * 12) % 2 === 0;
    ctx.save();
    ctx.translate(drone.x + DRONE.width / 2, drone.y + DRONE.height / 2 + bob);
    ctx.rotate(drone.tilt);
    if (blink) ctx.globalAlpha = 0.35;

    // Thruster flame.
    const flame = 10 + drone.thrust * 14 + Math.sin(time * 31) * 4;
    ctx.fillStyle = '#ffb14e';
    ctx.beginPath();
    ctx.moveTo(-12, DRONE.height / 2 - 2);
    ctx.lineTo(0, DRONE.height / 2 + flame);
    ctx.lineTo(12, DRONE.height / 2 - 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7ef0ff';
    ctx.beginPath();
    ctx.moveTo(-6, DRONE.height / 2 - 2);
    ctx.lineTo(0, DRONE.height / 2 + flame * 0.55);
    ctx.lineTo(6, DRONE.height / 2 - 2);
    ctx.closePath();
    ctx.fill();

    // Hull.
    ctx.fillStyle = PALETTE.droneDark;
    ctx.beginPath();
    ctx.ellipse(0, 0, DRONE.width / 2, DRONE.height / 2 - 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.drone;
    ctx.beginPath();
    ctx.ellipse(0, -3, DRONE.width / 2 - 8, DRONE.height / 2 - 7, 0, 0, Math.PI * 2);
    ctx.fill();
    // Canopy dome.
    ctx.fillStyle = '#eafcff';
    ctx.beginPath();
    ctx.arc(0, -6, 11, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#123a5e';
    ctx.beginPath();
    ctx.arc(2, -8, 4, 0, Math.PI * 2);
    ctx.fill();
    // Claw arms underneath, open and ready to catch.
    ctx.strokeStyle = '#bfe9ff';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-26, 8);
    ctx.lineTo(-34, 20);
    ctx.moveTo(26, 8);
    ctx.lineTo(34, 20);
    ctx.stroke();
    // Running lights.
    ctx.fillStyle = '#ff9de2';
    ctx.beginPath();
    ctx.arc(-DRONE.width / 2 + 8, 2, 3, 0, Math.PI * 2);
    ctx.arc(DRONE.width / 2 - 8, 2, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Shield ring while the shield power-up lasts.
    if (state.shield) {
      ctx.save();
      ctx.strokeStyle = 'rgba(122, 168, 255, 0.85)';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#7aa8ff';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(drone.x + DRONE.width / 2, drone.y + DRONE.height / 2 + bob, 58, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawShard(item) {
    const cx = item.x + item.size / 2;
    const cy = item.y + item.size / 2;
    const isCore = item.kind === KIND_CORE;
    const color = isCore ? PALETTE.core : PALETTE.shard;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(item.angle);
    ctx.shadowColor = color;
    ctx.shadowBlur = 16;
    ctx.fillStyle = color;
    const half = item.size / 2;
    ctx.beginPath();
    ctx.moveTo(0, -half);
    ctx.lineTo(half * 0.72, 0);
    ctx.lineTo(0, half);
    ctx.lineTo(-half * 0.72, 0);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.moveTo(0, -half * 0.55);
    ctx.lineTo(half * 0.32, 0);
    ctx.lineTo(0, half * 0.55);
    ctx.lineTo(-half * 0.32, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawDebris(item) {
    const cx = item.x + item.size / 2;
    const cy = item.y + item.size / 2;
    const half = item.size / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(item.angle);
    ctx.fillStyle = PALETTE.debrisDark;
    ctx.beginPath();
    const spikes = 7;
    for (let i = 0; i < spikes; i += 1) {
      const angle = (i / spikes) * Math.PI * 2;
      const radius = half * (i % 2 === 0 ? 1 : 0.62);
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.debris;
    ctx.beginPath();
    const inner = half * 0.62;
    for (let i = 0; i < spikes; i += 1) {
      const angle = (i / spikes) * Math.PI * 2;
      const radius = inner * (i % 2 === 0 ? 1 : 0.66);
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    // Hot cracks so the eye reads "danger" at a glance.
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-half * 0.4, -half * 0.2);
    ctx.lineTo(0, half * 0.1);
    ctx.lineTo(half * 0.35, -half * 0.3);
    ctx.stroke();
    ctx.restore();
  }

  function drawPowerup(item) {
    const cx = item.x + item.size / 2;
    const cy = item.y + item.size / 2;
    const color = item.power === POWER_SHIELD ? PALETTE.shield
      : item.power === POWER_MAGNET ? PALETTE.magnet : PALETTE.slow;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    ctx.fillStyle = 'rgba(7, 11, 29, 0.9)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, item.size / 2 + 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (item.power === POWER_SHIELD) {
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(10, -6);
      ctx.lineTo(10, 2);
      ctx.quadraticCurveTo(10, 9, 0, 13);
      ctx.quadraticCurveTo(-10, 9, -10, 2);
      ctx.lineTo(-10, -6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#070b1d';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('S', 0, 1);
    } else if (item.power === POWER_MAGNET) {
      ctx.beginPath();
      ctx.arc(0, -2, 9, Math.PI, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-9, -2);
      ctx.lineTo(-9, 8);
      ctx.moveTo(9, -2);
      ctx.lineTo(9, 8);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.fillRect(-12, 6, 6, 5);
      ctx.fillRect(6, 6, 6, 5);
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -7);
      ctx.moveTo(0, 0);
      ctx.lineTo(6, 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      if (!p.active) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawPopups(state) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const p of state.popups) {
      if (!p.active) continue;
      const fade = Math.min(1, (p.life / p.maxLife) * 2);
      ctx.globalAlpha = fade;
      ctx.font = `bold ${p.size}px ${FONT}`;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 10;
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }

  /** Score top-centre, credits top-left, wave top-right — always on screen in play. */
  function drawHud(state, best) {
    ctx.textBaseline = 'alphabetic';
    // Score, big and centred.
    ctx.textAlign = 'center';
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('SCORE', FIELD.width / 2, 34);
    ctx.font = `bold 46px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.shadowColor = '#ffd76a';
    ctx.shadowBlur = 12;
    ctx.fillText(String(state.score).padStart(6, '0'), FIELD.width / 2, 76);
    ctx.shadowBlur = 0;

    // Combo meter under the score.
    if (state.combo >= 2) {
      ctx.font = `bold 20px ${FONT}`;
      ctx.fillStyle = '#ff9de2';
      ctx.fillText(`COMBO x${state.multiplier}  ·  ${state.combo} IN A ROW`, FIELD.width / 2, 104);
      const barWidth = 150;
      const filled = Math.min(1, (state.combo % 8) / 8);
      ctx.fillStyle = 'rgba(255, 157, 226, 0.25)';
      ctx.fillRect(FIELD.width / 2 - barWidth / 2, 112, barWidth, 6);
      ctx.fillStyle = '#ff9de2';
      ctx.fillRect(FIELD.width / 2 - barWidth / 2, 112, barWidth * filled, 6);
    }

    // Credits (lives) top-left, as little drone icons.
    ctx.textAlign = 'left';
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('CREDITS', 28, 34);
    for (let i = 0; i < LIVES; i += 1) {
      const x = 34 + i * 34;
      const y = 56;
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = i < state.lives ? 1 : 0.22;
      ctx.fillStyle = PALETTE.drone;
      ctx.beginPath();
      ctx.ellipse(0, 0, 13, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#eafcff';
      ctx.beginPath();
      ctx.arc(0, -3, 4, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Wave number top-right.
    ctx.textAlign = 'right';
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('WAVE', FIELD.width - 28, 34);
    ctx.font = `bold 46px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.shadowColor = '#ff9de2';
    ctx.shadowBlur = 10;
    ctx.fillText(String(state.wave), FIELD.width - 28, 76);
    ctx.shadowBlur = 0;

    // Best score, small, under the wave.
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`BEST ${Math.max(best, state.score)}`, FIELD.width - 28, 100);

    // Active power-up timers as chips under the credits.
    let chipY = 88;
    const chips = [];
    if (state.shield) chips.push({ label: `SHIELD ${Math.ceil(state.shieldTime)}s`, color: PALETTE.shield });
    if (state.magnetTime > 0) chips.push({ label: `MAGNET ${Math.ceil(state.magnetTime)}s`, color: PALETTE.magnet });
    if (state.slowTime > 0) chips.push({ label: `SLOW ${Math.ceil(state.slowTime)}s`, color: PALETTE.slow });
    ctx.textAlign = 'left';
    for (const chip of chips) {
      ctx.font = `bold 15px ${FONT}`;
      const width = ctx.measureText(chip.label).width + 18;
      ctx.fillStyle = 'rgba(18, 23, 46, 0.85)';
      ctx.strokeStyle = chip.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(28, chipY, width, 24, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = chip.color;
      ctx.fillText(chip.label, 37, chipY + 17);
      chipY += 30;
    }
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(7, 11, 29, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.shadowColor = '#6ef3ff';
    ctx.shadowBlur = 24;
    ctx.font = `bold 84px ${FONT}`;
    ctx.fillText('STARLIGHT', FIELD.width / 2, 210);
    ctx.fillText('SALVAGE', FIELD.width / 2, 300);
    ctx.shadowBlur = 0;
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillStyle = PALETTE.shard;
    ctx.fillText('Catch the falling star-shards. Dodge the debris.', FIELD.width / 2, 356);
    ctx.font = `20px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Streaks build your combo multiplier — miss a shard and it resets.', FIELD.width / 2, 392);
    ctx.fillText('Grab shields, magnets and slow-time to survive the later waves.', FIELD.width / 2, 422);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText('← → / A D or MOUSE to fly   ·   P pause   ·   M mute', FIELD.width / 2, 478);
    const pulse = 0.6 + 0.4 * Math.sin(Date.now() / 280);
    ctx.globalAlpha = pulse;
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillStyle = PALETTE.drone;
    ctx.fillText('PRESS SPACE OR CLICK TO START', FIELD.width / 2, 548);
    ctx.globalAlpha = 1;
    if (best > 0) {
      ctx.font = `bold 20px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(`BEST SCORE ${best}`, FIELD.width / 2, 592);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(7, 11, 29, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillText('PAUSED', FIELD.width / 2, 330);
    ctx.font = `22px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Press P or Space to keep salvaging', FIELD.width / 2, 384);
  }

  function drawGameOver(state, best) {
    ctx.fillStyle = 'rgba(7, 11, 29, 0.68)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.danger;
    ctx.shadowColor = '#ff5a4e';
    ctx.shadowBlur = 22;
    ctx.font = `bold 76px ${FONT}`;
    ctx.fillText('GAME OVER', FIELD.width / 2, 220);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText('FINAL SCORE', FIELD.width / 2, 292);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 84px ${FONT}`;
    ctx.shadowColor = '#ffd76a';
    ctx.shadowBlur = 16;
    ctx.fillText(String(state.score), FIELD.width / 2, 380);
    ctx.shadowBlur = 0;
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillStyle = PALETTE.shard;
    ctx.fillText(`BEST WAVE ${state.wave}   ·   BEST COMBO ${state.bestCombo}   ·   BEST SCORE ${Math.max(best, state.score)}`, FIELD.width / 2, 448);
    const pulse = 0.6 + 0.4 * Math.sin(Date.now() / 280);
    ctx.globalAlpha = pulse;
    ctx.font = `bold 28px ${FONT}`;
    ctx.fillStyle = PALETTE.drone;
    ctx.fillText('PRESS SPACE OR CLICK TO FLY AGAIN', FIELD.width / 2, 522);
    ctx.globalAlpha = 1;
  }

  function draw(state, screen, best, time) {
    fitCanvas();
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    // Screen shake on a hull hit.
    if (state.shake > 0) {
      ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }
    drawBackground(time);
    for (const item of state.items) {
      if (!item.active) continue;
      if (item.kind === KIND_DEBRIS) drawDebris(item);
      else if (item.kind === KIND_POWERUP) drawPowerup(item);
      else drawShard(item);
    }
    drawDrone(state, time);
    drawParticles(state);
    drawPopups(state);
    if (screen !== SCREEN_TITLE) drawHud(state, best);
    // Red flash on a hull hit.
    if (state.flash > 0) {
      ctx.fillStyle = `rgba(255, 60, 40, ${state.flash * 0.5})`;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawGameOver(state, best);
  }

  return { draw };
}
