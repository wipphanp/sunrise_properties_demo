/**
 * Fish Audio Configuration API
 * GET /api/fish-audio/config - Get client-safe configuration
 */

import { NextResponse } from 'next/server'
import { hasDefaultVoiceId, getDefaultFishVoiceId, isFishAudioEnabled } from '@/lib/fish-audio/config'

/**
 * GET /api/fish-audio/config
 * Returns client-safe configuration (no API keys)
 */
export async function GET() {
  try {
    return NextResponse.json({
      success: true,
      data: {
        hasDefaultVoice: hasDefaultVoiceId(),
        defaultVoiceId: getDefaultFishVoiceId(),
        fishAudioEnabled: isFishAudioEnabled(),
      },
    })
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get config',
        data: {
          hasDefaultVoice: false,
          defaultVoiceId: null,
          fishAudioEnabled: false,
        },
      },
      { status: 500 }
    )
  }
}
