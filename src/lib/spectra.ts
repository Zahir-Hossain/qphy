// Colours computed from physical spectra, for the home page's chapters.
// Each is the colour of real light: a blackbody, a spectral line, scattered daylight, Cherenkov light.
import { cmf, xyzToLinearSrgb, gamutFit, linearToSrgb, blackbodyLinear, type RGB } from './color';
import { reflectedLinear } from '../engines/thinfilm';

const norm = (lin: RGB): string => {
  const g = gamutFit(lin), m = Math.max(g[0], g[1], g[2], 1e-9);
  return `rgb(${g.map((v) => Math.round(255 * linearToSrgb(Math.min(1, v / m)))).join(',')})`;
};
/** Colour of a spectral line at wavelength λ (nm). */
export const lineColor = (nm: number) => norm(xyzToLinearSrgb(cmf(nm)));
/** Colour of a blackbody at temperature T (K). */
export const blackbodyColor = (T: number) => norm(blackbodyLinear(T));
/** Colour of light with relative spectral power S(λ) (λ in nm, 380 to 780). */
export function spectrumColor(S: (nm: number) => number) {
  let X = 0, Y = 0, Z = 0;
  for (let l = 380; l <= 780; l += 5) { const c = cmf(l), s = S(l); X += s * c[0]; Y += s * c[1]; Z += s * c[2]; }
  return norm(xyzToLinearSrgb([X, Y, Z]));
}
/** Daylight (D65) scattered by molecules, which weights it as λ⁻⁴ (Rayleigh): the colour of the clear sky. */
export const skyColor = () => norm(reflectedLinear((l) => (450 / l) ** 4, 'D65'));
/** CSS gradient through the visible spectrum, each stop the colour of its wavelength. */
export const spectrumGradient = (from = 400, to = 700, n = 13) => `linear-gradient(90deg, ${Array.from({ length: n }, (_, i) => { const l = from + ((to - from) * i) / (n - 1); return `${lineColor(l)} ${((100 * i) / (n - 1)).toFixed(1)}%`; }).join(', ')})`;
