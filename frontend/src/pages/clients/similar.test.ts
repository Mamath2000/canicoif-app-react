import { expect, test } from 'vitest';
import { similarReason } from './similar';

test('raison affichée', () => {
  const jelly = { _id: '1', nom: 'Jelly', own: 'Gelly' };
  expect(similarReason({ samePhone: true, similar: [] })).toBe('même téléphone');
  expect(similarReason({ samePhone: false, similar: [jelly] })).toBe('Gelly / Jelly');
  expect(similarReason({ samePhone: true, similar: [{ ...jelly, own: 'Jelly' }] })).toBe('même téléphone, même animal : Jelly');
});
