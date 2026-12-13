// Fix speech-to-text mistakes with the script the speaker was reading.
//
// Creators often read from a teleprompter, so the script is a near-perfect transcript. Speech
// recognition still mishears words, and in Turkish it often splits a suffix off a word
// ("instagram a" instead of "instagram'a"). The recognised words are aligned to the script words
// (Needleman-Wunsch style, with fuzzy matching); a heard word that is close to its script word
// takes the script's spelling, punctuation and case, while its timing stays as spoken. Anything the
// speaker said that is not in the script is kept as heard.
import { difference, normalizeWord } from './text.js';
import type { Word } from './types.js';

export type AlignOptions = {
  /** Language of the speech, used for case rules. Default "tr". */
  lang?: string;
  /**
   * How different two words may be (0..1, share of edited letters) and still count as the same word
   * misheard. Default 0.4.
   */
  closeness?: number;
  /** Skip alignment when words x script words is larger than this, to bound memory. Default 4,000,000. */
  maxCells?: number;
};

const GAP = 1;
const NEAR = 0.6;
const FAR = 2.2;

/**
 * Returns a new word list where misheard words take the script's spelling. Timing is never changed,
 * except that a suffix heard as a separate word is merged into the word before it.
 */
export function alignToScript(words: Word[], script: string, options: AlignOptions = {}): Word[] {
  const { lang = 'tr', closeness = 0.4, maxCells = 4_000_000 } = options;
  const target = script.split(/\s+/).filter((t) => normalizeWord(t, lang).length > 0);
  if (words.length === 0 || target.length === 0 || words.length * target.length > maxCells) {
    return words.map((w) => ({ ...w }));
  }
  const heard = words.map((w) => normalizeWord(w.text, lang));
  const said = target.map((t) => normalizeWord(t, lang));

  const n = heard.length;
  const m = said.length;
  const cost = (i: number, j: number) => {
    const d = difference(heard[i], said[j]);
    return d === 0 ? 0 : d <= closeness ? NEAR : FAR;
  };
  const score = new Float64Array((n + 1) * (m + 1));
  const at = (i: number, j: number) => i * (m + 1) + j;
  for (let i = 1; i <= n; i++) score[at(i, 0)] = i * GAP;
  for (let j = 1; j <= m; j++) score[at(0, j)] = j * GAP;
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      score[at(i, j)] = Math.min(
        score[at(i - 1, j - 1)] + cost(i - 1, j - 1),
        score[at(i - 1, j)] + GAP,
        score[at(i, j - 1)] + GAP,
      );
    }
  }

  const out = words.map((w) => ({ ...w }));
  // Index of the script word each heard word was matched to, or -1
  const match = new Array<number>(n).fill(-1);
  let i = n;
  let j = m;
  while (i > 0 && j > 0) {
    const here = score[at(i, j)];
    if (here === score[at(i - 1, j - 1)] + cost(i - 1, j - 1)) {
      if (difference(heard[i - 1], said[j - 1]) <= closeness) {
        out[i - 1].text = target[j - 1];
        match[i - 1] = j - 1;
      }
      i--;
      j--;
    } else if (here === score[at(i - 1, j)] + GAP) {
      i--;
    } else {
      j--;
    }
  }

  // A word heard in two pieces ("instagram" + "a" for "instagram'a"): the unmatched piece joins the one before
  const keep = out.map(() => true);
  for (let k = 1; k < n; k++) {
    const t = match[k - 1];
    if (match[k] !== -1 || t === -1 || !keep[k - 1]) continue;
    if (difference(heard[k - 1] + heard[k], said[t]) < difference(heard[k - 1], said[t])) {
      out[k - 1].end = out[k].end;
      keep[k] = false;
    }
  }
  return out.filter((_, k) => keep[k]);
}
