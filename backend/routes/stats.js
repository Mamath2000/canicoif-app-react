// Statistiques des rendez-vous sur 2 ans (année courante + précédente), comptées par MongoDB à l'heure de Paris
const express = require('express');
const Appointment = require('../models/Appointment');
const { TIMEZONE, parisParts, parisDate, isoWeek, isoWeeksInYear, isoYearStart } = require('../utils/time');
const router = express.Router();

// Nombre de RDV entre deux instants, par année et période (opérateurs de date MongoDB) : Map "année-période" -> nombre
async function countPerPeriod(start, end, yearOperator, periodOperator) {
  const date = { date: '$start', timezone: TIMEZONE };
  const rows = await Appointment.aggregate([
    { $match: { start: { $gte: start, $lt: end } } },
    { $group: { _id: { year: { [yearOperator]: date }, period: { [periodOperator]: date } }, count: { $sum: 1 } } },
  ]);
  return new Map(rows.map(({ _id, count }) => [`${_id.year}-${_id.period}`, count]));
}

function chartData(prefix, periods, nowYear, counts) {
  const series = (year) => Array.from({ length: periods }, (_, i) => counts.get(`${year}-${i + 1}`) || 0);
  return {
    labels: Array.from({ length: periods }, (_, i) => `${prefix}${i + 1}`),
    datasets: [
      { label: `Année ${nowYear}`, data: series(nowYear), backgroundColor: '#1976d2' },
      { label: `Année ${nowYear - 1}`, data: series(nowYear - 1), backgroundColor: '#90caf9' },
    ],
  };
}

async function weekStats(now) {
  const { year, month, day } = parisParts(now);
  // ISO year, not calendar year: 1 January 2027 belongs to week 53 of 2026
  const { isoYear } = isoWeek(year, month, day);
  const counts = await countPerPeriod(isoYearStart(isoYear - 1), isoYearStart(isoYear + 1), '$isoWeekYear', '$isoWeek');
  const weeks = Math.max(isoWeeksInYear(isoYear), isoWeeksInYear(isoYear - 1));
  return chartData('S', weeks, isoYear, counts);
}

async function monthStats(now) {
  const { year } = parisParts(now);
  const counts = await countPerPeriod(parisDate(year - 1, 1, 1), parisDate(year + 1, 1, 1), '$year', '$month');
  return chartData('M', 12, year, counts);
}

// RDV par semaine ISO (S1 à S52 ou S53)
router.get('/rdv-per-week', async (req, res) => {
  try {
    res.json(await weekStats(new Date()));
  } catch {
    res.status(500).json({ error: 'Erreur statistiques' });
  }
});

// RDV par mois (M1 à M12)
router.get('/rdv-per-month', async (req, res) => {
  try {
    res.json(await monthStats(new Date()));
  } catch {
    res.status(500).json({ error: 'Erreur statistiques' });
  }
});

router.weekStats = weekStats;
router.monthStats = monthStats;

module.exports = router;
