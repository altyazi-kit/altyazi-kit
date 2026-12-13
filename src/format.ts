// Read word timings from common speech-to-text outputs and write SRT / WebVTT subtitle files.
import type { Caption, Word } from './types.js';

type Loose = Record<string, unknown>;

const num = (v: unknown): number | null => {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  // Google Cloud Speech style durations: "1.500s"
  if (typeof v === 'string' && /^-?\d+(\.\d+)?s?$/.test(v.trim())) return parseFloat(v);
  if (v && typeof v === 'object' && 'seconds' in (v as Loose)) {
    const o = v as { seconds?: number | string; nanos?: number };
    return Number(o.seconds ?? 0) + (o.nanos ?? 0) / 1e9;
  }
  return null;
};

/**
 * Turns the word list of a speech-to-text response into `Word[]`. Accepts:
 * - OpenAI transcription with word timestamps: `{ words: [{ word, start, end }] }`
 * - ElevenLabs speech-to-text: `{ words: [{ text, start, end, type }] }` (spacing items are skipped)
 * - Deepgram: `{ results: { channels: [{ alternatives: [{ words: [{ word | punctuated_word, start, end }] }] }] } }`
 * - Google Cloud Speech-to-Text: `{ results: [{ alternatives: [{ words: [{ word, startOffset | startTime, endOffset | endTime }] }] }] }`
 * - A plain array of any of the word objects above.
 * Words without usable timing are skipped. The result is sorted by start time.
 */
export function readWords(input: unknown): Word[] {
  const list: unknown[] = [];
  const collect = (v: unknown) => {
    if (Array.isArray(v)) list.push(...v);
  };
  if (Array.isArray(input)) collect(input);
  else if (input && typeof input === 'object') {
    const o = input as Loose;
    collect(o.words);
    const results = o.results as Loose | Loose[] | undefined;
    if (Array.isArray(results)) {
      for (const r of results) for (const alt of ((r?.alternatives as Loose[]) ?? []).slice(0, 1)) collect(alt?.words);
    } else if (results && Array.isArray(results.channels)) {
      for (const ch of results.channels as Loose[]) for (const alt of ((ch?.alternatives as Loose[]) ?? []).slice(0, 1)) collect(alt?.words);
    }
  }
  const out: Word[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const w = item as Loose;
    if (typeof w.type === 'string' && w.type !== 'word') continue;
    const text = [w.punctuated_word, w.text, w.word].find((t): t is string => typeof t === 'string');
    const start = num(w.start ?? w.startOffset ?? w.startTime);
    const end = num(w.end ?? w.endOffset ?? w.endTime);
    if (!text || !text.trim() || start === null || end === null) continue;
    out.push({ text: text.trim(), start, end: Math.max(start, end) });
  }
  return out.sort((a, b) => a.start - b.start);
}

const pad = (n: number, size: number) => String(n).padStart(size, '0');

/** Seconds as "HH:MM:SS,mmm" (SRT) or "HH:MM:SS.mmm" (WebVTT). */
export function timestamp(seconds: number, separator: ',' | '.' = ','): string {
  const ms = Math.max(0, Math.round(seconds * 1000));
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  return `${pad(h, 2)}:${pad(m, 2)}:${pad(s, 2)}${separator}${pad(ms % 1000, 3)}`;
}

/** SubRip (.srt) text for the captions. */
export function toSRT(captions: Caption[]): string {
  return captions
    .map((c, i) => `${i + 1}\n${timestamp(c.start)} --> ${timestamp(c.end)}\n${c.text}\n`)
    .join('\n');
}

/** WebVTT (.vtt) text for the captions. */
export function toVTT(captions: Caption[]): string {
  const cues = captions.map((c) => `${timestamp(c.start, '.')} --> ${timestamp(c.end, '.')}\n${c.text}\n`);
  return ['WEBVTT\n', ...cues].join('\n');
}
