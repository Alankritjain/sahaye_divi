import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { QRCodeSVG } from 'qrcode.react';
import { Loader2, QrCode, User, Save } from 'lucide-react';
import api, { errorMessage } from '@/lib/api';
import { toast } from '@/components/Toast';

const schema = z.object({
  name: z.string().min(2),
  phone: z.string().optional(),
  dateOfBirth: z.string().optional(),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER', '']).optional(),
  bloodGroup: z.string().optional(),
  allergies: z.string().optional(),
  existingConditions: z.string().optional(),
  medications: z.string().optional(),
  emergencyContacts: z.array(z.object({ name: z.string().trim().min(1), relationship: z.string().trim().min(1), phone: z.string().min(8), isPrimary: z.boolean() })),
  medicalHistory: z.array(z.object({ condition: z.string().trim().min(1), notes: z.string().optional() })),
});

type FormData = z.infer<typeof schema>;

export default function PatientProfile() {
  const qc = useQueryClient();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['patient-profile'],
    queryFn: () => api.get('/patients/me').then(r => r.data.data),
  });

  const { register, control, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
    values: data ? {
      name: data.fullName ?? '',
      phone: data.phone ?? '',
      dateOfBirth: data.dateOfBirth ? data.dateOfBirth.substring(0, 10) : '',
      gender: data.gender ?? '',
      bloodGroup: data.bloodGroup ?? '',
      allergies: (data.allergies ?? []).join(', '),
      existingConditions: (data.medicalConditions ?? []).join(', '),
      medications: (data.medications ?? []).join(', '),
      emergencyContacts: data.emergencyContacts ?? [],
      medicalHistory: data.medicalHistory ?? [],
    } : undefined,
  });
  const contacts = useFieldArray({ control, name: 'emergencyContacts' });
  const history = useFieldArray({ control, name: 'medicalHistory' });

  const updateMutation = useMutation({
    mutationFn: (payload: any) => api.put('/patients/me', payload).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['patient-profile'] });
      toast('success', 'Profile updated!');
    },
    onError: (err: any) => toast('error', err?.response?.data?.message ?? 'Update failed'),
  });

  const qrMutation = useMutation({
    mutationFn: () => api.post('/patients/me/qr/regenerate').then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['patient-profile'] });
      toast('success', 'Health QR regenerated!');
    },
    onError: (err) => toast('error', errorMessage(err)),
  });
  const consentMutation = useMutation({
    mutationFn: (payload: Record<string, boolean>) => api.put('/patients/me/consent', payload),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['patient-profile'] }); toast('success', 'Sharing preferences saved.'); },
    onError: (err) => toast('error', errorMessage(err)),
  });

  const onSubmit = (formData: FormData) => {
    updateMutation.mutate({
      fullName: formData.name,
      phone: formData.phone,
      dateOfBirth: formData.dateOfBirth || undefined,
      gender: formData.gender || undefined,
      bloodGroup: formData.bloodGroup || undefined,
      allergies: formData.allergies ? formData.allergies.split(',').map(s => s.trim()).filter(Boolean) : [],
      medicalConditions: formData.existingConditions ? formData.existingConditions.split(',').map(s => s.trim()).filter(Boolean) : [],
      medications: formData.medications ? formData.medications.split(',').map(s => s.trim()).filter(Boolean) : [],
      emergencyContacts: formData.emergencyContacts,
      medicalHistory: formData.medicalHistory,
    });
  };

  if (isLoading) return <div className="flex items-center gap-2 text-text-muted"><Loader2 className="w-4 h-4 animate-spin" /> Loading profile…</div>;
  if (isError) return <div className="card" role="alert">Unable to load your health profile. <button className="btn-outline" onClick={() => refetch()}>Retry</button></div>;

  return (
    <div className="max-w-2xl">
      <div className="mb-6">
        <h1 className="font-heading font-bold text-2xl text-text flex items-center gap-2">
          <User className="w-6 h-6" /> My Health Profile
        </h1>
        <p className="text-text-muted text-sm">Manage your medical information and Health QR code</p>
      </div>

      {/* QR section */}
      <div className="card mb-5">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="font-heading font-semibold text-base text-text flex items-center gap-2 mb-1">
              <QrCode className="w-5 h-5" /> Health QR Code
            </h2>
            <p className="text-text-muted text-sm mb-3">
              This scannable code contains only a revocable identifier, not medical details. Verified responders need your sharing consent to look up emergency information.
            </p>
            {data?.healthQrToken && (
              <div className="inline-flex rounded-lg border border-border bg-white p-3">
                <QRCodeSVG value={data.healthQrToken} size={176} level="M" includeMargin role="img" aria-label="Scannable Health QR identifier" />
              </div>
            )}
          </div>
          <button onClick={() => { if (window.confirm('Replace your QR identifier? Previous copies will stop working.')) qrMutation.mutate(); }} disabled={qrMutation.isPending}
            className="btn-outline text-sm py-2 px-3 flex-shrink-0">
            {qrMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Regenerate QR'}
          </button>
        </div>
        <div className="space-y-3 mt-4">
          {[
            ['shareMedicalOnSos', 'Share medical information during SOS'],
            ['allowHospitalAccessDuringEmergency', 'Allow assigned hospital access during emergencies'],
            ['allowAmbulanceBasicVitals', 'Allow assigned ambulance access to essential information'],
            ['allowQrEmergencyLookup', 'Allow verified responders to use my Health QR'],
          ].map(([key, label]) => <label key={key} className="flex gap-2 text-sm"><input type="checkbox" checked={Boolean(data?.consent?.[key])} disabled={consentMutation.isPending} onChange={event => consentMutation.mutate({ [key]: event.target.checked })} />{label}</label>)}
        </div>
      </div>

      {/* Profile form */}
      <form className="card" onSubmit={handleSubmit(onSubmit)}>
        <h2 className="font-heading font-semibold text-base text-text mb-5">Personal & Medical Information</h2>
        <div className="grid md:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="label">Full name</label>
            <input className={`input-field ${errors.name ? 'border-emergency' : ''}`} {...register('name')} />
            {errors.name && <p className="text-emergency text-xs mt-1">{errors.name.message}</p>}
          </div>
          <div>
            <label className="label">Phone</label>
            <input className="input-field" {...register('phone')} placeholder="+91 98765 43210" />
          </div>
          <div>
            <label className="label">Date of birth</label>
            <input type="date" className="input-field" {...register('dateOfBirth')} />
          </div>
          <div>
            <label className="label">Gender</label>
            <select className="input-field" {...register('gender')}>
              <option value="">Prefer not to say</option>
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
              <option value="OTHER">Other</option>
            </select>
          </div>
          <div>
            <label className="label">Blood group</label>
            <select className="input-field" {...register('bloodGroup')}>
              <option value="UNKNOWN">Unknown</option>
              {['A+','A-','B+','B-','O+','O-','AB+','AB-'].map(g => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
        </div>
        <div className="space-y-4 mb-5">
          <div>
            <label className="label">Allergies <span className="text-text-muted font-normal">(comma-separated)</span></label>
            <input className="input-field" {...register('allergies')} placeholder="Penicillin, Peanuts…" />
          </div>
          <div>
            <label className="label">Existing conditions</label>
            <input className="input-field" {...register('existingConditions')} placeholder="Diabetes, Hypertension…" />
          </div>
          <div>
            <label className="label">Current medications</label>
            <input className="input-field" {...register('medications')} placeholder="Metformin 500mg, Aspirin…" />
          </div>
        </div>
        <fieldset className="space-y-3 mb-6"><legend className="font-semibold mb-3">Emergency contacts</legend>
          {contacts.fields.map((field, index) => <div key={field.id} className="border border-border rounded-xl p-3 space-y-2">
            <label className="label">Name<input className="input-field" required {...register(`emergencyContacts.${index}.name`)} /></label>
            <label className="label">Relationship<input className="input-field" required {...register(`emergencyContacts.${index}.relationship`)} /></label>
            <label className="label">Phone<input className="input-field" type="tel" required minLength={8} {...register(`emergencyContacts.${index}.phone`)} /></label>
            <label className="flex gap-2 text-sm"><input type="checkbox" {...register(`emergencyContacts.${index}.isPrimary`)} />Primary contact</label>
            <button className="btn-outline" type="button" onClick={() => { if (window.confirm('Remove this contact? Save your profile to apply.')) contacts.remove(index); }}>Remove contact</button>
          </div>)}
          <button className="btn-outline" type="button" onClick={() => contacts.append({ name: '', phone: '', relationship: '', isPrimary: contacts.fields.length === 0 })}>Add emergency contact</button>
          {errors.emergencyContacts && <p className="text-emergency">Enter a name, relationship and valid phone for each contact.</p>}
        </fieldset>
        <fieldset className="space-y-3 mb-6"><legend className="font-semibold mb-3">Medical history</legend>
          {history.fields.map((field, index) => <div key={field.id} className="border border-border rounded-xl p-3 space-y-2">
            <label className="label">Condition<input className="input-field" required {...register(`medicalHistory.${index}.condition`)} /></label>
            <label className="label">Notes<textarea className="input-field" {...register(`medicalHistory.${index}.notes`)} /></label>
            <button type="button" className="btn-outline" onClick={() => { if (window.confirm('Remove this history entry? Save your profile to apply.')) history.remove(index); }}>Remove entry</button>
          </div>)}
          <button type="button" className="btn-outline" onClick={() => history.append({ condition: '', notes: '' })}>Add history entry</button>
        </fieldset>
        <button type="submit" disabled={isSubmitting || updateMutation.isPending} className="btn-primary flex items-center gap-2">
          {(isSubmitting || updateMutation.isPending) ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save profile
        </button>
      </form>
    </div>
  );
}
