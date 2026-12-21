// The fjord itself: ground height, the winding frozen fjord, ice spires, pines,
// climber camps, the two landing strips, and the falling supply crates. No
// drawing and no browser here — only the shape of the world and where things are.

import { HOME_STRIP, LAKE_STRIP, MISSIONS, WORLD } from './config.js';
import { clamp } from './random.js';

/** The fjord's centre line wanders east and west as it runs north. */
export function fjordCentre(z) {
  return WORLD.fjordX + 260 * Math.sin(z * 0.00045) + 120 * Math.sin(z * 0.0011 + 2.1);
}

/** Height of the snow above the fjord floor at (x, z). */
export function groundHeight(x, z) {
  // Gentle snow dunes in the open field.
  let h = 6 * Math.sin(x * 0.004 + 1.3) * Math.sin(z * 0.003 + 0.7) + 4 * Math.sin(x * 0.011) * Math.sin(z * 0.008);
  // The valley walls rise beyond |x| = hillX.
  const over = Math.abs(x) - WORLD.hillX;
  if (over > 0) h += Math.min(WORLD.hillHeight, over * 0.45);
  // The far north end rises into the glacier wall.
  if (z > 9600) h += (z - 9600) * 0.9;
  return h;
}

/** Which strip, if any, covers (x, z): 'home', 'lake', or null. */
export function stripAt(x, z) {
  for (const [name, s] of [['home', HOME_STRIP], ['lake', LAKE_STRIP]]) {
    if (Math.abs(x - s.x) <= s.halfWidth && z >= s.z0 && z <= s.z1) return name;
  }
  return null;
}

/**
 * Build the fixed scenery from the seed: ice spires flanking the aurora rings,
 * scattered spires and pines elsewhere (never on a strip or a camp), and the
 * camps and rings of the three missions.
 */
export function createWorld(random) {
  const spires = [];
  const pines = [];

  function addSpire(x, z, height, radius) {
    spires.push({ x, z, height, radius });
  }
  // Spires guarding each aurora ring: a pair left and right of the flight line.
  for (const ring of MISSIONS[1].rings) {
    addSpire(ring.x - 130 - random() * 40, ring.z - 60, 170 + random() * 90, 20);
    addSpire(ring.x + 130 + random() * 40, ring.z + 40, 190 + random() * 80, 22);
  }
  // Scattered spires in the open fjord, clear of the strips, camps and rings.
  for (let i = 0; i < 26; i += 1) {
    const x = (random() * 2 - 1) * 1050;
    const z = 900 + random() * 8200;
    if (stripAt(x, z)) continue;
    if (MISSIONS[0].camps.some((c) => Math.abs(c.x - x) < 90 && Math.abs(c.z - z) < 90)) continue;
    if (MISSIONS[1].rings.some((r) => Math.abs(r.x - x) < 130 && Math.abs(r.z - z) < 130)) continue;
    addSpire(x, z, 120 + random() * 160, 16 + random() * 10);
  }
  // Snow pines cluster on the low ground near the fjord.
  for (let i = 0; i < 90; i += 1) {
    const x = (random() * 2 - 1) * 1100;
    const z = 700 + random() * 7600;
    if (stripAt(x, z)) continue;
    if (Math.abs(x - fjordCentre(z)) < 60) continue;
    if (spires.some((s) => Math.abs(s.x - x) < 40 && Math.abs(s.z - z) < 40)) continue;
    pines.push({ x, z, height: 14 + random() * 14, lean: (random() - 0.5) * 0.2 });
  }

  const camps = MISSIONS[0].camps.map((c) => ({ x: c.x, z: c.z, supplied: false }));
  const rings = MISSIONS[1].rings.map((r) => ({ x: r.x, y: r.y, z: r.z, r: r.r, done: false }));
  const crates = []; // falling crates: { x, y, z, vx, vz, landed, scored }

  return { spires, pines, camps, rings, crates };
}

/** The nearest unsupplied camp to (x, z), or null when all are supplied. */
export function nextCamp(world) {
  for (const camp of world.camps) if (!camp.supplied) return camp;
  return null;
}

/** The nearest unflown ring, or null when all are flown. */
export function nextRing(world) {
  for (const ring of world.rings) if (!ring.done) return ring;
  return null;
}

/** Drop a crate from the plane; it keeps the plane's forward speed. */
export function dropCrate(world, plane) {
  world.crates.push({
    x: plane.x, y: plane.y - 2, z: plane.z,
    vx: Math.sin(plane.heading) * plane.speed,
    vz: Math.cos(plane.heading) * plane.speed,
    vy: 0, landed: false, scored: false,
  });
}

/**
 * Advance the falling crates one step. A crate that reaches the snow checks
 * the nearest camp: inside 45 m it counts as supplied. Returns the camps a
 * crate supplied this step.
 */
export function stepCrates(world, dt) {
  const supplied = [];
  for (const crate of world.crates) {
    if (crate.landed) continue;
    crate.vy -= 22 * dt; // gravity on a falling crate
    crate.x += crate.vx * dt;
    crate.z += crate.vz * dt;
    crate.y += crate.vy * dt;
    const ground = groundHeight(crate.x, crate.z);
    if (crate.y <= ground + 1) {
      crate.y = ground + 1;
      crate.landed = true;
      let best = null;
      let bestDist = 45;
      for (const camp of world.camps) {
        if (camp.supplied) continue;
        const d = Math.hypot(camp.x - crate.x, camp.z - crate.z);
        if (d < bestDist) {
          bestDist = d;
          best = camp;
        }
      }
      if (best) {
        best.supplied = true;
        crate.scored = true;
        supplied.push(best);
      }
    }
  }
  return supplied;
}

/** How far the wind is pushing sideways right now, in m/s (gusts come and go). */
export function windAt(time) {
  return 5.5 * Math.sin(time * 0.11) + 3.5 * Math.sin(time * 0.031 + 1.7);
}

/** Vertical gust, in m/s: a downdraft over the fjord, an updraft off the walls. */
export function gustAt(x, time) {
  return 2.2 * Math.sin(time * 0.23 + x * 0.004);
}

export { clamp };
