// Non-relativistic charged particle in static electric and magnetic fields, advanced with
// the Boris scheme (Boris 1970): a half electric kick, an exact-magnitude magnetic rotation,
// and a second half kick. A pure magnetic field rotates the velocity without changing |v|.

export type V3 = [number, number, number];
export interface Particle { r: V3; v: V3 }
export type FieldFn = (r: V3) => { E: V3; B: V3 };

const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export function borisStep(p: Particle, qm: number, dt: number, field: FieldFn) {
  const { E, B } = field(p.r);
  const h = 0.5 * qm * dt;
  const vm: V3 = [p.v[0] + h * E[0], p.v[1] + h * E[1], p.v[2] + h * E[2]];
  const t: V3 = [h * B[0], h * B[1], h * B[2]];
  const t2 = t[0] * t[0] + t[1] * t[1] + t[2] * t[2];
  const s: V3 = [(2 * t[0]) / (1 + t2), (2 * t[1]) / (1 + t2), (2 * t[2]) / (1 + t2)];
  const c1 = cross(vm, t);
  const vp: V3 = [vm[0] + c1[0], vm[1] + c1[1], vm[2] + c1[2]];
  const c2 = cross(vp, s);
  const vplus: V3 = [vm[0] + c2[0], vm[1] + c2[1], vm[2] + c2[2]];
  p.v = [vplus[0] + h * E[0], vplus[1] + h * E[1], vplus[2] + h * E[2]];
  p.r = [p.r[0] + dt * p.v[0], p.r[1] + dt * p.v[1], p.r[2] + dt * p.v[2]];
}

/** Uniform fields. */
export const uniform = (E: V3, B: V3): FieldFn => () => ({ E, B });

/**
 * Magnetic bottle along z: B_z = B0 (1 + (z/L)²), with B_r = −(r/2) dB_z/dz so that ∇·B = 0
 * (paraxial approximation, accurate for r ≪ L).
 */
export const mirror = (B0: number, L: number): FieldFn => (r) => {
  const z = r[2];
  const dBdz = (2 * B0 * z) / (L * L);
  return { E: [0, 0, 0], B: [-(r[0] / 2) * dBdz, -(r[1] / 2) * dBdz, B0 * (1 + (z * z) / (L * L))] };
};

/** B along z growing linearly with x: B_z = B0 (1 + x/L); produces a ∇B drift along y. */
export const gradient = (B0: number, L: number): FieldFn => (r) => ({ E: [0, 0, 0], B: [0, 0, B0 * Math.max(0.05, 1 + r[0] / L)] });

export const speed2 = (v: V3) => v[0] * v[0] + v[1] * v[1] + v[2] * v[2];
