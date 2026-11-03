// Colour science used by every study.
// Ramps are interpolated in OKLab (Ottosson 2020) so equal steps in data look like
// equal steps in lightness. Spectral colour uses the CIE 1931 2° observer through the
// analytic multi-lobe fit of Wyman, Sloan & Shirley (JCGT 2, 2013).

export type RGB = [number, number, number];

export const srgbToLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
export const linearToSrgb = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);

export function hexToRgb(hex: string): RGB {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255];
}

export function linearSrgbToOklab([r, g, b]: RGB): RGB {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export function oklabToLinearSrgb([L, a, b]: RGB): RGB {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

/** 256-entry RGBA8 lookup table interpolated in OKLab through the given stops. */
export function ramp(stops: string[], n = 256): Uint8Array {
  const labs = stops.map((h) => linearSrgbToOklab(hexToRgb(h).map(srgbToLinear) as RGB));
  const out = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1)) * (labs.length - 1);
    const k = Math.min(Math.floor(t), labs.length - 2);
    const f = t - k;
    const a = labs[k], b = labs[k + 1];
    const lab: RGB = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
    const rgb = oklabToLinearSrgb(lab);
    out[i * 4] = Math.round(clamp01(linearToSrgb(clamp01(rgb[0]))) * 255);
    out[i * 4 + 1] = Math.round(clamp01(linearToSrgb(clamp01(rgb[1]))) * 255);
    out[i * 4 + 2] = Math.round(clamp01(linearToSrgb(clamp01(rgb[2]))) * 255);
    out[i * 4 + 3] = 255;
  }
  return out;
}

/** Cyclic hue wheel at constant OKLab lightness and chroma: for complex phase. */
export function phaseWheel(n = 256, L = 0.74, C = 0.105): Uint8Array {
  const out = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const h = (i / n) * Math.PI * 2;
    const rgb = oklabToLinearSrgb([L, C * Math.cos(h), C * Math.sin(h)]);
    for (let c = 0; c < 3; c++) out[i * 4 + c] = Math.round(clamp01(linearToSrgb(clamp01(rgb[c]))) * 255);
    out[i * 4 + 3] = 255;
  }
  return out;
}

// Palette. Hues carry meaning across the whole laboratory:
// sodium (589 nm lamp) = positive pole and instruments, cobalt = negative pole,
// verdigris = navigation and selection.
export const P = {
  night: '#0f161b',
  night2: '#16212a',
  nightInk: '#e6e8e3',
  paper: '#eef0ec',
  ink: '#15191c',
  sodium: '#d79b2e',
  sodiumInk: '#8a5a0b',
  cobalt: '#5b7fd6',
  cobaltInk: '#2f4f9c',
  verdigris: '#2e6f66',
  moss: '#6f8a4b',
  rose: '#c4677a',
};

export const MAPS = {
  /** Signed field on a dark ground: zero is the ground, sign is hue, magnitude is light. */
  signedNight: ramp(['#cfe0ff', '#5b7fd6', '#24365e', '#0f161b', '#5c3d12', '#d79b2e', '#fff1cf']),
  /** Signed field on paper: zero is pale neutral. */
  signedPaper: ramp(['#1f3c86', '#5b7fd6', '#c9d3e6', '#e8e9e4', '#ecd6ae', '#d79b2e', '#7a4c06']),
  /** Magnitude, dark ground: black body like, dark to pale. */
  incandescent: ramp(['#0f161b', '#3a1d1a', '#7c2f1c', '#c0611f', '#e3a13a', '#f6dd96', '#fffbea']),
  /** Magnitude on paper. */
  mineral: ramp(['#f2f3ef', '#cfe0d8', '#88b5a7', '#3f8476', '#1d4f47', '#0e2a26']),
  /** Temperature, diverging around a reference: cold slate to warm copper. */
  thermal: ramp(['#203a73', '#4f78c9', '#a9c0e6', '#ece9df', '#e9b27a', '#c4622a', '#6e2210']),
  phase: phaseWheel(),
};
export type MapName = keyof typeof MAPS;

export function mapColor(map: Uint8Array, t: number): string {
  const i = Math.max(0, Math.min(255, Math.round(t * 255))) * 4;
  return `rgb(${map[i]},${map[i + 1]},${map[i + 2]})`;
}

// ---------- Spectral colour ----------
function lobe(x: number, mu: number, s1: number, s2: number) {
  const t = (x - mu) / (x < mu ? s1 : s2);
  return Math.exp(-0.5 * t * t);
}
/** CIE 1931 2° colour matching functions, Wyman et al. (2013) multi-lobe fit. λ in nm. */
export function cmf(lambda: number): RGB {
  const x = 1.056 * lobe(lambda, 599.8, 37.9, 31.0) + 0.362 * lobe(lambda, 442.0, 16.0, 26.7) - 0.065 * lobe(lambda, 501.1, 20.4, 26.2);
  const y = 0.821 * lobe(lambda, 568.8, 46.9, 40.5) + 0.286 * lobe(lambda, 530.9, 16.3, 31.1);
  const z = 1.217 * lobe(lambda, 437.0, 11.8, 36.0) + 0.681 * lobe(lambda, 459.0, 26.0, 13.8);
  return [x, y, z];
}
export function xyzToLinearSrgb([X, Y, Z]: RGB): RGB {
  return [
    3.2404542 * X - 1.5371385 * Y - 0.4985314 * Z,
    -0.969266 * X + 1.8760108 * Y + 0.041556 * Z,
    0.0556434 * X - 0.2040259 * Y + 1.0572252 * Z,
  ];
}
/** Fit a linear-sRGB colour into the display gamut by mixing toward white (hue kept). */
export function gamutFit(rgb: RGB): RGB {
  const m = Math.min(rgb[0], rgb[1], rgb[2]);
  let r = rgb;
  if (m < 0) r = [rgb[0] - m, rgb[1] - m, rgb[2] - m];
  return r;
}
/** Display colour of monochromatic light, normalised to peak channel 1 (for swatches). */
export function wavelengthRGB(lambda: number): RGB {
  const lin = gamutFit(xyzToLinearSrgb(cmf(lambda)));
  const mx = Math.max(lin[0], lin[1], lin[2], 1e-9);
  // relative luminance factor so the swatch fades at the ends of the visible range
  const Y = cmf(lambda)[1];
  const k = Math.min(1, Y * 1.6 + 0.12) / mx;
  return [linearToSrgb(clamp01(lin[0] * k)), linearToSrgb(clamp01(lin[1] * k)), linearToSrgb(clamp01(lin[2] * k))];
}
export const rgbCss = (c: RGB) => `rgb(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)})`;

/** Planck spectral radiance B_λ(T) in W·sr⁻¹·m⁻³. λ in metres. */
export function planck(lambdaM: number, T: number): number {
  const h = 6.62607015e-34, c = 299792458, k = 1.380649e-23;
  return (2 * h * c * c) / Math.pow(lambdaM, 5) / (Math.exp((h * c) / (lambdaM * k * T)) - 1);
}

/** Chromaticity of a blackbody at T (K), as linear sRGB normalised to max channel 1. */
export function blackbodyLinear(T: number): RGB {
  let X = 0, Y = 0, Z = 0;
  for (let l = 380; l <= 780; l += 5) {
    const b = planck(l * 1e-9, T);
    const c = cmf(l);
    X += b * c[0]; Y += b * c[1]; Z += b * c[2];
  }
  const rgb = gamutFit(xyzToLinearSrgb([X, Y, Z]));
  const mx = Math.max(rgb[0], rgb[1], rgb[2]);
  return [rgb[0] / mx, rgb[1] / mx, rgb[2] / mx];
}
