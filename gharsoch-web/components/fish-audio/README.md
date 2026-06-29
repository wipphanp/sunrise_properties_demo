# Fish Audio UI Components

React components for integrating Fish Audio custom voice selection into the GharSoch application.

## Components

### 1. CustomVoiceToggle

A simple toggle switch to enable/disable custom Fish Audio voices.

**Props:**
- `enabled`: boolean - Current toggle state
- `onChange`: (enabled: boolean) => void - Toggle change handler
- `disabled?`: boolean - Disable the toggle

**Usage:**
```tsx
import { CustomVoiceToggle } from '@/components/fish-audio'

<CustomVoiceToggle
  enabled={useCustomVoice}
  onChange={setUseCustomVoice}
/>
```

---

### 2. VoiceSelector

Dropdown selector for choosing a trained Fish Audio voice.

**Features:**
- Fetches trained voices automatically
- Refresh button to reload voices
- "Create New" button to open voice creation modal
- Loading states and error handling
- Shows voice tags as badges

**Props:**
- `value`: string - Selected voice ID
- `onChange`: (voiceId: string) => void - Selection change handler
- `onCreateNew`: () => void - Handler for "Create New" button
- `disabled?`: boolean - Disable the selector

**Usage:**
```tsx
import { VoiceSelector } from '@/components/fish-audio'

<VoiceSelector
  value={selectedVoiceId}
  onChange={setSelectedVoiceId}
  onCreateNew={() => setShowModal(true)}
/>
```

---

### 3. CreateVoiceModal

Full-featured modal dialog for creating new custom voices.

**Features:**
- File upload (WAV, MP3, M4A, OPUS, FLAC)
- Audio recording from microphone
- Playback of recorded audio
- Training mode selection (Fast/Full)
- Audio enhancement option
- Tags support
- Real-time training progress
- Error handling with retry

**Props:**
- `open`: boolean - Modal open state
- `onOpenChange`: (open: boolean) => void - Open state change handler
- `onSuccess?`: (voiceId: string) => void - Called when voice is successfully created

**Usage:**
```tsx
import { CreateVoiceModal } from '@/components/fish-audio'

<CreateVoiceModal
  open={showModal}
  onOpenChange={setShowModal}
  onSuccess={(voiceId) => {
    console.log('Voice created:', voiceId)
    setSelectedVoiceId(voiceId)
  }}
/>
```

---

### 4. CustomVoiceControls

Combined component that includes toggle, selector, and modal.

**Features:**
- All-in-one solution for voice selection
- Automatic state management
- Optional card wrapper
- Handles voice creation flow

**Props:**
- `useCustomVoice`: boolean - Whether custom voice is enabled
- `onUseCustomVoiceChange`: (enabled: boolean) => void
- `selectedVoiceId`: string - Currently selected voice ID
- `onVoiceChange`: (voiceId: string) => void
- `disabled?`: boolean
- `showCard?`: boolean - Wrap in Card component (default: true)

**Usage:**
```tsx
import { CustomVoiceControls } from '@/components/fish-audio'

<CustomVoiceControls
  useCustomVoice={useCustomVoice}
  onUseCustomVoiceChange={setUseCustomVoice}
  selectedVoiceId={selectedVoiceId}
  onVoiceChange={setSelectedVoiceId}
  showCard={false}
/>
```

---

## Hook: useFishAudioVoice

React hook for managing Fish Audio voice state with localStorage persistence.

**Features:**
- Automatic localStorage persistence
- Reset functionality
- Generate call metadata
- TypeScript support

**Options:**
- `initialUseCustomVoice?`: boolean - Initial enabled state (default: false)
- `initialVoiceId?`: string - Initial voice ID (default: '')
- `persistToLocalStorage?`: boolean - Enable persistence (default: true)
- `localStorageKey?`: string - Storage key (default: 'fish_audio_voice_preference')

**Returns:**
- `useCustomVoice`: boolean
- `setUseCustomVoice`: (enabled: boolean) => void
- `selectedVoiceId`: string
- `setSelectedVoiceId`: (voiceId: string) => void
- `reset`: () => void
- `getCallMetadata`: () => object

**Usage:**
```tsx
import { useFishAudioVoice } from '@/hooks/useFishAudioVoice'

function MyComponent() {
  const {
    useCustomVoice,
    setUseCustomVoice,
    selectedVoiceId,
    setSelectedVoiceId,
    getCallMetadata,
  } = useFishAudioVoice()

  const handleCall = async () => {
    const metadata = getCallMetadata()
    // metadata = {
    //   use_custom_voice: 'true',
    //   custom_voice_id: 'voice-id-here'
    // }
    
    await triggerCall({ ...otherParams, ...metadata })
  }

  return (
    <CustomVoiceControls
      useCustomVoice={useCustomVoice}
      onUseCustomVoiceChange={setUseCustomVoice}
      selectedVoiceId={selectedVoiceId}
      onVoiceChange={setSelectedVoiceId}
    />
  )
}
```

---

## Complete Integration Example

### In a Call Trigger Dialog

```tsx
'use client'

import { useState } from 'react'
import { useFishAudioVoice } from '@/hooks/useFishAudioVoice'
import { CustomVoiceControls } from '@/components/fish-audio'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'

export function CallTriggerDialog({ leadId, open, onOpenChange }) {
  const {
    useCustomVoice,
    setUseCustomVoice,
    selectedVoiceId,
    setSelectedVoiceId,
    getCallMetadata,
  } = useFishAudioVoice()

  const handleTriggerCall = async () => {
    const customVoiceMetadata = getCallMetadata()
    
    const response = await fetch('/api/calls/manual-trigger', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        lead_id: leadId,
        source: 'manual_call',
        ...customVoiceMetadata,
      }),
    })

    // Handle response...
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Trigger Call</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Custom Voice Controls */}
          <CustomVoiceControls
            useCustomVoice={useCustomVoice}
            onUseCustomVoiceChange={setUseCustomVoice}
            selectedVoiceId={selectedVoiceId}
            onVoiceChange={setSelectedVoiceId}
          />

          {/* Other call options... */}

          <Button onClick={handleTriggerCall} className="w-full">
            Start Call
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
```

---

## Styling

All components use shadcn/ui components and follow the application's design system:
- Tailwind CSS classes
- CSS variables for theming
- Responsive design
- Dark mode support

---

## API Integration

Components interact with these API endpoints:
- `GET /api/fish-audio/voices?trainedOnly=true` - List trained voices
- `POST /api/fish-audio/voices` - Create new voice
- `GET /api/fish-audio/voices/[id]/status` - Poll training status

---

## Voice Creation Flow

1. User clicks "Create New" in VoiceSelector
2. CreateVoiceModal opens
3. User uploads/records audio and enters details
4. Modal shows upload progress
5. API creates voice and returns voice ID
6. Modal polls training status every 2 seconds
7. Progress bar updates (0% → 50% → 100%)
8. On completion, onSuccess callback fires with voice ID
9. Parent component updates selected voice
10. Modal closes

---

## Best Practices

### State Management
```tsx
// Use the hook for automatic persistence
const voice = useFishAudioVoice()

// Or manage state manually
const [useCustomVoice, setUseCustomVoice] = useState(false)
const [voiceId, setVoiceId] = useState('')
```

### Error Handling
```tsx
// Components handle errors internally
// But you can add additional error handling

const handleVoiceChange = (voiceId: string) => {
  try {
    setSelectedVoiceId(voiceId)
    // Validate voice before using
    validateVoice(voiceId)
  } catch (error) {
    console.error('Voice validation failed:', error)
  }
}
```

### Performance
- Voice list is cached in VoiceSelector
- Use refresh button to reload when needed
- Training runs in background (can close modal)
- LocalStorage persists user preferences

---

## Accessibility

All components include:
- ARIA labels and roles
- Keyboard navigation
- Focus management
- Screen reader support
- Proper semantic HTML

---

## Browser Support

### Audio Recording
Requires:
- Chrome 49+
- Firefox 25+
- Safari 14.1+
- Edge 79+

Check with:
```tsx
const isRecordingSupported = 
  navigator.mediaDevices && 
  navigator.mediaDevices.getUserMedia
```

---

## Troubleshooting

### Voice list not loading
- Check FISH_API_KEY in .env
- Verify API health: `GET /api/fish-audio/health`
- Check browser console for errors

### Recording not working
- Ensure HTTPS (required for microphone access)
- Check browser permissions
- Verify microphone is connected

### Training taking too long
- Fast mode: 5-10 minutes is normal
- Full mode: 20-30 minutes is normal
- Check status manually: `GET /api/fish-audio/voices/[id]/status`

---

## Examples

See these files for integration examples:
- Lead detail page (coming in next task)
- Call trigger dialog (coming in next task)
- Manual call button (coming in next task)

---

## Dependencies

Required packages (already in project):
- React 18+
- shadcn/ui components
- Lucide React (icons)
- Tailwind CSS

---

## Future Enhancements

Potential improvements:
- [ ] Voice preview/playback
- [ ] Batch voice creation
- [ ] Voice comparison
- [ ] Advanced audio editing
- [ ] Waveform visualization
- [ ] Voice templates
- [ ] Import from Fish Audio library

---

## Support

For issues with these components:
1. Check component props and state
2. Verify API endpoints are working
3. Review browser console for errors
4. Check Fish Audio API status

For Fish Audio API issues:
- Docs: https://docs.fish.audio
- Support: support@fish.audio
