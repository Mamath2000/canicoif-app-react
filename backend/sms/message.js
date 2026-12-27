// Text of a reminder, from the template of the settings
const { dayOf, addDays, parisParts, parisDate, weekday } = require('../utils/time');
const { toGsm7, measure } = require('./gsm7');

const VARIABLES = ['animal', 'jour', 'date', 'heure', 'telephone', 'salon'];
const DEFAULT_TEMPLATE = '{salon} : rappel de votre RDV pour {animal} {jour} {date} à {heure}. Pour annuler : {telephone}';
const MAX_PARTS = 3;
const DAY_NAMES = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

// "demain mercredi", "aujourd'hui mardi", "lundi"
function dayText(day, today) {
  const prefix = { [today]: "aujourd'hui ", [addDays(today, 1)]: 'demain ' }[day] || '';
  return prefix + DAY_NAMES[weekday(day) - 1];
}

const hourText = (instant) => {
  const { hour, minute } = parisParts(instant);
  return `${hour}h${minute ? String(minute).padStart(2, '0') : ''}`;
};

// "Rex", "Rex et Mina", "Rex, Mina et Oslo"
const namesText = (names) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} et ${names.at(-1)}` : names[0]);

function buildMessage(settings, { animals, start }, now = new Date()) {
  const day = dayOf(start);
  const values = {
    animal: namesText(animals), jour: dayText(day, dayOf(now)), date: `${day.slice(8)}/${day.slice(5, 7)}`, heure: hourText(start),
    telephone: settings.salonPhone, salon: settings.salonName,
  };
  const text = toGsm7(settings.smsTemplate.replace(/\{(\w+)\}/g, (whole, name) => values[name] ?? whole));
  return { text, ...measure(text) };
}

// Example for the settings page and the reminders page
const exampleMessage = (settings, now = new Date()) => {
  const { year, month, day } = parisParts(now);
  return buildMessage(settings, { animals: ['Lola'], start: parisDate(year, month, day + 1, 10, 45) }, now);
};

// Error text for a template, or null
function templateError(template) {
  if (typeof template !== 'string' || !template.trim()) return 'message vide';
  if (template.length > 400) return 'message trop long';
  const unknown = [...template.matchAll(/\{([^}]*)\}/g)].map(([, name]) => name).filter((name) => !VARIABLES.includes(name));
  if (unknown.length) return `champ inconnu dans le message : {${unknown[0]}}`;
  const { parts } = exampleMessage({ smsTemplate: template, salonName: 'Canicoif', salonPhone: '05 00 00 00 00' });
  return parts > MAX_PARTS ? `message trop long : ${MAX_PARTS} SMS au plus` : null;
}

module.exports = { DEFAULT_TEMPLATE, MAX_PARTS, buildMessage, exampleMessage, templateError };
