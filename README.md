# altyazi-kit

Turkish-first caption tools for word-timed transcripts. Zero dependencies, runs in Node, the browser and React Native.

*[Türkçe açıklama aşağıda.](#türkçe)*

Most speech-to-text services (OpenAI, ElevenLabs, Deepgram, Google Cloud, Whisper) return words with start and end times. `altyazi-kit` turns that into clean, short captions for vertical video and tells you what to cut:

- **Fix misheard words with the script.** If the speaker read from a teleprompter, the script is a near-perfect transcript. Recognised words are aligned to the script, so `instagram da` becomes `Instagram’da` and `anlatcam` becomes `anlatacağım.`, with the timing kept as spoken.
- **Find filler sounds and long silences.** `ııı`, `eee`, `hmm`, `um`, `uh` and long pauses, as time ranges ready to cut, plus the ranges to keep.
- **Short captions.** Two or three words at a time, broken at punctuation and pauses, held on screen so they don't flicker.
- **SRT and WebVTT export.**
- **Turkish-correct casing.** `istanbul` → `İSTANBUL`, not `ISTANBUL`; English captions don't turn into `THİS`.
- **Turkish highlight and emoji hints** that understand suffixes (`paranı` → 💰, `kahvaltıda` → 🍳).

It was built for, and is used in, the editing pipeline of a mobile video app for Turkish creators, and has been extracted into this standalone package.

## Install

```sh
npm install altyazi-kit
```

## Use

```ts
import { readWords, alignToScript, groupCaptions, toSRT } from 'altyazi-kit';

const response = await openai.audio.transcriptions.create({
  file,
  model: 'whisper-1',
  response_format: 'verbose_json',
  timestamp_granularities: ['word'],
});

let words = readWords(response); // also works with ElevenLabs, Deepgram and Google responses
words = alignToScript(words, script, { lang: 'tr' }); // optional: fix words with the script
const srt = toSRT(groupCaptions(words, { maxWords: 3, lang: 'tr' }));
```

### Cut silences and filler sounds

```ts
import { silenceRanges, fillerRanges, mergeRanges, keepRanges, shiftWords } from 'altyazi-kit';

const cuts = mergeRanges([...silenceRanges(words, duration), ...fillerRanges(words, 'tr')], 0.25);
const keep = keepRanges(cuts, duration); // [{ from, to }, ...] parts of the video to keep
const editedWords = shiftWords(words, cuts); // word timings on the edited video, for its captions
```

With ffmpeg, each `keep` range becomes a `trim`/`atrim` pair joined with `concat`.

### Command line

```sh
npx altyazi-kit words.json --script script.txt > video.srt
npx altyazi-kit words.json --format vtt -o video.vtt
npx altyazi-kit words.json --cuts --duration 61.2   # JSON: silences, fillers, cuts, keep
```

`words.json` can be any of the supported speech-to-text responses or a plain `[{ "text", "start", "end" }]` array.

## API

| Function | What it does |
| --- | --- |
| `readWords(response)` | Word list from an OpenAI, ElevenLabs, Deepgram or Google Cloud response, or a plain array |
| `alignToScript(words, script, { lang, closeness })` | Misheard words take the script's spelling; suffixes heard as separate words are joined |
| `groupCaptions(words, { maxWords, maxChars, maxGap, hold, dropFillers, lang })` | Short caption lines |
| `toSRT(captions)`, `toVTT(captions)` | Subtitle file text |
| `silenceRanges(words, duration, { min, pad })` | Long silences, with breathing room kept next to speech |
| `isFiller(text, lang)`, `fillerRanges(words, lang)` | Filler sounds (Turkish and English lists; other languages use English) |
| `sentenceRanges(words, duration)` | One range per sentence |
| `mergeRanges(ranges, joinGap)`, `keepRanges(cuts, duration)`, `shiftWords(words, cuts)` | Range helpers for editing |
| `upper(text, lang)`, `lower(text, lang)` | Case changes with the right rule for the language |
| `isEmphasis(text)`, `emojiFor(text)` | Turkish highlight and emoji hints |

All times are in seconds. Functions never change their input.

## Contributing

Issues and pull requests are welcome, especially filler lists for more languages and readers for more speech-to-text services. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT

---

## Türkçe

Kelime zamanlı konuşma metinleri için Türkçe öncelikli altyazı araçları. Hiçbir bağımlılığı yok; Node, tarayıcı ve React Native'de çalışır.

Konuşmayı yazıya döken servisler (OpenAI, ElevenLabs, Deepgram, Google Cloud, Whisper) her kelimeyi başlangıç ve bitiş zamanıyla verir. `altyazi-kit` bunu dikey video için temiz, kısa altyazılara çevirir ve neyin kesileceğini söyler:

- **Yanlış duyulan kelimeleri senaryoyla düzeltir.** Kişi teleprompterdan okuduysa senaryo neredeyse kusursuz bir metindir. `instagram da` → `Instagram’da`, `anlatcam` → `anlatacağım.` olur, zamanlar konuşulduğu gibi kalır.
- **Dolgu seslerini ve uzun sessizlikleri bulur.** `ııı`, `eee`, `hmm`, `um` ve uzun duraklar, kesilmeye hazır zaman aralıkları olarak.
- **Kısa altyazılar** (2-3 kelime), noktalamada ve duraklarda bölünür.
- **SRT ve WebVTT** çıktısı.
- **Doğru Türkçe büyük harf:** `istanbul` → `İSTANBUL`.
- **Ekleri anlayan vurgu ve emoji önerileri** (`paranı` → 💰).

Katkılar memnuniyetle karşılanır. Sorun bildirmek ya da öneri için GitHub'da bir "issue" açabilirsiniz.
