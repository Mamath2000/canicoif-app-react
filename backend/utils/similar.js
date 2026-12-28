// Names that may be the same one, typed differently. Used to warn before a duplicate record is created.

// "L'Hassa-Apso " -> "lhassaapso". Notes in brackets are left out: "Rio (décédé)" -> "rio"
const plain = (name) => String(name || '').replace(/\([^)]*\)?/g, '').normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '');

// What is heard, roughly, in French: "Durault", "Duraud" and "Dureau" -> "duro"
const sound = (name) => plain(name)
  .replace(/ph/g, 'f')
  .replace(/eau|au/g, 'o')
  .replace(/ol(?=[tdsxz]+$)/, 'o')
  .replace(/ch/g, '#')
  .replace(/h/g, '')
  .replace(/g(?=[eiy])/g, 'j')
  .replace(/qu|q|c(?![eiy])/g, 'k')
  .replace(/c|z/g, 's')
  .replace(/y/g, 'i')
  .replace(/ai|ei/g, 'e')
  .replace(/(.)\1+/g, '$1')
  .replace(/(?<=..)(?:e?[tdsxp]+|e)$/, '');

// Number of letters to add, remove or replace to go from one text to the other
function distance(a, b) {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    previous = row;
  }
  return previous[b.length];
}

// What is compared of a name, computed once when many names are compared. letters: one bit for each letter or digit it holds.
function readName(name) {
  const text = plain(name);
  let letters = 0;
  for (const char of text) letters |= 1 << (parseInt(char, 36) % 31);
  return { text, heard: sound(name), letters };
}

function bitCount(bits) {
  let count = 0;
  for (let rest = bits; rest; rest &= rest - 1) count++;
  return count;
}

// Same name, same sound, or one letter apart (two in a long name). Short names must be the same: "Max" is not "Mia".
function similarRead(a, b) {
  if (!a.text || !b.text) return false;
  if (a.text === b.text || (a.heard.length >= 3 && a.heard === b.heard)) return true;
  const [short, long] = [Math.min(a.text.length, b.text.length), Math.max(a.text.length, b.text.length)];
  const allowed = long >= 8 ? 2 : 1;
  // One change of letter moves two bits at most: most pairs are left out without the full comparison
  if (short < 4 || long - short > allowed || bitCount(a.letters ^ b.letters) > 2 * allowed) return false;
  return distance(a.text, b.text) <= allowed;
}
const similarName = (first, second) => similarRead(readName(first), readName(second));

module.exports = { similarName, similarRead, readName };
