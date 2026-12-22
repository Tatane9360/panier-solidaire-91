// RGAA 4.1.2 (critères 3.2 et 3.3) : texte ≥ 4,5:1, composant d'interface ≥ 3:1.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { colors } from '../../tailwind.config.js';

// Une composante de couleur (« 16 », « 65 »…) convertie en lumière linéaire, formule WCAG 2.1.
function linear(hexPair) {
  const value = parseInt(hexPair, 16) / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

// Luminance relative d'une couleur « #rrggbb », formule WCAG 2.1.
function luminance(hex) {
  const red = linear(hex.slice(1, 3));
  const green = linear(hex.slice(3, 5));
  const blue = linear(hex.slice(5, 7));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(a, b) {
  const lighter = Math.max(luminance(a), luminance(b));
  const darker = Math.min(luminance(a), luminance(b));
  return (lighter + 0.05) / (darker + 0.05);
}

function assertContrast(pairs, minimum) {
  for (const [name, foreground, background] of pairs) {
    const ratio = contrast(foreground, background);
    assert.ok(ratio >= minimum, `${name} ${foreground} sur ${background} : ${ratio.toFixed(2)}`);
  }
}

const TEXT = [
  ['ink', colors.ink, colors.canvas],
  ['ink', colors.ink, colors.surface],
  ['muted', colors.muted, colors.canvas],
  ['muted', colors.muted, colors.surface],
  ['bouton principal', colors.surface, colors.primary.DEFAULT],
  ['bouton survolé', colors.surface, colors.primary.hover],
  ['lien', colors.primary.DEFAULT, colors.canvas],
  ['lien', colors.primary.DEFAULT, colors.surface],
  ['succès', colors.success.DEFAULT, colors.success.soft],
  ['avertissement', colors.warning.DEFAULT, colors.warning.soft],
  ['erreur', colors.danger.DEFAULT, colors.danger.soft],
  ['erreur', colors.danger.DEFAULT, colors.surface],
  ['notifications', colors.ink, colors.primary.soft],
  ['en-tête de page', colors.surface, colors.primary.hover],
  ['titre sur photo, pire cas : voile vert à 75 % sur un pixel blanc', colors.surface, '#4b7a5f'],
  ['mise en avant', colors.ink, colors.highlight.DEFAULT],
  ['mise en avant survolée', colors.ink, colors.highlight.hover],
  ['lot ambiant', colors.ink, colors.cold.ambient],
  ['lot frais', colors.ink, colors.cold.chilled],
  ['lot surgelé', colors.ink, colors.cold.frozen],
];
const COMPONENTS = [
  ['bordure de champ', colors.line.DEFAULT, colors.surface],
  ['focus', colors.focus, colors.canvas],
  ['focus', colors.focus, colors.surface],
  ['liseré de focus sur fond vert', colors.surface, colors.primary.hover],
  ['liseré de focus sur bouton', colors.surface, colors.primary.DEFAULT],
  ['bordure de champ en erreur', colors.danger.line, colors.surface],
];

test('text tokens reach 4.5:1 contrast', () => {
  assertContrast(TEXT, 4.5);
});

test('interface component tokens reach 3:1 contrast', () => {
  assertContrast(COMPONENTS, 3);
});

test('contrast formula matches a known value', () => {
  assert.equal(contrast('#000000', '#ffffff').toFixed(0), '21');
});
