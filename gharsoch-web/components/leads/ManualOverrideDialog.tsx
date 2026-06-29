'use client'

import { useEffect, useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { AlertTriangle } from 'lucide-react'
import { CustomVoiceToggle, VoiceSelector, CreateVoiceModal } from '@/components/fish-audio'
import { useFishAudioVoice } from '@/hooks/useFishAudioVoice'

interface Props {
  open: boolean
  lead: any
  onCancel: () => void
  onConfirm: (voiceSettings?: { useCustomVoice: boolean; customVoiceId?: string }) => void
}

export function ManualOverrideDialog({ open, lead, onCancel, onConfirm }: Props) {
  const [automationStatus, setAutomationStatus] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [hasDefaultVoice, setHasDefaultVoice] = useState(false)
  const [defaultVoiceId, setDefaultVoiceId] = useState<string | null>(null)
  const [configLoading, setConfigLoading] = useState(true)
  const [showCreateModal, setShowCreateModal] = useState(false)
  
  // Custom voice state
  const { 
    useCustomVoice, 
    setUseCustomVoice, 
    selectedVoiceId, 
    setSelectedVoiceId 
  } = useFishAudioVoice()
  
  // Check if default voice is configured (on mount and when dialog opens)
  useEffect(() => {
    if (open) {
      setConfigLoading(true)
      fetch('/api/fish-audio/config')
        .then(r => r.json())
        .then(d => {
          if (d.success && d.data) {
            setHasDefaultVoice(d.data.hasDefaultVoice)
            setDefaultVoiceId(d.data.defaultVoiceId)
          }
        })
        .catch(err => {
          console.error('Failed to fetch Fish Audio config:', err)
        })
        .finally(() => setConfigLoading(false))
    }
  }, [open])
  
  useEffect(() => {
    if (!open || !lead?._id) return
    setLoading(true)
    // Check what automation has planned for this lead
    fetch(`/api/leads/${lead._id}/automation-status`)
      .then(r => r.json())
      .then(d => setAutomationStatus(d.next_scheduled_action))
      .catch(() => setAutomationStatus(null))
      .finally(() => setLoading(false))
  }, [open, lead?._id])
  
  const handleConfirm = () => {
    // If custom voice is NOT enabled, use Sarvam (no voice settings)
    if (!useCustomVoice) {
      onConfirm({ useCustomVoice: false })
      return
    }
    
    // Custom voice IS enabled
    // If default voice is set, use it
    if (hasDefaultVoice && defaultVoiceId) {
      onConfirm({ useCustomVoice: true, customVoiceId: defaultVoiceId })
      return
    }
    
    // Otherwise use user-selected voice
    onConfirm({ useCustomVoice: true, customVoiceId: selectedVoiceId })
  }
  
  const handleVoiceCreated = (voiceId: string) => {
    setSelectedVoiceId(voiceId)
    setShowCreateModal(false)
  }
  
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-500" />
            Confirm Manual Call
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-3 text-sm">
          <p>You're about to initiate a call to <strong>{lead.name}</strong>.</p>
          
          {loading && (
            <p className="text-muted-foreground">Checking automation status...</p>
          )}
          
          {!loading && automationStatus && (
            <p className="p-3 bg-amber-50 border border-amber-200 rounded text-amber-900">
              Automation is currently planning: <strong>{automationStatus}</strong>. 
              Manual call will skip this scheduled action.
            </p>
          )}
          
          {!loading && !automationStatus && (
            <p className="text-muted-foreground">
              No automated action is currently scheduled for this lead. Manual call is fine.
            </p>
          )}
          
          <p className="text-xs text-muted-foreground">
            Manual calls are tracked for system improvement.
          </p>

          {/* Loading state */}
          {configLoading && (
            <div className="pt-4 border-t">
              <p className="text-sm text-muted-foreground">Loading voice configuration...</p>
            </div>
          )}

          {/* Always show the toggle (unless loading) */}
          {!configLoading && (
            <div className="pt-4 border-t">
              <CustomVoiceToggle
                enabled={useCustomVoice}
                onChange={setUseCustomVoice}
                disabled={false}
              />
              
              {/* If toggle is ON, show either default voice message or voice selector */}
              {useCustomVoice && (
                <div className="mt-4">
                  {/* If default voice exists, show message (no selection needed) */}
                  {hasDefaultVoice && defaultVoiceId ? (
                    <p className="text-sm text-muted-foreground flex items-center gap-2">
                      <span className="inline-block w-2 h-2 bg-green-500 rounded-full"></span>
                      Using default Fish Audio voice (Lata Mangeshkar)
                    </p>
                  ) : (
                    /* No default voice, show voice selector */
                    <div className="space-y-2">
                      <VoiceSelector
                        value={selectedVoiceId}
                        onChange={setSelectedVoiceId}
                        onCreateNew={() => setShowCreateModal(true)}
                        disabled={false}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
        
        <DialogFooter className="gap-2">
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant="default" onClick={handleConfirm}>
            Call now
          </Button>
        </DialogFooter>
      </DialogContent>
      
      {/* Create Voice Modal */}
      <CreateVoiceModal
        open={showCreateModal}
        onOpenChange={setShowCreateModal}
        onSuccess={handleVoiceCreated}
      />
    </Dialog>
  )
}
