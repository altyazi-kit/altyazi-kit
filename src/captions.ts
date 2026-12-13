// Group timed words into short caption lines for vertical video (Reels, TikTok, Shorts), where
// two or three words at a time read best.
import { isFiller } from './cleanup.js';
import type { Caption, Word } from './types.js';

export type CaptionOptions = {
  /** Most words on one caption. Default 3. */
  maxWords?: number;
  /** Most characters on one caption, spaces included. A single longer word still gets its own caption. Default 20. */
  maxChars?: number;
  /** A pause at least this long (seconds) always starts a new caption. Default 0.5. */
  maxGap?: number;
  /** Start a new caption after sentence punctuation (. ! ? … and also , ; :). Default true. */
  breakOnPunctuation?: boolean;
  /**
   * Keep a caption on screen until the next one starts when the gap between them is shorter than
   * this (seconds), so captions do not flicker. Default 0.3. Use 0 to end each caption on its last word.
   */
  hold?: number;
  /** Leave filler sounds ("ııı", "eee", "um") out of the captions. Default true. */
  dropFillers?: boolean;
  /** Language of the speech, for filler sounds. Default "tr". */
  lang?: string;
};

const SENTENCE_END = /[.!?…,;:]["'”’)]*$/;

export function groupCaptions(words: Word[], options: CaptionOptions = {}): Caption[] {
  const { maxWords = 3, maxChars = 20, maxGap = 0.5, breakOnPunctuation = true, hold = 0.3, dropFillers = true, lang = 'tr' } = options;
  const out: Caption[] = [];
  let line: Word[] = [];
  const flush = () => {
    if (line.length === 0) return;
    out.push({
      text: line.map((w) => w.text.trim()).join(' '),
      start: line[0].start,
      end: line[line.length - 1].end,
      words: line,
    });
    line = [];
  };
  for (const w of words) {
    if (!w.text.trim() || (dropFillers && isFiller(w.text, lang))) continue;
    const prev = line[line.length - 1];
    if (prev) {
      const chars = line.reduce((n, x) => n + x.text.trim().length + 1, 0) + w.text.trim().length;
      const full = line.length >= maxWords || chars > maxChars;
      const paused = w.start - prev.end >= maxGap;
      const sentence = breakOnPunctuation && SENTENCE_END.test(prev.text.trim());
      if (full || paused || sentence) flush();
    }
    line.push({ ...w });
  }
  flush();
  if (hold > 0) {
    for (let i = 0; i < out.length - 1; i++) {
      const gap = out[i + 1].start - out[i].end;
      if (gap > 0 && gap < hold) out[i].end = out[i + 1].start;
    }
  }
  return out;
}
