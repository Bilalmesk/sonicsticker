# How a sound sticker is sent

This is the risky, undocumented part of the project. It was written against WhatsApp Web in **December 2026** and is adapted from the MIT-licensed [sound-sticker-maker](https://github.com/haythamasalama/sound-sticker-maker). WhatsApp can change any of it.

## Two files, one message

A WhatsApp sound sticker is **not** a WebP with audio inside it.

1. The sticker is an animated `.webp` (512 × 512, ≤ 500 KB).
2. The sound is an Ogg/Opus audio item (mono 48 kHz, ≤ 1 MB).
3. The `.webp` EXIF contains `sound-sha256` — a base64 SHA-256 of the **unencrypted** audio. The real link between the files is the message.

The message is roughly:

```
Message {
  audioStickerMessage (134): FutureProofMessage {
    message (1): Message {
      stickerMessage (26): StickerMessage {
        url, fileSha256, fileEncSha256, mediaKey, mimetype: "image/webp",
        height, width, directPath, fileLength, mediaKeyTimestamp,
        isAnimated, emojis,
        audioMessage (26): AudioMessage {
          url, directPath, mediaKey, mediaKeyTimestamp,
          fileSha256, fileEncSha256, fileLength,
          seconds, mimetype: "audio/ogg; codecs=opus"
        }
      }
    }
  }
}
```

`audioStickerMessage` is the wrapper WhatsApp Web adds when a sticker has audio. The bot implementations patch the protobuf encoder directly; the browser extension lets WhatsApp's own `MediaPrep.sendToChat({ stickerAudio })` build it.

## The upload path

1. **Force the feature flags.** `WAWebABProps` values and `WAWebSoundStickerGating` are patched to `true` in the page only:
   - `sound_stickers_consumption_enabled`
   - `sound_stickers_creation_enabled`
   - `sound_stickers_audio_playing_enabled`
2. **Find the chat.** Active chat or the “message yourself” chat.
3. **Upload the audio as AUDIO media.** Use `WAWebUploadManagerMainThread.encryptAndUpload(params, metrics)` (fallback `WAWebUploadManager`). Build the `stickerAudio` object from:
   - `deprecatedMms3Url` ← `result.url`
   - `directPath`
   - `mediaKey` (base64)
   - `mediaKeyTimestamp`
   - `filehash` (base64 SHA-256 of the plaintext audio)
   - `encFilehash` (base64)
   - `size`
   - `mimetype: 'audio/ogg; codecs=opus'`
   - `duration` — **integer seconds**. Fractions fail the send.
   Validate it with `WAWebSoundStickerUtils.isCompleteStickerAudio(stickerAudio)`.
4. **Prepare the sticker.** `WAWebMediaOpaqueData.createFromData(webp, 'image/webp')`, then `new WAWebMediaPrep('sticker', {type:'sticker', mediaBlob, mimetype:'image/webp', size, fullWidth: side, fullHeight: side, isAnimated: true, emojis: ['🔊']})`.
5. **Send.** `prep.sendToChat({ chat, options: { stickerAudio } })` and check `WAWebSendMsgResultAction.SendMsgResult.OK`.
6. **Forward, optionally.** Wait for the message ack (`WAWebAck.ACK.SENT`), then open `WAWebForwardMessageFlowLoadable` in `WAWebModalManager`.

The extension does all of this in the page’s MAIN world (`apps/extension/src/page/whatsapp.ts`). The side panel is in the extension world, so a content script relays typed messages and binary buffers between them.

## Why the side panel and not a web page?

A website cannot access `window.require`, WhatsApp’s chat store or its media upload pipeline. The extension has host access to `web.whatsapp.com`, and the page-world script runs in the same JavaScript context as WhatsApp. A side panel keeps the chat visible while you work.

## Error codes

| Code | Meaning |
| --- | --- |
| `extension-missing` | The web page could not reach the extension. Install/reload it. |
| `no-tab` | No `web.whatsapp.com` tab is open. |
| `content-missing` | Tab is open but the content/page script is not loaded. Reload the tab. |
| `not-ready` | WhatsApp has not finished loading or is showing the QR screen. |
| `no-open-chat` / `no-own-chat` | The target chat could not be found. |
| `upload-failed` | WhatsApp rejected the audio upload. |
| `send-failed` | WhatsApp rejected the sticker message or returned a non-OK result. |
| `whatsapp-changed` | One or more internal modules are missing. Update the extension. |
| `timeout` | A step took too long. |

## Compatibility notes

- Sound stickers are rolling out to accounts. The sender's browser can be forced to create them; the receiver's app still decides whether it can play them.
- Older WhatsApp builds show the animated sticker but no sound.
- All observed production sound stickers use mono Opus around 32 kbps. Stereo appeared to work in testing but is not shipped by default.
- Animation and audio do not have to be the same length at the protocol level. SonicSticker makes them match for predictability.
- The upload object’s field names (`deprecatedMms3Url`, `filehash`, `encFilehash`) are the browser model’s names, not the protobuf’s; WhatsApp’s MediaPrep maps them.

## What can break

- Renamed modules in a WhatsApp Web update.
- A change to the `stickerAudio` shape or gating.
- A server-side rejection of a new media type.
- A change in the sticker size limit.

`missingModules()` and the panel’s “Needs an update” status are the early warning. Keep the diagnostics small and specific; never log phone numbers or media.

## Manual send checklist

1. Signed in on web.whatsapp.com with a chat open.
2. Extension side panel shows **WhatsApp connected** and the chat name.
3. Make a 2 s sticker from a clip with sound.
4. Send to the open chat → sticker arrives, tapping plays audio.
5. Send to yourself → sticker is in your own chat.
6. Send to yourself + forward → forward sheet opens and multiple recipients work.
7. Reload WhatsApp Web → content script still works.
8. Open a second chat → status refresh picks up the new chat name.
9. Close the WhatsApp tab → panel says “No WhatsApp tab”.
10. Try with sound stickers disabled on the receiving phone → animation only, no crash.
