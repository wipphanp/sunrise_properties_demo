/**
 * Create Voice Modal Component
 * Modal dialog for creating a new Fish Audio voice
 */

'use client'

import { useState, useRef } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Upload, Mic, StopCircle, Play, Loader2, CheckCircle, XCircle } from 'lucide-react'
import { Progress } from '@/components/ui/progress'
import { Alert, AlertDescription } from '@/components/ui/alert'

interface CreateVoiceModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: (voiceId: string) => void
}

type Step = 'input' | 'uploading' | 'training' | 'complete' | 'error'

export function CreateVoiceModal({
  open,
  onOpenChange,
  onSuccess,
}: CreateVoiceModalProps) {
  // Form state
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [text, setText] = useState('')
  const [trainMode, setTrainMode] = useState<'fast' | 'full'>('fast')
  const [enhanceAudio, setEnhanceAudio] = useState(true)
  const [tags, setTags] = useState('')

  // Audio state
  const [audioFile, setAudioFile] = useState<File | null>(null)
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null)
  const [isRecording, setIsRecording] = useState(false)
  const [recordingTime, setRecordingTime] = useState(0)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const recordingTimerRef = useRef<NodeJS.Timeout | null>(null)

  // Process state
  const [step, setStep] = useState<Step>('input')
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [createdVoiceId, setCreatedVoiceId] = useState<string | null>(null)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setAudioFile(file)
      setAudioBlob(null) // Clear recording if file is uploaded
    }
  }

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mediaRecorder = new MediaRecorder(stream)
      const chunks: Blob[] = []

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunks.push(e.data)
        }
      }

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'audio/webm' })
        setAudioBlob(blob)
        setAudioFile(null) // Clear uploaded file if recording
        stream.getTracks().forEach((track) => track.stop())
      }

      mediaRecorderRef.current = mediaRecorder
      mediaRecorder.start()
      setIsRecording(true)
      setRecordingTime(0)

      // Start timer
      recordingTimerRef.current = setInterval(() => {
        setRecordingTime((prev) => prev + 1)
      }, 1000)
    } catch (err) {
      setError('Failed to access microphone. Please check permissions.')
    }
  }

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop()
      setIsRecording(false)
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current)
      }
    }
  }

  const playRecording = () => {
    if (audioBlob) {
      const audio = new Audio(URL.createObjectURL(audioBlob))
      audio.play()
    }
  }

  const handleSubmit = async () => {
    // Validation
    if (!title.trim()) {
      setError('Voice title is required')
      return
    }

    if (!text.trim()) {
      setError('Transcript is required')
      return
    }

    if (!audioFile && !audioBlob) {
      setError('Please upload an audio file or record one')
      return
    }

    setStep('uploading')
    setError(null)
    setProgress(10)

    try {
      const formData = new FormData()
      formData.append('title', title.trim())
      formData.append('text', text.trim())
      formData.append('trainMode', trainMode)
      formData.append('enhanceAudioQuality', enhanceAudio.toString())

      if (description.trim()) {
        formData.append('description', description.trim())
      }

      if (tags.trim()) {
        formData.append('tags', tags.trim())
      }

      // Add audio
      if (audioFile) {
        formData.append('audioFile', audioFile)
      } else if (audioBlob) {
        formData.append('audioFile', audioBlob, 'recording.webm')
      }

      setProgress(30)

      // Create voice
      const response = await fetch('/api/fish-audio/voices', {
        method: 'POST',
        body: formData,
      })

      const data = await response.json()

      if (!data.success) {
        throw new Error(data.error || 'Failed to create voice')
      }

      setProgress(50)
      setCreatedVoiceId(data.data._id)
      setStep('training')

      // Poll for training completion
      await pollTrainingStatus(data.data._id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create voice')
      setStep('error')
    }
  }

  const pollTrainingStatus = async (voiceId: string) => {
    const maxAttempts = 150 // 5 minutes at 2s intervals
    let attempts = 0

    while (attempts < maxAttempts) {
      try {
        const response = await fetch(`/api/fish-audio/voices/${voiceId}/status`)
        const data = await response.json()

        if (!data.success) {
          throw new Error('Failed to check training status')
        }

        setProgress(data.data.progress)

        if (data.data.isReady) {
          setStep('complete')
          if (onSuccess) {
            onSuccess(voiceId)
          }
          return
        }

        if (data.data.isFailed) {
          throw new Error('Voice training failed')
        }

        await new Promise((resolve) => setTimeout(resolve, 2000))
        attempts++
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Training failed')
        setStep('error')
        return
      }
    }

    // Timeout
    setError('Training timeout. Voice may still be processing.')
    setStep('error')
  }

  const handleClose = () => {
    if (step === 'training') {
      // Don't close while training
      return
    }
    resetForm()
    onOpenChange(false)
  }

  const resetForm = () => {
    setTitle('')
    setDescription('')
    setText('')
    setTrainMode('fast')
    setEnhanceAudio(true)
    setTags('')
    setAudioFile(null)
    setAudioBlob(null)
    setIsRecording(false)
    setRecordingTime(0)
    setStep('input')
    setProgress(0)
    setError(null)
    setCreatedVoiceId(null)
  }

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create Custom Voice</DialogTitle>
          <DialogDescription>
            Create a new voice from an audio sample. Training takes 5-30 minutes depending on mode.
          </DialogDescription>
        </DialogHeader>

        {step === 'input' && (
          <div className="space-y-4 py-4">
            {/* Title */}
            <div className="space-y-2">
              <Label htmlFor="title">
                Voice Title <span className="text-destructive">*</span>
              </Label>
              <Input
                id="title"
                placeholder="e.g., Professional Narrator"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label htmlFor="description">Description (Optional)</Label>
              <Textarea
                id="description"
                placeholder="Describe the voice characteristics..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
              />
            </div>

            {/* Audio Upload/Recording */}
            <div className="space-y-2">
              <Label>
                Audio Sample <span className="text-destructive">*</span>
              </Label>
              <div className="border-2 border-dashed rounded-lg p-4 space-y-3">
                {/* File Upload */}
                <div>
                  <Input
                    type="file"
                    accept=".wav,.mp3,.m4a,.opus,.flac"
                    onChange={handleFileChange}
                    className="cursor-pointer"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Upload 10-30 seconds of clear audio (WAV, MP3, M4A, OPUS, FLAC)
                  </p>
                </div>

                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-background px-2 text-muted-foreground">Or</span>
                  </div>
                </div>

                {/* Recording */}
                <div className="flex items-center gap-2">
                  {!isRecording && !audioBlob && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={startRecording}
                      className="w-full"
                    >
                      <Mic className="h-4 w-4 mr-2" />
                      Record Audio
                    </Button>
                  )}

                  {isRecording && (
                    <>
                      <Button
                        type="button"
                        variant="destructive"
                        onClick={stopRecording}
                        className="w-full"
                      >
                        <StopCircle className="h-4 w-4 mr-2" />
                        Stop Recording ({formatTime(recordingTime)})
                      </Button>
                    </>
                  )}

                  {audioBlob && !isRecording && (
                    <div className="flex gap-2 w-full">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={playRecording}
                        className="flex-1"
                      >
                        <Play className="h-4 w-4 mr-2" />
                        Play Recording
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={startRecording}
                        className="flex-1"
                      >
                        <Mic className="h-4 w-4 mr-2" />
                        Re-record
                      </Button>
                    </div>
                  )}
                </div>

                {(audioFile || audioBlob) && (
                  <Alert>
                    <CheckCircle className="h-4 w-4" />
                    <AlertDescription>
                      Audio ready: {audioFile ? audioFile.name : 'Recording'} (
                      {audioFile
                        ? `${(audioFile.size / 1024 / 1024).toFixed(2)} MB`
                        : 'Recorded'}
                      )
                    </AlertDescription>
                  </Alert>
                )}
              </div>
            </div>

            {/* Transcript */}
            <div className="space-y-2">
              <Label htmlFor="text">
                Transcript <span className="text-destructive">*</span>
              </Label>
              <Textarea
                id="text"
                placeholder="Enter the exact text spoken in the audio..."
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={3}
              />
              <p className="text-xs text-muted-foreground">
                The transcript must match the audio exactly for best quality
              </p>
            </div>

            {/* Training Mode */}
            <div className="space-y-2">
              <Label htmlFor="trainMode">Training Mode</Label>
              <Select value={trainMode} onValueChange={(v: any) => setTrainMode(v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="fast">Fast (~5-10 minutes)</SelectItem>
                  <SelectItem value="full">Full (~20-30 minutes)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Audio Enhancement */}
            <div className="flex items-center space-x-2">
              <Switch
                id="enhance"
                checked={enhanceAudio}
                onCheckedChange={setEnhanceAudio}
              />
              <Label htmlFor="enhance" className="text-sm font-normal cursor-pointer">
                Enhance audio quality before training
              </Label>
            </div>

            {/* Tags */}
            <div className="space-y-2">
              <Label htmlFor="tags">Tags (Optional)</Label>
              <Input
                id="tags"
                placeholder="e.g., english, male, narrator"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">Comma-separated tags</p>
            </div>

            {error && (
              <Alert variant="destructive">
                <XCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
          </div>
        )}

        {(step === 'uploading' || step === 'training') && (
          <div className="space-y-4 py-8">
            <div className="text-center space-y-2">
              <Loader2 className="h-12 w-12 animate-spin mx-auto text-primary" />
              <h3 className="font-semibold">
                {step === 'uploading' ? 'Uploading audio...' : 'Training voice...'}
              </h3>
              <p className="text-sm text-muted-foreground">
                {step === 'uploading'
                  ? 'Please wait while we upload your audio file'
                  : `Training your voice. This will take approximately ${
                      trainMode === 'fast' ? '5-10' : '20-30'
                    } minutes.`}
              </p>
            </div>
            <div className="space-y-2">
              <Progress value={progress} className="w-full" />
              <p className="text-sm text-center text-muted-foreground">{progress}%</p>
            </div>
            {step === 'training' && (
              <Alert>
                <AlertDescription>
                  You can close this dialog. Training will continue in the background.
                  Check the voice list later to see when it's ready.
                </AlertDescription>
              </Alert>
            )}
          </div>
        )}

        {step === 'complete' && (
          <div className="space-y-4 py-8 text-center">
            <CheckCircle className="h-16 w-16 text-green-500 mx-auto" />
            <div className="space-y-2">
              <h3 className="font-semibold text-lg">Voice Created Successfully!</h3>
              <p className="text-sm text-muted-foreground">
                Your voice "{title}" is now trained and ready to use.
              </p>
            </div>
          </div>
        )}

        {step === 'error' && (
          <div className="space-y-4 py-8">
            <Alert variant="destructive">
              <XCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
            {createdVoiceId && (
              <Alert>
                <AlertDescription>
                  Voice was created but training status is uncertain. Check the voice list
                  to see if training completed.
                </AlertDescription>
              </Alert>
            )}
          </div>
        )}

        <DialogFooter>
          {step === 'input' && (
            <>
              <Button variant="outline" onClick={handleClose}>
                Cancel
              </Button>
              <Button onClick={handleSubmit}>Create Voice</Button>
            </>
          )}

          {step === 'training' && (
            <Button variant="outline" onClick={handleClose}>
              Close (Training Continues)
            </Button>
          )}

          {(step === 'complete' || step === 'error') && (
            <Button onClick={handleClose}>Close</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
