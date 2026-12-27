require('dotenv').config();
const mongoose = require('mongoose');
const app = require('./app');
const { checkConfiguration } = require('./utils/startup');
const { startScheduler } = require('./sms/scheduler');

const PORT = process.env.PORT || 8000;

async function start() {
  await mongoose.connect(process.env.MONGO_URI);
  await checkConfiguration();
  app.listen(PORT, () => console.log(`🚀 Serveur prêt sur http://localhost:${PORT}`));
  startScheduler();
}

start().catch((err) => {
  console.error(`Démarrage impossible : ${err.message}`);
  process.exit(1);
});
