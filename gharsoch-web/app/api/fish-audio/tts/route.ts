/**
 * Fish Audio TTS Generation API (for testing/preview)
 * POST /api/fish-audio/tts - Generate speech from text
 */

import { NextRequest, NextResponse } from 'next/server'
import { auth, authErrorResponse, requireRole } from '@/lib/auth'
import { requireBrokerId, BrokerScopeMissingError } from '@/lib/auth/requireBroker'
import { createFishAudioClient } from '@/lib/fish-audio'
import { FishAudioAPIError, InsufficientCreditsError } from '@/lib/fish-audio/types'
import { validateTextLength } from '@/lib/fish-audio/config'

/**
 * POST /api/fish-audio/tts
 * Generate speech for testing/preview purposes
 */
export async function POST(request: NextRequest) {
  try {
    await requireRole(['admin', 'tech', 'broker'])
    const session = await auth()

    const body = await request.json()
    const { text, voiceId, format = 'mp3', latency = 'balanced' } = body

    // Validate required fields
    if (!text || !voiceId) {
      return NextResponse.json(
        {
          success: false,
          error: 'Missing required fields: text and voiceId are required',
        },
        { status: 400 }
      )
    }

    // Validate text length
    const textValidation = validateTextLength(text)
    if (!textValidation.valid) {
      return NextResponse.json(
        {
          success: false,
          error: textValidation.error,
        },
        { status: 400 }
      )
    }

    // Validate format
    const validFormats = ['mp3', 'wav', 'opus', 'flac']
    if (!validFormats.includes(format)) {
      return NextResponse.json(
        {
          success: false,
          error: `Invalid format. Supported: ${validFormats.join(', ')}`,
        },
        { status: 400 }
      )
    }

    // Generate speech
    const client = createFishAudioClient()
    const audioBuffer = await client.generateSpeech({
      text,
      referenceId: voiceId,
      format,
      latency,
    })

    // Return audio as response
    const contentType = {
      mp3: 'audio/mpeg',
      wav: 'audio/wav',
      opus: 'audio/opus',
      flac: 'audio/flac',
    }[format] || 'audio/mpeg'

    return new NextResponse(audioBuffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="tts-preview.${format}"`,
        'Content-Length': audioBuffer.byteLength.toString(),
      },
    })
  } catch (error) {
    const authResponse = authErrorResponse(error)
    if (authResponse) return authResponse

    console.error('[API/FishAudio/TTS] POST error:', error)

    if (error instanceof InsufficientCreditsError) {
      return NextResponse.json(
        {
          success: false,
          error: 'Insufficient API credits. Please add credits at https://fish.audio/app/billing',
        },
        { status: 402 }
      )
    }

    if (error instanceof FishAudioAPIError) {
      return NextResponse.json(
        {
          success: false,
          error: error.message,
          statusCode: error.statusCode,
        },
        { status: error.statusCode || 500 }
      )
    }

    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to generate speech',
      },
      { status: 500 }
    )
  }
}
