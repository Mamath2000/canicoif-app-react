import { SPECIES } from '../lib/animals';

// Heads seen from the front, in the style of the other icons ; a paw for the other animals
const PATHS: Record<string, string> = {
  chien: 'M7 6c2.8-2 7.2-2 10 0M7 6C4.5 5 2.5 8 3 13l3.5-1.5M17 6c2.500-1 4.500 2 4 7l-3.500-1.500M6.500 11.500C6 17 8.500 20.500 12 20.500s6-3.500 5.500-9M9.500 11v.5M14.500 11v.5M10.500 15.500h3L12 17z',
  chat: 'M4.500 10L4 3.500l5 3c2-.7 4-.7 6 0l5-3-.5 6.500c1.500 5.500-2 10.500-7.500 10.500S3 15.500 4.500 10zM9 11.500v.5M15 11.500v.5M11 15h2l-1 1.200zM2 15l4-.5M22 15l-4-.5',
  nac: 'M9.500 11C7 8 6 2.500 8.500 2.500S11 7 11 10.500M14.500 11c2.500-3 3.500-8.500 1-8.500S13 7 13 10.500M12 10.500c-3.500 0-6 2.300-6 5.300S8.500 21 12 21s6-2.200 6-5.200-2.500-5.300-6-5.300zM9.500 15v.5M14.500 15v.5M11 18h2',
  autre: 'M12 12c-3 0-5.500 3-5.500 5.500 0 1.700 1.300 2.500 2.700 2.500 1.100 0 1.800-.5 2.800-.5s1.700.5 2.800.5c1.400 0 2.700-.8 2.700-2.500C17.500 15 15 12 12 12zM5 9.500V11M9 5v2M15 5v2M19 9.500V11',
};

export default function SpeciesIcon({ species, size = 18 }: { species: string; size?: number }) {
  const key = species in PATHS ? species : 'autre';
  const label = SPECIES.find(([value]) => value === key)?.[1];
  return (
    <svg
      width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
      style={{ flex: 'none', verticalAlign: 'middle' }} role="img" aria-label={label}
    >
      <title>{label}</title>
      <path d={PATHS[key]} />
    </svg>
  );
}
