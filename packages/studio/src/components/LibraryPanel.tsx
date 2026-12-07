import { Download, LoaderCircle, Pause, Play, RefreshCw, Search, Send, Star, Trash2, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { cn } from '../lib/cn'
import { downloadBundle } from '../lib/download'
import { formatBytes, formatClock, formatRelative } from '../lib/format'
import { clearLibrary, libraryUsage, listLibrary, removeFromLibrary, setFavorite } from '../lib/library'
import { sendErrorMessage } from '../lib/send-errors'
import type { Destination, SavedSticker, SendableSticker, StickerSettings, WhatsAppAdapter } from '../types'
import { usePreview } from '../hooks/usePreview'
import { Banner, Spinner } from './common'

const DESTINATION_LABEL: Record<Destination, string> = {
  'open-chat': 'open chat',
  'own-chat': 'myself',
  'own-chat-forward': 'myself + forward',
}

function SavedItem({
  record,
  settings,
  adapter,
  sending,
  onSend,
  onDelete,
  onFavorite,
}: {
  record: SavedSticker
  settings: StickerSettings
  adapter: WhatsAppAdapter | null
  sending: boolean
  onSend: (record: SavedSticker) => void
  onDelete: (record: SavedSticker) => void
  onFavorite: (record: SavedSticker) => void
}) {
  const preview = usePreview()
  const url = useMemo(() => URL.createObjectURL(record.webp), [record.webp])
  useEffect(() => () => URL.revokeObjectURL(url), [url])

  const bundleSettings: StickerSettings = {
    ...settings,
    packName: record.packName || record.title,
    publisher: record.publisher || settings.publisher,
  }

  return (
    <article className="group flex min-w-0 flex-col border-2 border-ink bg-surface shadow-[3px_3px_0_0_var(--ink)]">
      <div className="relative aspect-square overflow-hidden border-b-2 border-ink bg-stage">
        <img src={url} alt={record.title} className="h-full w-full object-contain" loading="lazy" />
        <button
          type="button"
          onClick={() => void preview.toggle(record.audio, 0, record.seconds)}
          className="absolute bottom-2 left-2 flex h-8 w-8 items-center justify-center rounded-full border-2 border-ink bg-lime text-lime-ink transition hover:scale-105"
          aria-label={preview.playing ? `Stop ${record.title}` : `Play ${record.title}`}
        >
          {preview.playing ? <Pause className="h-3.5 w-3.5 fill-current" /> : <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />}
        </button>
        <span className="absolute right-2 top-2 border border-ink bg-paper px-1.5 py-0.5 font-mono text-[0.55rem] uppercase tracking-wider text-ink">
          {formatClock(record.seconds, true)}
        </span>
        <button
          type="button"
          onClick={() => onFavorite(record)}
          className={cn(
            'absolute left-2 top-2 flex h-7 w-7 items-center justify-center rounded-full border-2 border-ink transition',
            record.favorite ? 'bg-coral text-[#21100a]' : 'bg-paper/85 text-ink hover:bg-lime',
          )}
          aria-label={record.favorite ? `Remove ${record.title} from favourites` : `Favourite ${record.title}`}
          aria-pressed={record.favorite}
        >
          <Star className={cn('h-3.5 w-3.5', record.favorite && 'fill-current')} />
        </button>
      </div>
      <div className="flex flex-1 flex-col p-2">
        <p className="truncate font-display text-[0.8rem] font-semibold leading-tight" title={record.title}>
          {record.title}
        </p>
        <p className="mt-0.5 font-mono text-[0.55rem] uppercase tracking-[0.1em] text-muted">
          {formatRelative(record.createdAt)} · {record.side}px
        </p>
        <div className="mt-auto flex items-center gap-1 pt-2">
          <button
            type="button"
            onClick={() => onSend(record)}
            disabled={sending || !adapter}
            className="btn btn-sm min-w-0 flex-1 gap-1 px-1.5 text-[0.68rem]"
            title={adapter ? `Send to ${DESTINATION_LABEL[settings.destination]}` : 'Install the extension to send'}
          >
            {sending ? <LoaderCircle className="h-3 w-3 animate-spin" /> : <Send className="h-3 w-3" />}
            <span className="truncate">Send</span>
          </button>
          <button
            type="button"
            onClick={() => void downloadBundle(record, bundleSettings)}
            className="icon-btn h-7 w-7 border-[1.5px]"
            aria-label={`Download ${record.title} as a zip`}
            title="Download sticker + sound (.zip)"
          >
            <Download className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(record)}
            className="icon-btn h-7 w-7 border-[1.5px] hover:bg-coral"
            aria-label={`Delete ${record.title}`}
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      </div>
    </article>
  )
}

export function LibraryPanel({
  adapter,
  settings,
  onSettingsChange,
  onClose,
}: {
  adapter: WhatsAppAdapter | null
  settings: StickerSettings
  onSettingsChange: (patch: Partial<StickerSettings>) => void
  onClose: () => void
}) {
  const [items, setItems] = useState<SavedSticker[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [onlyFavorites, setOnlyFavorites] = useState(false)
  const [sendingId, setSendingId] = useState<string | null>(null)
  const [banner, setBanner] = useState<{ tone: 'error' | 'success' | 'notice'; text: string } | null>(null)
  const [usage, setUsage] = useState<{ usage: number; quota: number } | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setItems(await listLibrary())
      setUsage(await libraryUsage())
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    const onChange = () => void load()
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load()
    }
    window.addEventListener('sonicsticker:library-changed', onChange)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener('sonicsticker:library-changed', onChange)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [load])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return items.filter((item) => {
      if (onlyFavorites && !item.favorite) return false
      if (needle && !item.title.toLowerCase().includes(needle)) return false
      return true
    })
  }, [items, onlyFavorites, query])

  const send = async (record: SavedSticker) => {
    if (!adapter) {
      setBanner({ tone: 'error', text: sendErrorMessage('extension-missing') })
      return
    }
    setSendingId(record.id)
    setBanner(null)
    try {
      const result = await adapter.send(record, settings.destination)
      if (result.ok) {
        setBanner({
          tone: 'success',
          text: result.forwarding
            ? 'Sent to your chat. Pick who gets it in WhatsApp’s forward sheet.'
            : `Sent${result.chat ? ` to ${result.chat}` : ''}. Tap it in WhatsApp to hear it.`,
        })
      } else {
        setBanner({ tone: 'error', text: sendErrorMessage(result.code, result.detail) })
      }
    } catch (cause) {
      setBanner({ tone: 'error', text: cause instanceof Error ? cause.message : 'Could not reach WhatsApp Web.' })
    } finally {
      setSendingId(null)
    }
  }

  const remove = async (record: SavedSticker) => {
    if (!window.confirm(`Delete “${record.title}” from this device?`)) return
    await removeFromLibrary(record.id)
    setItems((current) => current.filter((item) => item.id !== record.id))
  }

  const favourite = async (record: SavedSticker) => {
    const next = await setFavorite(record.id, !record.favorite)
    if (next) setItems((current) => current.map((item) => (item.id === next.id ? next : item)))
  }

  const wipe = async () => {
    if (!window.confirm('Delete every saved sticker on this device? This cannot be undone.')) return
    await clearLibrary()
    setItems([])
    setBanner({ tone: 'notice', text: 'Your library is empty.' })
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-paper">
      <div className="flex items-start gap-2 border-b-2 border-ink bg-surface px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="eyebrow">On this device</p>
          <h2 className="mt-0.5 font-display text-xl font-semibold tracking-[-0.03em]">Your sticker library</h2>
          <p className="mt-1 text-[0.62rem] leading-snug text-muted">
            Shared with the web studio when extension 0.3+ is connected. Reload the site after installing or updating it.
          </p>
        </div>
        <button type="button" onClick={onClose} className="icon-btn h-8 w-8" aria-label="Back to the studio">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="border-b-2 border-line px-4 py-2.5">
        <div className="flex items-center gap-1.5">
          <label className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search your stickers"
              className="field min-h-9 pl-8 text-[0.8rem]"
              aria-label="Search saved stickers"
            />
          </label>
          <button
            type="button"
            onClick={() => setOnlyFavorites((value) => !value)}
            className={cn('icon-btn h-9 w-9 border-2', onlyFavorites && 'bg-coral')}
            aria-pressed={onlyFavorites}
            aria-label="Show favourites only"
          >
            <Star className={cn('h-4 w-4', onlyFavorites && 'fill-current')} />
          </button>
          <button type="button" onClick={() => void load()} className="icon-btn h-9 w-9 border-2" aria-label="Refresh library">
            {loading ? <Spinner /> : <RefreshCw className="h-4 w-4" />}
          </button>
        </div>
        <div className="mt-2 flex items-center justify-between gap-2">
          <p className="font-mono text-[0.58rem] uppercase tracking-[0.12em] text-muted">
            {items.length} saved · sends to {DESTINATION_LABEL[settings.destination]}
          </p>
          <label className="flex items-center gap-1.5 text-[0.62rem] text-muted">
            <span className="sr-only">Send saved stickers to</span>
            <select
              value={settings.destination}
              onChange={(event) => onSettingsChange({ destination: event.target.value as Destination })}
              className="border border-line bg-surface px-1.5 py-1 font-mono text-[0.58rem] uppercase tracking-wider"
            >
              <option value="open-chat">open chat</option>
              <option value="own-chat">myself</option>
              <option value="own-chat-forward">myself + forward</option>
            </select>
          </label>
        </div>
      </div>

      {banner ? (
        <div className="px-4 pt-3">
          <Banner tone={banner.tone} onClose={() => setBanner(null)}>
            {banner.text}
          </Banner>
        </div>
      ) : null}

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {loading && items.length === 0 ? (
          <div className="flex items-center justify-center gap-2 py-16 text-muted">
            <Spinner /> Reading your library…
          </div>
        ) : filtered.length === 0 ? (
          <div className="mx-auto max-w-[260px] py-12 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border-2 border-dashed border-ink/30">
              <Star className="h-6 w-6 opacity-30" />
            </div>
            <p className="mt-3 font-display text-lg font-semibold">{items.length ? 'Nothing matches' : 'No stickers yet'}</p>
            <p className="mt-1 text-[0.78rem] leading-snug text-muted">
              {items.length ? 'Try another search, or turn favourites off.' : 'Every sticker you make is saved here, on this device only.'}
            </p>
            {!items.length ? (
              <button type="button" onClick={onClose} className="btn btn-primary btn-sm mt-4">
                Make the first one
              </button>
            ) : null}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {filtered.map((record) => (
              <SavedItem
                key={record.id}
                record={record}
                settings={settings}
                adapter={adapter}
                sending={sendingId === record.id}
                onSend={(item) => void send(item)}
                onDelete={(item) => void remove(item)}
                onFavorite={(item) => void favourite(item)}
              />
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 border-t-2 border-line px-4 py-2">
        <p className="font-mono text-[0.56rem] uppercase tracking-[0.12em] text-muted">
          {usage ? `${formatBytes(usage.usage)} on this device` : 'Local only'}
        </p>
        <div className="flex items-center gap-2">
          {items.length ? (
            <button type="button" onClick={() => void wipe()} className="font-mono text-[0.58rem] uppercase tracking-wider text-muted underline decoration-dotted hover:text-coral">
              Clear all
            </button>
          ) : null}
          <button type="button" onClick={onClose} className="btn btn-sm">
            Create
          </button>
        </div>
      </div>
    </div>
  )
}
