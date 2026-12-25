export const ICON = {
  home: 'M4.5 11.5L12 5l7.5 6.5M6.5 10v9h11v-9',
  runs: 'M9.5 6h10M9.5 12h10M9.5 18h10M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  charts: 'M5.5 19.5v-6M10 19.5v-11M14.5 19.5v-8M19 19.5v-14',
  strategies: 'M4.5 4.5h7l8 8-7 7-8-8zM8.5 8.5h.01',
  back: 'M14.5 6l-6 6 6 6',
  next: 'M9.5 6l6 6-6 6',
  person: 'M12 12.25a3.75 3.75 0 1 0 0-7.5 3.75 3.75 0 0 0 0 7.5M4.75 19.5c1-3.4 3.8-5 7.25-5s6.25 1.6 7.25 5',
};

export const Icon = ({ d }: { d: string }) => (
  <svg className="ak-icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} />
  </svg>
);
