import type { StudyMeta } from './types';
import { ripple } from './ripple/meta';
import { diffraction } from './diffraction/meta';
import { efield } from './efield/meta';
import { orbits } from './orbits/meta';
import { pendulum } from './pendulum/meta';
import { wavepacket } from './wavepacket/meta';
import { qslits } from './qslits/meta';
import { ising } from './ising/meta';
import { gas } from './gas/meta';
import { blackhole } from './blackhole/meta';
import { resonance } from './resonance/meta';
import { charged } from './charged/meta';
import { heat } from './heat/meta';
import { turing } from './turing/meta';
import { fluid } from './fluid/meta';
import { maxwell } from './maxwell/meta';
import { hydrogen } from './hydrogen/meta';
import { blackbody } from './blackbody/meta';
import { relativity } from './relativity/meta';
import { cosmology } from './cosmology/meta';
import { decay } from './decay/meta';
import { qubits } from './qubits/meta';
import { bands } from './bands/meta';
import { ct } from './ct/meta';
import { lorenz } from './lorenz/meta';
import { kuramoto } from './kuramoto/meta';
import { modes } from './modes/meta';
import { thinfilm } from './thinfilm/meta';
import { drum } from './drum/meta';
import { laser } from './laser/meta';

export const STUDIES: StudyMeta[] = [ripple, diffraction, thinfilm, maxwell, qslits, wavepacket, hydrogen, qubits, laser, bands, blackbody, efield, charged, orbits, resonance, modes, drum, pendulum, lorenz, ising, gas, heat, fluid, turing, kuramoto, decay, ct, relativity, blackhole, cosmology];

export const STUDY_BY_ID: Record<string, StudyMeta> = Object.fromEntries(STUDIES.map((s) => [s.id, s]));

export const studiesInBranch = (branch: string) => STUDIES.filter((s) => s.branches.includes(branch));
