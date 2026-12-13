# Contributing

Thanks for helping. Issues and pull requests are welcome in English or Turkish.

## Setup

```sh
npm install
npm test
npm run typecheck
```

## Good first contributions

- Filler-sound lists for more languages (`src/cleanup.ts`, `FILLERS`). Please only add sounds that are never real words in that language.
- Readers for more speech-to-text responses (`src/format.ts`, `readWords`), with a test using a real (anonymised) response shape.
- More Turkish highlight and emoji stems (`src/highlight.ts`).

## Rules

- No runtime dependencies.
- Functions never change their input.
- Every change comes with a test.

---

Katkılarınız için teşekkürler. Türkçe ya da İngilizce "issue" ve "pull request" açabilirsiniz.
