import { ArrowRight, Check, ExternalLink, LoaderCircle, MessageCircle, RefreshCw, Send, Smartphone, Users, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cn } from '../lib/cn'
import { sendErrorMessage } from '../lib/send-errors'
import type { ChatStatus, Destination, SendableSticker, WhatsAppAdapter } from '../types'
import { Banner, Spinner } from './common'

const DESTINATIONS: { value: Destination; label: string; hint: string; icon: typeof MessageCircle }[] = [
  { value: 'open-chat', label: 'The open chat', hint: 'Straight into the conversation on screen.', icon: MessageCircle },
  { value: 'own-chat', label: 'Message yourself', hint: 'Lands in your own chat, ready to keep.', icon: Smartphone },
  { value: 'own-chat-forward', label: 'Myself, then forward', hint: 'Pick several people in WhatsApp’s forward sheet.', icon: Users },
]

export function SendDialog({
  open,
  sticker,
  title,
  adapter,
  destination,
  onDestination,
  onClose,
  onInstallExtension,
}: {
  open: boolean
  sticker: SendableSticker | null
  title?: string
  adapter: WhatsAppAdapter | null
  destination: Destination
  onDestination: (destination: Destination) => void
  onClose: () => void
  onInstallExtension?: () => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [status, setStatus] = useState<ChatStatus | null>(null)
  const [checking, setChecking] = useState(false)
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState<{ chat?: string | null; forwarding?: boolean } | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.showModal()
      setSent(null)
      setError(null)
      setStatus(null)
      void refresh()
    } else if (!open && dialog.open) {
      dialog.close()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  async function refresh() {
    setChecking(true)
    setError(null)
    try {
      if (!adapter) {
        setStatus({ ready: false, reason: 'extension-missing' })
        return
      }
      const next = await adapter.status()
      setStatus(next)
    } catch {
      setStatus({ ready: false, reason: 'content-missing' })
    } finally {
      setChecking(false)
    }
  }

  const close = () => {
    if (sending) return
    onClose()
  }

  const send = async () => {
    if (!sticker || !adapter || sending) return
    setSending(true)
    setError(null)
    try {
      const result = await adapter.send(sticker, destination)
      if (result.ok) {
        setSent({ chat: result.chat ?? status?.chat ?? null, forwarding: result.forwarding })
      } else {
        setError(sendErrorMessage(result.code, result.detail))
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not reach WhatsApp Web.')
    } finally {
      setSending(false)
    }
  }

  const missingExtension = !adapter || status?.reason === 'extension-missing'
  const noTab = status?.reason === 'no-tab'
  const ready = Boolean(status?.ready) && !missingExtension
  const destinationMeta = DESTINATIONS.find((entry) => entry.value === destination) ?? DESTINATIONS[0]!
  const chatLabel = status?.chat ? `${status.chat}${status.isGroup ? ' · group' : ''}` : null

  return (
    <dialog
      ref={dialogRef}
      className="sonic-dialog"
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) close()
      }}
      aria-labelledby="send-title"
    >
      <div className="w-[min(92vw,440px)] border-2 border-ink bg-paper text-ink shadow-[10px_10px_0_0_var(--ink)]">
        <div className="flex items-start gap-3 border-b-2 border-ink bg-surface px-4 py-3.5">
          <div className="min-w-0 flex-1">
            <p className="eyebrow">Ready to land</p>
            <h2 id="send-title" className="mt-0.5 font-display text-xl font-semibold tracking-[-0.03em]">
              {sent ? 'Sticker sent' : 'Send to WhatsApp'}
            </h2>
            {title ? <p className="mt-0.5 truncate text-[0.72rem] text-muted">{title}</p> : null}
          </div>
          <button type="button" onClick={close} className="icon-btn h-8 w-8 shrink-0" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        {sent ? (
          <div className="p-5">
            <div className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-ink bg-lime text-lime-ink">
              <Check className="h-7 w-7" strokeWidth={3} />
            </div>
            <p className="mt-4 font-display text-lg font-semibold">It’s in WhatsApp.</p>
            <p className="mt-1 text-[0.82rem] leading-relaxed text-muted">
              Sent to {sent.chat ? <b className="text-ink">{sent.chat}</b> : 'the open conversation'}.
              {sent.forwarding ? ' The forward sheet is open — pick who gets it next.' : ' Tap the sticker to hear it.'}
            </p>
            <div className="mt-5 flex gap-2">
              <button type="button" className="btn btn-primary flex-1" onClick={close}>
                Done
              </button>
              <button
                type="button"
                className="btn flex-1"
                onClick={() => {
                  setSent(null)
                  void refresh()
                }}
              >
                Send again
              </button>
            </div>
          </div>
        ) : (
          <div className="max-h-[70vh] overflow-y-auto p-4">
            {missingExtension ? (
              <div className="mb-4">
                <Banner tone="notice">The extension is the bridge to WhatsApp Web. It is free and takes one load-unpacked step.</Banner>
                <div className="mt-3 grid gap-2">
                  <button type="button" className="btn btn-primary" onClick={onInstallExtension}>
                    Get the extension <ArrowRight className="h-4 w-4" />
                  </button>
                  {adapter?.openWhatsApp ? (
                    <button type="button" className="btn" onClick={() => adapter.openWhatsApp?.()}>
                      <ExternalLink className="h-4 w-4" /> Open WhatsApp Web
                    </button>
                  ) : null}
                </div>
              </div>
            ) : (
              <>
                <div className="mb-4 flex items-center justify-between gap-2 border-2 border-line bg-surface-2/40 px-3 py-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={cn(
                        'h-2 w-2 shrink-0 rounded-full',
                        checking ? 'bg-muted' : ready ? 'bg-[#39b86b]' : 'bg-coral',
                      )}
                      aria-hidden="true"
                    />
                    <p className="truncate text-[0.74rem]">
                      {checking
                        ? 'Checking WhatsApp Web…'
                        : ready
                          ? chatLabel
                            ? `Open chat: ${chatLabel}`
                            : 'WhatsApp Web is connected'
                          : noTab
                            ? 'No WhatsApp Web tab found'
                            : 'WhatsApp Web is not ready'}
                    </p>
                  </div>
                  <button type="button" onClick={() => void refresh()} className="shrink-0 text-muted hover:text-ink" aria-label="Check again">
                    {checking ? <Spinner className="h-3.5 w-3.5" /> : <RefreshCw className="h-3.5 w-3.5" />}
                  </button>
                </div>

                {noTab ? (
                  <div className="mb-4 border-2 border-line bg-surface-2/30 p-3">
                    <p className="text-[0.78rem] text-muted">Open WhatsApp Web, sign in, and open the chat. Then come back and check again.</p>
                    <div className="mt-2.5 flex gap-2">
                      <button type="button" className="btn btn-sm" onClick={() => adapter?.openWhatsApp?.()}>
                        <ExternalLink className="h-3.5 w-3.5" /> Open WhatsApp Web
                      </button>
                      <button type="button" className="btn btn-sm btn-ghost" onClick={() => void refresh()}>
                        Check again
                      </button>
                    </div>
                  </div>
                ) : null}

                {!ready && !noTab ? (
                  <div className="mb-4 border-2 border-coral/60 bg-coral/5 p-3 text-[0.78rem]">
                    <p>Finish signing in to WhatsApp Web, open a chat, then check again.</p>
                    {adapter?.reloadWhatsApp ? (
                      <button type="button" className="btn btn-sm mt-2" onClick={() => void adapter.reloadWhatsApp?.()}>
                        <RefreshCw className="h-3.5 w-3.5" /> Reload WhatsApp tab
                      </button>
                    ) : null}
                  </div>
                ) : null}

                <fieldset disabled={sending}>
                  <legend className="eyebrow mb-2">Where should it go?</legend>
                  <div className="grid gap-1.5">
                    {DESTINATIONS.map((entry) => {
                      const Icon = entry.icon
                      const active = destination === entry.value
                      return (
                        <label
                          key={entry.value}
                          className={cn(
                            'flex cursor-pointer items-start gap-2.5 border-2 p-2.5 transition',
                            active ? 'border-ink bg-lime/20' : 'border-line bg-surface hover:border-ink/50',
                          )}
                        >
                          <input
                            type="radio"
                            name="destination"
                            value={entry.value}
                            checked={active}
                            onChange={() => onDestination(entry.value)}
                            className="sr-only"
                          />
                          <span
                            className={cn(
                              'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-ink',
                              active ? 'bg-lime' : 'bg-surface',
                            )}
                          >
                            <Icon className="h-3.5 w-3.5" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block font-display text-[0.82rem] font-semibold leading-tight">{entry.label}</span>
                            <span className="block text-[0.68rem] leading-snug text-muted">{entry.hint}</span>
                          </span>
                          <span
                            className={cn(
                              'mt-1.5 h-3 w-3 shrink-0 rounded-full border-2 border-ink',
                              active ? 'bg-ink' : 'bg-transparent',
                            )}
                            aria-hidden="true"
                          />
                        </label>
                      )
                    })}
                  </div>
                </fieldset>

                {error ? (
                  <div className="mt-3">
                    <Banner tone="error">{error}</Banner>
                  </div>
                ) : null}

                <p className="mt-3 text-[0.68rem] leading-snug text-muted">
                  The person receiving it needs a WhatsApp version that plays sound stickers. On older versions they will see the animation
                  without audio.
                </p>

                <button type="button" onClick={() => void send()} disabled={!sticker || !ready || sending} className="btn btn-primary mt-4 w-full">
                  {sending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  {sending ? 'Sending through WhatsApp Web…' : `Send to ${destinationMeta.label.toLowerCase()}`}
                </button>
                {sending ? (
                  <p role="status" className="mt-2 text-center font-mono text-[0.62rem] uppercase tracking-[0.14em] text-muted">
                    Uploading sound · packing sticker · talking to WhatsApp
                  </p>
                ) : null}
              </>
            )}
          </div>
        )}
      </div>
    </dialog>
  )
}
