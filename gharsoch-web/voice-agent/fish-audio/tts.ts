/**
 * Fish Audio TTS Plugin for LiveKit Agents
 * TypeScript port of the Python sarvam_plugins/tts.py structure
 */

import { AudioByteStream, shortuuid, tts } from '@livekit/agents'
import type { APIConnectOptions } from '@livekit/agents'

type AudioFrameT = ReturnType<AudioByteStream['write']>[number]

const FISH_TTS_URL = 'https://api.fish.audio/v1/tts'

export interface FishTTSOptions {
  model: string
  referenceId: string
  apiKey?: string
  format?: 'mp3' | 'wav' | 'pcm' | 'opus'
  sampleRate?: number
  latency?: 'normal' | 'balanced'
  prosody?: {
    speed?: number
    volume?: number
  }
}

export class FishTTS extends tts.TTS {
  label = 'fish.TTS'
  readonly opts: Required<FishTTSOptions>
  private apiKey: string

  constructor(opts: FishTTSOptions) {
    const sampleRate = opts.sampleRate ?? 24000
    super(sampleRate, 1, { streaming: false })
    
    this.apiKey = opts.apiKey || process.env.FISH_API_KEY || ''
    this.opts = {
      model: opts.model ?? 's2-pro',
      referenceId: opts.referenceId,
      apiKey: this.apiKey,
      format: opts.format ?? 'pcm',
      sampleRate,
      latency: opts.latency ?? 'balanced',
      prosody: opts.prosody ?? { speed: 1.1, volume: 0 },
    }

    if (!this.apiKey) {
      console.warn('[FishTTS] FISH_API_KEY is not set — synthesis will fail')
    }
  }

  /**
   * Runtime voice switch (called when changing voice mid-call)
   */
  setVoice(referenceId: string): void {
    const old = this.opts.referenceId
    this.opts.referenceId = referenceId
    console.log(`[FishTTS] voice switched: ${old} → ${referenceId}`)
  }

  get currentVoice(): string {
    return this.opts.referenceId
  }

  /**
   * Set prosody (speed and volume)
   */
  setProsody(prosody: { speed?: number; volume?: number }): void {
    this.opts.prosody = { ...this.opts.prosody, ...prosody }
    console.log(`[FishTTS] prosody updated:`, this.opts.prosody)
  }

  synthesize(text: string, connOptions?: APIConnectOptions, abortSignal?: AbortSignal): FishChunkedStream {
    return new FishChunkedStream(text, this, this.apiKey, connOptions, abortSignal)
  }

  stream(): never {
    throw new Error('FishTTS is non-streaming — wrap it with tts.StreamAdapter')
  }

  /**
   * Pre-warm the HTTPS connection (lightweight health check instead of full TTS)
   */
  async prewarm(): Promise<void> {
    try {
      // Instead of generating audio, just validate the voice exists
      const resp = await fetch(`https://api.fish.audio/model/${this.opts.referenceId}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
        },
        signal: AbortSignal.timeout(3000), // 3 second timeout
      })
      
      if (!resp.ok) {
        console.warn(`[FishTTS] voice validation failed (${resp.status}) — voice may not exist`)
      }
    } catch (err) {
      // non-critical - the actual TTS call will fail if voice is invalid
      console.warn('[FishTTS] prewarm failed (non-critical):', (err as Error).message)
    }
  }
}

export class FishChunkedStream extends tts.ChunkedStream {
  label = 'fish.ChunkedStream'
  private fish: FishTTS
  private apiKey: string

  constructor(
    text: string,
    ttsInstance: FishTTS,
    apiKey: string,
    connOptions?: APIConnectOptions,
    abortSignal?: AbortSignal
  ) {
    super(text, ttsInstance, connOptions, abortSignal)
    this.fish = ttsInstance
    this.apiKey = apiKey
  }

  protected async run(): Promise<void> {
    const text = this.inputText.trim()
    if (!text) {
      this.queue.close()
      return
    }

    const opts = this.fish.opts
    const payload: Record<string, unknown> = {
      text,
      reference_id: opts.referenceId,
      format: opts.format,
      latency: opts.latency,
      streaming: false,
      normalize: true,
    }

    if (opts.sampleRate) payload.sample_rate = opts.sampleRate
    if (opts.prosody) payload.prosody = opts.prosody

    const headers = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${this.apiKey}`,
      'model': opts.model,
    }

    try {
      await this.runRest(payload, headers)
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return
      console.error('[FishTTS] TTS generation failed:', (err as Error)?.message)
      throw err
    } finally {
      this.queue.close()
    }
  }

  /**
   * REST endpoint: fetch complete audio file
   */
  private async runRest(payload: Record<string, unknown>, headers: Record<string, string>): Promise<void> {
    const resp = await fetch(FISH_TTS_URL, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: this.abortSignal,
    })

    if (!resp.ok) {
      throw new Error(`Fish TTS ${resp.status}: ${await resp.text().catch(() => '')}`)
    }

    // Get audio data
    const audioArrayBuffer = await resp.arrayBuffer()
    let audio = new Uint8Array(audioArrayBuffer)

    // Strip WAV header if present (44 bytes for standard WAV)
    if (
      audio.length >= 4 &&
      audio[0] === 0x52 && // 'R'
      audio[1] === 0x49 && // 'I'
      audio[2] === 0x46 && // 'F'
      audio[3] === 0x46    // 'F'
    ) {
      audio = audio.subarray(44) // Strip WAV header → raw PCM
    }

    const requestId = shortuuid()
    const byteStream = new AudioByteStream(this.fish.opts.sampleRate, 1)
    let lastFrame: AudioFrameT | undefined

    const sendLastFrame = (final: boolean) => {
      if (lastFrame) {
        this.queue.put({ requestId, segmentId: requestId, frame: lastFrame, final })
        lastFrame = undefined
      }
    }

    // Convert audio bytes to frames
    for (const frame of byteStream.write(audio.slice().buffer as ArrayBuffer)) {
      sendLastFrame(false)
      lastFrame = frame
    }

    // Flush any remaining frames
    for (const frame of byteStream.flush()) {
      sendLastFrame(false)
      lastFrame = frame
    }

    sendLastFrame(true)
  }
}
