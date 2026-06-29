/**
 * Fish Audio API Types
 * Based on Fish Audio API v1 specification
 */

export interface FishAudioConfig {
  apiKey: string
  baseUrl?: string
  timeout?: number
  maxRetries?: number
  retryDelay?: number
}

export interface VoiceModel {
  _id: string
  type: 'tts' | 'svc'
  title: string
  description?: string
  visibility: 'private' | 'public' | 'unlist'
  state: 'created' | 'training' | 'trained' | 'failed'
  tags?: string[]
  created_at: string
  updated_at: string
  like_count?: number
  mark_count?: number
  shared_count?: number
  task_count?: number
  languages?: string[]
  samples?: string[]
  cover_image?: string
  train_mode?: 'fast' | 'full'
  author?: {
    _id: string
    nickname: string
    avatar?: string
  }
}

export interface ListVoicesParams {
  page?: number
  pageSize?: number
  title?: string
  selfOnly?: boolean
  tags?: string[]
  authorId?: string
  language?: string
  sortBy?: 'task_count' | 'created_at'
}

export interface ListVoicesResponse {
  total: number
  items: VoiceModel[]
}

export interface CreateVoiceParams {
  title: string
  audioFile: Buffer
  audioFileName: string
  text: string
  description?: string
  tags?: string[]
  trainMode?: 'fast' | 'full'
  enhanceAudioQuality?: boolean
  type?: 'tts' | 'svc'
  visibility?: 'private' | 'public' | 'unlist'
}

export interface TTSRequest {
  text: string
  referenceId: string
  format?: 'mp3' | 'wav' | 'pcm' | 'opus'
  sampleRate?: number
  mp3Bitrate?: 64 | 128 | 192
  opusBitrate?: -1000 | 24 | 32 | 48 | 64
  normalize?: boolean
  chunkLength?: number
  latency?: 'normal' | 'balanced'
  prosody?: {
    speed?: number
    volume?: number
  }
  topP?: number
  temperature?: number
  maxNewTokens?: number
  repetitionPenalty?: number
}

export interface FishAudioError {
  message: string
  statusCode?: number
  errorData?: Record<string, any>
}

export class FishAudioAPIError extends Error {
  statusCode?: number
  errorData?: Record<string, any>

  constructor(message: string, statusCode?: number, errorData?: Record<string, any>) {
    super(message)
    this.name = 'FishAudioAPIError'
    this.statusCode = statusCode
    this.errorData = errorData
  }
}

export class AuthenticationError extends FishAudioAPIError {
  constructor(message: string, statusCode?: number, errorData?: Record<string, any>) {
    super(message, statusCode, errorData)
    this.name = 'AuthenticationError'
  }
}

export class RateLimitError extends FishAudioAPIError {
  constructor(message: string, statusCode?: number, errorData?: Record<string, any>) {
    super(message, statusCode, errorData)
    this.name = 'RateLimitError'
  }
}

export class InsufficientCreditsError extends FishAudioAPIError {
  constructor(message: string, statusCode?: number, errorData?: Record<string, any>) {
    super(message, statusCode, errorData)
    this.name = 'InsufficientCreditsError'
  }
}

export class ValidationError extends FishAudioAPIError {
  constructor(message: string, statusCode?: number, errorData?: Record<string, any>) {
    super(message, statusCode, errorData)
    this.name = 'ValidationError'
  }
}

export class ResourceNotFoundError extends FishAudioAPIError {
  constructor(message: string, statusCode?: number, errorData?: Record<string, any>) {
    super(message, statusCode, errorData)
    this.name = 'ResourceNotFoundError'
  }
}
