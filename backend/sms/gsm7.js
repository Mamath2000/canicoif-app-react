// An SMS holds 160 characters of the GSM-7 alphabet, but only 70 as soon as one character is outside of it.
// Those characters are replaced before sending.
const BASIC = new Set('@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà');
const EXTENDED = new Set('^{}\\[~]|€'); // two characters each
const REPLACEMENTS = { '’': "'", '‘': "'", '“': '"', '”': '"', '«': '"', '»': '"', '…': '...', '–': '-', '—': '-', œ: 'oe', Œ: 'OE', '\u00a0': ' ', '\u202f': ' ' };

const isGsm = (char) => BASIC.has(char) || EXTENDED.has(char);

function toGsm7(text) {
  return [...String(text).normalize('NFC')].map((char) => {
    if (isGsm(char)) return char;
    if (char in REPLACEMENTS) return REPLACEMENTS[char];
    return [...char.normalize('NFD')].filter(isGsm).join(''); // ê -> e ; an emoji is dropped
  }).join('').replace(/ {2,}/g, ' ').trim();
}

// Length of a GSM-7 text and number of SMS billed: a long text is cut in parts of 153 characters
function measure(text) {
  const length = [...text].reduce((total, char) => total + (EXTENDED.has(char) ? 2 : 1), 0);
  return { length, parts: length <= 160 ? 1 : Math.ceil(length / 153) };
}

module.exports = { toGsm7, measure };
