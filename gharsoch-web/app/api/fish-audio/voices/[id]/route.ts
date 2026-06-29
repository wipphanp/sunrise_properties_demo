/**
 * Fish Audio Voice Detail API
 * GET /api/fish-audio/voices/[id] - Get voice details
 * DELETE /api/fish-audio/voices/[id] - Delete voice
 */

import { NextRequest, NextResponse } from 'next/server'
import { auth, authErrorResponse, requireRole } from '@/lib/auth'
import { requireBrokerId, BrokerScopeMissingError } from '@/lib/auth/requireBroker'
import { createVoiceService } from '@/lib/fish-audio'
import { FishAudioAPIError, ResourceNotFoundError } from '@/lib/fish-audio/types'
import { voiceCache, CacheKeys } from '@/lib/fish-audio/voiceCache'

type RouteContext = {
  params: { id: string }
}

/**
 * GET /api/fish-audio/voices/[id]
 * Get details of a specific voice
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

    // Check cache
    const cached = voiceCache.get(CacheKeys.voiceDetails(id))
    if (cached && cached.length > 0) {
      return NextResponse.json({
        success: true,
        data: cached[0],
        cached: true,
      })
    }

    const voiceService = createVoiceService()
    const voice = await voiceService.getVoice(id)

    if (!voice) {
      return NextResponse.json(
        {
          success: false,
          error: 'Voice not found',
        },
        { status: 404 }
      )
    }

    // Cache voice details
    voiceCache.set(CacheKeys.voiceDetails(id), [voice])

    return NextResponse.json({
      success: true,
      data: voice,
    })
  } catch (error) {
    const authResponse = authErrorResponse(error)
    if (authResponse) return authResponse

    console.error(`[API/FishAudio/Voices/${context.params.id}] GET error:`, error)

    if (error instanceof ResourceNotFoundError) {
      return NextResponse.json(
        {
          success: false,
          error: 'Voice not found',
        },
        { status: 404 }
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
        error: error instanceof Error ? error.message : 'Failed to fetch voice',
      },
      { status: 500 }
    )
  }
}

/**
 * DELETE /api/fish-audio/voices/[id]
 * Delete a voice
 */
export async function DELETE(request: NextRequest, context: RouteContext) {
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
    const success = await voiceService.deleteVoice(id)

    if (!success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Failed to delete voice',
        },
        { status: 500 }
      )
    }

    // Invalidate caches
    voiceCache.invalidate(CacheKeys.voiceDetails(id))
    voiceCache.invalidate(CacheKeys.trainedVoices())

    return NextResponse.json({
      success: true,
      message: 'Voice deleted successfully',
    })
  } catch (error) {
    const authResponse = authErrorResponse(error)
    if (authResponse) return authResponse

    console.error(`[API/FishAudio/Voices/${context.params.id}] DELETE error:`, error)

    if (error instanceof ResourceNotFoundError) {
      return NextResponse.json(
        {
          success: false,
          error: 'Voice not found',
        },
        { status: 404 }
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
        error: error instanceof Error ? error.message : 'Failed to delete voice',
      },
      { status: 500 }
    )
  }
}
