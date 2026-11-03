import { buildGrid, cellSources, DOMAIN, DT } from '../src/studies/ripple/geometry';
import { makeState, stepWave } from '../src/engines/wave2d';
const W = 256, H = 160;
const p:any = { barrier:'none', walls:[], medium:'uniform', index:1, boundary:'absorb', mode:'points', amp:1, sources:[{x:0.16,y:0.10,ph:0}] };
const g = buildGrid(p, W, H);
const s = makeState(g);
const src = cellSources(p, W);
const f=15, om=2*Math.PI*f;
console.log('dt', g.dt, 'dx', g.dx, 'DT', DT);
let mx=0;
for (let n=0;n<1200;n++){ stepWave(g,s,src,om,true,null,0.01); }
// amplitude along a ray at r = 1,2,4 cm
for (const r of [0.005,0.01,0.02,0.04]) { let m=0; for(let n=0;n<200;n++){ stepWave(g,s,src,om,true,null,0.01); const i=Math.floor((0.16+r)/g.dx), j=Math.floor(0.10/g.dx); m=Math.max(m,Math.abs(s.u[j*W+i])); } console.log('r',r,'amp',m.toFixed(4)); }
