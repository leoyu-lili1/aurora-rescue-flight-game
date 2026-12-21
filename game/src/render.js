// Drawing only: the fjord, the sky and its aurora, the seaplane and the
// screens. The 1280x720 playfield is scaled to fit the window and centred.
// A chase camera sits behind the plane; the world is projected through it
// onto the canvas, far things first so near things paint over them.

import { COLORS, HOME_STRIP, LAKE_STRIP, MISSIONS, VIEW } from './config.js';
import { clamp, createRandom, lerp } from './random.js';
import { fjordCentre, groundHeight, nextCamp, nextRing } from './world.js';
import { createHud } from './hud.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_FLY = 'fly';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_WIN = 'win';
export const SCREEN_OVER = 'over';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
const FOV = 70 * Math.PI / 180;

/** Fixed stars, so the night sky never changes between frames. */
const STARS = (() => {
  const random = createRandom(20261220);
  const stars = [];
  for (let i = 0; i < 140; i += 1) {
    stars.push({ x: random(), y: random() * 0.55, r: 0.6 + random() * 1.4, tw: random() * Math.PI * 2 });
  }
  return stars;
})();

function hexToRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
function mix(a, b, t) {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return `rgb(${Math.round(lerp(ca[0], cb[0], t))},${Math.round(lerp(ca[1], cb[1], t))},${Math.round(lerp(ca[2], cb[2], t))})`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const hud = createHud();
  const focal = (VIEW.height / 2) / Math.tan(FOV / 2);

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.x = (width - VIEW.width * view.scale) / 2;
    view.y = (height - VIEW.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align = 'center', weight = '600') {
    if (!fonts.has(size + weight)) fonts.set(size + weight, `${weight} ${size}px ${FONT}`);
    ctx.font = fonts.get(size + weight);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  /** The chase camera: position, and the right/up/forward axes after the roll. */
  function camera(p) {
    const h = p.heading;
    const pitch = p.pitch;
    const fwd = { x: Math.sin(h) * Math.cos(pitch), y: Math.sin(pitch), z: Math.cos(h) * Math.cos(pitch) };
    const right = { x: -Math.cos(h), y: 0, z: Math.sin(h) };
    const up = {
      x: right.y * fwd.z - right.z * fwd.y,
      y: right.z * fwd.x - right.x * fwd.z,
      z: right.x * fwd.y - right.y * fwd.x,
    };
    const cr = Math.cos(p.roll);
    const sr = Math.sin(p.roll);
    const r2 = { x: right.x * cr + up.x * sr, y: right.y * cr + up.y * sr, z: right.z * cr + up.z * sr };
    const u2 = { x: up.x * cr - right.x * sr, y: up.y * cr - right.y * sr, z: up.z * cr - right.z * sr };
    const pos = {
      x: p.x - fwd.x * 26,
      y: p.y - fwd.y * 26 + 7,
      z: p.z - fwd.z * 26,
    };
    return { pos, fwd, right: r2, up: u2 };
  }

  /** Project a world point to screen space; null when behind the camera. */
  function project(cam, q) {
    const dx = q.x - cam.pos.x;
    const dy = q.y - cam.pos.y;
    const dz = q.z - cam.pos.z;
    const cz = dx * cam.fwd.x + dy * cam.fwd.y + dz * cam.fwd.z;
    if (cz < 2) return null;
    const cx = dx * cam.right.x + dy * cam.right.y + dz * cam.right.z;
    const cy = dx * cam.up.x + dy * cam.up.y + dz * cam.up.z;
    return { x: VIEW.width / 2 + (cx / cz) * focal, y: VIEW.height / 2 - (cy / cz) * focal, s: focal / cz, d: cz };
  }

  /** A world point in camera space (cx right, cy up, cz forward). */
  function toCam(cam, q) {
    const dx = q.x - cam.pos.x;
    const dy = q.y - cam.pos.y;
    const dz = q.z - cam.pos.z;
    return {
      cx: dx * cam.right.x + dy * cam.right.y + dz * cam.right.z,
      cy: dx * cam.up.x + dy * cam.up.y + dz * cam.up.z,
      cz: dx * cam.fwd.x + dy * cam.fwd.y + dz * cam.fwd.z,
    };
  }

  /** Clip a camera-space polygon against the near plane (cz >= 2). */
  function clipNear(poly) {
    const out = [];
    for (let i = 0; i < poly.length; i += 1) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const aIn = a.cz >= 2;
      const bIn = b.cz >= 2;
      if (aIn) out.push(a);
      if (aIn !== bIn) {
        const t = (2 - a.cz) / (b.cz - a.cz);
        out.push({ cx: a.cx + (b.cx - a.cx) * t, cy: a.cy + (b.cy - a.cy) * t, cz: 2 });
      }
    }
    return out;
  }

  function drawSky(state, cam) {
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height * 0.62);
    grad.addColorStop(0, COLORS.skyTop);
    grad.addColorStop(0.55, COLORS.skyMid);
    grad.addColorStop(1, COLORS.skyLow);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Stars.
    for (const star of STARS) {
      const a = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(state.time * 1.4 + star.tw));
      ctx.globalAlpha = a;
      ctx.fillStyle = COLORS.star;
      ctx.fillRect(star.x * VIEW.width, star.y * VIEW.height, star.r, star.r);
    }
    ctx.globalAlpha = 1;
    // Moon, upper right.
    const mx = VIEW.width * 0.82;
    const my = VIEW.height * 0.13;
    const glow = ctx.createRadialGradient(mx, my, 4, mx, my, 90);
    glow.addColorStop(0, 'rgba(244,241,222,0.5)');
    glow.addColorStop(1, 'rgba(244,241,222,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(mx - 90, my - 90, 180, 180);
    ctx.fillStyle = COLORS.moon;
    ctx.beginPath();
    ctx.arc(mx, my, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(180,180,160,0.5)';
    ctx.beginPath();
    ctx.arc(mx - 7, my - 4, 5, 0, Math.PI * 2);
    ctx.arc(mx + 8, my + 6, 3.5, 0, Math.PI * 2);
    ctx.fill();
    // Aurora ribbons: sine bands across the sky, drifting with time.
    const ribbons = [
      { color: COLORS.auroraA, base: 0.16, amp: 46, freq: 0.004, speed: 0.12, phase: 0, alpha: 0.5 },
      { color: COLORS.auroraB, base: 0.24, amp: 58, freq: 0.003, speed: 0.09, phase: 2.2, alpha: 0.42 },
      { color: COLORS.auroraC, base: 0.09, amp: 34, freq: 0.005, speed: 0.16, phase: 4.1, alpha: 0.34 },
    ];
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const ribbon of ribbons) {
      ctx.beginPath();
      const top = [];
      for (let x = 0; x <= VIEW.width; x += 16) {
        const y = VIEW.height * ribbon.base + ribbon.amp * Math.sin(x * ribbon.freq + state.time * ribbon.speed + ribbon.phase)
          + 18 * Math.sin(x * 0.011 + state.time * 0.2 + ribbon.phase);
        top.push([x, y]);
      }
      ctx.moveTo(0, top[0][1] + 90);
      for (const [x, y] of top) ctx.lineTo(x, y);
      ctx.lineTo(VIEW.width, top[top.length - 1][1] + 90);
      ctx.closePath();
      // Soft on both edges: transparent above the band, full colour inside,
      // fading out below, so the ribbon melts into the night sky.
      const yTop = VIEW.height * ribbon.base - ribbon.amp - 30;
      const g = ctx.createLinearGradient(0, yTop, 0, yTop + 200);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.3, ribbon.color);
      g.addColorStop(0.75, ribbon.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = ribbon.alpha;
      ctx.fillStyle = g;
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawGround(state, cam) {
    const p = state.plane;
    const zStart = Math.max(0, Math.floor((cam.pos.z - 200) / 250) * 250);
    const zEnd = cam.pos.z + 4200;
    for (let z = zEnd; z >= zStart; z -= 250) {
      for (let x = -2600; x < 2600; x += 250) {
        const clipped = clipNear([
          toCam(cam, { x, y: groundHeight(x, z), z }),
          toCam(cam, { x: x + 250, y: groundHeight(x + 250, z), z }),
          toCam(cam, { x: x + 250, y: groundHeight(x + 250, z + 250), z: z + 250 }),
          toCam(cam, { x, y: groundHeight(x, z + 250), z: z + 250 }),
        ]);
        if (clipped.length < 3) continue;
        const corners = clipped.map((v) => ({
          x: VIEW.width / 2 + (v.cx / v.cz) * focal,
          y: VIEW.height / 2 - (v.cy / v.cz) * focal,
        }));
        const cx = x + 125;
        const cz = z + 125;
        const dist = Math.hypot(cx - p.x, cz - p.z);
        const fog = clamp((dist - 900) / 2600, 0, 0.85);
        let base;
        const strip = (Math.abs(cx - HOME_STRIP.x) <= HOME_STRIP.halfWidth && cz >= HOME_STRIP.z0 && cz <= HOME_STRIP.z1)
          || (Math.abs(cx - LAKE_STRIP.x) <= LAKE_STRIP.halfWidth && cz >= LAKE_STRIP.z0 && cz <= LAKE_STRIP.z1);
        if (strip) base = COLORS.stripIce;
        else if (Math.abs(cx - fjordCentre(cz)) < 95) base = ((Math.floor(cx / 60) + Math.floor(cz / 60)) % 2 === 0) ? COLORS.fjordIce : COLORS.fjordDeep;
        else {
          const shade = ((Math.floor(cx / 250) + Math.floor(cz / 250)) % 2 === 0) ? COLORS.snowNear : COLORS.snowMid;
          base = shade;
        }
        ctx.fillStyle = mix(base, COLORS.skyLow, fog);
        ctx.beginPath();
        ctx.moveTo(corners[0].x, corners[0].y);
        for (let i = 1; i < corners.length; i += 1) ctx.lineTo(corners[i].x, corners[i].y);
        ctx.closePath();
        ctx.fill();
      }
    }
    // Strip centre lines and edge lights.
    for (const s of [HOME_STRIP, LAKE_STRIP]) {
      for (let z = s.z0 + 60; z < s.z1; z += 120) {
        const a = project(cam, { x: s.x, y: groundHeight(s.x, z) + 0.6, z });
        const b = project(cam, { x: s.x, y: groundHeight(s.x, z + 45) + 0.6, z: z + 45 });
        if (!a || !b) continue;
        ctx.strokeStyle = COLORS.stripMark;
        ctx.lineWidth = Math.max(1, 3 * a.s / 40);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      for (let z = s.z0; z <= s.z1; z += 150) {
        for (const side of [-1, 1]) {
          const pt = project(cam, { x: s.x + side * (s.halfWidth + 3), y: groundHeight(s.x, z) + 1, z });
          if (!pt) continue;
          ctx.fillStyle = COLORS.hudAmber;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, Math.max(1.5, 2.5 * pt.s / 40), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  function drawSpire(cam, spire, time) {
    const ground = groundHeight(spire.x, spire.z);
    const base = project(cam, { x: spire.x, y: ground, z: spire.z });
    const apex = project(cam, { x: spire.x, y: ground + spire.height, z: spire.z });
    if (!base || !apex) return;
    const half = Math.max(2, spire.radius * base.s);
    ctx.fillStyle = COLORS.spireShade;
    ctx.beginPath();
    ctx.moveTo(base.x - half, base.y);
    ctx.lineTo(apex.x, apex.y);
    ctx.lineTo(base.x, base.y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.spire;
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.lineTo(apex.x, apex.y);
    ctx.lineTo(base.x + half, base.y);
    ctx.closePath();
    ctx.fill();
    // Snow cap.
    const capY = apex.y + (base.y - apex.y) * 0.22;
    ctx.fillStyle = '#f2f6fa';
    ctx.beginPath();
    ctx.moveTo(apex.x, apex.y);
    ctx.lineTo(base.x - half * 0.22, capY);
    ctx.lineTo(base.x + half * 0.22, capY);
    ctx.closePath();
    ctx.fill();
  }

  function drawPine(cam, pine) {
    const ground = groundHeight(pine.x, pine.z);
    const base = project(cam, { x: pine.x, y: ground, z: pine.z });
    const top = project(cam, { x: pine.x + pine.lean * pine.height, y: ground + pine.height, z: pine.z });
    if (!base || !top) return;
    const w = Math.max(2, pine.height * 0.32 * base.s);
    ctx.fillStyle = COLORS.pine;
    ctx.beginPath();
    ctx.moveTo(base.x - w, base.y);
    ctx.lineTo(top.x, top.y);
    ctx.lineTo(base.x + w, base.y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.pineSnow;
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(base.x - w * 0.3, top.y + (base.y - top.y) * 0.3);
    ctx.lineTo(base.x + w * 0.3, top.y + (base.y - top.y) * 0.3);
    ctx.closePath();
    ctx.fill();
  }

  function drawCamp(cam, camp, time) {
    const ground = groundHeight(camp.x, camp.z);
    const base = project(cam, { x: camp.x, y: ground, z: camp.z });
    if (!base) return;
    const s = base.s;
    const w = Math.max(4, 9 * s / 10);
    const h = Math.max(5, 7 * s / 10);
    // Tent.
    ctx.fillStyle = COLORS.campTent;
    ctx.beginPath();
    ctx.moveTo(base.x - w, base.y);
    ctx.lineTo(base.x, base.y - h);
    ctx.lineTo(base.x + w, base.y);
    ctx.closePath();
    ctx.fill();
    // Flare: a pulsing glow and a beam of light.
    const flareColor = camp.supplied ? COLORS.flareGreen : COLORS.flare;
    const pulse = 0.6 + 0.4 * Math.sin(time * 5);
    const glow = ctx.createRadialGradient(base.x, base.y - h - 6, 1, base.x, base.y - h - 6, 26 * pulse);
    glow.addColorStop(0, flareColor);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(base.x, base.y - h - 6, 26 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = flareColor;
    ctx.beginPath();
    ctx.arc(base.x, base.y - h - 6, Math.max(2, 3.5 * pulse), 0, Math.PI * 2);
    ctx.fill();
    // Beam.
    ctx.save();
    ctx.globalAlpha = 0.25 * pulse;
    ctx.fillStyle = flareColor;
    ctx.fillRect(base.x - 2, base.y - h - 90, 4, 90);
    ctx.restore();
  }

  function drawRing(cam, ring, isNext, time) {
    const points = [];
    for (let i = 0; i <= 28; i += 1) {
      const a = (i / 28) * Math.PI * 2;
      points.push(project(cam, { x: ring.x + Math.cos(a) * ring.r, y: ring.y + Math.sin(a) * ring.r, z: ring.z }));
    }
    if (points.some((pt) => pt === null)) return;
    const color = ring.done ? COLORS.ringDone : isNext ? COLORS.ringNext : COLORS.ringTodo;
    ctx.save();
    if (isNext) {
      ctx.shadowColor = color;
      ctx.shadowBlur = 18 + 8 * Math.sin(time * 4);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = isNext ? 5 : 3;
    ctx.globalAlpha = ring.done ? 0.45 : 0.95;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawCrate(cam, crate) {
    const pt = project(cam, { x: crate.x, y: crate.y, z: crate.z });
    if (!pt) return;
    const s = Math.max(3, 6 * pt.s / 10);
    ctx.fillStyle = COLORS.crate;
    ctx.fillRect(pt.x - s / 2, pt.y - s / 2, s, s);
    ctx.strokeStyle = '#7a4d1c';
    ctx.lineWidth = 1;
    ctx.strokeRect(pt.x - s / 2, pt.y - s / 2, s, s);
    ctx.beginPath();
    ctx.moveTo(pt.x - s / 2, pt.y - s / 2);
    ctx.lineTo(pt.x + s / 2, pt.y + s / 2);
    ctx.moveTo(pt.x + s / 2, pt.y - s / 2);
    ctx.lineTo(pt.x - s / 2, pt.y + s / 2);
    ctx.stroke();
  }

  function drawWorldObjects(state, cam) {
    const p = state.plane;
    const items = [];
    for (const spire of state.world.spires) {
      const d = Math.hypot(spire.x - p.x, spire.z - p.z);
      if (d < 4200) items.push({ d, fn: () => drawSpire(cam, spire, state.time) });
    }
    for (const pine of state.world.pines) {
      const d = Math.hypot(pine.x - p.x, pine.z - p.z);
      if (d < 1500) items.push({ d, fn: () => drawPine(cam, pine) });
    }
    for (const camp of state.world.camps) {
      const d = Math.hypot(camp.x - p.x, camp.z - p.z);
      if (d < 3000) items.push({ d, fn: () => drawCamp(cam, camp, state.time) });
    }
    const next = nextRing(state.world);
    for (const ring of state.world.rings) {
      const d = Math.hypot(ring.x - p.x, ring.z - p.z);
      if (d < 3500) items.push({ d, fn: () => drawRing(cam, ring, ring === next, state.time) });
    }
    for (const crate of state.world.crates) {
      const d = Math.hypot(crate.x - p.x, crate.z - p.z);
      if (d < 2000) items.push({ d, fn: () => drawCrate(cam, crate) });
    }
    items.sort((a, b) => b.d - a.d);
    for (const item of items) item.fn();
    // The next target's floating marker.
    const target = state.missionIndex === 0 ? nextCamp(state.world)
      : state.missionIndex === 1 ? nextRing(state.world)
        : { x: LAKE_STRIP.x, y: 0, z: (LAKE_STRIP.z0 + LAKE_STRIP.z1) / 2 };
    if (target) {
      const ty = target.y !== undefined ? target.y : groundHeight(target.x, target.z) + 40;
      const pt = project(cam, { x: target.x, y: ty, z: target.z });
      if (pt && pt.d < 3000) {
        const bob = Math.sin(state.time * 3) * 6;
        ctx.fillStyle = COLORS.ringNext;
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y + bob - 26);
        ctx.lineTo(pt.x + 10, pt.y + bob - 12);
        ctx.lineTo(pt.x, pt.y + bob + 2);
        ctx.lineTo(pt.x - 10, pt.y + bob - 12);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  /** The rescue seaplane from behind, banked with the roll, prop spinning. */
  function drawPlane(state, yOffset = 0) {
    const p = state.plane;
    const cx = VIEW.width / 2;
    const cy = VIEW.height * 0.58 + p.pitch * 60 + yOffset;
    const spin = state.time * 40;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-p.roll);
    // Prop disc at the nose (far, so small and high).
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#c8d4e0';
    ctx.beginPath();
    ctx.ellipse(0, -52, 4 + 2 * Math.abs(Math.sin(spin)), 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Floats.
    ctx.fillStyle = COLORS.planeDark;
    ctx.beginPath();
    ctx.roundRect(-52, 34, 26, 12, 6);
    ctx.roundRect(26, 34, 26, 12, 6);
    ctx.fill();
    // Fuselage: wide at the tail (near), narrow at the nose (far).
    const body = ctx.createLinearGradient(0, 52, 0, -52);
    body.addColorStop(0, '#c9d6e2');
    body.addColorStop(1, COLORS.planeBody);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-26, 52);
    ctx.lineTo(-16, -46);
    ctx.quadraticCurveTo(0, -56, 16, -46);
    ctx.lineTo(26, 52);
    ctx.quadraticCurveTo(0, 60, -26, 52);
    ctx.closePath();
    ctx.fill();
    // Aurora stripe down the fuselage.
    ctx.fillStyle = COLORS.planeStripe;
    ctx.beginPath();
    ctx.moveTo(-6, 48);
    ctx.lineTo(-4, -44);
    ctx.lineTo(4, -44);
    ctx.lineTo(6, 48);
    ctx.closePath();
    ctx.fill();
    // Main wings.
    ctx.fillStyle = COLORS.planeBody;
    ctx.beginPath();
    ctx.roundRect(-108, -18, 216, 20, 9);
    ctx.fill();
    ctx.fillStyle = COLORS.planeAccent;
    ctx.beginPath();
    ctx.roundRect(-108, -18, 216, 7, 4);
    ctx.fill();
    // Wingtip nav lights.
    ctx.fillStyle = '#ff5a4e';
    ctx.beginPath();
    ctx.arc(-106, -8, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#58d68d';
    ctx.beginPath();
    ctx.arc(106, -8, 4, 0, Math.PI * 2);
    ctx.fill();
    // Tail: horizontal stabiliser and fin.
    ctx.fillStyle = COLORS.planeAccent;
    ctx.beginPath();
    ctx.roundRect(-52, 38, 104, 12, 6);
    ctx.fill();
    ctx.fillStyle = COLORS.planeBody;
    ctx.beginPath();
    ctx.moveTo(-8, 44);
    ctx.lineTo(0, 12);
    ctx.lineTo(8, 44);
    ctx.closePath();
    ctx.fill();
    // Cabin windows.
    ctx.fillStyle = '#274b7a';
    ctx.beginPath();
    ctx.roundRect(-11, -30, 22, 14, 5);
    ctx.fill();
    ctx.restore();
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 640;
    const lineH = 30;
    const height = 150 + lines.length * lineH + 56;
    const x = (VIEW.width - width) / 2;
    const y = (VIEW.height - height) / 2;
    ctx.fillStyle = 'rgba(8, 20, 44, 0.78)';
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(180, 220, 255, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(title, VIEW.width / 2, y + 62, 44, accent || COLORS.hudText, 'center', '700');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], VIEW.width / 2, y + 112 + i * lineH, 20, COLORS.hudText);
    }
    text(prompt, VIEW.width / 2, y + height - 28, 20, COLORS.hudAmber, 'center', '700');
  }

  /** Paint one frame: the sky, the fjord, the plane, the HUD and the screen panel. */
  function draw(state, screen, best) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0a1230';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    const cam = camera(state.plane);
    drawSky(state, cam);
    drawGround(state, cam);
    drawWorldObjects(state, cam);
    if (screen === SCREEN_TITLE) {
      // The title keeps the instruments lit around the panel, and the plane
      // sits below it, on the home strip, so the cover shows the whole game.
      hud.draw(ctx, state, screen);
      drawPanel('AURORA RESCUE · 极光救援', [
        '驾驶救援水上飞机，飞越北极峡湾的极光夜空。',
        '① 空投补给：为 5 个登山者营地空投补给箱（空格投放）',
        '② 极光之环：穿过 6 个极光之环，别撞上冰刺',
        '③ 冰湖迫降：在冰湖跑道平稳降落，接走幸存者',
        '↑↓ 俯仰 · ←→ 压杆转弯 · Shift/Ctrl 油门 · 空格 空投/减速板',
        `最高分 BEST ${best}`,
      ], '按 Enter 开始飞行', COLORS.auroraA);
      drawPlane(state, 190);
      return;
    }
    drawPlane(state);
    hud.draw(ctx, state, screen);
    if (screen === SCREEN_PAUSED) {
      drawPanel('已暂停 PAUSED', ['峡湾和极光都在等你。', 'M 静音 · R 重新开始'], '按 P 继续', COLORS.hudAmber);
    } else if (screen === SCREEN_WIN) {
      const l = state.lastLanding;
      drawPanel('救援完成！', [
        'RESCUE COMPLETE — 所有幸存者已接走',
        `总分 SCORE ${state.score}`,
        `用时 TIME ${Math.floor(state.totalTime / 60)}:${String(Math.floor(state.totalTime % 60)).padStart(2, '0')}`,
        l ? `最后一次降落 LANDING +${l.points}（品质 ${Math.round(l.quality * 100)}%）` : '',
        `最高分 BEST ${best}`,
      ].filter((s) => s !== ''), '按 R 再飞一次 · 按 Enter 回标题', COLORS.hudGreen);
    } else if (screen === SCREEN_OVER) {
      drawPanel('任务失败 MISSION FAILED', [
        state.overReason || '飞机失事。',
        `总分 SCORE ${state.score}`,
        `最高分 BEST ${best}`,
      ], '按 R 再飞一次', COLORS.hudRed);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
