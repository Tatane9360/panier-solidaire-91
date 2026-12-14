// Design tokens : couleurs nommées par rôle, jamais de couleur brute (green-800, red-700…) dans les pages.
// Contrastes RGAA vérifiés par src/shared/design-tokens.test.js.
export const colors = {
  canvas: '#f8fafc', // fond de page
  surface: '#ffffff', // fond des cartes et des champs
  ink: '#0f172a', // texte principal
  muted: '#475569', // texte secondaire
  line: { DEFAULT: '#64748b', subtle: '#cbd5e1' }, // bordure de champ (≥ 3:1) / séparateur décoratif
  primary: { DEFAULT: '#166534', hover: '#14532d', soft: '#f0fdf4' }, // seul accent : actions et liens
  success: { DEFAULT: '#14532d', line: '#15803d', soft: '#f0fdf4' },
  warning: { DEFAULT: '#78350f', line: '#b45309', soft: '#fffbeb' },
  danger: { DEFAULT: '#991b1b', line: '#b91c1c', soft: '#fef2f2' },
  focus: '#1d4ed8',
};

export default {
  content: ['./src/**/*.js', './public/offline.html'],
  theme: { extend: { colors } },
  plugins: [],
};
