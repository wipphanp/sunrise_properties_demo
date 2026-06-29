/**
 * useFishAudioVoice Hook
 * React hook for managing Fish Audio custom voice state
 */

'use client'

import { useState, useEffect } from 'react'

interface UseFishAudioVoiceOptions {
  initialUseCustomVoice?: boolean
  initialVoiceId?: string
  persistToLocalStorage?: boolean
  localStorageKey?: string
}

interface UseFishAudioVoiceReturn {
  useCustomVoice: boolean
  setUseCustomVoice: (enabled: boolean) => void
  selectedVoiceId: string
  setSelectedVoiceId: (voiceId: string) => void
  reset: () => void
  getCallMetadata: () => {
    use_custom_voice: string
    custom_voice_id: string
  }
}

export function useFishAudioVoice(
  options: UseFishAudioVoiceOptions = {}
): UseFishAudioVoiceReturn {
  const {
    initialUseCustomVoice = false,
    initialVoiceId = '',
    persistToLocalStorage = true,
    localStorageKey = 'fish_audio_voice_preference',
  } = options

  const [useCustomVoice, setUseCustomVoiceState] = useState(initialUseCustomVoice)
  const [selectedVoiceId, setSelectedVoiceIdState] = useState(initialVoiceId)

  // Load from localStorage on mount
  useEffect(() => {
    if (persistToLocalStorage && typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem(localStorageKey)
        if (stored) {
          const { useCustomVoice: stored_use, voiceId: stored_id } = JSON.parse(stored)
          setUseCustomVoiceState(stored_use ?? initialUseCustomVoice)
          setSelectedVoiceIdState(stored_id ?? initialVoiceId)
        }
      } catch (error) {
        console.error('Failed to load Fish Audio voice preference:', error)
      }
    }
  }, [persistToLocalStorage, localStorageKey, initialUseCustomVoice, initialVoiceId])

  // Save to localStorage when values change
  useEffect(() => {
    if (persistToLocalStorage && typeof window !== 'undefined') {
      try {
        localStorage.setItem(
          localStorageKey,
          JSON.stringify({
            useCustomVoice,
            voiceId: selectedVoiceId,
          })
        )
      } catch (error) {
        console.error('Failed to save Fish Audio voice preference:', error)
      }
    }
  }, [useCustomVoice, selectedVoiceId, persistToLocalStorage, localStorageKey])

  const setUseCustomVoice = (enabled: boolean) => {
    setUseCustomVoiceState(enabled)
  }

  const setSelectedVoiceId = (voiceId: string) => {
    setSelectedVoiceIdState(voiceId)
  }

  const reset = () => {
    setUseCustomVoiceState(initialUseCustomVoice)
    setSelectedVoiceIdState(initialVoiceId)
    if (persistToLocalStorage && typeof window !== 'undefined') {
      localStorage.removeItem(localStorageKey)
    }
  }

  const getCallMetadata = () => {
    return {
      use_custom_voice: useCustomVoice ? 'true' : 'false',
      custom_voice_id: useCustomVoice ? selectedVoiceId : '',
    }
  }

  return {
    useCustomVoice,
    setUseCustomVoice,
    selectedVoiceId,
    setSelectedVoiceId,
    reset,
    getCallMetadata,
  }
}
