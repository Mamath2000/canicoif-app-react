import { useState } from 'react';
import { BarElement, CategoryScale, Chart, Legend, LinearScale, Tooltip, type ChartData } from 'chart.js';
import { Bar } from 'react-chartjs-2';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import { useFetch } from '../../api/useFetch';
import { colors } from '../../app/theme';
import Card from '../../ui/Card';
import Page from '../../ui/Page';
import Segmented from '../../ui/Segmented';

Chart.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);
Chart.defaults.font.family = "'Figtree Variable', sans-serif";
const SERIES_COLORS = [colors.primary, '#C9C9BC'];

// Number of appointments, this year against last year
export default function StatsPage() {
  const [period, setPeriod] = useState<'week' | 'month'>('week');
  const { data, error } = useFetch<ChartData<'bar', number[], string>>(`/api/stats/rdv-per-${period}`, { failure: "Les statistiques n'ont pas été chargées." });
  return (
    <Page title="Statistiques" actions={<Segmented label="Période" value={period} options={[['week', 'Par semaine'], ['month', 'Par mois']]} onChange={setPeriod} />}>
      {error && <Alert severity="error">{error}</Alert>}
      {data && (
        <Card title={`Rendez-vous par ${period === 'week' ? 'semaine' : 'mois'}`}>
          <Box sx={{ position: 'relative', height: { xs: 320, md: 440 } }}>
            <Bar
              aria-label="Nombre de rendez-vous, cette année et l'année précédente"
              data={{ ...data, datasets: data.datasets.map((set, i) => ({ ...set, backgroundColor: SERIES_COLORS[i], borderRadius: 3 })) }}
              options={{ responsive: true, maintainAspectRatio: false, scales: { x: { grid: { display: false } }, y: { beginAtZero: true, ticks: { precision: 0 } } }, plugins: { legend: { position: 'bottom' } } }}
            />
          </Box>
        </Card>
      )}
    </Page>
  );
}
