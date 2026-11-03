const s = { width: 16, height: 16, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

export const I = {
  play: () => <svg {...s}><path d="M5 3.5v9l7-4.5z" fill="currentColor" stroke="none" /></svg>,
  pause: () => <svg {...s}><path d="M5.5 3.5v9M10.5 3.5v9" strokeWidth={2} /></svg>,
  step: () => <svg {...s}><path d="M4 3.5v9l6-4.5z" fill="currentColor" stroke="none" /><path d="M12 3.5v9" strokeWidth={1.8} /></svg>,
  reset: () => <svg {...s}><path d="M3.5 8a4.5 4.5 0 1 0 1.4-3.3" /><path d="M3.2 2.6v2.6h2.6" /></svg>,
  undo: () => <svg {...s}><path d="M5.5 4 2.5 7l3 3" /><path d="M2.8 7H10a3.5 3.5 0 0 1 0 7H7" /></svg>,
  redo: () => <svg {...s}><path d="M10.5 4l3 3-3 3" /><path d="M13.2 7H6a3.5 3.5 0 0 0 0 7h3" /></svg>,
  link: () => <svg {...s}><path d="M6.5 9.5l3-3" /><path d="M7 4.6l1.2-1.2a2.8 2.8 0 0 1 4 4L11 8.6M9 11.4l-1.2 1.2a2.8 2.8 0 0 1-4-4L5 7.4" /></svg>,
  save: () => <svg {...s}><path d="M4 2.5h8v11L8 10.8 4 13.5z" /></svg>,
  export: () => <svg {...s}><path d="M8 2.5v7.5M5 7l3 3 3-3" /><path d="M3 11.5v2h10v-2" /></svg>,
  focus: () => <svg {...s}><path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10" /></svg>,
  book: () => <svg {...s}><path d="M8 4.2C6.6 3.2 4.6 3 2.5 3.2v9.6c2.1-.2 4.1 0 5.5 1 1.4-1 3.4-1.2 5.5-1V3.2C11.4 3 9.4 3.2 8 4.2z" /><path d="M8 4.2v9.6" /></svg>,
  close: () => <svg {...s}><path d="M4 4l8 8M12 4l-8 8" /></svg>,
  search: () => <svg {...s}><circle cx="7" cy="7" r="4.2" /><path d="M10.2 10.2l3.3 3.3" /></svg>,
  plus: () => <svg {...s}><path d="M8 3v10M3 8h10" /></svg>,
  minus: () => <svg {...s}><path d="M3 8h10" /></svg>,
  trash: () => <svg {...s}><path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 9h5.8l.6-9" /></svg>,
  bench: () => <svg {...s}><path d="M2.5 12.5h11M4 12.5V9M12 12.5V9M3 9h10" /><path d="M6.2 6.6 8 2.5l1.8 4.1" /></svg>,
};
