import { useCallback, useEffect, useRef, useState } from 'react'
import { requestMandarinTTS } from '../services/api'

export function useMandarinTTS() {
  const [loadingKey, setLoadingKey] = useState<string | null>(null)
  const [speakingKey, setSpeakingKey] = useState<string | null>(null)
  const [engine, setEngine] = useState<'edge' | 'browser' | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const audioUrlRef = useRef<string | null>(null)

  const stop = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.src = ''
      audioRef.current = null
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current)
      audioUrlRef.current = null
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
    setLoadingKey(null)
    setSpeakingKey(null)
  }, [])

  useEffect(() => {
    return () => {
      stop()
    }
  }, [stop])

  const speak = useCallback(
    async (key: string, text: string, voice = 'zh-CN-YunxiNeural') => {
      // 点击正在朗读的同一条则停止
      if (speakingKey === key || loadingKey === key) {
        stop()
        return
      }

      stop()
      const clean = text.trim()
      if (!clean) return

      setLoadingKey(key)
      try {
        const blob = await requestMandarinTTS(clean, voice)
        const url = URL.createObjectURL(blob)
        const audio = new Audio(url)
        audioRef.current = audio
        audioUrlRef.current = url

        audio.onended = () => {
          setSpeakingKey(null)
        }
        audio.onerror = () => {
          setSpeakingKey(null)
        }

        setLoadingKey(null)
        setSpeakingKey(key)
        setEngine('edge')
        await audio.play()
      } catch {
        // 后端离线或语音服务不可达时，自动平滑回退到浏览器原生普通话朗读
        setLoadingKey(null)
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          const utter = new SpeechSynthesisUtterance(clean)
          utter.lang = 'zh-CN'
          utter.rate = 1.0
          utter.onend = () => setSpeakingKey(null)
          utter.onerror = () => setSpeakingKey(null)
          setSpeakingKey(key)
          setEngine('browser')
          window.speechSynthesis.speak(utter)
        }
      }
    },
    [loadingKey, speakingKey, stop],
  )

  return {
    loadingKey,
    speakingKey,
    engine,
    speak,
    stop,
  }
}
