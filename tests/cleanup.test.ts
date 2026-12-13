import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  SILENCE_PAD,
  fillerRanges,
  isFiller,
  keepRanges,
  mergeRanges,
  notYetCut,
  sentenceRanges,
  shiftWords,
  silenceRanges,
  type Word,
} from '../src/index.js';

const w = (text: string, start: number, end: number): Word => ({ text, start, end });
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;

const words: Word[] = [
  w('Merhaba', 0.8, 1.2),
  w('ııı', 1.3, 1.6),
  w('bugün', 1.7, 2.0),
  w('anlatacağım.', 2.0, 2.6),
  w('Eee,', 4.0, 4.3),
  w('başlayalım', 4.4, 5.0),
];

test('silence: leading, long middle gap and trailing; breathing room is kept', () => {
  const r = silenceRanges(words, 6);
  assert.equal(r.length, 3);
  assert.deepEqual(r[0], { from: 0, to: 0.8 - SILENCE_PAD });
  assert.ok(near(r[1].from, 2.6 + SILENCE_PAD) && near(r[1].to, 4.0 - SILENCE_PAD));
  assert.ok(near(r[2].from, 5.0 + SILENCE_PAD) && r[2].to === 6);
});

test('silence: short gaps and empty input give nothing', () => {
  assert.deepEqual(silenceRanges([w('a', 0, 1), w('b', 1.2, 2)], 2), []);
  assert.deepEqual(silenceRanges([], 10), []);
});

test('silence: options change the threshold and padding', () => {
  const r = silenceRanges([w('a', 0, 1), w('b', 1.4, 2)], 2, { min: 0.3, pad: 0.05 });
  assert.equal(r.length, 1);
  assert.ok(near(r[0].from, 1.05) && near(r[0].to, 1.35));
});

test('filler (Turkish): repeated letters, case and punctuation do not matter; real words are not fillers', () => {
  for (const s of ['ııı', 'Eee,', 'hmmm', 'ehm', 'öööh', 'Iıı']) assert.ok(isFiller(s), s);
  for (const s of ['bugün', 'ama', 'ee-posta', 'em-ek', 'Ahmet', 'umut', 'er']) assert.ok(!isFiller(s), s);
});

test('filler (English): um, uh, hmm are fillers; I, I’m, a are not', () => {
  for (const s of ['um', 'Uhh,', 'hmm', 'Erm']) assert.ok(isFiller(s, 'en'), s);
  for (const s of ['I', 'I’m', 'a', 'umbrella']) assert.ok(!isFiller(s, 'en'), s);
  assert.ok(isFiller('um', 'de'), 'other languages use the English list');
});

test('filler range runs from the filler to the next word', () => {
  assert.deepEqual(fillerRanges(words), [
    { from: 1.3, to: 1.7 },
    { from: 4.0, to: 4.4 },
  ]);
});

test('sentences end at punctuation or a long pause; without words the video is chunked', () => {
  const r = sentenceRanges(words, 6);
  assert.equal(r.length, 2);
  assert.deepEqual(r[0], { from: 0.8, to: 4.0 });
  assert.ok(near(r[1].to, 5.3));
  assert.equal(sentenceRanges([], 10).length, 3);
});

test('a range already inside a cut is not suggested again', () => {
  const r = notYetCut([{ from: 1, to: 2 }, { from: 5, to: 6 }], [{ from: 0.5, to: 2.5 }]);
  assert.deepEqual(r, [{ from: 5, to: 6 }]);
});

test('mergeRanges sorts and joins overlapping ranges', () => {
  assert.deepEqual(mergeRanges([{ from: 3, to: 4 }, { from: 0, to: 1 }, { from: 0.5, to: 2 }, { from: 4, to: 5 }]), [
    { from: 0, to: 2 },
    { from: 3, to: 5 },
  ]);
});

test('keepRanges returns what is left after cuts', () => {
  assert.deepEqual(keepRanges([{ from: 1, to: 2 }, { from: 3, to: 10 }], 6), [
    { from: 0, to: 1 },
    { from: 2, to: 3 },
  ]);
  assert.deepEqual(keepRanges([], 4), [{ from: 0, to: 4 }]);
  assert.deepEqual(keepRanges([{ from: 0, to: 4 }], 4), []);
});

test('shiftWords moves words onto the edited timeline and drops cut words', () => {
  const cuts = mergeRanges([...silenceRanges(words, 6), ...fillerRanges(words)]);
  const out = shiftWords(words, cuts);
  assert.deepEqual(
    out.map((x) => x.text),
    ['Merhaba', 'bugün', 'anlatacağım.', 'başlayalım'],
  );
  // Leading silence (0..0.68) is gone, so "Merhaba" starts at 0.12
  assert.ok(near(out[0].start, SILENCE_PAD));
  // Words stay in order and never overlap
  for (let i = 1; i < out.length; i++) assert.ok(out[i].start >= out[i - 1].end - 1e-9);
});

test('mergeRanges can join cuts separated by a tiny gap', () => {
  assert.deepEqual(mergeRanges([{ from: 0, to: 0.78 }, { from: 0.9, to: 1.4 }], 0.25), [{ from: 0, to: 1.4 }]);
  assert.equal(mergeRanges([{ from: 0, to: 0.78 }, { from: 0.9, to: 1.4 }]).length, 2);
});
