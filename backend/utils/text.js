// Search text typed by a user, as a literal, case-insensitive RegExp
const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const searchRegex = (text) => new RegExp(escapeRegex(text), 'i');

// Phone numbers are stored without separators ("06 12.34-56 78" -> "0612345678"), as the search expects
const compactPhone = (value) => (typeof value === 'string' ? value.replace(/[\s.\-()/]/g, '') : value);

// Phone search: separators are ignored only when the text looks like a number
const phoneSearchText = (text) => (/^[\d\s.+\-()/]+$/.test(String(text)) ? compactPhone(String(text)) : String(text));

module.exports = { escapeRegex, searchRegex, compactPhone, phoneSearchText };
