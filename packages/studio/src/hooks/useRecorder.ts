import { useCallback, useEffect, useRef, useState } from 'react'

export type RecorderState = 'idle' | 'starting' | 'recording' | 'processing'

function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4']
  return candidates.find((type) => MediaRecorder.isTypeSupported(type))
}

export function useRecorder(onRecorded: (blob: Blob) => Promise<void> | void, maxSeconds = 30) {
  const [state, setState] = useState<RecorderState>('idle')
  const [seconds, setSeconds] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const startedAtRef = useRef(0)
  const timerRef = useRef<number | null>(null)
  const autoStopRef = useRef(false)
  const callbackRef = useRef(onRecorded)
  callbackRef.current = onRecorded

  const cleanupStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
  }, [])

  const stopTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const stop = useCallback(() => {
    const recorder = recorderRef.current
    if (recorder && recorder.state !== 'inactive') recorder.stop()
  }, [])

  const start = useCallback(async () => {
    if (state !== 'idle') return
    setError(null)
    setSeconds(0)
    setState('starting')
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser cannot record audio.')
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      })
      streamRef.current = stream
      const mimeType = pickMimeType()
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream)
      recorderRef.current = recorder
      chunksRef.current = []
      autoStopRef.current = false
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data)
      }
      recorder.onerror = () => {
        setError('The recorder hit a problem. Try again.')
        stopTimer()
        cleanupStream()
        setState('idle')
      }
      recorder.onstop = async () => {
        stopTimer()
        cleanupStream()
        const type = recorder.mimeType || 'audio/webm'
        const blob = new Blob(chunksRef.current, { type })
        chunksRef.current = []
        if (blob.size < 800) {
          setError('That recording was too short. Hold the button a little longer.')
          setState('idle')
          return
        }
        setState('processing')
        try {
          await callbackRef.current(blob)
        } finally {
          setState('idle')
          setSeconds(0)
        }
      }
      recorder.start(200)
      startedAtRef.current = Date.now()
      setState('recording')
      timerRef.current = window.setInterval(() => {
        const elapsed = (Date.now() - startedAtRef.current) / 1000
        setSeconds(elapsed)
        if (elapsed >= maxSeconds && !autoStopRef.current) {
          autoStopRef.current = true
          stop()
        }
      }, 100)
    } catch (cause) {
      cleanupStream()
      setState('idle')
      const name = (cause as { name?: string })?.name
      setError(
        name === 'NotAllowedError'
          ? 'Microphone access was blocked. Allow it in the browser and try again.'
          : name === 'NotFoundError'
            ? 'No microphone was found.'
            : cause instanceof Error
              ? cause.message
              : 'Could not start the microphone.',
      )
    }
  }, [cleanupStream, maxSeconds, state, stop, stopTimer])

  useEffect(() => {
    return () => {
      stopTimer()
      const recorder = recorderRef.current
      if (recorder && recorder.state !== 'inactive') recorder.stop()
      cleanupStream()
    }
  }, [cleanupStream, stopTimer])

  return { state, seconds, error, start, stop, setError }
}
