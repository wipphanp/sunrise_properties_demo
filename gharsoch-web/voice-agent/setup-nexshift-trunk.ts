/**
 * setup-nexshift-trunk.ts — create a LiveKit SIP OUTBOUND trunk for NexShift.ai,
 * so the voice agent can place REAL PSTN calls via NexShift's SIP infrastructure.
 *
 * NexShift.ai provides SIP trunking for AI voice agents (www.nexshift.ai).
 * Setup:
 *   1. Contact NexShift (contactus@nexshift.ai) to get your SIP trunk credentials.
 *   2. They will provide: SIP Domain, Username, Password, and a caller-ID number.
 *   3. Fill in the .env variables below.
 *
 * .env (see the "# --- NexShift Configuration ---" block):
 *   LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET
 *   NEXSHIFT_SIP_DOMAIN        e.g. sip.nexshift.ai or <trunk-id>.sip.nexshift.ai
 *   NEXSHIFT_SIP_USERNAME      SIP authentication username
 *   NEXSHIFT_SIP_PASSWORD      SIP authentication password
 *   NEXSHIFT_PHONE_NUMBER      your caller-ID number in E.164, e.g. +91XXXXXXXXXX
 *   NEXSHIFT_SECURE            optional, 'true' → TLS (default: UDP)
 *
 * Run:   npm run voice:nexshift
 * Then:  put the printed ST_… into SIP_OUTBOUND_TRUNK_ID in .env,
 *        set VOICE_TRANSPORT=sip, restart the worker, and place a real call.
 */
import 'dotenv/config'
import { SipClient } from 'livekit-server-sdk'
import { SIPTransport } from '@livekit/protocol'

function normalizeHost(url: string) {
  return url.replace(/^wss:\/\//i, 'https://').replace(/^ws:\/\//i, 'http://').replace(/\/$/, '')
}

const TRUNK_NAME = 'gharsoch-nexshift-outbound'

async function main() {
  const {
    LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET,
    NEXSHIFT_SIP_DOMAIN, NEXSHIFT_SIP_USERNAME, NEXSHIFT_SIP_PASSWORD, NEXSHIFT_PHONE_NUMBER,
  } = process.env
  const secure = String(process.env.NEXSHIFT_SECURE).toLowerCase() === 'true'

  const missing = Object.entries({
    LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET,
    NEXSHIFT_SIP_DOMAIN, NEXSHIFT_SIP_USERNAME, NEXSHIFT_SIP_PASSWORD, NEXSHIFT_PHONE_NUMBER,
  }).filter(([, v]) => !v).map(([k]) => k)
  if (missing.length) {
    console.error('Missing env vars (fill the "# --- NexShift Configuration ---" block in .env):\n  - ' + missing.join('\n  - '))
    process.exit(1)
  }

  const sip = new SipClient(normalizeHost(LIVEKIT_URL!), LIVEKIT_API_KEY!, LIVEKIT_API_SECRET!)

  // Idempotent — replace any prior trunk of the same name.
  for (const t of (await sip.listSipOutboundTrunk()) as any[]) {
    if (t.name === TRUNK_NAME) {
      await sip.deleteSipTrunk(t.sipTrunkId).catch(() => {})
      console.log('removed old NexShift trunk', t.sipTrunkId)
    }
  }

  console.log(`Creating LiveKit outbound trunk → ${NEXSHIFT_SIP_DOMAIN} (caller ${NEXSHIFT_PHONE_NUMBER})…`)
  const trunk = await sip.createSipOutboundTrunk(
    TRUNK_NAME,
    NEXSHIFT_SIP_DOMAIN!,
    [NEXSHIFT_PHONE_NUMBER!],
    {
      // NexShift supports UDP (5060) or TLS (5061). Use TLS when NEXSHIFT_SECURE=true.
      transport: secure ? SIPTransport.SIP_TRANSPORT_TLS : SIPTransport.SIP_TRANSPORT_UDP,
      authUsername: NEXSHIFT_SIP_USERNAME!,
      authPassword: NEXSHIFT_SIP_PASSWORD!,
      destinationCountry: 'in',
    }
  )

  console.log('\n✓ NexShift outbound trunk created.')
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
  console.error('NexShift trunk creation failed:', err?.message || err)
  process.exit(1)
})
