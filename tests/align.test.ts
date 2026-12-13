import assert from 'node:assert/strict';
import { test } from 'node:test';
import { alignToScript, type Word } from '../src/index.js';

const timed = (text: string): Word[] => text.split(' ').map((t, i) => ({ text: t, start: i, end: i + 0.8 }));

test('misheard words take the script spelling, punctuation and case; timing stays', () => {
  const heard = timed('bugun size instagram da büyümeyi anlatcam');
  const out = alignToScript(heard, 'Bugün size Instagram’da büyümeyi anlatacağım.');
  assert.deepEqual(
    out.map((w) => w.text),
    ['Bugün', 'size', 'Instagram’da', 'büyümeyi', 'anlatacağım.'],
  );
  assert.equal(out[0].start, 0);
  // "instagram" + "da" became one word that ends where "da" ended
  assert.equal(out[2].start, 2);
  assert.equal(out[2].end, 3.8);
});

test('words the speaker added outside the script are kept as heard', () => {
  const heard = timed('merhaba arkadaşlar bugün size');
  const out = alignToScript(heard, 'Bugün size');
  assert.deepEqual(
    out.map((w) => w.text),
    ['merhaba', 'arkadaşlar', 'Bugün', 'size'],
  );
});

test('very different words are not replaced', () => {
  const out = alignToScript(timed('kedi'), 'araba');
  assert.equal(out[0].text, 'kedi');
});

test('empty inputs return a copy of the words', () => {
  const heard = timed('merhaba');
  const out = alignToScript(heard, '   ');
  assert.deepEqual(out, heard);
  assert.notEqual(out[0], heard[0]);
  assert.deepEqual(alignToScript([], 'merhaba'), []);
});

test('the input is never changed', () => {
  const heard = timed('bugun');
  alignToScript(heard, 'Bugün');
  assert.equal(heard[0].text, 'bugun');
});
