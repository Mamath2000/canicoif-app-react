const mongoose = require('mongoose');

// Trace of the scheduler in the database, to notice that the database went back in time (sms/scheduler.js)
module.exports = mongoose.model('SchedulerState', new mongoose.Schema({
  _id: String,
  heartbeat: Date,
  skippedDay: String,
}, { versionKey: false }));
