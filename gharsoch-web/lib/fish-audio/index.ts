/**
 * Fish Audio Integration - Public API
 */

import { FishAudioClient } from './client'
import { VoiceService } from './voiceService'

export { FishAudioClient, VoiceService }
export * from './types'

// Helper to create a configured client
export function createFishAudioClient() {
  const apiKey = process.env.FISH_API_KEY
  
  if (!apiKey) {
    throw new Error('FISH_API_KEY environment variable is not set. Please add it to your .env file.')
  }

  return new FishAudioClient({ apiKey })
}

// Helper to create voice service
export function createVoiceService() {
  const client = createFishAudioClient()
  return new VoiceService(client)
}
