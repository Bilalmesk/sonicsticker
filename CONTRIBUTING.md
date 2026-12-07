# Contributing

Thanks for wanting to make SonicSticker better. Small, focused pull requests are easiest to review.

## Setup

```bash
git clone https://github.com/Bilalmesk/sonicsticker.git
cd sonicsticker
npm install
npm run dev
```

Node 22.12+ is required (Node 24 recommended). FFmpeg is only needed for `npm run fixtures`, `npm run e2e` and the screenshot script.

## Before you open a PR

```bash
npm run typecheck
npm test
npm run build
```

If you changed the extension, also run:

```bash
npm run check:extension
```

That loads the unpacked extension into a real browser and checks the side panel renders without console errors.

## What to work on

- Bugs: include the browser version, whether you used the website or extension, the steps, and the console error if there is one.
- Sending failures: say which WhatsApp Web version you saw (`window.Debug.VERSION` in the page console) and which step failed.
- New sounds: they must be synthesised in `packages/studio/src/lib/presets.ts`; no sampled audio with unclear licensing.
- UI changes: keep the paper/ink/lime language, keyboard access and the 430 px side panel in mind.

## Code style

- TypeScript strict, no `any` in new code unless it is at a genuinely untyped boundary (WhatsApp modules).
- Prefer small pure helpers in `packages/studio/src/lib` and tests next to them.
- Keep the engine (`packages/core`) free of React and DOM UI concerns.
- Do not add a backend, analytics or remote assets.
- Comments explain *why*, not *what*. Credit borrowed algorithms in `THIRD_PARTY_NOTICES.md`.

## Commit messages

Short imperative subjects, for example:

```
fix: keep the trim handles inside the waveform
feat: add a freeze mode for short clips
docs: explain the audio upload order
```

## Licensing

By contributing you agree that your work is licensed under the project’s MIT license. Do not paste code from projects with incompatible licenses (for example the PolyForm Noncommercial WA-audio-stickers implementation).
