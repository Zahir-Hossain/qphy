import type { ComponentType } from 'react';

export type ParamSpec =
  | { id: string; kind: 'number'; label: string; unit?: string; min: number; max: number; step?: number; default: number; log?: boolean; digits?: number; group?: string; hint?: string }
  | { id: string; kind: 'int'; label: string; unit?: string; min: number; max: number; default: number; group?: string; hint?: string }
  | { id: string; kind: 'choice'; label: string; options: { value: string; label: string }[]; default: string; group?: string; hint?: string }
  | { id: string; kind: 'bool'; label: string; default: boolean; group?: string; hint?: string }
  | { id: string; kind: 'data'; default: unknown; hint?: string };

export type Values = Record<string, any>;

export interface Preset { id: string; label: string; values: Values; note?: string }

export interface Investigation {
  q: string; // question
  try: string; // action
  observe: string; // what to measure
  meaning: string; // interpretation
  caveat?: string;
  preset?: string; // preset id that sets it up
}

export interface Reference { text: string; url?: string }

export interface ModelCard {
  summary: string;
  equations: { tex: string; label?: string }[];
  symbols?: [string, string][];
  assumptions: string[];
  method: string[];
  validation: string[];
  limits: string[];
  references: Reference[];
}

export interface ViewProps {
  p: Values;
  set: (patch: Values) => void;
  meta: StudyMeta;
}

export interface StudyMeta {
  id: string;
  title: string;
  question: string;
  blurb: string;
  branches: string[]; // first is primary
  threads: string[];
  theme: 'night' | 'paper';
  compute: 'GPU' | 'CPU' | 'Analytic';
  /** No time evolution: the page shows results that update as the controls change. */
  still?: boolean;
  params: ParamSpec[];
  presets?: Preset[];
  model: ModelCard;
  investigations: Investigation[];
  load: () => Promise<{ default: ComponentType<ViewProps> }>;
}
