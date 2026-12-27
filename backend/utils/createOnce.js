const mongoose = require('mongoose');

// Creates a document under the identifier chosen by the front end. When the answer of a first request was lost
// (network failure), the same creation is sent again: it updates that document instead of adding a second one.
// check: function returning an error text for the document, or null.
async function createOnce(Model, id, fields, check = () => null) {
  const _id = typeof id === 'string' && /^[0-9a-f]{24}$/.test(id) ? new mongoose.Types.ObjectId(id) : undefined;
  let document = new Model({ ...(_id && { _id }), ...fields });
  const invalid = check(document);
  if (invalid) throw new Error(invalid);
  try {
    await document.save();
    return { document, created: true };
  } catch (error) {
    if (!_id || error.code !== 11000) throw error;
    document = await Model.findById(_id);
    if (!document) throw error;
    document.set(fields);
    await document.save();
    return { document, created: false };
  }
}

module.exports = { createOnce };
