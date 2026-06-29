/**
 * Fish Audio Voice Training Status API
 * GET /api/fish-audio/voices/[id]/status - Get voice training status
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
 * GET /api/fish-audio/voices/[id]/status
 * Get training status of a voice
 */
export async function GET(request: NextRequest, context: RouteContext) {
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
    const status = await voiceService.getTrainingStatus(id)

    if (!status) {
      return NextResponse.json(
        {
          success: false,
          error: 'Failed to get training status',
        },
        { status: 500 }
      )
    }

    // Determine user-friendly message
    let message = ''
    let progress = 0

    switch (status) {
      case 'created':
        message = 'Voice created, training not started'
        progress = 0
        break
      case 'training':
        message = 'Voice is currently training...'
        progress = 50
        break
      case 'trained':
        message = 'Voice training completed successfully'
        progress = 100
        break
      case 'failed':
        message = 'Voice training failed'
        progress = 0
        break
      default:
        message = `Unknown status: ${status}`
        progress = 0
    }

    return NextResponse.json({
      success: true,
      data: {
        voiceId: id,
        status,
        message,
        progress,
        isReady: status === 'trained',
        isFailed: status === 'failed',
        isTraining: status === 'training',
      },
    })
  } catch (error) {
    const authResponse = authErrorResponse(error)
    if (authResponse) return authResponse

    console.error(`[API/FishAudio/Voices/${context.params.id}/Status] GET error:`, error)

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
        error: error instanceof Error ? error.message : 'Failed to get training status',
      },
      { status: 500 }
    )
  }
}
