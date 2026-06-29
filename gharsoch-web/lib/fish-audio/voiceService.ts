/**
 * Voice Management Service
 * High-level service for managing Fish Audio voices
 */

import { FishAudioClient } from './client'
import type {
  VoiceModel,
  ListVoicesParams,
  CreateVoiceParams,
} from './types'

export class VoiceService {
  private client: FishAudioClient

  constructor(client: FishAudioClient) {
    this.client = client
  }

  /**
   * Get all trained voices for the current user
   */
  async getTrainedVoices(): Promise<VoiceModel[]> {
    try {
      const response = await this.client.listVoices({
        selfOnly: true,
        pageSize: 100, // Get more voices at once
      })

      // Filter only trained voices
      return response.items.filter((voice) => voice.state === 'trained')
    } catch (error) {
      console.error('[VoiceService] Error fetching trained voices:', error)
      return []
    }
  }

  /**
   * Get all voices with pagination
   */
  async listVoices(params: ListVoicesParams = {}) {
    return this.client.listVoices(params)
  }

  /**
   * Get voice by ID
   */
  async getVoice(voiceId: string): Promise<VoiceModel | null> {
    try {
      return await this.client.getVoice(voiceId)
    } catch (error) {
      console.error(`[VoiceService] Error fetching voice ${voiceId}:`, error)
      return null
    }
  }

  /**
   * Create a new voice from audio file
   */
  async createVoice(params: CreateVoiceParams): Promise<VoiceModel> {
    return this.client.createVoice(params)
  }

  /**
   * Delete a voice
   */
  async deleteVoice(voiceId: string): Promise<boolean> {
    try {
      await this.client.deleteVoice(voiceId)
      return true
    } catch (error) {
      console.error(`[VoiceService] Error deleting voice ${voiceId}:`, error)
      return false
    }
  }

  /**
   * Check if a voice is ready for use
   */
  async isVoiceReady(voiceId: string): Promise<boolean> {
    const voice = await this.getVoice(voiceId)
    return voice?.state === 'trained'
  }

  /**
   * Wait for voice to finish training
   */
  async waitForVoiceTraining(voiceId: string, timeoutMs = 300000): Promise<boolean> {
    try {
      return await this.client.waitForTraining(voiceId, 2000, timeoutMs)
    } catch (error) {
      console.error(`[VoiceService] Voice training timeout for ${voiceId}:`, error)
      return false
    }
  }

  /**
   * Get voice training progress
   */
  async getTrainingStatus(voiceId: string): Promise<VoiceModel['state'] | null> {
    try {
      return await this.client.getVoiceTrainingStatus(voiceId)
    } catch (error) {
      console.error(`[VoiceService] Error getting training status for ${voiceId}:`, error)
      return null
    }
  }

  /**
   * Search voices by title
   */
  async searchVoices(title: string, selfOnly = true): Promise<VoiceModel[]> {
    try {
      const response = await this.client.listVoices({
        title,
        selfOnly,
        pageSize: 50,
      })
      return response.items
    } catch (error) {
      console.error('[VoiceService] Error searching voices:', error)
      return []
    }
  }

  /**
   * Validate voice exists and is trained
   */
  async validateVoice(voiceId: string): Promise<{
    valid: boolean
    voice?: VoiceModel
    error?: string
  }> {
    try {
      const voice = await this.getVoice(voiceId)
      
      if (!voice) {
        return { valid: false, error: 'Voice not found' }
      }

      if (voice.state === 'training') {
        return { valid: false, voice, error: 'Voice is still training' }
      }

      if (voice.state === 'failed') {
        return { valid: false, voice, error: 'Voice training failed' }
      }

      if (voice.state === 'trained') {
        return { valid: true, voice }
      }

      return { valid: false, voice, error: `Unknown voice state: ${voice.state}` }
    } catch (error) {
      return {
        valid: false,
        error: error instanceof Error ? error.message : 'Failed to validate voice',
      }
    }
  }
}
