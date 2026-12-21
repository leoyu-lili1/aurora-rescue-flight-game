// The instruments: airspeed and altitude tapes, the heading compass, the
// artificial horizon, throttle and fuel gauges, the live minimap, the target
// arrow, and the mission panel. Drawn in code, lit like real instruments.

import { COLORS, HOME_STRIP, LAKE_STRIP, MISSIONS, VIEW } from './config.js';
import { clamp } from './random.js';
import { fjordCentre, nextCamp, nextRing, windAt } from './world.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.hudPanel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(180, 220, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function text(ctx, value, x, y, size, color, align = 'left', weight = '600') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(value, x, y);
}

/** A vertical tape: the value in the middle, tick marks and labels around it. */
function tape(ctx, x, y, w, h, value, step, unit, format) {
  panel(ctx, x, y, w, h);
  const centre = y + h / 2;
  const pxPerUnit = h / (step * 6);
  const top = value + step * 3;
  const bottom = value - step * 3;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.strokeStyle = 'rgba(234, 246, 255, 0.5)';
  ctx.fillStyle = COLORS.hudText;
  ctx.font = `600 13px ${FONT}`;
  ctx.textAlign = 'left';
  for (let v = Math.floor(bottom / step) * step; v <= top; v += step) {
    const yy = centre - (v - value) * pxPerUnit;
    const major = v % (step * 5) === 0;
    ctx.beginPath();
    ctx.moveTo(x + 8, yy);
    ctx.lineTo(x + (major ? 22 : 15), yy);
    ctx.stroke();
    if (major) ctx.fillText(String(Math.round(v)), x + 26, yy + 4);
  }
  ctx.restore();
  // The value window.
  ctx.fillStyle = COLORS.hudAmber;
  ctx.beginPath();
  ctx.roundRect(x + w - 52, centre - 15, 46, 30, 5);
  ctx.fill();
  text(ctx, format(value), x + w - 29, centre + 7, 18, '#101828', 'center', '700');
  text(ctx, unit, x + w / 2, y + 16, 11, 'rgba(234,246,255,0.7)', 'center');
}

/** The heading compass strip across the top. */
function compass(ctx, heading, targetBearing) {
  const w = 420;
  const x = (VIEW.width - w) / 2;
  const y = 14;
  panel(ctx, x, y, w, 34);
  const deg = ((heading * 180) / Math.PI % 360 + 360) % 360;
  const pxPerDeg = w / 120;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, 34);
  ctx.clip();
  ctx.font = '600 13px ' + FONT;
  ctx.textAlign = 'center';
  for (let d = Math.floor((deg - 60) / 10) * 10; d <= deg + 60; d += 10) {
    const dd = ((d % 360) + 360) % 360;
    let dx = x + w / 2 + (dd - deg) * pxPerDeg;
    if (dx < x - 30) dx += 360 * pxPerDeg;
    if (dx > x + w + 30) dx -= 360 * pxPerDeg;
    const major = dd % 30 === 0;
    ctx.strokeStyle = 'rgba(234,246,255,0.6)';
    ctx.beginPath();
    ctx.moveTo(dx, y + 8);
    ctx.lineTo(dx, y + (major ? 20 : 14));
    ctx.stroke();
    if (major) {
      const label = dd === 0 ? 'N' : dd === 90 ? 'E' : dd === 180 ? 'S' : dd === 270 ? 'W' : String(dd);
      ctx.fillStyle = COLORS.hudText;
      ctx.fillText(label, dx, y + 31);
    }
  }
  ctx.restore();
  // The target bearing diamond.
  if (targetBearing !== null) {
    let rel = ((targetBearing - deg + 540) % 360) - 180;
    if (Math.abs(rel) <= 60) {
      const tx = x + w / 2 + rel * pxPerDeg;
      ctx.fillStyle = COLORS.ringNext;
      ctx.beginPath();
      ctx.moveTo(tx, y + 2);
      ctx.lineTo(tx + 6, y + 10);
      ctx.lineTo(tx - 6, y + 10);
      ctx.closePath();
      ctx.fill();
    }
  }
  // The lubber line.
  ctx.fillStyle = COLORS.hudAmber;
  ctx.fillRect(x + w / 2 - 1, y, 2, 8);
  text(ctx, `${String(Math.round(deg)).padStart(3, '0')}°`, x + w / 2, y + 50, 14, COLORS.hudText, 'center');
}

/** The artificial horizon: sky, snow and the roll line, bottom-left. */
function horizon(ctx, x, y, size, pitch, roll) {
  panel(ctx, x, y, size, size);
  const cx = x + size / 2;
  const cy = y + size / 2;
  const r = size / 2 - 6;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-roll);
  const pitchPx = clamp(pitch, -0.6, 0.6) * r * 1.2;
  ctx.fillStyle = '#274b7a';
  ctx.fillRect(-r, -r - pitchPx, r * 2, r + pitchPx);
  ctx.fillStyle = '#dfe9f5';
  ctx.fillRect(-r, -pitchPx, r * 2, r + pitchPx);
  ctx.strokeStyle = COLORS.hudAmber;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r, -pitchPx);
  ctx.lineTo(r, -pitchPx);
  ctx.stroke();
  ctx.restore();
  // Fixed wings.
  ctx.strokeStyle = COLORS.hudAmber;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - r + 8, cy);
  ctx.lineTo(cx - 14, cy);
  ctx.moveTo(cx + 14, cy);
  ctx.lineTo(cx + r - 8, cy);
  ctx.stroke();
  text(ctx, 'ATT', x + size / 2, y + size + 16, 11, 'rgba(234,246,255,0.7)', 'center');
}

/** Throttle and fuel gauges, bottom-right. */
function gauges(ctx, x, y, throttle, fuel, damage, crates) {
  panel(ctx, x, y, 210, 108);
  text(ctx, 'THR', x + 14, y + 22, 12, COLORS.hudText);
  ctx.fillStyle = 'rgba(234,246,255,0.15)';
  ctx.fillRect(x + 58, y + 12, 138, 12);
  ctx.fillStyle = COLORS.planeStripe;
  ctx.fillRect(x + 58, y + 12, 138 * clamp(throttle, 0, 1), 12);
  text(ctx, `${Math.round(throttle * 100)}%`, x + 200, y + 22, 12, COLORS.hudText, 'right');
  text(ctx, 'FUEL', x + 14, y + 48, 12, COLORS.hudText);
  ctx.fillStyle = 'rgba(234,246,255,0.15)';
  ctx.fillRect(x + 58, y + 38, 138, 12);
  ctx.fillStyle = fuel > 25 ? COLORS.hudGreen : COLORS.hudRed;
  ctx.fillRect(x + 58, y + 38, 138 * clamp(fuel / 100, 0, 1), 12);
  text(ctx, `${Math.round(fuel)}`, x + 200, y + 48, 12, fuel > 25 ? COLORS.hudText : COLORS.hudRed, 'right');
  text(ctx, 'HULL', x + 14, y + 74, 12, COLORS.hudText);
  ctx.fillStyle = 'rgba(234,246,255,0.15)';
  ctx.fillRect(x + 58, y + 64, 138, 12);
  ctx.fillStyle = damage > 60 ? COLORS.hudRed : COLORS.hudAmber;
  ctx.fillRect(x + 58, y + 64, 138 * clamp(damage / 100, 0, 1), 12);
  text(ctx, `${Math.round(damage)}%`, x + 200, y + 74, 12, COLORS.hudText, 'right');
  text(ctx, `补给箱 CRATES ${crates}`, x + 14, y + 98, 12, COLORS.hudAmber);
}

/** The live minimap: fjord, strips, camps, rings and the plane, top-right. */
function minimap(ctx, x, y, size, state) {
  panel(ctx, x, y, size, size);
  const zMin = 0;
  const zMax = 9800;
  const xMin = -1500;
  const xMax = 1500;
  const mx = (wx) => x + 8 + ((wx - xMin) / (xMax - xMin)) * (size - 16);
  const mz = (wz) => y + 8 + ((wz - zMin) / (zMax - zMin)) * (size - 16);
  // Fjord.
  ctx.strokeStyle = COLORS.fjordIce;
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (let z = 0; z <= 9800; z += 400) {
    const px = mx(fjordCentre(z));
    const py = mz(z);
    if (z === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  // Strips.
  for (const s of [HOME_STRIP, LAKE_STRIP]) {
    ctx.fillStyle = COLORS.stripMark;
    ctx.fillRect(mx(s.x) - 2, mz(s.z0), 4, mz(s.z1) - mz(s.z0));
  }
  // Camps.
  for (const camp of state.world.camps) {
    ctx.fillStyle = camp.supplied ? COLORS.flareGreen : COLORS.flare;
    ctx.beginPath();
    ctx.arc(mx(camp.x), mz(camp.z), 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Rings.
  for (const ring of state.world.rings) {
    ctx.strokeStyle = ring.done ? COLORS.ringDone : COLORS.ringTodo;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(mx(ring.x), mz(ring.z), 4.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  // The plane.
  const p = state.plane;
  ctx.save();
  ctx.translate(mx(p.x), mz(p.z));
  ctx.rotate(p.heading);
  ctx.fillStyle = COLORS.hudAmber;
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.lineTo(5, 6);
  ctx.lineTo(-5, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  text(ctx, 'N ↑', x + size - 8, y + 16, 11, 'rgba(234,246,255,0.7)', 'right');
}

/** The target arrow: a chevron at the screen edge pointing at the next target. */
function targetArrow(ctx, state) {
  const target = state.missionIndex === 0 ? nextCamp(state.world)
    : state.missionIndex === 1 ? nextRing(state.world)
      : { x: LAKE_STRIP.x, z: (LAKE_STRIP.z0 + LAKE_STRIP.z1) / 2 };
  if (!target) return null;
  const p = state.plane;
  const dx = target.x - p.x;
  const dz = target.z - p.z;
  const dist = Math.hypot(dx, dz);
  const bearing = Math.atan2(dx, dz); // heading 0 = north
  const rel = bearing - p.heading;
  // Project the target into view space: ahead is up the screen.
  const fwd = Math.cos(rel);
  const side = Math.sin(rel);
  const cx = VIEW.width / 2 + side * 320;
  const cy = VIEW.height * 0.42 - fwd * 260;
  const onScreen = fwd > 0.25 && cx > 120 && cx < VIEW.width - 120 && cy > 90 && cy < VIEW.height - 160;
  if (onScreen) return { dist, onScreen: true };
  // Off screen: clamp a chevron to the edge, pointing the way.
  const ax = clamp(cx, 90, VIEW.width - 90);
  const ay = clamp(cy, 90, VIEW.height - 170);
  const angle = Math.atan2(cy - VIEW.height * 0.42, cx - VIEW.width / 2);
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(angle + Math.PI / 2);
  ctx.fillStyle = COLORS.ringNext;
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(12, 10);
  ctx.lineTo(0, 4);
  ctx.lineTo(-12, 10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  text(ctx, `${Math.round(dist)} m`, ax, ay + 34, 14, COLORS.ringNext, 'center', '700');
  return { dist, onScreen: false };
}

export function createHud() {
  return {
    draw(ctx, state, screen) {
      const p = state.plane;
      const mission = MISSIONS[state.missionIndex];
      // Mission panel, top-left.
      panel(ctx, 14, 14, 300, 108);
      text(ctx, `任务 ${state.missionIndex + 1}/3 · ${mission.name}`, 26, 36, 16, COLORS.hudText, 'left', '700');
      text(ctx, mission.nameEn, 26, 56, 12, 'rgba(234,246,255,0.75)');
      text(ctx, state.missionIndex === 0
        ? `已补给 ${state.world.camps.filter((c) => c.supplied).length}/5 营地`
        : state.missionIndex === 1
          ? `已穿环 ${state.ringsHit}/6`
          : '对准冰湖跑道，平稳降落', 26, 78, 13, COLORS.hudAmber);
      text(ctx, `得分 SCORE ${state.score}`, 26, 100, 13, COLORS.hudText);
      const missionTime = state.missionTime;
      text(ctx, `⏱ ${Math.floor(missionTime / 60)}:${String(Math.floor(missionTime % 60)).padStart(2, '0')} / 目标 ${mission.parSeconds}s`, 302, 100, 12, 'rgba(234,246,255,0.75)', 'right');

      // Compass, with the target bearing.
      const target = state.missionIndex === 0 ? nextCamp(state.world)
        : state.missionIndex === 1 ? nextRing(state.world)
          : { x: LAKE_STRIP.x, z: (LAKE_STRIP.z0 + LAKE_STRIP.z1) / 2 };
      const targetBearing = target ? ((Math.atan2(target.x - p.x, target.z - p.z) * 180) / Math.PI + 360) % 360 : null;
      compass(ctx, p.heading, targetBearing);

      // Tapes.
      tape(ctx, 14, 270, 92, 200, p.speed * 1.944, 10, '节 KT', (v) => String(Math.round(v)));
      tape(ctx, VIEW.width - 106, 270, 92, 200, p.y * 3.281, 100, '英尺 FT', (v) => String(Math.round(v)));

      // Artificial horizon, gauges, minimap.
      horizon(ctx, 14, VIEW.height - 150, 120, p.pitch, p.roll);
      gauges(ctx, VIEW.width - 224, VIEW.height - 122, p.throttle, p.fuel, p.damage, p.crates);
      minimap(ctx, VIEW.width - 174, 70, 150, state);

      // Wind.
      const wind = windAt(state.time);
      panel(ctx, VIEW.width - 174, 228, 160, 34);
      text(ctx, `风 WIND ${wind >= 0 ? '→' : '←'} ${Math.abs(wind).toFixed(1)} m/s`, VIEW.width - 94, 250, 13, COLORS.hudText, 'center');

      // Vertical speed, on its own dark pill so it reads over the snow.
      const vsText = `垂直速度 ${p.verticalSpeed >= 0 ? '+' : ''}${p.verticalSpeed.toFixed(1)} m/s`;
      ctx.font = `600 13px ${FONT}`;
      const vsWidth = ctx.measureText(vsText).width + 20;
      ctx.fillStyle = COLORS.hudPanel;
      ctx.beginPath();
      ctx.roundRect(VIEW.width - 14 - vsWidth, 486, vsWidth, 26, 6);
      ctx.fill();
      text(ctx, vsText, VIEW.width - 24, 504, 13, p.verticalSpeed < -9 ? COLORS.hudRed : COLORS.hudText, 'right');

      // Target arrow and distance.
      const arrow = targetArrow(ctx, state);
      if (arrow && arrow.onScreen) {
        text(ctx, `${Math.round(arrow.dist)} m`, VIEW.width / 2, 120, 14, COLORS.ringNext, 'center', '700');
      }

      // Stall and fuel warnings.
      if (state.stallWarn) text(ctx, '⚠ 失速 STALL', VIEW.width / 2, 200, 22, COLORS.hudRed, 'center', '700');
      if (p.fuel <= 25 && p.fuel > 0) text(ctx, '⚠ 燃油不足 LOW FUEL', VIEW.width / 2, 232, 18, COLORS.hudRed, 'center', '700');
      if (state.fuelOut) text(ctx, '燃油耗尽 — 滑翔迫降！', VIEW.width / 2, 232, 18, COLORS.hudRed, 'center', '700');

      // Flash message.
      if (state.flash && state.time < state.flash.until) {
        ctx.font = `700 26px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillStyle = state.flash.color;
        ctx.shadowColor = 'rgba(0,0,0,0.6)';
        ctx.shadowBlur = 8;
        ctx.fillText(state.flash.text, VIEW.width / 2, 300);
        ctx.shadowBlur = 0;
      }

      // Mute state.
      if (state.muted) text(ctx, '已静音 M — 按 M 恢复', VIEW.width - 14, VIEW.height - 14, 12, 'rgba(234,246,255,0.7)', 'right');
    },
  };
}
