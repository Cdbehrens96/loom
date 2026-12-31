// Wib&Wob and James Greig, CC BY 4.0. https://symbiotica.wibandwob.com/skill.md
// Default (zero-bit) spellings. Limit the vocabulary to single-codepoint,
// left-to-right letters so each inscription survives text-grid round trips.
const alphabet = {
  A: 'α',
  B: 'ბ',
  C: '∄',
  D: 'ድ',
  E: 'ε',
  G: 'Ꭶ',
  H: 'ህ',
  M: 'м',
  P: 'प',
  S: 'स',
  U: 'უ',
  V: 'व',
  W: 'ው',
  Y: 'У',
};

export const inscriptionGlyphs = Object.values(alphabet);

function encode(word: string) {
  return [...word]
    .map((letter) => {
      const glyph = alphabet[letter as keyof typeof alphabet];
      if (!glyph) throw new Error('Unsupported inscription letter');
      return glyph;
    })
    .join('');
}

export const inscriptions = ['SEED', 'WAVE', 'ASH', 'HUSH', 'WEAVE', 'EYE', 'SEA', 'DEW', 'GEM', 'WEB'].map(encode);
