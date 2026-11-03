// Point charges in three-dimensional space, observed in the plane that contains them.
// Coulomb's law with Plummer softening ε; the field is the exact negative gradient of the
// softened potential, so E = −∇φ holds everywhere, including inside the softened core.

export const K = 8.9875517923e9; // N m² C⁻²

export interface Charge { x: number; y: number; q: number } // m, m, C

export function potential(cs: Charge[], x: number, y: number, eps: number) {
  let phi = 0;
  for (const c of cs) {
    const dx = x - c.x, dy = y - c.y;
    phi += (K * c.q) / Math.sqrt(dx * dx + dy * dy + eps * eps);
  }
  return phi;
}

export function field(cs: Charge[], x: number, y: number, eps: number): [number, number] {
  let ex = 0, ey = 0;
  for (const c of cs) {
    const dx = x - c.x, dy = y - c.y;
    const r2 = dx * dx + dy * dy + eps * eps;
    const f = (K * c.q) / (r2 * Math.sqrt(r2));
    ex += f * dx; ey += f * dy;
  }
  return [ex, ey];
}

/**
 * Trace a field line with RK4 on the unit direction field, from (x, y), forward (+1) or
 * backward (−1). Stops at a charge of the opposite kind, at the domain edge, or after maxLen.
 */
export function fieldLine(cs: Charge[], x: number, y: number, dir: 1 | -1, eps: number, bounds: [number, number, number, number], h: number, maxLen: number) {
  const pts: number[] = [x, y];
  const unit = (px: number, py: number): [number, number] => {
    const [ex, ey] = field(cs, px, py, eps);
    const m = Math.hypot(ex, ey) || 1e-30;
    return [(dir * ex) / m, (dir * ey) / m];
  };
  let len = 0;
  let end: 'edge' | 'charge' | 'length' = 'length';
  while (len < maxLen) {
    const k1 = unit(x, y);
    const k2 = unit(x + (h / 2) * k1[0], y + (h / 2) * k1[1]);
    const k3 = unit(x + (h / 2) * k2[0], y + (h / 2) * k2[1]);
    const k4 = unit(x + h * k3[0], y + h * k3[1]);
    x += (h / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
    y += (h / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
    len += h;
    pts.push(x, y);
    if (x < bounds[0] || x > bounds[2] || y < bounds[1] || y > bounds[3]) { end = 'edge'; break; }
    let hitCharge = false;
    for (const c of cs) if (Math.hypot(x - c.x, y - c.y) < h * 0.9 && Math.sign(c.q) === -dir) hitCharge = true;
    if (hitCharge) { end = 'charge'; break; }
  }
  return { pts, end };
}

/** Velocity Verlet step for a test charge (q, m) in the static field. */
export function verletStep(cs: Charge[], s: { x: number; y: number; vx: number; vy: number }, q: number, m: number, dt: number, eps: number) {
  const [ex0, ey0] = field(cs, s.x, s.y, eps);
  const ax0 = (q * ex0) / m, ay0 = (q * ey0) / m;
  s.x += s.vx * dt + 0.5 * ax0 * dt * dt;
  s.y += s.vy * dt + 0.5 * ay0 * dt * dt;
  const [ex1, ey1] = field(cs, s.x, s.y, eps);
  s.vx += 0.5 * (ax0 + (q * ex1) / m) * dt;
  s.vy += 0.5 * (ay0 + (q * ey1) / m) * dt;
}
