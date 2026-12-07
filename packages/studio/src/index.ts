export { Studio } from './components/Studio'
export { LibraryPanel } from './components/LibraryPanel'
export { SendDialog } from './components/SendDialog'
export { SoundPicker } from './components/SoundPicker'
export { Dropzone } from './components/Dropzone'
export { TrimRange } from './components/TrimRange'
export { WaveformBars } from './components/Waveform'
export { Logo, WaveMark } from './components/common'

export { useStudio, stageLabel, friendlyStickerError } from './hooks/useStudio'
export { usePreview } from './hooks/usePreview'
export { useRecorder } from './hooks/useRecorder'

export { SOUND_PRESETS, getPreset, renderPreset, previewPreset } from './lib/presets'
export { playSegment, stopPreview, previewPlaying, playDemoCue } from './lib/audio-preview'
export { downloadBlob, downloadWebp, downloadAudio, downloadBundle } from './lib/download'
export { listLibrary, saveToLibrary, removeFromLibrary, setFavorite, clearLibrary, libraryUsage } from './lib/library'
export {
  configureLibraryTransport,
  libraryTransportActive,
  listLocalLibrary,
  saveLocalSticker,
  removeLocalSticker,
  getLocalSticker,
  setLocalFavorite,
  clearLocalLibrary,
  localLibraryUsage,
  type LibraryTransport,
} from './lib/library'
export { formatBytes, formatClock, formatRelative, slugify, blobToBase64, base64ToBytes } from './lib/format'
export { sendErrorMessage } from './lib/send-errors'

export type {
  ChatStatus,
  Destination,
  SavedSticker,
  SendableSticker,
  SendResult,
  SoundAsset,
  SourceAsset,
  StudioProps,
  StickerSettings,
  PhoneBotBridge,
  PhoneBotConfig,
  PhoneBotPair,
  PhoneBotTest,
  WhatsAppAdapter,
} from './types'
