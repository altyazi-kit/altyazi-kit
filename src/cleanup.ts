// Find the parts of a talking-head video worth cutting: long silences and filler sounds
// ("ııı", "eee", "um", "uh"). Everything works on word timings only, so it runs anywhere
// (browser, phone, server) without touching audio. The ranges are in source seconds; cut them with
// your editor or ffmpeg, or turn them into the parts to keep with `keepRanges`.
import { lower } from './text.js';
import type { Range, Word } from './types.js';

/** Silences shorter than this (seconds) are left alone. */
export const SILENCE_MIN = 0.6;
/** Breathing room (seconds) kept on each side of a cut, so words do not sound clipped. */
export const SILENCE_PAD = 0.12;

export type SilenceOptions = {
  /** Shortest silence to cut, in seconds. Default 0.6. */
  min?: number;
  /** Breathing room kept next to speech, in seconds. Default 0.12. */
  pad?: number;
};

/** Long silences before the first word, between words and after the last word. */
export function silenceRanges(words: Word[], durationSec: number, options: SilenceOptions = {}): Range[] {
  const { min = SILENCE_MIN, pad = SILENCE_PAD } = options;
  if (words.length === 0) return [];
  const out: Range[] = [];
  // Leading silence: padding only on the side next to speech
  if (words[0].start >= min) out.push({ from: 0, to: words[0].start - pad });
  for (let i = 1; i < words.length; i++) {
    const a = words[i - 1].end;
    const b = words[i].start;
    if (b - a >= min) out.push({ from: a + pad, to: b - pad });
  }
  const last = words[words.length - 1].end;
  if (durationSec - last >= min) out.push({ from: last + pad, to: durationSec });
  return out.filter((r) => r.to - r.from > 0.05);
}

// Filler sounds per language, written with repeated letters collapsed, no punctuation, lower case.
// Real words are left out on purpose: English "I", "a"; Turkish "er" (as in "er geç").
const FILLERS: Record<string, Set<string>> = {
  tr: new Set(['ı', 'ıı', 'e', 'a', 'ö', 'm', 'hm', 'ım', 'ıh', 'eh', 'em', 'ehm', 'öhm', 'öh', 'mhm']),
  en: new Set(['um', 'uh', 'uhm', 'er', 'erm', 'hm', 'mhm', 'eh', 'ah', 'mm']),
};

/**
 * Whether a word is a filler sound ("ıııı", "Eee,", "hmm", "um"). `lang` is the language of the
 * speech; languages without their own list use the English one.
 */
export function isFiller(text: string, lang = 'tr'): boolean {
  const code = lang.toLowerCase().slice(0, 2);
  const list = FILLERS[code] ?? FILLERS.en;
  const s = lower(text, code === 'tr' ? 'tr' : 'en')
    .replace(/[^\p{L}]/gu, '')
    .replace(/(.)\1+/gu, '$1');
  return s.length > 0 && list.has(s);
}

/** Filler sounds as ranges, from the start of the filler to the start of the next word (the gap goes too). */
export function fillerRanges(words: Word[], lang = 'tr'): Range[] {
  const out: Range[] = [];
  words.forEach((w, i) => {
    if (isFiller(w.text, lang)) out.push({ from: w.start, to: words[i + 1]?.start ?? w.end });
  });
  return out;
}

/** Sentence ends: punctuation, or a pause at least this long (seconds). */
const SENTENCE_GAP = 0.5;

/** Back-to-back ranges, one per sentence. Without words the video is split into `chunkSec` pieces. */
export function sentenceRanges(words: Word[], durationSec: number, chunkSec = 4): Range[] {
  const out: Range[] = [];
  if (words.length === 0) {
    for (let at = 0; at < durationSec - 0.3; at += chunkSec) out.push({ from: at, to: Math.min(durationSec, at + chunkSec) });
    return out;
  }
  let start = words[0].start;
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const next = words[i + 1];
    const ends = /[.!?…]$/.test(w.text.trim()) || !next || next.start - w.end >= SENTENCE_GAP;
    if (ends) {
      out.push({ from: start, to: next ? next.start : Math.max(w.end, Math.min(durationSec, w.end + 0.3)) });
      if (next) start = next.start;
    }
  }
  return out;
}

/**
 * Sorts ranges and joins the ones that overlap or touch. Ranges closer than `joinGap` seconds are
 * joined too, so no tiny sliver of video is left between two cuts.
 */
export function mergeRanges(ranges: Range[], joinGap = 0): Range[] {
  const sorted = ranges.filter((r) => r.to > r.from).sort((a, b) => a.from - b.from);
  const out: Range[] = [];
  for (const r of sorted) {
    const last = out[out.length - 1];
    if (last && r.from <= last.to + joinGap) last.to = Math.max(last.to, r.to);
    else out.push({ ...r });
  }
  return out;
}

/** Drops ranges whose middle is already inside one of `cuts`, so the same cut is not suggested twice. */
export function notYetCut(ranges: Range[], cuts: Range[]): Range[] {
  return ranges.filter((r) => {
    const mid = (r.from + r.to) / 2;
    return !cuts.some((c) => mid >= c.from && mid < c.to);
  });
}

/** The parts of the video to keep after removing `cuts` (for example to feed ffmpeg's trim filter). */
export function keepRanges(cuts: Range[], durationSec: number): Range[] {
  const out: Range[] = [];
  let at = 0;
  for (const c of mergeRanges(cuts)) {
    const from = Math.max(0, c.from);
    if (from > at) out.push({ from: at, to: Math.min(from, durationSec) });
    at = Math.max(at, c.to);
    if (at >= durationSec) break;
  }
  if (at < durationSec) out.push({ from: at, to: durationSec });
  return out.filter((r) => r.to - r.from > 1e-6);
}

/**
 * Moves word timings onto the edited timeline after `cuts` are removed. Words that fall inside a cut
 * are dropped. Use it to make captions for the edited video.
 */
export function shiftWords(words: Word[], cuts: Range[]): Word[] {
  const merged = mergeRanges(cuts);
  const removedBefore = (t: number) => {
    let total = 0;
    for (const c of merged) {
      if (c.to <= t) total += c.to - c.from;
      else if (c.from < t) total += t - c.from;
      else break;
    }
    return total;
  };
  const inside = (t: number) => merged.some((c) => t >= c.from && t < c.to);
  return words
    .filter((w) => !inside((w.start + w.end) / 2))
    .map((w) => ({ ...w, start: w.start - removedBefore(w.start), end: w.end - removedBefore(w.end) }));
}
