#!/bin/bash

# Script to restart the voice agent and see logs

echo "🔄 Stopping old voice-agent processes..."
pkill -f "tsx voice-agent/index.ts" || echo "No running voice-agent found"
pkill -f "voice-agent/index.ts" || echo "No running voice-agent found"

sleep 2

echo "🚀 Starting voice-agent..."
cd /Users/abhishek/Documents/parse/ttsMain/GharSoch/gharsoch-web
npm run voice:agent 2>&1 | grep -E "voice-agent|TTS:|use_custom_voice|custom_voice_id|Fish|Sarvam|METADATA" &

echo "✅ Voice agent started!"
echo "📝 Watching logs for voice settings..."
echo ""
echo "Now make a test call and check the output above."
echo "Press Ctrl+C to stop watching logs"

wait
