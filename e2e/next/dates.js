// Days of the seeded week, as YYYY-MM-DD (offset: 0 = Monday). At the week-end: the week that has just ended.
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());
function weekDay(offset) {
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - (date.getUTCDay() || 7) + 1 + offset);
  return date.toISOString().slice(0, 10);
}
module.exports = { weekDay };
