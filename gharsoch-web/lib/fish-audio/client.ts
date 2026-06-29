/**
 * Fish Audio API Client
 * TypeScript implementation of the Python FishAudioClient
 */

import type {
  FishAudioConfig,
  VoiceModel,
  ListVoicesParams,
  ListVoicesResponse,
  CreateVoiceParams,
  TTSRequest,
} from './types'
import {
  FishAudioAPIError,
  AuthenticationError,
  RateLimitError,
  InsufficientCreditsError,
  ValidationError,
  ResourceNotFoundError,
} from './types'

const DEFAULT_BASE_URL = 'https://api.fish.audio'
const DEFAULT_TIMEOUT = 60000 // 60 seconds
const DEFAULT_MAX_RETRIES = 3
const DEFAULT_RETRY_DELAY = 2000 // 2 seconds

export class FishAudioClient {
  private baseUrl: string
  private apiKey: string
  private timeout: number
  private maxRetries: number
  private retryDelay: number

  constructor(config: FishAudioConfig) {
    this.baseUrl = config.baseUrl || DEFAULT_BASE_URL
    this.apiKey = config.apiKey
    this.timeout = config.timeout || DEFAULT_TIMEOUT
    this.maxRetries = config.maxRetries || DEFAULT_MAX_RETRIES
    this.retryDelay = config.retryDelay || DEFAULT_RETRY_DELAY

    if (!this.apiKey) {
      throw new Error('Fish Audio API key is required')
    }
  }

  /**
   * Handle API response and throw appropriate errors
   */
  private async handleResponse<T>(response: Response): Promise<T> {
    if (response.ok) {
      const contentType = response.headers.get('content-type')
      
      // Handle binary responses (audio)
      if (contentType?.includes('audio/') || contentType?.includes('application/octet-stream')) {
        return (await response.arrayBuffer()) as unknown as T
      }

      // Handle JSON responses
      if (contentType?.includes('application/json')) {
        const data = await response.json()
        // If API returns array with one item, extract it
        if (Array.isArray(data) && data.length > 0) {
          return data[0]
        }
        return data || ({} as T)
      }

      return {} as T
    }

    // Handle errors
    let errorMessage: string
    let errorData: Record<string, any> = {}

    try {
      const data = await response.json()
      errorMessage = typeof data === 'object' && data.message ? data.message : response.statusText
      errorData = data
    } catch {
      errorMessage = response.statusText || `HTTP ${response.status}`
    }

    // Throw appropriate error based on status code
    switch (response.status) {
      case 401:
        throw new AuthenticationError(errorMessage, response.status, errorData)
      case 402:
        throw new InsufficientCreditsError(errorMessage, response.status, errorData)
      case 400:
      case 422:
        throw new ValidationError(errorMessage, response.status, errorData)
      case 404:
        throw new ResourceNotFoundError(errorMessage, response.status, errorData)
      case 429:
        throw new RateLimitError(errorMessage, response.status, errorData)
      default:
        throw new FishAudioAPIError(errorMessage, response.status, errorData)
    }
  }

  /**
   * Execute HTTP request with retry logic for rate limits and server errors
   */
  private async retryRequest<T>(
    url: string,
    options: RequestInit
  ): Promise<T> {
    let lastError: Error | null = null

    for (let attempt = 0; attempt < this.maxRetries; attempt++) {
      try {
        const controller = new AbortController()
        const timeoutId = setTimeout(() => controller.abort(), this.timeout)

        const response = await fetch(url, {
          ...options,
          signal: controller.signal,
        })

        clearTimeout(timeoutId)

        // If successful or client error (not retryable), return
        if (response.status < 429) {
          return await this.handleResponse<T>(response)
        }

        // If rate limit or server error, retry
        if (response.status === 429 || response.status >= 500) {
          if (attempt < this.maxRetries - 1) {
            await this.sleep(this.retryDelay * (attempt + 1))
            continue
          }
        }

        return await this.handleResponse<T>(response)
      } catch (error) {
        lastError = error as Error

        // Don't retry on abort errors or authentication errors
        if (
          error instanceof AuthenticationError ||
          error instanceof ValidationError ||
          error instanceof ResourceNotFoundError ||
          (error as Error).name === 'AbortError'
        ) {
          throw error
        }

        // Retry on other errors
        if (attempt < this.maxRetries - 1) {
          await this.sleep(this.retryDelay * (attempt + 1))
          continue
        }
      }
    }

    throw new FishAudioAPIError(
      `Request failed after ${this.maxRetries} attempts: ${lastError?.message}`,
      undefined,
      { originalError: lastError }
    )
  }

  /**
   * Sleep helper for retry delays
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms))
  }

  /**
   * Get default headers for API requests
   */
  private getHeaders(additionalHeaders?: Record<string, string>): Record<string, string> {
    return {
      Authorization: `Bearer ${this.apiKey}`,
      ...additionalHeaders,
    }
  }

  /**
   * List voice models
   */
  async listVoices(params: ListVoicesParams = {}): Promise<ListVoicesResponse> {
    const {
      page = 1,
      pageSize = 10,
      title,
      selfOnly = true,
      tags,
      authorId,
      language,
      sortBy,
    } = params

    const queryParams = new URLSearchParams({
      page_number: page.toString(),
      page_size: pageSize.toString(),
      self: selfOnly ? 'true' : 'false',
    })

    if (title) queryParams.set('title', title)
    if (tags?.length) queryParams.set('tags', tags.join(','))
    if (authorId) queryParams.set('author_id', authorId)
    if (language) queryParams.set('language', language)
    if (sortBy) queryParams.set('sort_by', sortBy)

    const url = `${this.baseUrl}/model?${queryParams.toString()}`

    return this.retryRequest<ListVoicesResponse>(url, {
      method: 'GET',
      headers: this.getHeaders(),
    })
  }

  /**
   * Get details of a specific voice model
   */
  async getVoice(voiceId: string): Promise<VoiceModel> {
    const url = `${this.baseUrl}/model/${voiceId}`

    return this.retryRequest<VoiceModel>(url, {
      method: 'GET',
      headers: this.getHeaders(),
    })
  }

  /**
   * Create a new voice model from audio sample
   */
  async createVoice(params: CreateVoiceParams): Promise<VoiceModel> {
    const {
      title,
      audioFile,
      audioFileName,
      text,
      description,
      tags,
      trainMode = 'fast',
      enhanceAudioQuality = true,
      type = 'tts',
      visibility = 'private',
    } = params

    const formData = new FormData()
    formData.append('type', type)
    formData.append('title', title)
    formData.append('visibility', visibility)
    formData.append('train_mode', trainMode)
    formData.append('enhance_audio_quality', enhanceAudioQuality.toString())

    // Add audio file as 'voices' (API expects plural)
    const audioBlob = new Blob([audioFile])
    formData.append('voices', audioBlob, audioFileName)

    // Add transcript
    if (text) {
      formData.append('texts', text)
    }

    if (description) {
      formData.append('description', description)
    }

    if (tags?.length) {
      tags.forEach((tag, index) => {
        formData.append(`tags[${index}]`, tag)
      })
    }

    const url = `${this.baseUrl}/model`

    return this.retryRequest<VoiceModel>(url, {
      method: 'POST',
      headers: this.getHeaders(),
      body: formData,
    })
  }

  /**
   * Delete a voice model
   */
  async deleteVoice(voiceId: string): Promise<void> {
    const url = `${this.baseUrl}/model/${voiceId}`

    await this.retryRequest<void>(url, {
      method: 'DELETE',
      headers: this.getHeaders(),
    })
  }

  /**
   * Generate speech from text using a reference voice
   */
  async generateSpeech(request: TTSRequest): Promise<ArrayBuffer> {
    const {
      text,
      referenceId,
      format = 'mp3',
      sampleRate,
      mp3Bitrate,
      opusBitrate,
      normalize = true,
      chunkLength,
      latency = 'balanced',
      prosody,
      topP,
      temperature,
      maxNewTokens,
      repetitionPenalty,
    } = request

    const payload: Record<string, any> = {
      text,
      reference_id: referenceId,
      format,
      latency,
      normalize,
      streaming: false,
    }

    if (sampleRate) payload.sample_rate = sampleRate
    if (mp3Bitrate) payload.mp3_bitrate = mp3Bitrate
    if (opusBitrate) payload.opus_bitrate = opusBitrate
    if (chunkLength) payload.chunk_length = chunkLength
    if (prosody) payload.prosody = prosody
    if (topP !== undefined) payload.top_p = topP
    if (temperature !== undefined) payload.temperature = temperature
    if (maxNewTokens) payload.max_new_tokens = maxNewTokens
    if (repetitionPenalty !== undefined) payload.repetition_penalty = repetitionPenalty

    const url = `${this.baseUrl}/v1/tts`

    return this.retryRequest<ArrayBuffer>(url, {
      method: 'POST',
      headers: this.getHeaders({
        'Content-Type': 'application/json',
        'model': 's2-pro',
      }),
      body: JSON.stringify(payload),
    })
  }

  /**
   * Get voice training status
   */
  async getVoiceTrainingStatus(voiceId: string): Promise<VoiceModel['state']> {
    const voice = await this.getVoice(voiceId)
    return voice.state
  }

  /**
   * Wait for voice training to complete with polling
   */
  async waitForTraining(
    voiceId: string,
    pollInterval = 2000,
    timeout = 300000
  ): Promise<boolean> {
    const startTime = Date.now()

    while (true) {
      const status = await this.getVoiceTrainingStatus(voiceId)

      if (status === 'trained') {
        return true
      }

      if (status === 'failed') {
        return false
      }

      // Check timeout
      if (Date.now() - startTime > timeout) {
        throw new Error(`Voice training timed out after ${timeout}ms`)
      }

      await this.sleep(pollInterval)
    }
  }
}
