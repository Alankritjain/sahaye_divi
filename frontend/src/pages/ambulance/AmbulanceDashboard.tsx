import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Loader2, MapPin, CheckCircle, XCircle, Navigation } from 'lucide-react';
import api, { errorMessage } from '@/lib/api';
import { toast } from '@/components/Toast';

type AmbulanceRecord = {
  _id: string;
  providerName: string;
  vehicleNumber: string;
  driverAvailable: boolean;
  vehicleAvailable: boolean;
  verificationStatus: string;
  locationSource: string;
};

type AmbulanceTrip = {
  _id: string;
  emergencyId: string;
  status: string;
  pickupLocation: { lat: number; lng: number; address?: string };
  destinationHospitalName?: string;
  createdAt: string;
};

export default function AmbulanceDashboard() {
  const qc = useQueryClient();
  const [selectedAmbulanceId, setSelectedAmbulanceId] = useState('');

  const { data: ambulances = [], isLoading: ambulanceLoading, isError: ambulanceError, refetch: refetchAmbulances } = useQuery<AmbulanceRecord[]>({
    queryKey: ['my-ambulance'],
    queryFn: () => api.get('/ambulances/mine').then(r => r.data.data),
  });
  const ambulance = ambulances.find(item => item._id === selectedAmbulanceId) ?? ambulances[0];

  const { data: trips = [], isLoading: tripsLoading, isError: tripsError, refetch: refetchTrips } = useQuery<AmbulanceTrip[]>({
    queryKey: ['my-trips'],
    queryFn: () => api.get('/ambulances/trips/mine').then(r => r.data.data),
    refetchInterval: 10000,
  });

  const availabilityMutation = useMutation({
    mutationFn: ({ id, available }: { id: string; available: boolean }) =>
      api.patch(`/ambulances/${id}/availability`, { driverAvailable: available, vehicleAvailable: available }).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['my-ambulance'] });
      toast('success', 'Vehicle availability updated.');
    },
    onError: (error) => toast('error', errorMessage(error, 'Availability could not be updated.')),
  });

  const tripRespondMutation = useMutation({
    mutationFn: ({ tripId, accept }: { tripId: string; accept: boolean }) =>
      api.post(`/ambulances/trips/${tripId}/respond`, { accept }).then(r => r.data),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ['my-trips'] });
      qc.invalidateQueries({ queryKey: ['my-ambulance'] });
      toast('success', variables.accept ? 'Trip accepted.' : 'Trip declined.');
    },
    onError: (error) => toast('error', errorMessage(error, 'Trip response failed.')),
  });

  const tripStatusMutation = useMutation({
    mutationFn: ({ tripId, status }: { tripId: string; status: string }) =>
      api.patch(`/ambulances/trips/${tripId}/status`, { status }).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['my-trips'] });
      qc.invalidateQueries({ queryKey: ['my-ambulance'] });
      toast('success', 'Trip status updated.');
    },
    onError: (error) => toast('error', errorMessage(error, 'Trip status could not be updated.')),
  });

  const tripItems = Array.isArray(trips) ? trips : [];
  const activeStatuses = ['ACCEPTED', 'EN_ROUTE_PICKUP', 'AT_PICKUP', 'EN_ROUTE_HOSPITAL'];
  const activeTrip = tripItems.find(trip => activeStatuses.includes(trip.status));
  const pendingTrips = tripItems.filter(trip => trip.status === 'REQUESTED');
  const isAvailable = Boolean(ambulance?.driverAvailable && ambulance?.vehicleAvailable);
  const canAcceptRequests = ambulance?.verificationStatus === 'VERIFIED';

  return (
    <div className="max-w-3xl">
      <div className="mb-6">
        <h1 className="font-heading font-bold text-2xl text-text">Ambulance Dashboard</h1>
        <p className="text-text-muted text-sm">Manage availability and trip assignments</p>
      </div>

      {/* Availability toggle */}
      <div className="card mb-5">
        {ambulanceLoading ? <div className="flex items-center gap-2 text-text-muted"><Loader2 className="w-4 h-4 animate-spin" /> Loading vehicle…</div> : ambulance ? <>
          {ambulances.length > 1 && <div className="mb-4">
            <label htmlFor="ambulance-record" className="label">Vehicle</label>
            <select id="ambulance-record" className="input-field" value={ambulance._id} onChange={event => setSelectedAmbulanceId(event.target.value)}>
              {ambulances.map(item => <option key={item._id} value={item._id}>{item.vehicleNumber}</option>)}
            </select>
          </div>}
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="font-semibold text-text">{ambulance.vehicleNumber}</div>
              <div className={`text-sm font-bold mt-0.5 ${isAvailable ? 'text-success' : 'text-emergency'}`}>
                {isAvailable ? 'AVAILABLE' : 'UNAVAILABLE'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => availabilityMutation.mutate({ id: ambulance._id, available: !isAvailable })}
              disabled={availabilityMutation.isPending || !!activeTrip || !canAcceptRequests}
              className={`px-5 py-2.5 rounded-lg font-semibold text-sm text-white transition-all disabled:opacity-50 ${isAvailable ? 'bg-emergency' : 'bg-success'}`}>
              {availabilityMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : (isAvailable ? 'Go offline' : 'Go online')}
            </button>
          </div>
          {!canAcceptRequests && <p className="text-xs text-text-muted mt-3">Vehicle verification is pending. It cannot accept trip requests until an administrator verifies it.</p>}
          {activeTrip && <p className="text-xs text-text-muted mt-2">Complete active trip before changing availability.</p>}
        </> : <div className="text-sm text-text-muted">No vehicle is linked to this account yet. Complete ambulance onboarding to manage availability.</div>}
        {ambulanceError && <div className="mt-3 flex items-center justify-between gap-3 text-sm text-emergency" role="alert">
          <span>Vehicle records could not be loaded.</span>
          <button type="button" className="btn-outline" onClick={() => refetchAmbulances()}>Retry</button>
        </div>}
      </div>

      {/* Pending trip requests */}
      {pendingTrips.length > 0 && (
        <div className="mb-5">
          <h2 className="font-heading font-semibold text-base text-emergency mb-3">New trip requests ({pendingTrips.length})</h2>
          {pendingTrips.map(trip => (
            <div key={trip._id} className="card border-2 border-emergency/30 mb-3">
              <div className="font-semibold text-text mb-1">Emergency request #{trip.emergencyId.slice(-6).toUpperCase()}</div>
              <div className="text-sm text-text-muted mb-1 flex items-center gap-1">
                <MapPin className="w-4 h-4" /> Pickup: {trip.pickupLocation.address ?? `${trip.pickupLocation.lat.toFixed(5)}, ${trip.pickupLocation.lng.toFixed(5)}`}
              </div>
              <div className="text-xs text-text-muted mb-3">Hospital: {trip.destinationHospitalName ?? 'Not selected'}</div>
              <div className="flex gap-2">
                <button type="button" onClick={() => tripRespondMutation.mutate({ tripId: trip._id, accept: true })}
                  disabled={tripRespondMutation.isPending}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-sm font-semibold text-white"
                  style={{ background: '#16845B' }}>
                  <CheckCircle className="w-4 h-4" /> Accept
                </button>
                <button type="button" onClick={() => tripRespondMutation.mutate({ tripId: trip._id, accept: false })}
                  disabled={tripRespondMutation.isPending}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-sm font-semibold border border-emergency text-emergency hover:bg-red-50">
                  <XCircle className="w-4 h-4" /> Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Active trip */}
      {activeTrip && (
        <div className="card mb-5 border-2 border-primary/30">
          <div className="flex items-center gap-2 mb-3">
            <Navigation className="w-5 h-5 text-primary animate-pulse" />
            <h2 className="font-heading font-semibold text-base text-text">Active trip</h2>
          </div>
          <div className="text-sm text-text-muted mb-1">Status: <span className="font-semibold text-text">{activeTrip.status}</span></div>
          <div className="text-sm text-text-muted mb-4">Emergency request #{activeTrip.emergencyId.slice(-6).toUpperCase()}</div>
          <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-xl mb-4 text-xs text-yellow-800">
            📍 DEV_SIMULATOR: Location updates are simulated. Real GPS integration not yet enabled.
          </div>
          <div className="flex flex-wrap gap-2">
            {activeTrip.status === 'ACCEPTED' && (
              <button onClick={() => tripStatusMutation.mutate({ tripId: activeTrip._id, status: 'EN_ROUTE_PICKUP' })}
                disabled={tripStatusMutation.isPending}
                className="btn-primary text-sm py-2 px-3">En route to pickup</button>
            )}
            {activeTrip.status === 'EN_ROUTE_PICKUP' && (
              <button onClick={() => tripStatusMutation.mutate({ tripId: activeTrip._id, status: 'AT_PICKUP' })}
                disabled={tripStatusMutation.isPending}
                className="btn-primary text-sm py-2 px-3">Arrived at pickup</button>
            )}
            {activeTrip.status === 'AT_PICKUP' && (
              <button onClick={() => tripStatusMutation.mutate({ tripId: activeTrip._id, status: 'EN_ROUTE_HOSPITAL' })}
                disabled={tripStatusMutation.isPending}
                className="btn-primary text-sm py-2 px-3">En route to hospital</button>
            )}
            {activeTrip.status === 'EN_ROUTE_HOSPITAL' && (
              <button onClick={() => tripStatusMutation.mutate({ tripId: activeTrip._id, status: 'COMPLETED' })}
                disabled={tripStatusMutation.isPending}
                className="btn-primary text-sm py-2 px-3">Mark delivered</button>
            )}
          </div>
        </div>
      )}

      {/* Recent trips */}
      <div>
        <h2 className="font-heading font-semibold text-base text-text mb-3">Trip history</h2>
        {tripsLoading && <div className="flex gap-2 items-center text-text-muted"><Loader2 className="w-4 h-4 animate-spin" /> Loading…</div>}
        {tripsError && <div className="card flex items-center justify-between gap-3 text-sm text-emergency" role="alert">
          <span>Trip requests could not be loaded.</span>
          <button type="button" className="btn-outline" onClick={() => refetchTrips()}>Retry</button>
        </div>}
        {!tripsLoading && tripItems.filter(trip => trip.status === 'COMPLETED').length === 0 && (
          <div className="card text-center py-8 text-text-muted text-sm">No completed trips yet.</div>
        )}
        <div className="space-y-2">
          {tripItems.filter(trip => trip.status === 'COMPLETED').map(trip => (
            <div key={trip._id} className="card flex items-center justify-between">
              <div>
                <div className="font-semibold text-sm text-text">Emergency request #{trip.emergencyId.slice(-6).toUpperCase()}</div>
                <div className="text-xs text-text-muted">{new Date(trip.createdAt).toLocaleString('en-IN')}</div>
              </div>
              <span className="badge-green text-xs">Completed</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
