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

// Query of the clients who have this number (text or RegExp), main or not
const withPhone = (number) => ({ $or: [{ mobile: number }, { tel: number }, { 'autresMobiles.numero': number }] });

const MAX_OTHER_MOBILES = 5;
const labelOf = (value) => (typeof value === 'string' && value.trim().slice(0, 30)) || undefined;

// Mobiles of a client as sent by the front end, ready to be stored. Lines without a number are dropped.
// If the main mobile was cleared, the first of the others takes its place.
function mobileFields(fields) {
  const out = { ...fields };
  if ('mobile' in out) out.mobile = toE164(out.mobile);
  if ('mobileLabel' in out) out.mobileLabel = labelOf(out.mobileLabel);
  if (!('autresMobiles' in out)) return out;
  if (!Array.isArray(out.autresMobiles)) throw new Error('Mobiles invalides');
  const others = out.autresMobiles
    .map((other) => ({ label: labelOf(other?.label), numero: typeof other?.numero === 'string' ? toE164(other.numero) : '' }))
    .filter(({ numero }) => numero);
  if (others.length && 'mobile' in out && !out.mobile) {
    const { label, numero } = others.shift();
    Object.assign(out, { mobile: numero, mobileLabel: label });
  }
  if (others.length > MAX_OTHER_MOBILES) throw new Error(`${MAX_OTHER_MOBILES + 1} mobiles au maximum`);
  out.autresMobiles = others.length ? others : undefined;
  return out;
}

module.exports = { toE164, toNational, phoneKind, withPhone, mobileFields };
