/**
 * Fish Audio Voice Validation API
 * POST /api/fish-audio/voices/[id]/validate - Validate voice is ready for use
 */

import { NextRequest, NextResponse } from 'next/server'
import { auth, authErrorResponse, requireRole } from '@/lib/auth'
import { requireBrokerId, BrokerScopeMissingError } from '@/lib/auth/requireBroker'
import { createVoiceService } from '@/lib/fish-audio'
import { FishAudioAPIError } from '@/lib/fish-audio/types'

type RouteContext = {
  params: { id: string }
}

/**
 * POST /api/fish-audio/voices/[id]/validate
 * Validate voice is trained and ready for use
 */
export async function POST(request: NextRequest, context: RouteContext) {
  try {
    await requireRole(['admin', 'tech', 'broker'])
    const session = await auth()

    const { id } = context.params

    if (!id) {
      return NextResponse.json(
        {
          success: false,
          error: 'Voice ID is required',
        },
        { status: 400 }
      )
    }

    const voiceService = createVoiceService()
    const validation = await voiceService.validateVoice(id)

    if (!validation.valid) {
      return NextResponse.json(
        {
          success: false,
          valid: false,
          error: validation.error,
          voice: validation.voice,
        },
        { status: 400 }
      )
    }

    return NextResponse.json({
      success: true,
      valid: true,
      voice: validation.voice,
      message: 'Voice is ready for use',
    })
  } catch (error) {
    const authResponse = authErrorResponse(error)
    if (authResponse) return authResponse

    console.error(`[API/FishAudio/Voices/${context.params.id}/Validate] POST error:`, error)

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
        error: error instanceof Error ? error.message : 'Failed to validate voice',
      },
      { status: 500 }
    )
  }
}
