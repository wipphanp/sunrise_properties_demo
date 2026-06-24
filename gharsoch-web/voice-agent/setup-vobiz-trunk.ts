/**
 * setup-vobiz-trunk.ts — create a LiveKit SIP OUTBOUND trunk for Vobiz,
 * so the voice agent can place REAL PSTN calls in India via Vobiz.
 *
 * Vobiz Outbound Trunk setup (per docs.vobiz.ai/platform/sip/outbound-trunks):
 *   1. Vobiz Console → SIP → Outbound Trunks → + Create New Trunk.
 *   2. Authentication → Credentials List → add a username + strong password.
 *   3. Optionally enable Call Recording / AI Transcription / PII Redaction.
 *   4. Copy the trunk's **SIP Domain** (looks like <trunk-id>.sip.vobiz.ai).
 *   5. Assign an Indian phone number as caller-ID.
 *
 * .env (see the "# --- Vobiz Configuration ---" block):
 *   LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET
 *   VOBIZ_SIP_DOMAIN           e.g. 39a32383.sip.vobiz.ai
 *   VOBIZ_SIP_USERNAME         the credentials-list username
 *   VOBIZ_SIP_PASSWORD         the credentials-list password
 *   VOBIZ_PHONE_NUMBER         your caller-ID number in E.164, e.g. +91XXXXXXXXXX
 *   VOBIZ_SECURE               optional, 'true' → TLS on port 5061 (default: UDP 5060)
 *
 * Run:   npm run voice:vobiz
 * Then:  put the printed ST_… into SIP_OUTBOUND_TRUNK_ID in .env,
 *        set VOICE_TRANSPORT=sip, restart the worker, and place a real call.
 */
import 'dotenv/config'
import { SipClient } from 'livekit-server-sdk'
import { SIPTransport } from '@livekit/protocol'

function normalizeHost(url: string) {
  return url.replace(/^wss:\/\//i, 'https://').replace(/^ws:\/\//i, 'http://').replace(/\/$/, '')
}

const TRUNK_NAME = 'gharsoch-vobiz-outbound'

async function main() {
  const {
    LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET,
    VOBIZ_SIP_DOMAIN, VOBIZ_SIP_USERNAME, VOBIZ_SIP_PASSWORD, VOBIZ_PHONE_NUMBER,
  } = process.env
  const secure = String(process.env.VOBIZ_SECURE).toLowerCase() === 'true'

  const missing = Object.entries({
    LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET,
    VOBIZ_SIP_DOMAIN, VOBIZ_SIP_USERNAME, VOBIZ_SIP_PASSWORD, VOBIZ_PHONE_NUMBER,
  }).filter(([, v]) => !v).map(([k]) => k)
  if (missing.length) {
    console.error('Missing env vars (fill the "# --- Vobiz Configuration ---" block in .env):\n  - ' + missing.join('\n  - '))
    process.exit(1)
  }

  const sip = new SipClient(normalizeHost(LIVEKIT_URL!), LIVEKIT_API_KEY!, LIVEKIT_API_SECRET!)

  // Idempotent — replace any prior trunk of the same name.
  for (const t of (await sip.listSipOutboundTrunk()) as any[]) {
    if (t.name === TRUNK_NAME) {
      await sip.deleteSipTrunk(t.sipTrunkId).catch(() => {})
      console.log('removed old Vobiz trunk', t.sipTrunkId)
    }
  }

  console.log(`Creating LiveKit outbound trunk → ${VOBIZ_SIP_DOMAIN} (caller ${VOBIZ_PHONE_NUMBER})…`)
  const trunk = await sip.createSipOutboundTrunk(
    TRUNK_NAME,
    VOBIZ_SIP_DOMAIN!,                    // Vobiz SIP Domain (<trunk-id>.sip.vobiz.ai)
    [VOBIZ_PHONE_NUMBER!],
    {
      // Vobiz supports UDP (5060) or TLS (5061). Use TLS when VOBIZ_SECURE=true.
      transport: secure ? SIPTransport.SIP_TRANSPORT_TLS : SIPTransport.SIP_TRANSPORT_UDP,
      authUsername: VOBIZ_SIP_USERNAME!,   // credentials-list username
      authPassword: VOBIZ_SIP_PASSWORD!,   // credentials-list password
      destinationCountry: 'in',
    }
  )

  console.log('\n✓ Vobiz outbound trunk created.')
  console.log('='.repeat(52))
  console.log(`SIP_OUTBOUND_TRUNK_ID=${trunk.sipTrunkId}`)
  console.log('='.repeat(52))
  console.log('\nNext:')
  console.log('  1. Put that ID into SIP_OUTBOUND_TRUNK_ID in .env')
  console.log('  2. Set VOICE_TRANSPORT=sip')
  console.log('  3. Restart the worker (npm run voice:agent)')
  console.log('  4. Place a real call: npm run voice:call -- --wait   (or Start Call in the UI)')
}

main().catch((err) => {
  console.error('Vobiz trunk creation failed:', err?.message || err)
  process.exit(1)
})
