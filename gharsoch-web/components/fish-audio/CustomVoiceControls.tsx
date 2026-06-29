/**
 * Custom Voice Controls Component
 * Combined component with toggle, selector, and create modal
 */

'use client'

import { useState } from 'react'
import { CustomVoiceToggle } from './CustomVoiceToggle'
import { VoiceSelector } from './VoiceSelector'
import { CreateVoiceModal } from './CreateVoiceModal'
import { Card, CardContent } from '@/components/ui/card'

interface CustomVoiceControlsProps {
  useCustomVoice: boolean
  onUseCustomVoiceChange: (enabled: boolean) => void
  selectedVoiceId: string
  onVoiceChange: (voiceId: string) => void
  disabled?: boolean
  showCard?: boolean
}

export function CustomVoiceControls({
  useCustomVoice,
  onUseCustomVoiceChange,
  selectedVoiceId,
  onVoiceChange,
  disabled = false,
  showCard = true,
}: CustomVoiceControlsProps) {
  const [showCreateModal, setShowCreateModal] = useState(false)

  const handleVoiceCreated = (voiceId: string) => {
    onVoiceChange(voiceId)
    onUseCustomVoiceChange(true)
    setShowCreateModal(false)
  }

  const content = (
    <div className="space-y-4">
      <CustomVoiceToggle
        enabled={useCustomVoice}
        onChange={onUseCustomVoiceChange}
        disabled={disabled}
      />

      {useCustomVoice && (
        <VoiceSelector
          value={selectedVoiceId}
          onChange={onVoiceChange}
          onCreateNew={() => setShowCreateModal(true)}
          disabled={disabled}
        />
      )}

      <CreateVoiceModal
        open={showCreateModal}
        onOpenChange={setShowCreateModal}
        onSuccess={handleVoiceCreated}
      />
    </div>
  )

  if (showCard) {
    return (
      <Card>
        <CardContent className="pt-6">{content}</CardContent>
      </Card>
    )
  }

  return content
}
