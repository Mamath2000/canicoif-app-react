import Box from '@mui/material/Box';
import { colors } from '../../app/theme';
import Card from '../../ui/Card';
import { DAYS, HOURS } from './figures';

// From light to dark: [from this share, background, text]
const SHADES = [[88, '#8A0C68', '#fff'], [75, '#B93A95', '#fff'], [50, '#E39BCD', colors.text], [25, '#F3CFE8', colors.text], [0, '#FBF1F8', colors.text]] as const;

// Share of each hour that is taken, by day of the week
export default function AgendaUse({ rows, period }: { rows: (number | null)[][]; period: string }) {
  return (
    <Card title="Remplissage du planning" sx={{ flex: '1 1 500px', width: { xs: '100%', md: 'auto' } }}>
      <Box component="p" sx={{ m: '-10px 0 0', color: colors.muted }}>Part du créneau occupée, en %, moyenne {period}. Pauses et rendez-vous libres compris, jours sans rendez-vous exclus.</Box>
      <Box role="region" aria-label="Remplissage par jour et par heure" tabIndex={0} sx={{ overflowX: 'auto', pt: '14px' }}>
        <Box component="table" sx={{ width: '100%', minWidth: 500, tableLayout: 'fixed', borderCollapse: 'separate', borderSpacing: '2px', fontSize: 12, textAlign: 'center', '& th': { fontWeight: 600, color: colors.muted }, '& tbody th': { color: colors.text, textAlign: 'left' }, '& td': { height: 40, borderRadius: '4px', fontWeight: 600 } }}>
          <thead><tr><Box component="th" scope="col" sx={{ width: '9%', textAlign: 'left' }}>Jour</Box>{HOURS.map((hour) => <th key={hour} scope="col">{hour}</th>)}</tr></thead>
          <tbody>
            {rows.map((shares, i) => (
              <tr key={DAYS[i]}>
                <th scope="row">{DAYS[i]}</th>
                {shares.map((share, hour) => {
                  const [, background, color] = SHADES.find(([from]) => (share ?? 0) >= from)!;
                  return <td key={HOURS[hour]} style={share === null ? { background: colors.neutral, color: colors.muted } : { background, color }}>{share ?? '–'}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </Box>
      </Box>
    </Card>
  );
}
