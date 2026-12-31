import { inscriptionGlyphs } from './symbiotica.ts';

const ASCII_SAFE = ` !"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_\`abcdefghijklmnopqrstuvwxyz{|}~`;
const BOX_SAFE = '─│┌┐└┘├┤┬┴┼╭╮╰╯═║╔╗╚╝╬╨╥╳╠╣╦╩╱╲';
const DENSITY_SAFE = '░▒▓█▀▄▌▐';
const DIRECTION_SAFE = '→←↑↓↔↕↗↘↙↖';
const RELATION_SAFE = '≈≠≡∴∵∆∑⊕⊗⇌';
const SIGNAL_SAFE = '⌁∿✦✧※⟡⎔';
const TIME_SAFE = '…⋯∞↺↻';
const DOT_SAFE = '´‘’“”·⠂⠄⠆⠒⠲';
const MATH_SAFE = '±×÷√∛∜∝∫∬∭∮∂∇∏∐∈∉∋∅∩∪⊂⊃⊄⊆⊇∀∃¬∧∨⊻⊢⊣⊤⊥≤≥≪≫≅≃≐∠∡∟∥∦⊖⊘⊙⊚∘⋆⇒⇔⇐⇑⇓↦‰°′″';
const SCIENCE_SAFE = 'βγδζηθλμξπρστφχψωΓΔΘΛΞΠΣΦΨΩℏℓℵℕℝℤℚℂÅ⌬⏣☉☿♀♁♂♃♄♅♆♇⚛☢☣⚗';

export const SAFE_GLYPHS = new Set([...ASCII_SAFE, ...BOX_SAFE, ...DENSITY_SAFE, ...DIRECTION_SAFE, ...RELATION_SAFE, ...SIGNAL_SAFE, ...TIME_SAFE, ...DOT_SAFE, ...MATH_SAFE, ...SCIENCE_SAFE, ...inscriptionGlyphs]);
export const EMOJI_GLYPHS = new Set(['✿', '☀', '☾', '☁', '☂', '♥', '★', '☯']);

export function isSafeGlyph(value: string, emojiMode = false): boolean {
  return value === ' ' || SAFE_GLYPHS.has(value) || (emojiMode && EMOJI_GLYPHS.has(value));
}

export function glyphWidth(value: string, emojiMode = false): 0 | 1 {
  return isSafeGlyph(value, emojiMode) ? 1 : 0;
}

export function sanitizeGlyph(value: string, emojiMode = false, fallback = '?'): string {
  const first = [...value][0] ?? fallback;
  return glyphWidth(first, emojiMode) === 1 ? first : fallback;
}

export function sanitizeText(value: string, emojiMode = false): string {
  return [...value].map((character) => glyphWidth(character, emojiMode) === 1 ? character : '?').join('');
}

export function validateSafeText(value: string, emojiMode = false): string[] {
  return [...new Set([...value].filter((character) => glyphWidth(character, emojiMode) === 0))];
}
