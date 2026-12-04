import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

export type RunStatus = 'live' | 'paused' | 'stopped';

export interface ExportData { filename: string; csv: string }

interface RunCtx {
  playing: boolean;
  status: RunStatus;
  stopReason: string | null;
  speed: number;
  stepTick: number;
  resetTick: number;
  play(): void;
  pause(): void;
  toggle(): void;
  step(): void;
  reset(): void;
  setSpeed(s: number): void;
  stop(reason: string): void;
  exporter: React.MutableRefObject<(() => ExportData | null) | null>;
  simTime: React.MutableRefObject<string>;
}

const Ctx = createContext<RunCtx | null>(null);

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function RunProvider({ children, autoplay = true }: { children: ReactNode; autoplay?: boolean }) {
  const [playing, setPlaying] = useState(autoplay && !prefersReducedMotion());
  const [stopReason, setStopReason] = useState<string | null>(null);
  const [speed, setSpeed] = useState(1);
  const [stepTick, setStepTick] = useState(0);
  const [resetTick, setResetTick] = useState(0);
  const exporter = useRef<(() => ExportData | null) | null>(null);
  const simTime = useRef('');

  const reset = useCallback(() => { setStopReason(null); setResetTick((t) => t + 1); }, []);
  const play = useCallback(() => {
    setStopReason((r) => { if (r) setResetTick((t) => t + 1); return null; });
    setPlaying(true);
  }, []);
  const pause = useCallback(() => setPlaying(false), []);
  const toggle = useCallback(() => { setPlaying((p) => { if (!p) setStopReason((r) => { if (r) setResetTick((t) => t + 1); return null; }); return !p; }); }, []);
  const step = useCallback(() => { setPlaying(false); setStepTick((t) => t + 1); }, []);
  const stop = useCallback((reason: string) => { setStopReason(reason); setPlaying(false); }, []);

  const status: RunStatus = stopReason ? 'stopped' : playing ? 'live' : 'paused';
  const v = useMemo(
    () => ({ playing, status, stopReason, speed, stepTick, resetTick, play, pause, toggle, step, reset, setSpeed, stop, exporter, simTime }),
    [playing, status, stopReason, speed, stepTick, resetTick, play, pause, toggle, step, reset, stop],
  );
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}

export function useRun() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useRun outside RunProvider');
  return c;
}

/**
 * The simulation loop. `step(n)` advances the solver by n of its own fixed time steps;
 * playback speed changes how many solver steps happen per frame, never the step size.
 * `draw()` renders the current state every frame (also while paused, so edits show).
 */
export function useSim(opts: { step: (n: number) => void; draw: () => void; perFrame: number }) {
  const run = useRun();
  const ref = useRef(opts);
  ref.current = opts;
  const playingRef = useRef(run.playing);
  playingRef.current = run.playing;
  const speedRef = useRef(run.speed);
  speedRef.current = run.speed;

  useEffect(() => {
    let raf = 0;
    let acc = 0;
    let last = performance.now();
    let failures = 0;
    const loop = (now: number) => {
      const wall = Math.min(0.1, (now - last) / 1000);
      last = now;
      try {
        if (playingRef.current) {
          // normalise to 60 frames per second so the rate does not depend on the display
          acc += ref.current.perFrame * speedRef.current * (wall * 60);
          const n = Math.floor(acc);
          acc -= n;
          if (n > 0) ref.current.step(Math.min(n, ref.current.perFrame * 8));
        }
        ref.current.draw();
      } catch (e) {
        // keep the loop alive through a transient error (for example a zero-size canvas), but report it
        if (failures++ < 3) console.error('QPhy simulation frame failed:', e);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  // single stepping
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    ref.current.step(Math.max(1, Math.round(ref.current.perFrame)));
  }, [run.stepTick]);
}

/** Run a callback whenever the user presses reset (not on mount). */
export function useOnReset(fn: () => void) {
  const run = useRun();
  const f = useRef(fn);
  f.current = fn;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    f.current();
  }, [run.resetTick]);
}

/** Re-render at a modest rate so readouts follow a live simulation without flooding React. */
export function useTicker(hz = 8) {
  const [, setT] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setT((t) => t + 1), 1000 / hz);
    return () => clearInterval(id);
  }, [hz]);
}

/** Register the data that Export writes for this study. */
export function useExport(fn: () => ExportData | null) {
  const run = useRun();
  run.exporter.current = fn;
  useEffect(() => () => { run.exporter.current = null; }, []);
}
