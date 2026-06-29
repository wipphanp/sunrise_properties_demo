/**
 * Fish Audio Health Check API
 * GET /api/fish-audio/health - Check Fish Audio configuration and connectivity
 */

import { NextRequest, NextResponse } from 'next/server'
import { auth, authErrorResponse, requireRole } from '@/lib/auth'
import { requireBrokerId, BrokerScopeMissingError } from '@/lib/auth/requireBroker'
import { isFishAudioEnabled, getFishApiKey, hasDefaultVoiceId, getDefaultFishVoiceId } from '@/lib/fish-audio/config'
import { voiceCache } from '@/lib/fish-audio/voiceCache'

/**
 * GET /api/fish-audio/health
 * Check Fish Audio API configuration and status
 */
export async function GET(request: NextRequest) {
  try {
    await requireRole(['admin', 'tech'])
    const session = await auth()

    const checks = {
      apiKeyConfigured: false,
      apiKeyValid: false,
      fishAudioEnabled: false,
      defaultVoiceId: null as string | null,
      hasDefaultVoice: false,
      cacheStatus: {
        size: 0,
        keys: [] as string[],
      },
      connectivity: false,
      error: null as string | null,
    }

    // Check if Fish Audio is enabled
    checks.fishAudioEnabled = isFishAudioEnabled()
    
    // Check for default voice
    checks.hasDefaultVoice = hasDefaultVoiceId()
    checks.defaultVoiceId = getDefaultFishVoiceId()

    // Check if API key is configured
    try {
      const apiKey = getFishApiKey()
      checks.apiKeyConfigured = !!apiKey
      checks.apiKeyValid = apiKey.length > 20 // Basic validation
    } catch (error) {
      checks.error = error instanceof Error ? error.message : 'API key not configured'
    }

    // Check cache status
    const cacheStats = voiceCache.stats()
    checks.cacheStatus = {
      size: cacheStats.size,
      keys: cacheStats.keys,
    }

    // Test connectivity (if API key is configured)
    if (checks.apiKeyConfigured) {
      try {
        const { createFishAudioClient } = await import('@/lib/fish-audio')
        const client = createFishAudioClient()
        
        // Try to list voices with page size 1 (minimal request)
        await client.listVoices({ page: 1, pageSize: 1, selfOnly: true })
        checks.connectivity = true
      } catch (error) {
        checks.connectivity = false
        checks.error = error instanceof Error ? error.message : 'Connectivity check failed'
      }
    }

    const isHealthy = checks.apiKeyConfigured && checks.connectivity

    return NextResponse.json({
      success: true,
      healthy: isHealthy,
      checks,
      recommendations: getRecommendations(checks),
    })
  } catch (error) {
    const authResponse = authErrorResponse(error)
    if (authResponse) return authResponse

    console.error('[API/FishAudio/Health] GET error:', error)

    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Health check failed',
      },
      { status: 500 }
    )
  }
}

function getRecommendations(checks: any): string[] {
  const recommendations: string[] = []

  if (!checks.apiKeyConfigured) {
    recommendations.push(
      'Add FISH_API_KEY to your .env file. Get your API key from https://fish.audio/app/api-keys'
    )
  }

  if (checks.apiKeyConfigured && !checks.connectivity) {
    recommendations.push(
      'Fish Audio API is not reachable. Check your network connection and API key validity.'
    )
  }

  if (!checks.fishAudioEnabled) {
    recommendations.push(
      'Fish Audio is disabled. Set USE_FISH_AUDIO=true in your .env to enable it by default.'
    )
  }

  if (checks.connectivity && checks.cacheStatus.size === 0) {
    recommendations.push(
      'Voice cache is empty. Voices will be fetched from API on first request.'
    )
  }

  if (recommendations.length === 0) {
    recommendations.push('Fish Audio is configured correctly and ready to use.')
  }

  return recommendations
}
