export enum Role {
  PATIENT = 'PATIENT',
  GUARDIAN = 'GUARDIAN',
  HOSPITAL = 'HOSPITAL',
  DOCTOR = 'DOCTOR',
  AMBULANCE = 'AMBULANCE',
  ADMIN = 'ADMIN',
}

export const PUBLIC_REGISTER_ROLES: Role[] = [
  Role.PATIENT,
  Role.GUARDIAN,
  Role.HOSPITAL,
  Role.DOCTOR,
  Role.AMBULANCE,
];

export enum AccountStatus {
  ACTIVE = 'ACTIVE',
  SUSPENDED = 'SUSPENDED',
  PENDING_VERIFICATION = 'PENDING_VERIFICATION',
}

export enum VerificationStatus {
  PENDING = 'PENDING',
  VERIFIED = 'VERIFIED',
  REJECTED = 'REJECTED',
}

export enum DataSourceLabel {
  VERIFIED = 'VERIFIED',
  HOSPITAL_REPORTED = 'HOSPITAL_REPORTED',
  DEMO = 'DEMO',
}

export enum EmergencyCategory {
  ROAD_ACCIDENT = 'ROAD_ACCIDENT',
  CARDIAC = 'CARDIAC',
  BREATHING = 'BREATHING',
  BLEEDING = 'BLEEDING',
  STROKE = 'STROKE',
  OTHER = 'OTHER',
}

export enum EmergencyStatus {
  REQUESTED = 'REQUESTED',
  MATCHING = 'MATCHING',
  HOSPITAL_NOTIFIED = 'HOSPITAL_NOTIFIED',
  HOSPITAL_ACCEPTED = 'HOSPITAL_ACCEPTED',
  AMBULANCE_REQUESTED = 'AMBULANCE_REQUESTED',
  AMBULANCE_ASSIGNED = 'AMBULANCE_ASSIGNED',
  EN_ROUTE = 'EN_ROUTE',
  ARRIVED = 'ARRIVED',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
  REJECTED = 'REJECTED',
}

export enum TransportMode {
  AMBULANCE = 'AMBULANCE',
  SELF_DRIVE = 'SELF_DRIVE',
}

export const EMERGENCY_TRANSITIONS: Record<EmergencyStatus, EmergencyStatus[]> = {
  [EmergencyStatus.REQUESTED]: [
    EmergencyStatus.MATCHING,
    EmergencyStatus.HOSPITAL_NOTIFIED,
    EmergencyStatus.CANCELLED,
  ],
  [EmergencyStatus.MATCHING]: [
    EmergencyStatus.HOSPITAL_NOTIFIED,
    EmergencyStatus.CANCELLED,
    EmergencyStatus.REJECTED,
  ],
  [EmergencyStatus.HOSPITAL_NOTIFIED]: [
    EmergencyStatus.HOSPITAL_ACCEPTED,
    EmergencyStatus.REJECTED,
    EmergencyStatus.MATCHING,
    EmergencyStatus.CANCELLED,
  ],
  [EmergencyStatus.HOSPITAL_ACCEPTED]: [
    EmergencyStatus.AMBULANCE_REQUESTED,
    EmergencyStatus.EN_ROUTE,
    EmergencyStatus.ARRIVED,
    EmergencyStatus.COMPLETED,
    EmergencyStatus.CANCELLED,
  ],
  [EmergencyStatus.AMBULANCE_REQUESTED]: [
    EmergencyStatus.AMBULANCE_ASSIGNED,
    EmergencyStatus.REJECTED,
    EmergencyStatus.CANCELLED,
    EmergencyStatus.EN_ROUTE,
  ],
  [EmergencyStatus.AMBULANCE_ASSIGNED]: [
    EmergencyStatus.EN_ROUTE,
    EmergencyStatus.CANCELLED,
    EmergencyStatus.AMBULANCE_REQUESTED,
  ],
  [EmergencyStatus.EN_ROUTE]: [
    EmergencyStatus.ARRIVED,
    EmergencyStatus.COMPLETED,
    EmergencyStatus.CANCELLED,
  ],
  [EmergencyStatus.ARRIVED]: [
    EmergencyStatus.COMPLETED,
  ],
  [EmergencyStatus.COMPLETED]: [],
  [EmergencyStatus.CANCELLED]: [],
  [EmergencyStatus.REJECTED]: [
    EmergencyStatus.MATCHING,
    EmergencyStatus.HOSPITAL_NOTIFIED,
    EmergencyStatus.CANCELLED,
  ],
};

export function canTransitionEmergency(from: EmergencyStatus, to: EmergencyStatus): boolean {
  const allowed = EMERGENCY_TRANSITIONS[from] || [];
  return allowed.includes(to);
}

export const CATEGORY_SPECIALTY_MAP: Record<EmergencyCategory, string[]> = {
  [EmergencyCategory.CARDIAC]: ['Cardiology', 'Critical Care', 'Emergency Medicine'],
  [EmergencyCategory.ROAD_ACCIDENT]: ['Orthopedics', 'Trauma & Emergency', 'Surgery'],
  [EmergencyCategory.BREATHING]: ['Pulmonology', 'General Medicine', 'Critical Care'],
  [EmergencyCategory.BLEEDING]: ['Trauma & Emergency', 'General Surgery', 'General Medicine'],
  [EmergencyCategory.STROKE]: ['Neurology', 'Critical Care', 'Emergency Medicine'],
  [EmergencyCategory.OTHER]: ['General Medicine', 'Emergency Medicine'],
};

export enum DomainEvents {
  USER_REGISTERED = 'user.registered',
  EMERGENCY_CREATED = 'emergency.created',
  EMERGENCY_HOSPITAL_NOTIFIED = 'emergency.hospital.notified',
  EMERGENCY_HOSPITAL_ACCEPTED = 'emergency.hospital.accepted',
  EMERGENCY_HOSPITAL_REJECTED = 'emergency.hospital.rejected',
  EMERGENCY_CANCELLED = 'emergency.cancelled',
  AMBULANCE_REQUESTED = 'ambulance.requested',
  AMBULANCE_ASSIGNED = 'ambulance.assigned',
  AMBULANCE_REJECTED = 'ambulance.rejected',
  AMBULANCE_STATUS_UPDATED = 'ambulance.status.updated',
  EMERGENCY_COMPLETED = 'emergency.completed',
  BLOODBANK_STOCK_UPDATED = 'bloodbank.stock.updated',
  BLOODBANK_LOW_STOCK = 'bloodbank.low_stock',
  AUDIT_LOG = 'audit.log',
}

export interface ServiceUrls {
  gateway: string;
  identity: string;
  patient: string;
  hospital: string;
  doctor: string;
  ambulance: string;
  emergency: string;
  bloodBank: string;
  notification: string;
}

export function getServiceUrls(): ServiceUrls {
  return {
    gateway: process.env.GATEWAY_URL || 'http://127.0.0.1:4000',
    identity: process.env.IDENTITY_SERVICE_URL || 'http://127.0.0.1:4001',
    patient: process.env.PATIENT_SERVICE_URL || 'http://127.0.0.1:4002',
    hospital: process.env.HOSPITAL_SERVICE_URL || 'http://127.0.0.1:4003',
    doctor: process.env.DOCTOR_SERVICE_URL || 'http://127.0.0.1:4004',
    ambulance: process.env.AMBULANCE_SERVICE_URL || 'http://127.0.0.1:4005',
    emergency: process.env.EMERGENCY_SERVICE_URL || 'http://127.0.0.1:4006',
    bloodBank: process.env.BLOOD_BANK_SERVICE_URL || 'http://127.0.0.1:4007',
    notification: process.env.NOTIFICATION_SERVICE_URL || 'http://127.0.0.1:4008',
  };
}
