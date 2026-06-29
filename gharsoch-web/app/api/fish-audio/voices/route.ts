/**
 * Fish Audio Voices API
 * GET /api/fish-audio/voices - List all voices
 * POST /api/fish-audio/voices - Create a new voice
 */

import { NextRequest, NextResponse } from 'next/server'
import { auth, authErrorResponse, requireRole } from '@/lib/auth'
import { requireBrokerId, BrokerScopeMissingError } from '@/lib/auth/requireBroker'
import { createVoiceService } from '@/lib/fish-audio'
import { FishAudioAPIError, InsufficientCreditsError } from '@/lib/fish-audio/types'
import { voiceCache, CacheKeys } from '@/lib/fish-audio/voiceCache'
import { validateAudioFileSize, validateAudioFormat, validateTextLength } from '@/lib/fish-audio/config'

/**
 * GET /api/fish-audio/voices
 * List all voices with optional filtering
 */
export async function GET(request: NextRequest) {
  try {
    await requireRole(['admin', 'tech', 'broker'])
    const session = await auth()

    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1', 10)
    const pageSize = parseInt(searchParams.get('pageSize') || '20', 10)
    const title = searchParams.get('title') || undefined
    const selfOnly = searchParams.get('selfOnly') !== 'false' // default true
    const trainedOnly = searchParams.get('trainedOnly') === 'true'

    // Check cache for trained voices
    if (trainedOnly && selfOnly && !title) {
      const cached = voiceCache.get(CacheKeys.trainedVoices())
      if (cached) {
        return NextResponse.json({
          success: true,
          data: {
            total: cached.length,
            items: cached,
            page: 1,
            pageSize: cached.length,
          },
          cached: true,
        })
      }
    }

    const voiceService = createVoiceService()

    let voices
    if (trainedOnly) {
      voices = await voiceService.getTrainedVoices()
      // Cache trained voices
      if (selfOnly) {
        voiceCache.set(CacheKeys.trainedVoices(), voices)
      }
      return NextResponse.json({
        success: true,
        data: {
          total: voices.length,
          items: voices,
          page: 1,
          pageSize: voices.length,
        },
      })
    }

    const response = await voiceService.listVoices({
      page,
      pageSize,
      title,
      selfOnly,
    })

    return NextResponse.json({
      success: true,
      data: response,
    })
  } catch (error) {
    const authResponse = authErrorResponse(error)
    if (authResponse) return authResponse

    console.error('[API/FishAudio/Voices] GET error:', error)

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
        error: error instanceof Error ? error.message : 'Failed to fetch voices',
      },
      { status: 500 }
    )
  }
}

/**
 * POST /api/fish-audio/voices
 * Create a new voice from audio file
 */
export async function POST(request: NextRequest) {
  try {
    await requireRole(['admin', 'tech', 'broker'])
    const session = await auth()

    const formData = await request.formData()

    // Extract form fields
    const title = formData.get('title') as string
    const text = formData.get('text') as string
    const description = (formData.get('description') as string) || undefined
    const trainMode = (formData.get('trainMode') as 'fast' | 'full') || 'fast'
    const enhanceAudioQuality = formData.get('enhanceAudioQuality') !== 'false'
    const tags = formData.get('tags') as string | null
    const audioFile = formData.get('audioFile') as File

    // Validate required fields
    if (!title || !text || !audioFile) {
      return NextResponse.json(
        {
          success: false,
          error: 'Missing required fields: title, text, and audioFile are required',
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

    // Validate audio file
    const sizeValidation = validateAudioFileSize(audioFile.size)
    if (!sizeValidation.valid) {
      return NextResponse.json(
        {
          success: false,
          error: sizeValidation.error,
        },
        { status: 400 }
      )
    }

    const formatValidation = validateAudioFormat(audioFile.name)
    if (!formatValidation.valid) {
      return NextResponse.json(
        {
          success: false,
          error: formatValidation.error,
        },
        { status: 400 }
      )
    }

    // Convert File to Buffer
    const arrayBuffer = await audioFile.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)

    // Parse tags
    const tagArray = tags ? tags.split(',').map((t) => t.trim()).filter(Boolean) : undefined

    // Create voice
    const voiceService = createVoiceService()
    const voice = await voiceService.createVoice({
      title,
      audioFile: buffer,
      audioFileName: audioFile.name,
      text,
      description,
      tags: tagArray,
      trainMode,
      enhanceAudioQuality,
    })

    // Invalidate cache
    voiceCache.invalidate(CacheKeys.trainedVoices())

    return NextResponse.json({
      success: true,
      data: voice,
      message: `Voice "${title}" created successfully. Training will take ${trainMode === 'fast' ? '5-10' : '20-30'} minutes.`,
    })
  } catch (error) {
    const authResponse = authErrorResponse(error)
    if (authResponse) return authResponse

    console.error('[API/FishAudio/Voices] POST error:', error)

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
        error: error instanceof Error ? error.message : 'Failed to create voice',
      },
      { status: 500 }
    )
  }
}
