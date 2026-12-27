// Icons of the mockups: 24×24 outlines
const PATHS = {
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.6a3.5 3.5 0 0 1 0 6M18 14.6c2.1.8 3.5 2.7 3.5 5.4',
  message: 'M4 5h16v11H10l-5 4v-4H4z',
  stats: 'M5 20V11M12 20V4M19 20v-6',
  settings: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 4.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4zM8 14.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4z',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h.5M4 12h.5M4 18h.5',
  logout: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  check: 'M5 12.5l4.5 4.5L19 7',
  warning: 'M12 4L2.5 20h19zM12 10v4M12 17v.5',
  edit: 'M4 20h4L19 9l-4-4L4 16z',
  key: 'M8 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h9M18 12v3',
  phone: 'M6 3h4l1.5 5-2.5 1.8a12 12 0 0 0 5.2 5.2L16 12.5l5 1.5v4c0 1.5-1 2.5-2.5 2.5C10.5 20.5 3.5 13.500 3.500 5.500 3.500 4 4.500 3 6 3z',
  paw: 'M12 12c-3 0-5.5 3-5.5 5.5 0 1.7 1.3 2.5 2.7 2.5 1.1 0 1.8-.5 2.8-.5s1.700.5 2.8.5c1.4 0 2.7-.8 2.7-2.5C17.5 15 15 12 12 12zM5 9.5v1.5M9 5v2M15 5v2M19 9.500v1.500',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.500-6.500 8-6.500s8 2.500 8 6.500',
  unlink: 'M9 7H7a5 5 0 0 0 0 10h2M15 7h2a5 5 0 0 1 3.500 8.500M9 12h3M4 4l16 16',
} as const;

export type IconName = keyof typeof PATHS;

export default function Icon({ name, size = 18, label }: { name: IconName; size?: number; label?: string }) {
  return (
    <svg
      width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
      style={{ flex: 'none' }} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
