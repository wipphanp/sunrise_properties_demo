/**
 * Voice Selector Component
 * Dropdown to select a trained Fish Audio voice
 */

'use client'

import { useEffect, useState } from 'react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { Plus, RefreshCw, Mic } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

// Type-only import to avoid bundling server-side code
interface VoiceModel {
  _id: string
  title: string
  tags?: string[]
  training_status?: string
}

interface VoiceSelectorProps {
  value: string
  onChange: (voiceId: string) => void
  onCreateNew: () => void
  disabled?: boolean
}

export function VoiceSelector({
  value,
  onChange,
  onCreateNew,
  disabled = false,
}: VoiceSelectorProps) {
  const [voices, setVoices] = useState<VoiceModel[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchVoices = async () => {
    try {
      setLoading(true)
      setError(null)

      const response = await fetch('/api/fish-audio/voices?trainedOnly=true')
      const data = await response.json()

      if (data.success) {
        setVoices(data.data.items || [])
      } else {
        setError(data.error || 'Failed to fetch voices')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch voices')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchVoices()
  }, [])

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <Select value={value} onValueChange={onChange} disabled={disabled || loading}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder={loading ? 'Loading voices...' : 'Select a voice'} />
          </SelectTrigger>
          <SelectContent>
            {voices.length === 0 && !loading && (
              <div className="p-4 text-sm text-muted-foreground text-center">
                No trained voices available. Create one to get started.
              </div>
            )}
            {voices.map((voice) => (
              <SelectItem key={voice._id} value={voice._id}>
                <div className="flex items-center gap-2">
                  <Mic className="h-4 w-4" />
                  <span>{voice.title}</span>
                  {voice.tags && voice.tags.length > 0 && (
                    <Badge variant="secondary" className="text-xs">
                      {voice.tags[0]}
                    </Badge>
                  )}
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Button
          variant="outline"
          size="icon"
          onClick={fetchVoices}
          disabled={loading}
          title="Refresh voices"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={onCreateNew}
          disabled={disabled}
          className="whitespace-nowrap"
        >
          <Plus className="h-4 w-4 mr-1" />
          Create New
        </Button>
      </div>

      {error && (
        <p className="text-sm text-destructive">{error}</p>
      )}

      {!loading && voices.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {voices.length} trained voice{voices.length !== 1 ? 's' : ''} available
        </p>
      )}
    </div>
  )
}
