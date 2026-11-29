import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api, { errorMessage } from '@/lib/api';
import { toast } from '@/components/Toast';
export default function EmergencyDetail() {
  const { id } = useParams();
  const qc = useQueryClient();
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ['emergency', id], queryFn: () => api.get(`/emergencies/${id}`).then(r => r.data.data), refetchInterval: 10000 });
  const cancel = useMutation({ mutationFn: () => api.patch(`/emergencies/${id}/status`, { status: 'CANCELLED', note: 'Cancelled by patient' }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['emergency', id] }); qc.invalidateQueries({ queryKey: ['patient-emergencies'] }); },
    onError: err => toast('error', errorMessage(err)),
  });
  if (isLoading) return <p role="status">Loading your emergency request…</p>;
  if (isError) return <div className="card" role="alert">Unable to load this emergency. <button className="btn-outline" onClick={() => refetch()}>Retry</button></div>;
  return <div className="max-w-2xl space-y-5">
    <Link to="/patient/emergencies" className="underline">Emergency history</Link>
    <h1 className="text-2xl font-heading">Emergency request status</h1>
    <p className="card">Live dispatch is not connected. This page shows database updates every 10 seconds. <a href="tel:112" className="text-emergency underline">Call 112 for emergency assistance.</a></p>
    <div className="card space-y-3">
      <p>Emergency ID: <code className="break-all">{data._id}</code></p>
      <p>Status: <strong>{data.status.replaceAll('_', ' ')}</strong></p>
      <p>Category: {data.category.replaceAll('_', ' ')}</p>
      <p>Pickup: {data.patientLocation?.address || 'Coordinates provided'}</p>
      <p>Hospital: {data.selectedHospitalName || 'No suitable hospital assigned'}</p>
      <p>Hospital acceptance: {data.hospitalAcceptedAt ? 'Accepted' : 'Not confirmed'}</p>
      <p>Ambulance: {['AMBULANCE_ASSIGNED', 'EN_ROUTE', 'ARRIVED', 'COMPLETED'].includes(data.status) && data.ambulanceVehicleNumber ? data.ambulanceVehicleNumber : 'No accepted ambulance confirmed'}</p>
      {data.routeSummary?.isSimulated && <p>Simulated route estimate: {data.routeSummary.durationMinutes} minutes. This is not a live ETA.</p>}
      {!data.selectedHospitalId && <p role="status">No eligible hospital is currently matched. A saved request does not mean help has been dispatched.</p>}
      {!['CANCELLED', 'COMPLETED', 'REJECTED'].includes(data.status) && <button className="btn-outline" disabled={cancel.isPending} onClick={() => { if (window.confirm('Cancel this coordination request?')) cancel.mutate(); }}>Cancel request</button>}
    </div>
    <div className="card"><h2 className="text-lg font-semibold mb-3">Recorded timeline</h2><ol className="space-y-3">
      {(data.timeline || []).map((event: { _id: string; toStatus: string; createdAt: string; note?: string }) => <li key={event._id}><strong>{event.toStatus.replaceAll('_', ' ')}</strong><p>{event.note}</p><time className="text-sm text-text-muted">{new Date(event.createdAt).toLocaleString('en-IN')}</time></li>)}
    </ol></div>
  </div>;
}
