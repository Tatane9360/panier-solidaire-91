// Design tokens : couleurs nommées par rôle, jamais de couleur brute (green-800, red-700…) dans les pages.
// Contrastes RGAA vérifiés par src/shared/design-tokens.test.js.
export const colors = {
  canvas: '#fff8e4', // fond de page
  surface: '#fffefa', // fond des cartes et des champs
  ink: '#17301f', // texte principal
  muted: '#4d6153', // texte secondaire
  line: { DEFAULT: '#6f8274', subtle: '#e9e3c9' }, // bordure de champ (≥ 3:1) / séparateur décoratif
  primary: { DEFAULT: '#15773a', hover: '#0f4d2a', soft: '#e3f1d8' }, // actions et liens ; hover : aussi l'en-tête
  highlight: { DEFAULT: '#ffc93c', hover: '#ffd666' }, // mise en avant, toujours avec du texte foncé
  cold: { ambient: '#ffdf86', chilled: '#c5e8d2', frozen: '#c4e0f3' }, // en-tête d'un lot, avec son icône et son texte
  success: { DEFAULT: '#0f4d2a', line: '#15773a', soft: '#d9f0cf' },
  warning: { DEFAULT: '#78350f', line: '#b45309', soft: '#fff1c2' },
  danger: { DEFAULT: '#a5281b', line: '#a5281b', soft: '#fdeae4' },
  focus: '#1d4ed8',
};

export default {
  content: ['./src/**/*.js', './public/offline.html'],
  theme: {
    extend: {
      colors,
      fontFamily: {
        sans: ['Figtree', 'system-ui', 'sans-serif'],
        title: ['"Bricolage Grotesque"', 'system-ui', 'sans-serif'],
      },
      borderRadius: { card: '24px', field: '14px' },
      boxShadow: { card: '0 10px 28px rgba(60, 74, 30, 0.13)' },
    },
  },
  plugins: [],
};
