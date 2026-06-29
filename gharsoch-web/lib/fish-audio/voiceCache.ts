/**
 * Voice Cache Service
 * In-memory cache for trained voices to reduce API calls
 */

import type { VoiceModel } from './types'
import { FISH_AUDIO_CONFIG } from './config'

interface CacheEntry {
  data: VoiceModel[]
  timestamp: number
}

class VoiceCache {
  private cache = new Map<string, CacheEntry>()
  private ttl: number

  constructor(ttl = FISH_AUDIO_CONFIG.VOICE_CACHE_TTL) {
    this.ttl = ttl
  }

  /**
   * Get cached voices
   */
  get(key: string): VoiceModel[] | null {
    const entry = this.cache.get(key)

    if (!entry) {
      return null
    }

    // Check if cache is expired
    if (Date.now() - entry.timestamp > this.ttl) {
      this.cache.delete(key)
      return null
    }

    return entry.data
  }

  /**
   * Set voices in cache
   */
  set(key: string, voices: VoiceModel[]): void {
    this.cache.set(key, {
      data: voices,
      timestamp: Date.now(),
    })
  }

  /**
   * Invalidate cache for a key
   */
  invalidate(key: string): void {
    this.cache.delete(key)
  }

  /**
   * Clear all cache
   */
  clear(): void {
    this.cache.clear()
  }

  /**
   * Get cache size
   */
  size(): number {
    return this.cache.size
  }

  /**
   * Get cache statistics
   */
  stats(): {
    size: number
    keys: string[]
    oldestEntry: number | null
    newestEntry: number | null
  } {
    const entries = Array.from(this.cache.entries())
    
    if (entries.length === 0) {
      return {
        size: 0,
        keys: [],
        oldestEntry: null,
        newestEntry: null,
      }
    }

    const timestamps = entries.map(([, entry]) => entry.timestamp)

    return {
      size: entries.length,
      keys: entries.map(([key]) => key),
      oldestEntry: Math.min(...timestamps),
      newestEntry: Math.max(...timestamps),
    }
  }
}

// Singleton instance
export const voiceCache = new VoiceCache()

/**
 * Cache key generators
 */
export const CacheKeys = {
  trainedVoices: () => 'trained_voices',
  userVoices: (userId: string) => `user_voices:${userId}`,
  voiceDetails: (voiceId: string) => `voice:${voiceId}`,
  voicesByTag: (tag: string) => `voices_by_tag:${tag}`,
} as const
