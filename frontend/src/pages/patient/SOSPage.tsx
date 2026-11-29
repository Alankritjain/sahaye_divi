import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { MapPin, Ambulance, Car, Loader2, AlertTriangle, ChevronRight, ChevronLeft } from 'lucide-react';
import api from '@/lib/api';
import { toast } from '@/components/Toast';

const CATEGORIES = [
  { value: 'ROAD_ACCIDENT', label: 'Road Accident', emoji: '🚗' },
  { value: 'CARDIAC', label: 'Chest Pain / Cardiac', emoji: '❤️' },
  { value: 'BREATHING', label: 'Breathing Difficulty', emoji: '🫁' },
  { value: 'BLEEDING', label: 'Injury / Bleeding', emoji: '🩸' },
  { value: 'STROKE', label: 'Stroke Symptoms', emoji: '🧠' },
  { value: 'OTHER', label: 'Other Emergency', emoji: '🆘' },
];

type Step = 'category' | 'location' | 'transport' | 'confirm' | 'submitted';

export default function SOSPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>('category');
  const [category, setCategory] = useState('');
  const [notes, setNotes] = useState('');
  const [transport, setTransport] = useState<'AMBULANCE' | 'SELF_DRIVE'>('AMBULANCE');
  const [location, setLocation] = useState<{ lat?: number; lng?: number; address: string } | null>(null);
  const [manualAddress, setManualAddress] = useState('');
  const [locationLoading, setLocationLoading] = useState(false);
  const [emergencyId, setEmergencyId] = useState('');

  const getLocation = () => {
    if (!navigator.geolocation) { toast('error', 'Location is unavailable. Enter your pickup address below.'); return; }
    setLocationLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude: lat, longitude: lng } = pos.coords;
        const address = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
        setLocation({ lat, lng, address });
        setLocationLoading(false);
        setStep('transport');
      },
      (err) => {
        toast('error', 'Could not get location: ' + err.message);
        setLocation(null);
        setLocationLoading(false);
        setStep('location');
      },
      { timeout: 10000, enableHighAccuracy: true },
    );
  };

  const sosMutation = useMutation({
    mutationFn: (payload: any) => api.post('/emergencies', payload).then(r => r.data),
    onSuccess: (data) => {
      setEmergencyId(data.data._id);
      setStep('submitted');
    },
    onError: (err: any) => {
      toast('error', err?.response?.data?.message ?? 'Failed to submit emergency. Try again.');
    },
  });

  const submit = () => {
    if (!location) return;
    sosMutation.mutate({
      category,
      description: notes,
      transportMode: transport,
      lat: location.lat,
      lng: location.lng,
      address: location.address,
    });
  };

  if (step === 'submitted') {
    return (
      <div className="max-w-md mx-auto text-center">
        <div className="card shadow-lg">
          <div className="text-5xl mb-4">✅</div>
          <h2 className="font-heading font-bold text-2xl text-text mb-2">SOS request saved</h2>
          <p className="text-text-muted text-sm mb-6">
            Your request is recorded. No ambulance is confirmed by submitting this form. Check the recorded status and call 112 for emergency assistance.
          </p>
          <div className="bg-tint rounded-xl p-4 mb-5 text-left">
            <div className="text-xs text-text-muted mb-1">Emergency ID</div>
            <div className="font-mono text-sm font-bold text-text">{emergencyId}</div>
          </div>
          <button
            className="btn-primary w-full mb-3"
            onClick={() => navigate(`/patient/emergencies/${emergencyId}`)}
          >
            Track status <ChevronRight className="w-4 h-4" />
          </button>
          <a className="btn-emergency w-full mb-3" href="tel:112">Call 112</a>
          <button className="btn-outline w-full" onClick={() => navigate('/patient')}>
            Back to dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: '#E53935' }}>
          <AlertTriangle className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="font-heading font-bold text-xl text-text">Emergency SOS</h1>
          <p className="text-text-muted text-sm">We'll coordinate care before you reach the hospital</p>
        </div>
      </div>

      <p className="card mb-4 text-sm">Development coordination only. Live dispatch is not connected. <a className="underline text-emergency" href="tel:112">Call 112 for emergency assistance.</a></p>
      {/* Progress */}
      <div className="flex gap-2 mb-6">
        {(['category', 'location', 'transport', 'confirm'] as const).map((s, i) => (
          <div key={s} className={`h-1.5 flex-1 rounded-full transition-all ${
            ['category', 'location', 'transport', 'confirm'].indexOf(step) >= i ? 'bg-emergency' : 'bg-border'
          }`} />
        ))}
      </div>

      {step === 'category' && (
        <div className="card">
          <h2 className="font-heading font-semibold text-base text-text mb-4">What is the emergency?</h2>
          <div className="grid grid-cols-2 gap-3 mb-5">
            {CATEGORIES.map(c => (
              <button key={c.value}
                onClick={() => setCategory(c.value)}
                className={`p-3 rounded-xl border text-left transition-all ${category === c.value ? 'border-emergency bg-red-50' : 'border-border hover:border-emergency/40'}`}>
                <div className="text-2xl mb-1">{c.emoji}</div>
                <div className="text-sm font-semibold text-text">{c.label}</div>
              </button>
            ))}
          </div>
          <div className="mb-4">
            <label className="label">Additional details <span className="text-text-muted font-normal">(optional)</span></label>
            <textarea rows={2} className="input-field resize-none" placeholder="Any relevant info…"
              value={notes} onChange={e => setNotes(e.target.value)} />
          </div>
          <button disabled={!category} className="btn-emergency w-full py-3"
            onClick={() => setStep('location')}>
            Continue <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {step === 'location' && (
        <div className="card text-center">
          <MapPin className="w-12 h-12 mx-auto mb-4" style={{ color: '#063C32' }} />
          <h2 className="font-heading font-semibold text-base text-text mb-2">Share your location</h2>
          <p className="text-text-muted text-sm mb-6">
            Your GPS location will be shared with matched hospitals and the ambulance dispatcher.
          </p>
          <button onClick={getLocation} disabled={locationLoading} className="btn-primary w-full py-3 mb-3">
            {locationLoading ? <><Loader2 className="w-4 h-4 animate-spin" /> Getting location…</> : 'Share my location'}
          </button>
          <label className="label text-left">Manual pickup address<textarea className="input-field" value={manualAddress} onChange={event => setManualAddress(event.target.value)} placeholder="Building, street, landmark and city" /></label>
          <p className="text-sm text-text-muted mb-3">Without GPS, distance matching is unavailable. Your address will be saved without inventing coordinates.</p>
          <button disabled={locationLoading || manualAddress.trim().length < 5} className="btn-outline w-full mb-3" onClick={() => { setLocation({ address: manualAddress.trim() }); setStep('transport'); }}>Use this address</button>
          <button onClick={() => setStep('category')} className="btn-outline w-full">
            <ChevronLeft className="w-4 h-4" /> Back
          </button>
        </div>
      )}

      {step === 'transport' && (
        <div className="card">
          <h2 className="font-heading font-semibold text-base text-text mb-2">Transport to hospital</h2>
          {location && (
            <div className="bg-tint rounded-xl px-3 py-2 mb-5 text-sm text-text-muted flex items-start gap-2">
              <MapPin className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <span className="line-clamp-2">{location.address}</span>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3 mb-5">
            {[
              { value: 'AMBULANCE', label: 'Ambulance', icon: <Ambulance className="w-6 h-6" />, desc: 'Request ambulance coordination' },
              { value: 'SELF_DRIVE', label: 'Self / Family', icon: <Car className="w-6 h-6" />, desc: 'You will drive to hospital' },
            ].map(opt => (
              <button key={opt.value}
                onClick={() => setTransport(opt.value as any)}
                className={`p-4 rounded-xl border text-left transition-all flex flex-col gap-2 ${transport === opt.value ? 'border-primary bg-tint' : 'border-border'}`}>
                <div style={{ color: '#063C32' }}>{opt.icon}</div>
                <div className="font-semibold text-sm text-text">{opt.label}</div>
                <div className="text-xs text-text-muted">{opt.desc}</div>
              </button>
            ))}
          </div>
          <button className="btn-emergency w-full py-3 mb-3" onClick={() => setStep('confirm')}>
            Continue <ChevronRight className="w-4 h-4" />
          </button>
          <button onClick={() => setStep('category')} className="btn-outline w-full">
            <ChevronLeft className="w-4 h-4" /> Back
          </button>
        </div>
      )}

      {step === 'confirm' && (
        <div className="card">
          <h2 className="font-heading font-semibold text-base text-text mb-4">Confirm emergency</h2>
          <div className="space-y-3 mb-6">
            <div className="flex justify-between text-sm">
              <span className="text-text-muted">Category</span>
              <span className="font-semibold text-text">{CATEGORIES.find(c => c.value === category)?.label}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-text-muted">Transport</span>
              <span className="font-semibold text-text">{transport === 'AMBULANCE' ? 'Ambulance' : 'Self / Family'}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-text-muted">Location</span>
              <span className="font-semibold text-text text-right max-w-[180px] line-clamp-2">{location?.address}</span>
            </div>
            {notes && (
              <div className="flex justify-between text-sm">
                <span className="text-text-muted">Notes</span>
                <span className="font-semibold text-text text-right max-w-[180px]">{notes}</span>
              </div>
            )}
          </div>
          <div className="bg-red-50 border border-red-200 rounded-xl p-3 mb-5 text-sm text-emergency">
            This development build saves a coordination request. Provider acceptance is required; live dispatch is not connected.
          </div>
          <button
            className="btn-emergency w-full py-3 mb-3"
            onClick={submit}
            disabled={sosMutation.isPending}
          >
            {sosMutation.isPending ? <><Loader2 className="w-4 h-4 animate-spin" /> Submitting…</> : '🆘 Submit Emergency'}
          </button>
          <button onClick={() => setStep('transport')} className="btn-outline w-full">
            <ChevronLeft className="w-4 h-4" /> Back
          </button>
        </div>
      )}
    </div>
  );
}
