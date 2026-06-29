/**
 * Custom Voice Toggle Component
 * Switch to enable/disable Fish Audio custom voice
 */

'use client'

import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Info } from 'lucide-react'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'

interface CustomVoiceToggleProps {
  enabled: boolean
  onChange: (enabled: boolean) => void
  disabled?: boolean
}

export function CustomVoiceToggle({
  enabled,
  onChange,
  disabled = false,
}: CustomVoiceToggleProps) {
  return (
    <div className="flex items-center space-x-2">
      <Switch
        id="custom-voice-toggle"
        checked={enabled}
        onCheckedChange={onChange}
        disabled={disabled}
      />
      <Label
        htmlFor="custom-voice-toggle"
        className="text-sm font-medium cursor-pointer flex items-center gap-2"
      >
        Use Custom Voice
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Info className="h-4 w-4 text-muted-foreground" />
            </TooltipTrigger>
            <TooltipContent className="max-w-xs">
              <p>
                Enable to use Fish Audio custom voices instead of the default
                Sarvam AI voice. You can select from your trained voices or
                create a new one.
              </p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </Label>
    </div>
  )
}
