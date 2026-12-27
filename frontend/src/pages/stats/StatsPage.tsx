import type { ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import { useFetch } from '../../api/useFetch';
import { colors } from '../../app/theme';
import { capitalize, parisDay, shortDate } from '../../lib/time';
import Card from '../../ui/Card';
import Page from '../../ui/Page';
import Segmented from '../../ui/Segmented';
import Tag from '../../ui/Tag';
import ActivityChart from './ActivityChart';
import AgendaUse from './AgendaUse';
import LapsedClients from './LapsedClients';
import { centsText, changeOf, changeText, countText, eurosText, shareOf, toCsv, type Lapsed, type Report } from './figures';
import { isUnit, periodName, periodsSince, periodStart, UNITS, yearBefore, type Unit } from './periods';

// Statistics of a period, compared with the year before. ?periode=year|quarter|month&debut=YYYY-MM
export default function StatsPage() {
  const [params, setParams] = useSearchParams();
  const unitParam = params.get('periode');
  const unit = isUnit(unitParam) ? unitParam : 'year';
  const start = params.get('debut') || periodStart(unit);
  const { data, error, loading } = useFetch<Report>(`/api/stats?${new URLSearchParams({ period: unit, start })}`, { keep: true, failure: "Les statistiques n'ont pas été chargées." });
  const { data: lapsed, error: lapsedError } = useFetch<Lapsed[]>('/api/stats/lapsed', { failure: "Les clients à relancer n'ont pas été chargés." });

  const show = (nextUnit: Unit, nextStart: string) => setParams({ periode: nextUnit, debut: nextStart }, { replace: true });
  const names = { current: periodName(unit, start), previous: periodName(unit, yearBefore(start)) };
  const periods = periodsSince(unit, data?.firstAppointment ? parisDay(data.firstAppointment) : parisDay());
  if (!periods.includes(start)) periods.push(start);

  const download = () => {
    const url = URL.createObjectURL(new Blob([toCsv(data!, lapsed!, names)], { type: 'text/csv;charset=utf-8' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: `statistiques-${unit === 'year' ? start.slice(0, 4) : start}.csv` });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <Page
      title="Statistiques"
      actions={(
        <>
          <Segmented label="Période" value={unit} options={UNITS} onChange={(value) => show(value, periodStart(value))} />
          <Box
            component="select" aria-label="Période affichée" value={start} onChange={(e) => show(unit, e.target.value)}
            sx={{ height: 44, border: `1px solid ${colors.field}`, borderRadius: '8px', px: '10px', bgcolor: '#fff', color: colors.text, font: 'inherit', fontWeight: 600, maxWidth: '100%' }}
          >
            {periods.map((p) => <option key={p} value={p}>{capitalize(periodName(unit, p))} comparé à {periodName(unit, yearBefore(p))}</option>)}
          </Box>
          <Button onClick={download} disabled={!data || !lapsed || loading}>Exporter en CSV</Button>
        </>
      )}
    >
      {(error || lapsedError) && <Alert severity="error" sx={{ mb: 2 }}>{error || lapsedError}</Alert>}
      {data && (
        // The previous figures stay, dimmed, while the others load
        <Box aria-busy={loading} sx={{ display: 'flex', flexWrap: 'wrap', gap: { xs: '14px', md: '20px' }, alignItems: 'flex-start', opacity: loading ? 0.55 : 1 }}>
          <KeyFigures report={data} previousName={names.previous} />
          <ActivityChart key={unit} activity={data.activity} names={names} inProgress={Boolean(data.until)} />
          <Breakdown rows={data.breakdown} />
          <AgendaUse rows={data.agendaUse} period={names.current} />
          {lapsed && <LapsedClients rows={lapsed} />}
        </Box>
      )}
    </Page>
  );
}

function KeyFigures({ report: { current, previous, until }, previousName }: { report: Report; previousName: string }) {
  const missing = shareOf(current.withoutPrice, current.count);
  return (
    <Box sx={{ flex: '1 1 100%', minWidth: 0 }}>
      <Card sx={{ p: '0 !important', overflow: 'hidden', display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, minmax(0, 1fr))' }, gap: '1px', bgcolor: `${colors.line} !important` }}>
        <Figure title="Rendez-vous" change={changeOf(current.count, previous.count)} previousName={previousName}>{countText(current.count)}</Figure>
        <Figure title="Chiffre d'affaires" change={changeOf(current.revenue, previous.revenue)} previousName={previousName}>{eurosText(current.revenue)}</Figure>
        <Figure title="Panier moyen" change={changeOf(current.average, previous.average)} previousName={previousName}>{centsText(current.average)}</Figure>
        <Figure title="Nouveaux clients" change={changeOf(current.newClients, previous.newClients)} previousName={previousName}>{countText(current.newClients)}</Figure>
      </Card>
      <Box component="p" sx={{ m: '8px 0 0', color: colors.muted, fontSize: 13 }}>
        {until && `Chiffres arrêtés au ${shortDate(until)}, comparés à la même date un an plus tôt. `}
        Chiffre d'affaires : somme des tarifs saisis, ce n'est pas de la comptabilité.
        {current.withoutPrice > 0 && ` ${countText(current.withoutPrice)} rendez-vous sans tarif (${missing} %), non comptés dans le panier moyen.`}
      </Box>
    </Box>
  );
}

function Figure({ title, change, previousName, children }: { title: string; change: number | null; previousName: string; children: ReactNode }) {
  return (
    <Box role="group" aria-label={title} sx={{ bgcolor: '#fff', display: 'flex', flexDirection: 'column', gap: '6px', p: { xs: '14px', md: '18px 20px' }, minWidth: 0 }}>
      <Box component="span" sx={{ color: colors.muted, fontWeight: 600 }}>{title}</Box>
      <Box component="span" sx={{ typography: 'h1', fontSize: { xs: 24, md: 34 }, lineHeight: 1.1, whiteSpace: 'nowrap' }}>{children}</Box>
      <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', gap: '4px 8px', alignItems: 'center', color: colors.muted, fontSize: 13 }}>
        {change === null ? `Pas de comparaison avec ${previousName}` : <><Tag tone={change < 0 ? 'warning' : change > 0 ? 'success' : 'neutral'}>{changeText(change)}</Tag>sur {previousName}</>}
      </Box>
    </Box>
  );
}

function Breakdown({ rows }: { rows: Report['breakdown'] }) {
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  return (
    <Card title="Rendez-vous par taille et espèce" sx={{ flex: '1 1 280px' }}>
      {!total && <Box sx={{ color: colors.muted }}>Aucun rendez-vous.</Box>}
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {rows.map(({ label, count }) => (
          <Box component="li" key={label} title={`${countText(count)} rendez-vous`} sx={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}><span>{label}</span><strong>{shareOf(count, total)} %</strong></Box>
            <Box sx={{ width: `${(count / rows[0].count) * 100}%`, minWidth: '2px', height: 10, bgcolor: colors.primary, borderRadius: '0 4px 4px 0' }} />
          </Box>
        ))}
      </Box>
    </Card>
  );
}
