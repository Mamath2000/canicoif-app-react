// Search text typed by a user, as a literal, case-insensitive RegExp
const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const searchRegex = (text) => new RegExp(escapeRegex(text), 'i');

// Phone numbers are stored without separators ("06 12.34-56 78" -> "0612345678"), as the search expects
const compactPhone = (value) => (typeof value === 'string' ? value.replace(/[\s.\-()/]/g, '') : value);

// Phone search: separators are ignored only when the text looks like a number
const phoneSearchText = (text) => (/^[\d\s.+\-()/]+$/.test(String(text)) ? compactPhone(String(text)) : String(text));

// Same letter with or without accent: "leger" finds "Léger"
const LETTERS = ['aàâäáã', 'cç', 'eéèêë', 'iîïí', 'nñ', 'oôöóõ', 'uùûüú', 'yÿ'];
const looseRegex = (text) => new RegExp(escapeRegex(text).replace(/\p{L}/gu, (letter) => {
  const group = LETTERS.find((letters) => letters.includes(letter.toLowerCase()));
  return group ? `[${group}]` : letter;
}), 'i');

// Same, at the start of the value only: used to list those results first
const startRegex = (text) => new RegExp(`^${looseRegex(text).source}`, 'i');

// Start or part of a phone number, however it was typed or stored: 06…, +336…, 00336…. null if it is not a number.
function phoneRegex(text) {
  if (!/^[\d\s.+\-()/]+$/.test(text)) return null;
  const digits = compactPhone(text);
  const national = digits.replace(/^(\+33|0033)0?/, '0');
  if (national.replace(/\D/g, '').length < 2) return null;
  return national.startsWith('0') ? new RegExp(`(^0|^\\+33)${escapeRegex(national.slice(1))}`) : new RegExp(escapeRegex(national));
}

module.exports = { looseRegex, startRegex, phoneRegex, escapeRegex, searchRegex, compactPhone, phoneSearchText };
