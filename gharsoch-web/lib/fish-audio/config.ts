/**
 * Fish Audio Configuration
 * Centralized configuration for Fish Audio TTS integration
 */

export const FISH_AUDIO_CONFIG = {
  // API Configuration
  API_BASE_URL: 'https://api.fish.audio',
  API_TIMEOUT: 60000, // 60 seconds
  MAX_RETRIES: 3,
  RETRY_DELAY: 2000, // 2 seconds

  // TTS Configuration
  DEFAULT_MODEL: 's2-pro',
  AVAILABLE_MODELS: ['s2-pro', 's1'] as const,
  DEFAULT_FORMAT: 'pcm' as const, // PCM for LiveKit compatibility
  AVAILABLE_FORMATS: ['mp3', 'wav', 'pcm', 'opus', 'flac'] as const,
  DEFAULT_SAMPLE_RATE: 24000,
  DEFAULT_LATENCY: 'balanced' as const,
  AVAILABLE_LATENCY_MODES: ['normal', 'balanced'] as const,

  // Prosody Configuration
  DEFAULT_PROSODY: {
    speed: 1.1, // 10% faster for broker pace
    volume: 0, // 0 dB
  },
  MIN_SPEED: 0.5,
  MAX_SPEED: 2.0,
  MIN_VOLUME: -20.0,
  MAX_VOLUME: 20.0,

  // Voice Model Configuration
  DEFAULT_VISIBILITY: 'private' as const,
  AVAILABLE_VISIBILITY: ['private', 'public', 'unlist'] as const,
  DEFAULT_TRAIN_MODE: 'fast' as const,
  AVAILABLE_TRAIN_MODES: ['fast', 'full'] as const,

  // Audio File Constraints
  MAX_AUDIO_FILE_SIZE: 50 * 1024 * 1024, // 50 MB
  MIN_AUDIO_DURATION: 10, // seconds
  MAX_AUDIO_DURATION: 30, // seconds
  SUPPORTED_AUDIO_FORMATS: ['wav', 'mp3', 'm4a', 'opus', 'flac'] as const,

  // Text Constraints
  MIN_TEXT_LENGTH: 1,
  MAX_TEXT_LENGTH: 5000,

  // Training Configuration
  TRAINING_POLL_INTERVAL: 2000, // 2 seconds
  TRAINING_TIMEOUT: 300000, // 5 minutes
  MAX_POLL_ATTEMPTS: 150, // 5 minutes at 2s intervals

  // Pagination
  DEFAULT_PAGE_SIZE: 20,
  MAX_PAGE_SIZE: 100,

  // Cache Configuration
  VOICE_CACHE_TTL: 300000, // 5 minutes
  TRAINED_VOICES_CACHE_KEY: 'fish_audio:trained_voices',
} as const

/**
 * Get Fish Audio API key from environment
 */
export function getFishApiKey(): string {
  const apiKey = process.env.FISH_API_KEY || process.env.NEXT_PUBLIC_FISH_API_KEY
  
  if (!apiKey) {
    throw new Error(
      'FISH_API_KEY environment variable is required. ' +
      'Get your API key from https://fish.audio/app/api-keys'
    )
  }

  return apiKey
}

/**
 * Check if Fish Audio is enabled
 */
export function isFishAudioEnabled(): boolean {
  return process.env.USE_FISH_AUDIO === 'true' || Boolean(process.env.FISH_DEFAULT_VOICE_ID)
}

/**
 * Check if a default Fish Audio voice is configured
 */
export function hasDefaultVoiceId(): boolean {
  const voiceId = process.env.FISH_DEFAULT_VOICE_ID
  return Boolean(voiceId && voiceId.trim().length > 0)
}

/**
 * Get default Fish Audio voice ID
 */
export function getDefaultFishVoiceId(): string | null {
  return process.env.FISH_DEFAULT_VOICE_ID || null
}

/**
 * Get Fish Audio model
 */
export function getFishModel(): string {
  return process.env.FISH_TTS_MODEL || FISH_AUDIO_CONFIG.DEFAULT_MODEL
}

/**
 * Validate audio file size
 */
export function validateAudioFileSize(sizeBytes: number): { valid: boolean; error?: string } {
  if (sizeBytes > FISH_AUDIO_CONFIG.MAX_AUDIO_FILE_SIZE) {
    return {
      valid: false,
      error: `File size exceeds maximum of ${FISH_AUDIO_CONFIG.MAX_AUDIO_FILE_SIZE / 1024 / 1024}MB`,
    }
  }
  return { valid: true }
}

/**
 * Validate audio format
 */
export function validateAudioFormat(
  fileName: string
): { valid: boolean; format?: string; error?: string } {
  const ext = fileName.split('.').pop()?.toLowerCase()

  if (!ext) {
    return { valid: false, error: 'File has no extension' }
  }

  if (!FISH_AUDIO_CONFIG.SUPPORTED_AUDIO_FORMATS.includes(ext as any)) {
    return {
      valid: false,
      error: `Unsupported format. Supported: ${FISH_AUDIO_CONFIG.SUPPORTED_AUDIO_FORMATS.join(', ')}`,
    }
  }

  return { valid: true, format: ext }
}

/**
 * Validate text length
 */
export function validateTextLength(text: string): { valid: boolean; error?: string } {
  const length = text.trim().length

  if (length < FISH_AUDIO_CONFIG.MIN_TEXT_LENGTH) {
    return { valid: false, error: 'Text is too short' }
  }

  if (length > FISH_AUDIO_CONFIG.MAX_TEXT_LENGTH) {
    return {
      valid: false,
      error: `Text exceeds maximum of ${FISH_AUDIO_CONFIG.MAX_TEXT_LENGTH} characters`,
    }
  }

  return { valid: true }
}

/**
 * Validate prosody speed
 */
export function validateSpeed(speed: number): { valid: boolean; error?: string } {
  if (speed < FISH_AUDIO_CONFIG.MIN_SPEED || speed > FISH_AUDIO_CONFIG.MAX_SPEED) {
    return {
      valid: false,
      error: `Speed must be between ${FISH_AUDIO_CONFIG.MIN_SPEED} and ${FISH_AUDIO_CONFIG.MAX_SPEED}`,
    }
  }
  return { valid: true }
}

/**
 * Validate prosody volume
 */
export function validateVolume(volume: number): { valid: boolean; error?: string } {
  if (volume < FISH_AUDIO_CONFIG.MIN_VOLUME || volume > FISH_AUDIO_CONFIG.MAX_VOLUME) {
    return {
      valid: false,
      error: `Volume must be between ${FISH_AUDIO_CONFIG.MIN_VOLUME}dB and ${FISH_AUDIO_CONFIG.MAX_VOLUME}dB`,
    }
  }
  return { valid: true }
}
