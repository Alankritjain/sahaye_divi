import { Link } from 'react-router-dom';
export default function PolicyPage({ privacy = false }: { privacy?: boolean }) {
  return <main className="min-h-screen bg-bg p-6"><article className="card max-w-2xl mx-auto space-y-5">
    <Link className="underline text-primary" to="/">SAHAYE home</Link>
    <h1 className="text-3xl font-heading">{privacy ? 'Privacy notice' : 'Development platform terms'}</h1>
    <p>Version: 30 November 2026. SAHAYE is under development. These notices describe the current development application; an operational policy and support process are required before public launch.</p>
    {privacy ? <>
      <p>SAHAYE stores your account name, email, mobile number, hashed password and terms acceptance. Medical profile fields and emergency contacts are information you choose to provide.</p>
      <p>Your access tokens are stored in this browser. Protected API requests check your account and session. Signing out clears this browser session and requests server revocation.</p>
      <p>Medical sharing is off by default for new profiles. You can manage consent in your health profile. Authorized Health QR lookups require a verified responder account or administrator and generate audit events. The QR identifier contains no medical information.</p>
      <p>Use synthetic information while evaluating this development build. Account deletion, retention controls and a production privacy contact remain to be implemented.</p>
    </> : <>
      <p>SAHAYE coordinates requests; it is not an independently operating emergency service. No ambulance is confirmed until a provider accepts. For emergency assistance in India, <a className="underline" href="tel:112">call 112</a>.</p>
      <p>Provider accounts require verification. Do not impersonate a hospital or ambulance service or access another person's information without authorization.</p>
      <p>Some operational pages and external integrations are incomplete. Simulated routing is not live GPS, dispatch or a guaranteed arrival time. Do not rely on this development build for real emergency coordination.</p>
    </>}
  </article></main>;
}
