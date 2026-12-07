/**
 * Adapted from sound-sticker-maker (MIT) by Haytham A. Salama.
 * See THIRD_PARTY_NOTICES.md at the repository root.
 */
export { StickerError, isStickerError, type StickerErrorCode } from './errors'
export * from './limits'
export { probeAudio, type AudioProbe } from './media/audio'
export { probeVideo, type VideoProbe } from './media/video'
export { isAnimationFile, probeAnimation, probeImage, type AnimationProbe, type ImageProbe } from './media/still'
export type { Shape, CropRect } from './media/frames'
export { clampCrop } from './media/frames'
export type { Fit } from './plan'
export { createSoundSticker, type AudioSource, type SoundSticker, type Stage, type StickerRequest, type VisualSource } from './sticker'
export { buildStickerMetadata, readStickerExif, stickerExif, type StickerMetadata } from './format/sticker-metadata'
export { readWebpChunks, replaceWebpExif } from './format/webp'
export { sha256Base64 } from './format/bytes'
export { formatClock, parseClock, parseVideoLink, type VideoLink } from './links'
