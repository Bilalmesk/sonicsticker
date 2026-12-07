import { ArrowRight, Check, ExternalLink, LoaderCircle, MessageCircle, RefreshCw, Send, Smartphone, Users, X } from 'lucide-react'
import * as QRCode from 'qrcode'
import { useEffect, useRef, useState } from 'react'
import { cn } from '../lib/cn'
import { sendErrorMessage } from '../lib/send-errors'
import type {
  ChatStatus,
  Destination,
  PhoneBotBridge,
  PhoneBotConfig,
  PhoneBotTest,
  SendableSticker,
  WhatsAppAdapter,
} from '../types'
import { Banner, Spinner } from './common'

const BOT_GUIDE = 'https://github.com/Bilalmesk/sonicsticker/blob/main/bot/README.md'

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
  phoneBot,
}: {
  open: boolean
  sticker: SendableSticker | null
  title?: string
  adapter: WhatsAppAdapter | null
  destination: Destination
  onDestination: (destination: Destination) => void
  onClose: () => void
  onInstallExtension?: () => void
  phoneBot?: PhoneBotBridge | null
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [status, setStatus] = useState<ChatStatus | null>(null)
  const [checking, setChecking] = useState(false)
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState<{ chat?: string | null; forwarding?: boolean; phone?: boolean; phoneSelf?: boolean } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [phoneConfig, setPhoneConfig] = useState<PhoneBotConfig | null>(null)
  const [phoneForm, setPhoneForm] = useState<PhoneBotConfig>({ url: '', token: '', to: '' })
  const [phoneSetup, setPhoneSetup] = useState(true)
  const [phoneTesting, setPhoneTesting] = useState(false)
  const [phoneTest, setPhoneTest] = useState<PhoneBotTest | null>(null)
  const [phoneSending, setPhoneSending] = useState(false)
  const [phoneError, setPhoneError] = useState<string | null>(null)
  const [phoneLinkOpen, setPhoneLinkOpen] = useState(false)
  const [phoneLinkNumber, setPhoneLinkNumber] = useState('')
  const [phonePairing, setPhonePairing] = useState(false)
  const [phonePairCode, setPhonePairCode] = useState<string | null>(null)
  const [phonePairError, setPhonePairError] = useState<string | null>(null)
  const [phoneQrImage, setPhoneQrImage] = useState<string | null>(null)

  const pairVisible = Boolean(
    !phoneSetup && phoneConfig && (phoneLinkOpen || (phoneTest?.ok && phoneTest.connected === false)),
  )

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.showModal()
      setSent(null)
      setError(null)
      setStatus(null)
      const stored = phoneBot?.load() ?? null
      setPhoneConfig(stored)
      setPhoneForm(stored ?? { url: '', token: '', to: '' })
      setPhoneSetup(!stored)
      setPhoneTest(null)
      setPhoneError(null)
      setPhoneLinkOpen(false)
      setPhoneLinkNumber('')
      setPhonePairCode(null)
      setPhonePairError(null)
      if (stored && phoneBot) {
        void phoneBot.test(stored).then((result) => setPhoneTest(result))
      }
      void refresh()
    } else if (!open && dialog.open) {
      dialog.close()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  useEffect(() => {
    const value = phoneTest?.qr
    if (!value) {
      setPhoneQrImage(null)
      return
    }
    let cancelled = false
    void QRCode.toDataURL(value, { margin: 1, width: 256, errorCorrectionLevel: 'M' })
      .then((url) => {
        if (!cancelled) setPhoneQrImage(url)
      })
      .catch(() => {
        if (!cancelled) setPhoneQrImage(null)
      })
    return () => {
      cancelled = true
    }
  }, [phoneTest?.qr])

  useEffect(() => {
    if (!pairVisible || !phoneBot || !phoneConfig) return
    let cancelled = false
    const poll = async () => {
      const result = await phoneBot.test(phoneConfig)
      if (cancelled || !result.ok) return
      setPhoneTest(result)
      if (result.connected) {
        setPhoneLinkOpen(false)
        setPhonePairCode(null)
        setPhoneSetup(false)
      }
    }
    void poll()
    const timer = window.setInterval(() => void poll(), 4000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [pairVisible, phoneBot, phoneConfig])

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
    if (sending || phoneSending) return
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

  const testPhone = async () => {
    if (!phoneBot) return
    setPhoneTesting(true)
    setPhoneTest(null)
    setPhoneError(null)
    try {
      const result = await phoneBot.test(phoneForm)
      setPhoneTest(result)
      if (result.ok) {
        phoneBot.save(phoneForm)
        setPhoneConfig(phoneForm)
        if (result.connected) {
          setPhoneSetup(false)
          setPhoneLinkOpen(false)
          setPhonePairCode(null)
        } else {
          setPhoneLinkOpen(true)
        }
      }
    } finally {
      setPhoneTesting(false)
    }
  }

  const pairPhone = async () => {
    if (!phoneBot) return
    setPhonePairing(true)
    setPhonePairError(null)
    try {
      const result = await phoneBot.pair(phoneLinkNumber, phoneForm)
      if (result.ok && result.code) {
        setPhonePairCode(result.code.replace(/(.{4})(?=.)/g, '$1 '))
        phoneBot.save(phoneForm)
        setPhoneConfig(phoneForm)
      } else {
        setPhonePairError(result.detail ?? 'The bot could not create a pairing code.')
      }
    } finally {
      setPhonePairing(false)
    }
  }

  const recheckLinked = async () => {
    if (!phoneBot) return
    const config = phoneConfig ?? phoneForm
    setPhoneTesting(true)
    setPhonePairError(null)
    try {
      const result = await phoneBot.test(config)
      setPhoneTest(result)
      if (result.ok && result.connected) {
        setPhoneLinkOpen(false)
        setPhonePairCode(null)
        setPhoneSetup(false)
      } else {
        setPhonePairError('WhatsApp has not confirmed the code yet. Give it a few seconds and check again.')
      }
    } finally {
      setPhoneTesting(false)
    }
  }

  const sendPhone = async () => {
    if (!sticker || !phoneBot || phoneSending) return
    setPhoneSending(true)
    setPhoneError(null)
    try {
      const result = await phoneBot.send(sticker, phoneForm)
      if (result.ok) {
        phoneBot.save(phoneForm)
        setPhoneConfig(phoneForm)
        const target = phoneForm.to?.trim()
        setSent({
          chat: target || result.chat || 'your WhatsApp',
          forwarding: false,
          phone: true,
          phoneSelf: !target,
        })
      } else {
        setPhoneError(result.detail ?? result.code ?? 'The companion bot could not send this sticker.')
        if (result.code === 'not-linked') setPhoneLinkOpen(true)
      }
    } catch (cause) {
      setPhoneError(cause instanceof Error ? cause.message : 'Could not reach the companion bot.')
    } finally {
      setPhoneSending(false)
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
              {sent.phone
                ? sent.phoneSelf
                  ? ' Open WhatsApp on this phone; it is in your own chat, ready to forward.'
                  : ' Open WhatsApp on this phone to see it in the chat.'
                : sent.forwarding
                  ? ' The forward sheet is open — pick who gets it next.'
                  : ' Tap the sticker to hear it.'}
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
              <div className="mb-4 space-y-3">
                {phoneBot ? (
                  <div className="border-2 border-ink bg-surface-2/40 p-3" data-testid="phone-bot-card">
                    <div className="flex items-start gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-lime">
                        <Smartphone className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-display text-[0.9rem] font-semibold leading-tight">Send from this phone</p>
                        <p className="mt-0.5 text-[0.68rem] leading-snug text-muted">
                          A self-hosted companion bot links WhatsApp as a device and sends the real sticker + sound. No extension needed.
                        </p>
                      </div>
                    </div>

                    {phoneSetup || !phoneConfig ? (
                      <div className="mt-3 grid gap-2">
                        <label className="block">
                          <span className="field-label">Bot URL</span>
                          <input
                            className="field text-[0.8rem]"
                            value={phoneForm.url}
                            onChange={(event) => setPhoneForm((current) => ({ ...current, url: event.target.value }))}
                            placeholder="https://your-bot.example.com"
                            inputMode="url"
                            autoComplete="off"
                            spellCheck={false}
                          />
                        </label>
                        <label className="block">
                          <span className="field-label">Bot token</span>
                          <input
                            className="field text-[0.8rem]"
                            type="password"
                            value={phoneForm.token}
                            onChange={(event) => setPhoneForm((current) => ({ ...current, token: event.target.value }))}
                            placeholder="Printed when the bot starts"
                            autoComplete="off"
                            spellCheck={false}
                          />
                        </label>
                        <label className="block">
                          <span className="field-label">Send to (optional)</span>
                          <input
                            className="field text-[0.8rem]"
                            value={phoneForm.to ?? ''}
                            onChange={(event) => setPhoneForm((current) => ({ ...current, to: event.target.value }))}
                            placeholder="Phone with country code. Blank = your own chat."
                            inputMode="tel"
                            autoComplete="off"
                          />
                        </label>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            className="btn btn-primary btn-sm flex-1"
                            onClick={() => void testPhone()}
                            disabled={phoneTesting}
                            data-testid="phone-test"
                          >
                            {phoneTesting ? <Spinner /> : <RefreshCw className="h-3.5 w-3.5" />}
                            Save & test
                          </button>
                          {phoneConfig ? (
                            <button type="button" className="btn btn-sm" onClick={() => setPhoneSetup(false)}>
                              Cancel
                            </button>
                          ) : null}
                        </div>
                        {phoneTest ? (
                          <p className={cn('text-[0.7rem] leading-snug', phoneTest.ok && phoneTest.connected ? 'text-[#2f8f56]' : 'text-coral')}>
                            {phoneTest.ok
                              ? phoneTest.connected
                                ? 'Connected. The bot is linked to WhatsApp.'
                                : 'The bot is reachable but WhatsApp is not linked yet. Scan its QR or use its pairing code.'
                              : phoneTest.detail ?? 'Could not test the bot.'}
                          </p>
                        ) : null}
                        <a
                          href={BOT_GUIDE}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[0.68rem] font-semibold underline decoration-dotted text-muted hover:text-ink"
                        >
                          How to run the companion bot <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    ) : (
                      <div className="mt-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate font-mono text-[0.58rem] uppercase tracking-[0.08em] text-muted">
                            {phoneConfig.url}
                            {phoneConfig.to ? ` · to ${phoneConfig.to}` : ' · to your own chat'}
                          </p>
                          {phoneTest?.ok && phoneTest.connected ? (
                            <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[0.55rem] uppercase tracking-wider text-[#2f8f56]">
                              <span className="h-1.5 w-1.5 rounded-full bg-[#39b86b]" /> connected
                            </span>
                          ) : null}
                        </div>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm mt-2 w-full"
                          onClick={() => void sendPhone()}
                          disabled={phoneSending || !sticker}
                          data-testid="phone-send"
                        >
                          {phoneSending ? <Spinner /> : <Send className="h-3.5 w-3.5" />}
                          {phoneSending ? 'Sending through the bot…' : 'Send from this phone'}
                        </button>
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => {
                                setPhoneSetup(true)
                                setPhoneTest(null)
                                setPhoneError(null)
                                setPhonePairCode(null)
                              }}
                              className="font-mono text-[0.56rem] uppercase tracking-wider text-muted underline decoration-dotted hover:text-ink"
                            >
                              Settings
                            </button>
                            {phoneTest?.ok && phoneTest.connected ? null : (
                              <button
                                type="button"
                                onClick={() => {
                                  setPhoneLinkOpen(true)
                                  setPhonePairError(null)
                                }}
                                className="font-mono text-[0.56rem] uppercase tracking-wider text-muted underline decoration-dotted hover:text-ink"
                                data-testid="phone-link"
                              >
                                Link WhatsApp
                              </button>
                            )}
                          </div>
                          <a
                            href={BOT_GUIDE}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-mono text-[0.56rem] uppercase tracking-wider text-muted underline decoration-dotted hover:text-ink"
                          >
                            Bot guide <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        </div>
                      </div>
                    )}
                    {!phoneSetup && phoneConfig && (phoneLinkOpen || (phoneTest?.ok && phoneTest.connected === false)) ? (
                      <div className="mt-3 border-t-2 border-line pt-3" data-testid="pair-card">
                        <div className="flex items-center justify-between gap-2">
                          <p className="eyebrow">Link this bot to WhatsApp</p>
                          <button
                            type="button"
                            onClick={() => {
                              setPhoneLinkOpen(false)
                              setPhonePairError(null)
                            }}
                            className="font-mono text-[0.56rem] uppercase tracking-wider text-muted underline decoration-dotted hover:text-ink"
                          >
                            Hide
                          </button>
                        </div>
                        <p className="mt-1 text-[0.7rem] leading-snug text-muted">
                          Scan this QR with the phone that has WhatsApp. On that phone: Settings → Linked devices →{' '}
                          <b className="text-ink">Link a device</b>.
                        </p>
                        {phoneQrImage ? (
                          <div className="mt-2 flex flex-col items-center gap-1.5">
                            <img
                              src={phoneQrImage}
                              alt="WhatsApp linking QR code"
                              className="h-52 w-52 border-2 border-ink bg-white p-1"
                              data-testid="pair-qr"
                            />
                            <p className="text-[0.6rem] leading-snug text-muted">
                              The QR refreshes by itself while this panel is open.
                            </p>
                          </div>
                        ) : (
                          <div className="mt-2 flex items-center gap-2 border-2 border-line bg-surface-2/30 px-3 py-2 text-[0.68rem] text-muted">
                            <Spinner /> Waiting for a fresh QR from WhatsApp…
                          </div>
                        )}
                        <div className="mt-3 flex items-center gap-2">
                          <span className="h-px flex-1 bg-line" />
                          <span className="font-mono text-[0.55rem] uppercase tracking-wider text-muted">
                            or use a pairing code
                          </span>
                          <span className="h-px flex-1 bg-line" />
                        </div>
                        {phonePairCode ? (
                          <>
                            <p className="mt-2 text-[0.7rem] leading-snug text-muted">
                              On the phone with WhatsApp, open Settings → Linked devices →{' '}
                              <b className="text-ink">Link with phone number instead</b>, then enter this code:
                            </p>
                            <p
                              className="mt-2 border-2 border-ink bg-lime/20 px-3 py-2 text-center font-mono text-xl font-semibold tracking-[0.18em]"
                              data-testid="pair-code"
                            >
                              {phonePairCode}
                            </p>
                            <div className="mt-2 flex gap-2">
                              <button
                                type="button"
                                className="btn btn-primary btn-sm flex-1"
                                onClick={() => void recheckLinked()}
                                disabled={phoneTesting}
                                data-testid="pair-recheck"
                              >
                                {phoneTesting ? <Spinner /> : <RefreshCw className="h-3.5 w-3.5" />}
                                I entered it
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={() => void pairPhone()}
                                disabled={phonePairing}
                              >
                                New code
                              </button>
                            </div>
                            <p className="mt-2 text-[0.6rem] leading-snug text-muted">
                              The code expires after a few minutes. The QR above is usually faster.
                            </p>
                          </>
                        ) : (
                          <>
                            <label className="mt-2 block">
                              <span className="field-label">WhatsApp number</span>
                              <input
                                className="field text-[0.8rem]"
                                value={phoneLinkNumber}
                                onChange={(event) => setPhoneLinkNumber(event.target.value)}
                                placeholder="+212 6…"
                                inputMode="tel"
                                autoComplete="tel"
                                spellCheck={false}
                              />
                            </label>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm mt-2 w-full"
                              onClick={() => void pairPhone()}
                              disabled={phonePairing}
                              data-testid="pair-get-code"
                            >
                              {phonePairing ? <Spinner /> : <Smartphone className="h-3.5 w-3.5" />}
                              Get pairing code
                            </button>
                            <p className="mt-2 text-[0.6rem] leading-snug text-muted">
                              If the bot is reconnecting, this can wait up to a minute before it answers.
                            </p>
                          </>
                        )}
                        {phonePairError ? (
                          <p className="mt-2 text-[0.68rem] leading-snug text-coral">{phonePairError}</p>
                        ) : null}
                      </div>
                    ) : null}
                    {phoneError ? (
                      <div className="mt-2">
                        <Banner tone="error" onClose={() => setPhoneError(null)}>
                          {phoneError}
                        </Banner>
                      </div>
                    ) : null}
                    <p className="mt-2 text-[0.6rem] leading-snug text-muted">
                      The bot needs an always-on host and a linked WhatsApp account. Use a secondary number if you are worried about account risk.
                    </p>
                  </div>
                ) : null}

                <div className="border-t-2 border-line pt-3">
                  <p className="eyebrow mb-2">On a computer</p>
                  <Banner tone="notice">The free extension sends to any open chat from desktop Chrome. It is not available in mobile browsers.</Banner>
                  <div className="mt-3 grid gap-2">
                    <button type="button" className="btn" onClick={onInstallExtension}>
                      Get the extension <ArrowRight className="h-4 w-4" />
                    </button>
                    {adapter?.openWhatsApp ? (
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => adapter.openWhatsApp?.()}>
                        <ExternalLink className="h-3.5 w-3.5" /> Open WhatsApp Web
                      </button>
                    ) : null}
                  </div>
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
