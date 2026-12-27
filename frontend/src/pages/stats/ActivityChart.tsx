import { useState } from 'react';
import Box from '@mui/material/Box';
import { colors } from '../../app/theme';
import { capitalize } from '../../lib/time';
import Card from '../../ui/Card';
import Segmented from '../../ui/Segmented';
import { bucketName, countText, eurosText, type Bucket, type Grouping, type Report } from './figures';

type Measure = 'count' | 'revenue';
const PREVIOUS = '#8F8F80';
const TITLES: Record<Grouping, string> = { months: 'Activité par mois', weeks: 'Activité par semaine', days: 'Activité du mois' };
const valueText = (value: number, measure: Measure) => (measure === 'count' ? `${countText(value)} rendez-vous` : eurosText(value));

type Props = { activity: Report['activity']; names: { current: string; previous: string }; inProgress: boolean };

// Two columns per month, week or group of days: the year before, then this one
export default function ActivityChart({ activity, names, inProgress }: Props) {
  const [measure, setMeasure] = useState<Measure>('count');
  const [weekly, setWeekly] = useState(false);
  const [picked, setPicked] = useState<number>();
  const grouping: Grouping = activity.days ? 'days' : weekly && activity.weeks ? 'weeks' : 'months';
  const buckets = activity[grouping] || [];
  const top = Math.max(1, ...buckets.flatMap((b) => [b.current[measure], b.previous[measure]]));
  const describe = (b: Bucket) => `${bucketName(b, grouping)} : ${valueText(b.current[measure], measure)} en ${names.current}, ${measure === 'count' ? countText(b.previous.count) : eurosText(b.previous.revenue)} en ${names.previous}`;
  // At first, the best one
  const shown = buckets.find((b) => b.key === picked) || buckets.reduce((best, b) => (b.current[measure] > best.current[measure] ? b : best), buckets[0]);
  const dense = grouping === 'weeks';

  return (
    <Card
      title={TITLES[grouping]} sx={{ flex: '999 1 540px' }}
      action={(
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {activity.weeks && <Segmented label="Regroupement" value={weekly ? 'weeks' : 'months'} options={[['months', 'Par mois'], ['weeks', 'Par semaine']]} onChange={(value) => { setWeekly(value === 'weeks'); setPicked(undefined); }} />}
          <Segmented label="Mesure" value={measure} options={[['count', 'Rendez-vous'], ['revenue', "Chiffre d'affaires"]]} onChange={setMeasure} />
        </Box>
      )}
    >
      <Box component="p" aria-live="polite" sx={{ m: 0, color: colors.muted }}>{shown && describe(shown)}</Box>
      <Box data-chart sx={{ overflowX: 'auto', pt: '18px' }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: `repeat(${buckets.length}, minmax(0, 1fr))`, minWidth: dense ? 700 : undefined }}>
          {buckets.map((bucket, i) => (
            <Box
              component="button" type="button" key={bucket.key} aria-label={describe(bucket)}
              onMouseEnter={() => setPicked(bucket.key)} onFocus={() => setPicked(bucket.key)} onClick={() => setPicked(bucket.key)}
              sx={{ border: 0, p: 0, minWidth: 0, cursor: 'pointer', bgcolor: bucket === shown ? '#EFEFE9' : 'transparent', borderRadius: dense ? '4px' : '8px', font: 'inherit', fontSize: 12, fontWeight: 600, color: colors.text }}
            >
              <Box component="span" sx={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: dense ? '1px' : '2px', height: 210, borderBottom: '1px solid #B5B5A8' }}>
                {([['previous', PREVIOUS], ['current', colors.primary]] as const).map(([year, color]) => (
                  <Box component="span" key={year} sx={{ width: dense ? '40%' : '32%', maxWidth: 20, height: `${(bucket[year][measure] / top) * 100}%`, bgcolor: color, borderRadius: dense ? '2px 2px 0 0' : '4px 4px 0 0' }} />
                ))}
              </Box>
              {/* One week in four has room for its name */}
              <Box component="span" sx={{ display: 'block', py: '8px', whiteSpace: 'nowrap', height: 33, fontSize: { xs: grouping === 'months' && buckets.length > 6 ? 10 : 12, md: 12 } }}>{(!dense || i % 4 === 0) && bucketName(bucket, grouping)}</Box>
            </Box>
          ))}
        </Box>
      </Box>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '4px 18px', color: colors.muted, fontSize: 13, pt: '8px' }}>
        <Legend color={PREVIOUS}>{capitalize(names.previous)}</Legend>
        <Legend color={colors.primary}>{capitalize(names.current)}</Legend>
        {inProgress && <span>Rendez-vous déjà pris compris.</span>}
      </Box>
    </Card>
  );
}

function Legend({ color, children }: { color: string; children: string }) {
  return <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: '6px' }}><Box component="span" sx={{ width: 12, height: 12, borderRadius: '3px', bgcolor: color }} />{children}</Box>;
}
