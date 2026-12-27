// Numbers may be typed with spaces, dots, dashes, slashes or parentheses; the server stores them without
export const isValidPhone = (value) => value === '' || /^\+?\d{6,15}$/.test(value.replace(/[\s.\-()/]/g, ''));
