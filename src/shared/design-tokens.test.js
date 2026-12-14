// RGAA 4.1.2 (critères 3.2 et 3.3) : texte ≥ 4,5:1, composant d'interface ≥ 3:1.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { colors } from '../../tailwind.config.js';

// Luminance relative et ratio de contraste, formules WCAG 2.1.
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const channel = parseInt(hex.slice(i, i + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const TEXT = [
  ['ink', colors.ink, colors.canvas], ['ink', colors.ink, colors.surface],
  ['muted', colors.muted, colors.canvas], ['muted', colors.muted, colors.surface],
  ['bouton principal', colors.surface, colors.primary.DEFAULT], ['bouton survolé', colors.surface, colors.primary.hover],
  ['lien', colors.primary.DEFAULT, colors.canvas], ['lien', colors.primary.DEFAULT, colors.surface],
  ['succès', colors.success.DEFAULT, colors.success.soft], ['avertissement', colors.warning.DEFAULT, colors.warning.soft],
  ['erreur', colors.danger.DEFAULT, colors.danger.soft], ['erreur', colors.danger.DEFAULT, colors.surface],
  ['notifications', colors.ink, colors.primary.soft],
];
const COMPONENTS = [
  ['bordure de champ', colors.line.DEFAULT, colors.surface], ['focus', colors.focus, colors.canvas],
  ['focus', colors.focus, colors.surface], ['bordure de champ en erreur', colors.danger.line, colors.surface],
];

test('text tokens reach 4.5:1 contrast', () => {
  for (const [name, fg, bg] of TEXT) assert.ok(contrast(fg, bg) >= 4.5, `${name} ${fg} sur ${bg} : ${contrast(fg, bg).toFixed(2)}`);
});

test('interface component tokens reach 3:1 contrast', () => {
  for (const [name, fg, bg] of COMPONENTS) assert.ok(contrast(fg, bg) >= 3, `${name} ${fg} sur ${bg} : ${contrast(fg, bg).toFixed(2)}`);
});

test('contrast formula matches a known value', () => {
  assert.equal(contrast('#000000', '#ffffff').toFixed(0), '21');
});
