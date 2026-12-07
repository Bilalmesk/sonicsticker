# Design notes

## Intent

SonicSticker should feel like a **small, well-made audio instrument that happens to make stickers** — not another generic converter page. The core action is playful (a sticker that honks), but the tool around it should be precise, legible and trustworthy.

The audience is people who already send voice notes and reaction stickers in group chats. They are on a laptop, in WhatsApp Web, and want the thing in under a minute. They are not video editors.

## Principles

1. **The stage is the product.** The preview, the trim and the finished sticker are the visual anchor. Controls are a recipe beside it.
2. **Show the sound.** Every sound has a waveform, a duration and a play affordance. Silence is never ambiguous.
3. **One obvious next action.** A step is done when its number becomes a tick. The create button is pinned at the bottom of the recipe.
4. **Explain the weird bit.** Sound stickers are a WhatsApp quirk. The UI says “two files, one message” and warns about recipient versions without turning into documentation.
5. **Nothing leaves without a press.** Local-first is stated in the interface, not just the README.

## Visual language

The palette is a warm paper and ink base, with an electric lime stage and coral for warnings and play. It is intentionally closer to a screen-printed poster or a sticker sheet than a SaaS dashboard.

### Tokens

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--paper` | `#F2EEE3` | `#0B0D0C` | page |
| `--surface` | `#FBF8EF` | `#131714` | cards, fields |
| `--surface-2` | `#E9E4D6` | `#1B201C` | secondary panels |
| `--ink` | `#0B0D0C` | `#F6F2E7` | text, borders |
| `--muted` | `#62665D` | `#A3A89C` | secondary text |
| `--line` | `#D6D0BF` | `#2B312C` | quiet borders |
| `--stage` | `#0B0D0C` | `#050706` | the always-dark stage |
| `--lime` | `#D9FF43` | same | primary action, sound accent |
| `--coral` | `#FF6B45` | same | warnings, secondary sticker |
| `--mint` / `--violet` / `--sky` | pastel | same | sound-pack accents |

Hard 2 px ink borders, 26–30 px radii, and offset shadows (`4–12 px`, no blur) give the UI a physical, sticker-sheet feel. Hover lifts by 2 px and grows the shadow; active presses into the page. All of it is disabled under `prefers-reduced-motion`.

### Type

- **Space Grotesk** — display and headings, tight tracking (−0.03 to −0.07 em), tight leading. It has enough personality without becoming a novelty.
- **Instrument Sans** — body and controls. Warmer and more readable than a geometric grotesk at small sizes.
- **System mono** — times, labels, metadata. The small uppercase mono labels are the “instrument panel” voice.

Headlines are large and unafraid (`clamp(3.6rem, 8.6vw, 7.4rem)` on the landing). The studio headings are deliberately smaller so the stage wins.

## Layout

- **Landing:** sticky nav, oversized hero with a layered sticker composition, ticker, embedded studio, three-step explanation, interactive sound pack, dark extension section, FAQ, lime final CTA.
- **Web studio:** a fixed-height workspace (`clamp(700px, 100dvh − 6rem, 840px)`) with a dark stage on the left and a scrollable recipe on the right. The create bar is pinned to the bottom of the recipe. On mobile the stage stacks above the recipe and the fixed height is removed.
- **Side panel:** one column, 430–560 px wide, no fixed workspace height. The stage shrinks to its content; the recipe scrolls with the panel.
- **Result:** the stage becomes a sticker preview with a tap-to-hear overlay; the recipe is replaced by send/download/library actions. “Edit sticker” returns to the recipe.

## Interaction details

- **Trim handles** are pointer-draggable and keyboard-operable (`role="slider"`, arrows, Home/End). Handle hit areas are larger than the visible 16 px pill.
- **Crop** is a fixed square window over a pannable, zoomable source. Dragging the picture moves the square; the zoom slider (1–4×) tightens it. The exact source-pixel square is passed to the encoder, so the crop is not a CSS-only preview. The “Whole” frame mode turns it off and preserves transparent sides.
- **Sound preview** runs through one shared `AudioContext`; starting a new preview stops the old one. Waveform bars animate only while something is playing.
- **Stage preview** plays the selected audio range and seeks the video to the same start. The video is muted; the sound is the preview.
- **Creating** shows a stage-level progress overlay and a pinned progress card. The encoder can be cancelled.
- **Sending** is a native `<dialog>` with a destination radio group, live connection status, and an install path when the extension is missing. It never pretends to be connected.
- **Library** is a two/three-column sticker grid. Favourites are local, sends use the current destination, downloads bundle both files. With the extension installed, the website and side panel share the extension's IndexedDB through a small transport; without it the site uses its own store.
- **Shared state** is explicit in the UI: the library note says it is shared when the extension is connected, and the website falls back to local-only if the extension is missing or older than 0.3.0.
- **Phone sending** is a self-hosted companion bot, surfaced as a separate card inside the Send dialog only when the extension is unavailable. The form asks for a bot URL, token and optional destination; a live health test gates the send. This is honest about the server dependency instead of showing a dead “Send” button on mobile.
- **Theme** is set on `<html data-theme>` before React renders, so there is no flash. The extension has its own toggle; the website has one in the nav.

## Accessibility

- WCAG AA contrast for text; lime is never used for small text on paper.
- All controls are real buttons/inputs with visible focus rings.
- The trim handles expose min/max/now/valuetext and support arrow keys.
- Status is never colour-only: a dot and a text label.
- The send modal uses `<dialog>`/`showModal`, which traps and restores focus; Escape closes when not sending.
- Errors use `role="alert"`; notices use `role="status"`.
- `prefers-reduced-motion` removes the marquee, floating cards and equaliser animations.
- Alt text describes the finished sticker and the source image; decorative waveform bars are `aria-hidden`.

## Copy

Voice: direct, a little dry, never cute at the expense of clarity. The product says “sound” rather than “audio” in user-facing copy, “sticker” not “asset”. Error messages say what to do next. The unofficial nature and account risk are stated plainly in the extension section, FAQ, result screen and README.

Non-goals: a full video editor, a social network, a cloud library, accounts, analytics, a Chrome Web Store listing for v0.1, and pretending sound stickers are universally supported.
