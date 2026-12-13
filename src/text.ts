// Locale-aware text helpers. Turkish has a dotted and a dotless i (i/İ, ı/I), so the default
// JavaScript toUpperCase() turns "istanbul" into "ISTANBUL" instead of "İSTANBUL", and an English
// caption rendered with the Turkish rule becomes "THİS". Always pass the language of the video.

/** BCP 47 language tag to use for case changes. Falls back to Turkish when nothing is given. */
export const caseLocale = (lang?: string | null): string => lang || 'tr-TR';

/** Upper case with the right rule for the language ("istanbul" -> "İSTANBUL" in Turkish). */
export const upper = (text: string, lang?: string | null): string => text.toLocaleUpperCase(caseLocale(lang));

/** Lower case with the right rule for the language ("ISPARTA" -> "ısparta" in Turkish). */
export const lower = (text: string, lang?: string | null): string => text.toLocaleLowerCase(caseLocale(lang));

const PUNCTUATION = /[.,!?;:"'“”‘’()…\-–—]/g;

/** Lower case and strip punctuation, used to compare a heard word with a written word. */
export const normalizeWord = (text: string, lang?: string | null): string =>
  lower(text, lang).replace(PUNCTUATION, '').trim();

/** Levenshtein edit distance between two strings. */
export function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  const row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let diag = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const up = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = up;
    }
  }
  return row[b.length];
}

/** 0 means identical, 1 means nothing in common. */
export const difference = (a: string, b: string): number => editDistance(a, b) / Math.max(a.length, b.length, 1);
