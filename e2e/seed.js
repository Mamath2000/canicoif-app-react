// Fictitious data. The phone numbers belong to the ranges reserved for fiction by ARCEP (06 39 98, 05 36 49).
const path = require('node:path');

const PASSWORD = 'mot-de-passe-de-test';

async function seed(backend) {
  const model = (name) => require(path.join(backend, 'models', name));
  const { hashPassword } = require(path.join(backend, 'utils/password'));
  const { parisParts, parisDate } = require(path.join(backend, 'utils/time'));
  const [User, Client, Animal, Appointment] = ['User', 'Client', 'Animal', 'Appointment'].map(model);
  await model('GlobalSettings').create({ smsEnabled: true, salonPhone: '05 36 49 00 00' }); // announced in the reminders

  const passwordHash = await hashPassword(PASSWORD);
  await User.create([{ username: 'admin', passwordHash, role: 'admin' }, ...['marie', 'julie-pc', 'julie-phone', 'paul-pc', 'paul-phone', 'lea'].map((username) => ({ username, passwordHash }))]);

  const [dupont, leroy] = await Client.create([
    { nom: 'Dupont', prenom: 'Serge', mobile: '0639980124', tel: '0536491022', commentaire: 'Préfère le matin',
      adresse: { rue: '1 rue de la Paix', codePostal: '86190', ville: 'Vouillé' } },
    { nom: 'Leroy', prenom: 'Anne', mobile: '0639981102' },
  ]);
  const [rex, mina] = await Animal.create([
    { nom: 'Rex', espece: 'chien', race: 'Labrador', taille: 'Moyen', couleur: 'chocolat', comportement: 'Peureux',
      activiteDefault: 'Bain et tonte', tarif: 48, clientId: dupont._id },
    { nom: 'Mina', espece: 'chien', race: 'Caniche', taille: 'Nain', comportement: 'RAS', activiteDefault: 'Tonte', tarif: 40, clientId: leroy._id },
  ]);

  // Working week in progress (on weekends: the one that has just ended, as shown by the agenda)
  const { year, month, day } = parisParts(new Date());
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay() || 7;
  const slot = (offset, hour, minute, duration) => {
    const start = parisDate(year, month, day - weekday + 1 + offset, hour, minute);
    return { start, end: new Date(start.getTime() + duration * 60000) };
  };
  await Appointment.create([
    { animalId: rex._id, title: 'Rex (Dupont) - Labrador', comment: 'Bain et tonte', tarif: 48, ...slot(1, 14, 30, 105) },
    { animalId: mina._id, title: 'Mina (Leroy) - Caniche', comment: 'Tonte', tarif: 40, ...slot(0, 8, 30, 90) },
    { title: 'Pause', ...slot(1, 12, 0, 60) },
  ]);

  // Older entries, for a log of several pages
  await model('AuditLog').insertMany(Array.from({ length: 401 }, (_, i) => ({ at: new Date(Date.now() - (i + 24) * 3600_000), action: 'login.password', username: 'marie' })));
}

module.exports = { seed, PASSWORD };
