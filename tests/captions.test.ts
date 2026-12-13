import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emojiFor, groupCaptions, isEmphasis, lower, readWords, timestamp, toSRT, toVTT, upper, type Word } from '../src/index.js';

const w = (text: string, start: number, end: number): Word => ({ text, start, end });

const words: Word[] = [
  w('Bugün', 0.0, 0.3),
  w('size', 0.3, 0.5),
  w('üç', 0.5, 0.7),
  w('şey', 0.7, 0.9),
  w('anlatacağım.', 0.9, 1.5),
  w('Birincisi', 2.5, 3.0),
  w('para', 3.0, 3.3),
];

test('captions hold at most three words and break at punctuation and pauses', () => {
  const c = groupCaptions(words);
  assert.deepEqual(
    c.map((x) => x.text),
    ['Bugün size üç', 'şey anlatacağım.', 'Birincisi para'],
  );
  assert.equal(c[0].start, 0);
  assert.equal(c[2].start, 2.5);
});

test('short gaps are held so captions do not flicker; long gaps are not', () => {
  const c = groupCaptions([w('bir', 0, 0.5), w('iki.', 0.6, 1), w('üç', 1.2, 1.5), w('dört.', 3, 3.4)], { hold: 0.3 });
  assert.equal(c[0].end, 1.2);
  assert.equal(c[1].end, 1.5);
  const none = groupCaptions([w('bir.', 0, 0.5), w('iki', 0.6, 1)], { hold: 0 });
  assert.equal(none[0].end, 0.5);
});

test('maxChars splits long lines but a single long word still shows', () => {
  const c = groupCaptions([w('Çekoslovakyalılaştıramadıklarımızdan', 0, 2), w('mısınız', 2, 2.5)], { maxChars: 10 });
  assert.equal(c.length, 2);
});

test('SRT and VTT output', () => {
  const c = groupCaptions(words.slice(0, 3));
  assert.equal(toSRT(c), '1\n00:00:00,000 --> 00:00:00,700\nBugün size üç\n');
  assert.equal(toVTT(c), 'WEBVTT\n\n00:00:00.000 --> 00:00:00.700\nBugün size üç\n');
  assert.equal(timestamp(3725.0456), '01:02:05,046');
});

test('readWords understands OpenAI, ElevenLabs, Deepgram and Google responses', () => {
  const openai = { text: 'Merhaba dünya', words: [{ word: 'Merhaba', start: 0, end: 0.4 }, { word: 'dünya', start: 0.5, end: 0.9 }] };
  const eleven = {
    words: [
      { text: 'Merhaba', start: 0, end: 0.4, type: 'word' },
      { text: ' ', start: 0.4, end: 0.5, type: 'spacing' },
      { text: 'dünya', start: 0.5, end: 0.9, type: 'word' },
    ],
  };
  const deepgram = {
    results: { channels: [{ alternatives: [{ words: [{ word: 'merhaba', punctuated_word: 'Merhaba', start: 0, end: 0.4 }, { word: 'dünya', start: 0.5, end: 0.9 }] }] }] },
  };
  const google = {
    results: [{ alternatives: [{ words: [{ word: 'Merhaba', startOffset: '0s', endOffset: '0.400s' }, { word: 'dünya', startTime: { seconds: 0, nanos: 500_000_000 }, endTime: '0.9s' }] }] }],
  };
  const expected = [w('Merhaba', 0, 0.4), w('dünya', 0.5, 0.9)];
  for (const input of [openai, eleven, deepgram, google, openai.words]) assert.deepEqual(readWords(input), expected);
  assert.deepEqual(readWords(null), []);
  assert.deepEqual(readWords({ words: [{ word: 'x' }] }), []);
});

test('Turkish case rules', () => {
  assert.equal(upper('istanbul ışık'), 'İSTANBUL IŞIK');
  assert.equal(upper('this is it', 'en'), 'THIS IS IT');
  assert.equal(lower('ISPARTA İZMİR'), 'ısparta izmir');
});

test('Turkish highlight and emoji hints follow suffixes', () => {
  assert.ok(isEmphasis('Kesinlikle'));
  assert.ok(isEmphasis('%50'));
  assert.ok(isEmphasis('paranı'));
  assert.ok(!isEmphasis('masa'));
  assert.equal(emojiFor('kahvaltıda'), '🍳');
  assert.equal(emojiFor('Paralar,'), '💰');
  assert.equal(emojiFor('su'), '💧');
  assert.equal(emojiFor('sus'), null);
});

test('filler sounds are left out of captions unless asked', () => {
  const input = [w('ııı', 0, 0.3), w('Merhaba', 0.4, 0.8), w('um', 0.9, 1.1)];
  assert.deepEqual(groupCaptions(input).map((x) => x.text), ['Merhaba um']);
  assert.deepEqual(groupCaptions(input, { lang: 'en' }).map((x) => x.text), ['ııı Merhaba']);
  assert.deepEqual(groupCaptions(input, { dropFillers: false }).map((x) => x.text), ['ııı Merhaba um']);
});
