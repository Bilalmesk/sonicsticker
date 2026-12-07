import { useCallback, useEffect, useRef, useState } from 'react'
import { previewPlaying, playSegment, stopPreview, subscribePreview } from '../lib/audio-preview'

export function usePreview() {
  const [playing, setPlaying] = useState(() => previewPlaying())

  useEffect(() => {
    setPlaying(previewPlaying())
    return subscribePreview(() => setPlaying(previewPlaying()))
  }, [])

  const toggle = useCallback(async (blob: Blob, start: number, duration: number) => {
    if (previewPlaying()) {
      stopPreview()
      return
    }
    await playSegment(blob, start, duration)
  }, [])

  const play = useCallback(async (blob: Blob, start: number, duration: number) => {
    if (previewPlaying()) stopPreview()
    await playSegment(blob, start, duration)
  }, [])

  return { playing, toggle, play, stop: stopPreview }
}

/** A tiny delayed flag for buttons that should not flash "working" on fast machines. */
export function useDelayedFlag(value: boolean, delay = 220): boolean {
  const [shown, setShown] = useState(false)
  const timer = useRef<number | null>(null)
  useEffect(() => {
    if (timer.current !== null) window.clearTimeout(timer.current)
    if (value) {
      timer.current = window.setTimeout(() => setShown(true), delay)
    } else {
      setShown(false)
    }
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current)
    }
  }, [value, delay])
  return shown
}
