#!/usr/bin/env node
// altyazi-kit command line: speech-to-text JSON in, subtitles or cut list out.
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { alignToScript } from './align.js';
import { groupCaptions } from './captions.js';
import { fillerRanges, keepRanges, mergeRanges, silenceRanges } from './cleanup.js';
import { readWords, toSRT, toVTT } from './format.js';

const HELP = `Usage: altyazi-kit <words.json> [options]

Reads word timings from a speech-to-text response (OpenAI, ElevenLabs, Deepgram,
Google Cloud, or a plain [{ text, start, end }] array) and writes subtitles.

Options:
  --script <file>     Fix misheard words using the script the speaker read
  --lang <code>       Language of the speech (default: tr)
  --format <f>        srt (default), vtt or json
  --max-words <n>     Most words per caption (default: 3)
  --max-chars <n>     Most characters per caption (default: 20)
  --cuts              Print silences and filler sounds to cut (JSON) instead of subtitles
  --duration <sec>    Video length in seconds, for --cuts (default: end of last word)
  -o, --out <file>    Write to a file instead of standard output
  -h, --help          Show this help
`;

function main(): number {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      script: { type: 'string' },
      lang: { type: 'string', default: 'tr' },
      format: { type: 'string', default: 'srt' },
      'max-words': { type: 'string' },
      'max-chars': { type: 'string' },
      cuts: { type: 'boolean', default: false },
      duration: { type: 'string' },
      out: { type: 'string', short: 'o' },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  if (values.help || positionals.length !== 1) {
    process.stdout.write(HELP);
    return values.help ? 0 : 1;
  }
  const lang = values.lang ?? 'tr';
  let words = readWords(JSON.parse(readFileSync(positionals[0], 'utf8')));
  if (words.length === 0) {
    process.stderr.write('No timed words found in the input.\n');
    return 1;
  }
  if (values.script) words = alignToScript(words, readFileSync(values.script, 'utf8'), { lang });

  let output: string;
  if (values.cuts) {
    const duration = values.duration ? Number(values.duration) : words[words.length - 1].end;
    const silences = silenceRanges(words, duration);
    const fillers = fillerRanges(words, lang);
    const cuts = mergeRanges([...silences, ...fillers], 0.25);
    const ms = (list: { from: number; to: number }[]) =>
      list.map((r) => ({ from: Math.round(r.from * 1000) / 1000, to: Math.round(r.to * 1000) / 1000 }));
    const result = { silences: ms(silences), fillers: ms(fillers), cuts: ms(cuts), keep: ms(keepRanges(cuts, duration)) };
    output = JSON.stringify(result, null, 2) + '\n';
  } else {
    const captions = groupCaptions(words, {
      maxWords: values['max-words'] ? Number(values['max-words']) : undefined,
      maxChars: values['max-chars'] ? Number(values['max-chars']) : undefined,
      lang,
    });
    if (values.format === 'vtt') output = toVTT(captions);
    else if (values.format === 'json') output = JSON.stringify(captions, null, 2) + '\n';
    else if (values.format === 'srt') output = toSRT(captions);
    else {
      process.stderr.write(`Unknown format: ${values.format}\n`);
      return 1;
    }
  }
  if (values.out) writeFileSync(values.out, output);
  else process.stdout.write(output);
  return 0;
}

process.exitCode = main();
