const crypto = require('crypto');
const RateLimit = require('../models/RateLimit');

// Keys hold account names and IP addresses: only a digest is stored
const digest = (key) => crypto.createHash('sha256').update(key).digest('hex');

// Counts one attempt in a fixed window. A blocked attempt does not extend the window.
async function hit(key, { max, windowMs }) {
  const now = new Date();
  const alive = { $gt: [{ $ifNull: ['$expiresAt', new Date(0)] }, now] };
  const update = [{
    $set: {
      count: { $cond: [alive, { $add: ['$count', 1] }, 1] },
      expiresAt: { $cond: [alive, '$expiresAt', new Date(now.getTime() + windowMs)] },
    },
  }];
  const options = { upsert: true, returnDocument: 'after', updatePipeline: true };
  let doc;
  try {
    doc = await RateLimit.findOneAndUpdate({ _id: digest(key) }, update, options).lean();
  } catch (err) {
    if (err.code !== 11000) throw err; // two first attempts at the same time: the document now exists
    doc = await RateLimit.findOneAndUpdate({ _id: digest(key) }, update, options).lean();
  }
  return { allowed: doc.count <= max, retryAfter: Math.max(1, Math.ceil((doc.expiresAt - now) / 1000)) };
}

// Counts the attempt on each limit, in order, and stops at the first one that is reached
async function hitAll(limits) {
  for (const { key, ...limit } of limits) {
    const result = await hit(key, limit);
    if (!result.allowed) return result;
  }
  return { allowed: true };
}

// A successful attempt is not a failure: give it back
const release = (key) => RateLimit.updateOne({ _id: digest(key), count: { $gt: 0 } }, { $inc: { count: -1 } });
const clear = (key) => RateLimit.deleteOne({ _id: digest(key) });

module.exports = { hit, hitAll, release, clear };
