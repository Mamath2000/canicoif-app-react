// Automatic reminders. The queue is the database: every minute, during the half hour that follows the set time, the
// reminders not sent yet are sent. A restart in the middle resumes where it stopped, and never sends twice.
const GlobalSettings = require('../models/GlobalSettings');
const SchedulerState = require('../models/SchedulerState');
const Reminder = require('../models/Reminder');
const { addDays, atTime, dayOf } = require('../utils/time');
const { phoneKind } = require('../utils/phone');
const { clientsOfDay, modeOf, refreshStatuses, sendDayOf, sendReminder } = require('./reminders');

const TICK_MS = 60_000;
const WINDOW_MS = 30 * 60_000;
// The scheduler writes the time in the database at each tick. When that time is older than this, the server was stopped,
// or an older copy of the database was restored: the reminders already sent today may be missing from it.
const MAX_GAP_MS = 10 * 60_000;

async function tick(now = new Date()) {
  const settings = await GlobalSettings.read();
  const today = dayOf(now);
  const sendTime = atTime(today, settings.smsTime);
  const auto = settings.smsEnabled && settings.smsAuto;

  const before = await SchedulerState.findOneAndUpdate({ _id: 'sms' }, { $set: { heartbeat: now } }, { upsert: true, returnDocument: 'before' }).lean();
  const interrupted = !before?.heartbeat || now - before.heartbeat > MAX_GAP_MS;
  let skipped = before?.skippedDay === today;
  // After the set time, nobody knows what was sent: nothing leaves by itself today, the page "Rappels" shows what remains
  if (interrupted && now >= sendTime && !skipped) {
    skipped = true;
    await SchedulerState.updateOne({ _id: 'sms' }, { $set: { skippedDay: today } });
    if (auto) console.log(`Rappels automatiques du ${today} non envoyés : arrêt du serveur ou base restaurée`);
  }

  if (auto && !skipped && now >= sendTime && now - sendTime < WINDOW_MS) await sendBatch(settings, today, sendTime, now);
  if (now.getUTCMinutes() % 5 === 0) await refreshStatuses(now);
}

async function sendBatch(settings, today, sendTime, now) {
  // Tomorrow, and the following Monday on a Friday
  const days = [1, 2, 3].map((count) => addDays(today, count)).filter((day) => sendDayOf(day, settings) === today);
  for (const day of days) {
    const done = new Set((await Reminder.find({ day }).select('clientId').lean()).map((r) => String(r.clientId)));
    for (const { client, appointments } of await clientsOfDay(day)) {
      // An appointment made after the set time is not announced: the client has just been told
      const madeBefore = appointments.some((a) => !a.createdAt || a.createdAt < sendTime);
      if (done.has(String(client._id)) || modeOf(client) !== 'auto' || phoneKind(client.mobile) !== 'mobile' || !madeBefore) continue;
      const result = await sendReminder({ clientId: client._id, day, origin: 'auto', now });
      if (result.capReached) return;
    }
  }
}

// Starts the loop. A tick that lasts longer than a minute is not doubled.
function startScheduler() {
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      await tick();
    } catch (error) {
      console.error('Rappels SMS :', error.message);
    } finally {
      running = false;
    }
  };
  run();
  return setInterval(run, TICK_MS);
}

module.exports = { startScheduler, tick };
