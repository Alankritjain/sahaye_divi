import { useState, useRef, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, MapPin, Clock, Shield, Zap, Users, ChevronRight, Ambulance, Building2, Stethoscope, Droplets, QrCode, CheckCircle, Activity } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';

// DEMO data (clearly labelled — not real hospital data)
const DEMO_HOSPITALS = [
  { name: 'Sanjeevani Hospital', dist: '1.2 km', speciality: 'Multi-speciality', beds: '—', note: 'DEMO' },
  { name: 'Amrit Hospital', dist: '2.4 km', speciality: 'Cardiology', beds: '—', note: 'DEMO' },
  { name: 'CityCare Medical', dist: '3.1 km', speciality: 'Trauma & Emergency', beds: '—', note: 'DEMO' },
  { name: 'Aarogya Clinic', dist: '4.8 km', speciality: 'General', beds: '—', note: 'DEMO' },
];

const DEMO_DOCTORS = [
  { name: 'Dr. Ananya Sharma', spec: 'Cardiologist', exp: '12 yrs', fee: '₹800', note: 'DEMO' },
  { name: 'Dr. Rahul Verma', spec: 'Neurologist', exp: '8 yrs', fee: '₹700', note: 'DEMO' },
  { name: 'Dr. Priya Singh', spec: 'Orthopaedic', exp: '15 yrs', fee: '₹600', note: 'DEMO' },
  { name: 'Dr. Akash Gupta', spec: 'General Physician', exp: '5 yrs', fee: '₹400', note: 'DEMO' },
];

const BLOOD_INVENTORY = [
  { group: 'A+', units: 12 }, { group: 'B+', units: 8 }, { group: 'O+', units: 20 },
  { group: 'AB+', units: 5 }, { group: 'A-', units: 3 }, { group: 'B-', units: 2 },
  { group: 'O-', units: 7 }, { group: 'AB-', units: 1 },
];

function SOSButton() {
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const intervalRef = useRef<number | null>(null);
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthStore();

  const startHold = useCallback(() => {
    if (holding) return;
    setHolding(true);
    setProgress(0);
    let p = 0;
    intervalRef.current = window.setInterval(() => {
      p += 3.33;
      setProgress(Math.min(p, 100));
      if (p >= 100) {
        clearInterval(intervalRef.current!);
        setHolding(false);
        setProgress(0);
        if (isAuthenticated) {
          navigate('/patient/sos');
        } else {
          navigate('/login?redirect=/patient/sos');
        }
      }
    }, 100);
  }, [holding, isAuthenticated, navigate]);

  const stopHold = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    setHolding(false);
    setProgress(0);
  }, []);

  return (
    <div className="relative flex flex-col items-center gap-4">
      <div className="relative">
        {holding && (
          <>
            <div className="absolute inset-0 rounded-full bg-red-400 opacity-30 scale-110 animate-ping" />
            <div className="absolute inset-0 rounded-full bg-red-300 opacity-20 scale-125 animate-ping" style={{ animationDelay: '0.5s' }} />
          </>
        )}
        <button
          onMouseDown={startHold}
          onMouseUp={stopHold}
          onMouseLeave={stopHold}
          onTouchStart={startHold}
          onTouchEnd={stopHold}
          className="relative w-32 h-32 rounded-full text-white font-heading font-bold text-xl flex flex-col items-center justify-center select-none transition-transform active:scale-95 shadow-2xl"
          style={{
            background: `conic-gradient(#E53935 ${progress * 3.6}deg, rgba(229,57,53,0.3) ${progress * 3.6}deg)`,
            boxShadow: holding ? '0 0 0 6px rgba(229,57,53,0.3)' : '0 8px 32px rgba(229,57,53,0.4)',
          }}
          aria-label="Hold for 3 seconds to activate SOS"
        >
          <span className="text-2xl">🆘</span>
          <span className="text-sm font-bold">SOS</span>
        </button>
      </div>
      <p className="text-sm text-text-muted text-center">
        {holding ? `Hold for ${Math.ceil((100 - progress) / 33.3)}s…` : 'Hold 3 sec to activate'}
      </p>
    </div>
  );
}

export default function LandingPage() {
  const { isAuthenticated, user } = useAuthStore();

  const portalLink = isAuthenticated ? `/${user?.role?.toLowerCase() ?? 'patient'}` : '/login';

  return (
    <div className="min-h-screen bg-bg">
      {/* NAV */}
      <nav className="sticky top-0 z-40 bg-white/90 backdrop-blur border-b border-border">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: '#063C32' }}>
              <Heart className="w-4 h-4 text-white" />
            </div>
            <span className="font-heading font-bold text-lg" style={{ color: '#063C32' }}>SAHAYE</span>
          </Link>
          <div className="hidden md:flex items-center gap-6">
            <a href="#how-it-works" className="nav-link">How it works</a>
            <a href="#hospitals" className="nav-link">Hospitals</a>
            <a href="#doctors" className="nav-link">Doctors</a>
            <a href="#blood" className="nav-link">Blood Bank</a>
            <a href="#about" className="nav-link">About</a>
          </div>
          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <Link to={portalLink} className="btn-primary">
                Dashboard <ChevronRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn-outline text-sm py-2 px-4">Sign in</Link>
                <Link to="/register" className="btn-primary text-sm py-2 px-4">Get started</Link>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* HERO */}
      <section className="pt-16 pb-24 px-4">
        <div className="max-w-6xl mx-auto grid md:grid-cols-2 gap-12 items-center">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold mb-6"
              style={{ background: '#EAF3EF', color: '#063C32' }}>
              <Activity className="w-3.5 h-3.5" />
              In development for Greater Noida & Gautam Buddha Nagar
            </div>
            <h1 className="font-heading font-extrabold text-5xl leading-tight text-text mb-4">
              One platform.<br />
              The right care,<br />
              <span style={{ color: '#063C32' }}>when it matters.</span>
            </h1>
            <p className="text-text-muted text-lg mb-8 max-w-md">
              SAHAYE coordinates emergency care <strong>before</strong> you reach the hospital — connecting patients,
              ambulances, hospitals and doctors in real time.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link to="/register?role=PATIENT" className="btn-primary text-base px-6 py-3">
                Register as Patient
              </Link>
              <Link to="/hospitals" className="btn-outline text-base px-6 py-3">
                Find hospitals
              </Link>
            </div>
            <div className="flex flex-wrap gap-6 mt-8">
              {[['4 portals', 'Under development'], ['Account privacy', 'Protected access'], ['112', 'Emergency assistance in India']].map(([v, l]) => (
                <div key={l}>
                  <div className="font-heading font-bold text-xl" style={{ color: '#063C32' }}>{v}</div>
                  <div className="text-xs text-text-muted">{l}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="flex flex-col items-center gap-6">
            <div className="card w-80 shadow-xl">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-6 h-6 rounded-full flex items-center justify-center" style={{ background: '#063C32' }}>
                  <Heart className="w-3 h-3 text-white" />
                </div>
                <span className="font-heading font-semibold text-sm">Emergency SOS</span>
              </div>
              <SOSButton />
              <div className="mt-5 pt-4 border-t border-border">
                <div className="text-xs text-text-muted text-center">Your location will be shared with matched hospitals and ambulances</div>
              </div>
            </div>
            <div className="card w-80 shadow-sm">
              <div className="text-sm font-semibold text-text mb-3">Development build</div>
              <p className="text-sm text-text-muted mb-3">Live dispatch and provider partnerships are not connected. SAHAYE is not a replacement for emergency services.</p>
              <a className="btn-outline w-full text-center" href="tel:112">Call 112</a>
            </div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how-it-works" className="py-16 px-4" style={{ background: '#063C32' }}>
        <div className="max-w-6xl mx-auto text-center mb-10">
          <h2 className="font-heading font-bold text-3xl text-white mb-2">How SAHAYE works</h2>
          <p className="text-green-200 text-sm">From emergency to care in minutes</p>
        </div>
        <div className="max-w-6xl mx-auto grid grid-cols-2 md:grid-cols-5 gap-4">
          {[
            { icon: '🆘', step: '1', title: 'Press SOS', desc: 'Hold 3 sec, confirm' },
            { icon: '📍', step: '2', title: 'Share location', desc: 'GPS + category' },
            { icon: '🏥', step: '3', title: 'Hospital matched', desc: 'By distance + beds' },
            { icon: '🚑', step: '4', title: 'Ambulance dispatched', desc: 'Live tracking' },
            { icon: '✅', step: '5', title: 'Pre-arrival alert', desc: 'Hospital ready' },
          ].map(({ icon, step, title, desc }) => (
            <div key={step} className="flex flex-col items-center text-center">
              <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-2xl mb-3"
                style={{ background: 'rgba(255,255,255,0.1)' }}>
                {icon}
              </div>
              <div className="text-xs text-green-300 font-semibold mb-1">Step {step}</div>
              <div className="font-heading font-bold text-white text-sm mb-1">{title}</div>
              <div className="text-green-200 text-xs">{desc}</div>
            </div>
          ))}
        </div>
      </section>

      {/* FEATURES */}
      <section className="py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <h2 className="font-heading font-bold text-3xl text-center text-text mb-2">Platform features</h2>
          <p className="text-text-muted text-center mb-12">Everything you need, in one place</p>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              { icon: <Zap className="w-6 h-6" />, title: 'Instant SOS', desc: 'One-tap emergency with hold-to-activate safety mechanism. No lengthy forms before help is dispatched.' },
              { icon: <MapPin className="w-6 h-6" />, title: 'Smart Matching', desc: 'Hospitals scored by distance, travel time, speciality fit, bed freshness and emergency-ready status.' },
              { icon: <Ambulance className="w-6 h-6" />, title: 'Ambulance Coordination', desc: 'Nearest available ambulance dispatched with live status updates to patient and hospital.' },
              { icon: <Building2 className="w-6 h-6" />, title: 'Hospital Portal', desc: 'Hospitals manage bed availability, readiness status and incoming emergency alerts in real time.' },
              { icon: <Droplets className="w-6 h-6" />, title: 'Blood Bank', desc: 'Search blood availability by group and location. Hospitals update inventory live.' },
              { icon: <QrCode className="w-6 h-6" />, title: 'Health QR', desc: 'Shareable QR shows emergency info (blood group, allergies, contacts) with consent controls.' },
            ].map(({ icon, title, desc }) => (
              <div key={title} className="card hover:shadow-md transition-shadow">
                <div className="w-12 h-12 rounded-xl flex items-center justify-center mb-4"
                  style={{ background: '#EAF3EF', color: '#063C32' }}>
                  {icon}
                </div>
                <h3 className="font-heading font-bold text-base text-text mb-2">{title}</h3>
                <p className="text-text-muted text-sm leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* HOSPITALS — DEMO */}
      <section id="hospitals" className="py-16 px-4 bg-tint">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="font-heading font-bold text-2xl text-text">Nearby hospitals</h2>
              <p className="text-text-muted text-sm mt-1">Greater Noida area • <span className="text-yellow-600 font-medium">⚠ Demo data — not live availability</span></p>
            </div>
            <Link to="/register" className="btn-primary text-sm">View all</Link>
          </div>
          <div className="grid md:grid-cols-4 gap-4">
            {DEMO_HOSPITALS.map((h) => (
              <div key={h.name} className="card relative">
                <div className="absolute top-3 right-3">
                  <span className="badge bg-yellow-50 text-yellow-700 text-[10px]">DEMO</span>
                </div>
                <Building2 className="w-8 h-8 mb-3" style={{ color: '#063C32' }} />
                <div className="font-heading font-bold text-sm text-text mb-1">{h.name}</div>
                <div className="text-xs text-text-muted mb-1">{h.speciality}</div>
                <div className="flex items-center gap-1 text-xs text-text-muted">
                  <MapPin className="w-3 h-3" /> {h.dist}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* DOCTORS — DEMO */}
      <section id="doctors" className="py-16 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="font-heading font-bold text-2xl text-text">Doctors</h2>
              <p className="text-text-muted text-sm mt-1">Book OPD appointments • <span className="text-yellow-600 font-medium">⚠ Demo data</span></p>
            </div>
            <Link to="/register" className="btn-primary text-sm">Book appointment</Link>
          </div>
          <div className="grid md:grid-cols-4 gap-4">
            {DEMO_DOCTORS.map((d) => (
              <div key={d.name} className="card relative">
                <div className="absolute top-3 right-3">
                  <span className="badge bg-yellow-50 text-yellow-700 text-[10px]">DEMO</span>
                </div>
                <div className="w-10 h-10 rounded-full flex items-center justify-center mb-3"
                  style={{ background: '#EAF3EF' }}>
                  <Stethoscope className="w-5 h-5" style={{ color: '#063C32' }} />
                </div>
                <div className="font-heading font-bold text-sm text-text mb-0.5">{d.name}</div>
                <div className="text-xs text-text-muted mb-1">{d.spec}</div>
                <div className="text-xs text-text-muted mb-2">{d.exp} exp • {d.fee}</div>
                <Link to="/register" className="btn-outline text-xs py-1.5 px-3 w-full text-center">Book</Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* BLOOD BANK — DEMO */}
      <section id="blood" className="py-16 px-4 bg-tint">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="font-heading font-bold text-2xl text-text">Blood availability</h2>
              <p className="text-text-muted text-sm mt-1">Greater Noida Blood Banks • <span className="text-yellow-600 font-medium">⚠ Demo data — verify before use</span></p>
            </div>
          </div>
          <div className="grid grid-cols-4 md:grid-cols-8 gap-3">
            {BLOOD_INVENTORY.map(({ group, units }) => (
              <div key={group} className="card text-center py-4">
                <div className="font-heading font-bold text-xl mb-1" style={{ color: '#E53935' }}>{group}</div>
                <div className="text-sm font-semibold text-text">{units}</div>
                <div className="text-xs text-text-muted">units</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* QR CTA */}
      <section className="py-16 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="card text-center max-w-xl mx-auto shadow-lg">
            <QrCode className="w-12 h-12 mx-auto mb-4" style={{ color: '#063C32' }} />
            <h2 className="font-heading font-bold text-2xl text-text mb-2">Your Health QR</h2>
            <p className="text-text-muted text-sm mb-6">
              Generate a QR code showing your blood group, allergies and emergency contacts. Control what you share with consent settings.
            </p>
            <Link to="/register?role=PATIENT" className="btn-primary px-8 py-3 text-base">
              Create your Health QR
            </Link>
          </div>
        </div>
      </section>

      {/* ABOUT */}
      <section id="about" className="py-16 px-4" style={{ background: '#063C32' }}>
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="font-heading font-bold text-3xl text-white mb-4">About SAHAYE</h2>
          <p className="text-green-100 text-base leading-relaxed mb-8">
            SAHAYE (सहाये) means "helper" in Hindi. Our mission is to remove the critical delays that occur during medical
            emergencies — not by simply showing hospital lists, but by actively coordinating care before the patient arrives.
            We start with Greater Noida and Gautam Buddha Nagar with plans to expand across India.
          </p>
          <div className="grid md:grid-cols-3 gap-6 mb-10">
            {[
              { icon: <Shield className="w-6 h-6" />, title: 'No fake data', desc: 'Demo data is clearly labelled. Real availability is only shown when hospitals actively update it.' },
              { icon: <Users className="w-6 h-6" />, title: '4 portals', desc: 'Patient, Hospital, Ambulance and Admin portals — each purpose-built.' },
              { icon: <Clock className="w-6 h-6" />, title: 'Zero delay', desc: 'SOS to matched hospital in seconds. Pre-arrival alert before the ambulance sets off.' },
            ].map(({ icon, title, desc }) => (
              <div key={title} className="text-center">
                <div className="w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-3 text-green-200"
                  style={{ background: 'rgba(255,255,255,0.1)' }}>
                  {icon}
                </div>
                <div className="font-heading font-bold text-white mb-1">{title}</div>
                <div className="text-green-200 text-sm">{desc}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CONTACT */}
      <section id="contact" className="py-16 px-4">
        <div className="max-w-xl mx-auto">
          <h2 className="font-heading font-bold text-2xl text-center text-text mb-2">Contact us</h2>
          <p className="text-text-muted text-center text-sm mb-8">Greater Noida, UP • hello@sahaye.in</p>
          <ContactForm />
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-border py-8 px-4">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded flex items-center justify-center" style={{ background: '#063C32' }}>
              <Heart className="w-3 h-3 text-white" />
            </div>
            <span className="font-heading font-bold text-sm" style={{ color: '#063C32' }}>SAHAYE</span>
          </div>
          <p className="text-text-muted text-xs text-center">
            © 2024 SAHAYE. Emergency coordination for India. This platform is in active development.
          </p>
          <div className="flex gap-4">
            <Link to="/login" className="text-xs text-text-muted hover:text-primary">Portal</Link>
            <Link to="/register" className="text-xs text-text-muted hover:text-primary">Register</Link>
            <Link to="/privacy" className="text-xs text-text-muted hover:text-primary">Privacy</Link>
            <Link to="/terms" className="text-xs text-text-muted hover:text-primary">Terms</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

function ContactForm() {
  const [status, setStatus] = useState<'idle' | 'sending' | 'done' | 'err'>('idle');
  const [form, setForm] = useState({ name: '', email: '', message: '' });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('sending');
    try {
      await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      setStatus('done');
    } catch {
      setStatus('err');
    }
  };

  if (status === 'done') return (
    <div className="card text-center">
      <CheckCircle className="w-10 h-10 mx-auto mb-3 text-success" />
      <div className="font-heading font-bold text-text mb-1">Message sent!</div>
      <div className="text-text-muted text-sm">We'll get back to you at hello@sahaye.in</div>
    </div>
  );

  return (
    <form className="card space-y-4" onSubmit={submit}>
      <div>
        <label className="label">Name</label>
        <input className="input-field" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required />
      </div>
      <div>
        <label className="label">Email</label>
        <input type="email" className="input-field" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} required />
      </div>
      <div>
        <label className="label">Message</label>
        <textarea rows={4} className="input-field resize-none" value={form.message} onChange={e => setForm(f => ({ ...f, message: e.target.value }))} required />
      </div>
      {status === 'err' && <p className="text-emergency text-sm">Failed to send. Please email hello@sahaye.in directly.</p>}
      <button type="submit" className="btn-primary w-full" disabled={status === 'sending'}>
        {status === 'sending' ? 'Sending…' : 'Send message'}
      </button>
    </form>
  );
}
