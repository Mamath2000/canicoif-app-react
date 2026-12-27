// French phone numbers. Mobiles are stored in E.164 form (+33639980124), the one SMS providers expect.
const { compactPhone } = require('./text');

// "06 39.98 01 24", "0033639980124", "+33 (0)6 39 98 01 24" -> "+33639980124" ; anything else: without separators
function toE164(value) {
  if (typeof value !== 'string') return value;
  const compact = compactPhone(value);
  const french = /^(?:0|(?:\+33|0033)0?)([1-9]\d{8})$/.exec(compact);
  if (french) return `+33${french[1]}`;
  return /^00[1-9]\d{6,13}$/.test(compact) ? `+${compact.slice(2)}` : compact;
}

const toNational = (value) => (typeof value === 'string' ? value.replace(/^\+33(?=[1-9]\d{8}$)/, '0') : value);

// What the number of a client allows: 'mobile', 'missing', 'landline', 'foreign' or 'invalid'
function phoneKind(value) {
  const number = toE164(value || '');
  if (!number) return 'missing';
  if (/^\+33[67]\d{8}$/.test(number)) return 'mobile';
  if (/^\+33\d{9}$/.test(number)) return 'landline';
  return /^\+[1-9]\d{6,14}$/.test(number) ? 'foreign' : 'invalid';
}

module.exports = { toE164, toNational, phoneKind };
