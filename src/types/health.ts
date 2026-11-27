export type PortalRole = 'patient' | 'doctor' | 'hospital' | 'organization';

export type BloodGroup = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-';

export type GenderOption = 'Female' | 'Male' | 'Non-Binary' | 'Prefer not to say';

export interface PatientProfile {
  healthId: string;
  fullName: string;
  age: number;
  gender: GenderOption;
  bloodGroup: BloodGroup;
  phone: string;
  email: string;
  aadhaarLinked: boolean;
  aadhaarMasked: string | null;
  selfieData: string;
  allergies: string[];
  chronicConditions: string[];
  phoneVerified: boolean;
  emailVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DoctorProfile {
  doctorId: string;
  fullName: string;
  specialization: string;
  clinicName: string;
  mciRegNo: string;
  phone: string;
  email: string;
  degreeDocName: string;
  degreeDocData: string;
  selfieData: string;
  clinicLogoData: string | null;
  clinicAddress: string;
  clinicTimings: string;
  qualifications: string;
  signatureData: string | null;
  consultationFee: number;
  city: string;
  verified: boolean;
  createdAt: string;
}

export interface HospitalProfile {
  hospitalId: string;
  name: string;
  licenseNo: string;
  address: string;
  city: string;
  phone: string;
  email: string;
  logoData: string | null;
  licenseDocName: string;
  licenseDocData: string;
  specialties: string[];
  verified: boolean;
  createdAt: string;
}

export interface MedicineItem {
  name: string;
  dosage: string;
  timing: string;
  duration: string;
  instructions?: string;
}

export interface PrescriptionRecord {
  id: string;
  patientHealthId: string;
  doctorId: string;
  doctorName: string;
  doctorRegNo: string;
  clinicName: string;
  clinicAddress: string;
  clinicTimings: string;
  clinicLogoData: string | null;
  qualifications: string;
  signatureData: string | null;
  symptoms: string[];
  diagnosis: string;
  clinicalNotes: string;
  medicines: MedicineItem[];
  labTests: string[];
  followUpDate: string | null;
  createdAt: string;
}

export type BillCategory =
  | 'Room/Bed Charges'
  | 'Doctor Consultation'
  | 'Lab Diagnostics'
  | 'Pharmacy/Medicines'
  | 'Procedure Fee';

export interface BillLineItem {
  id: string;
  category: BillCategory;
  serviceName: string;
  plainDescription: string;
  quantity: number;
  unitPrice: number;
  gstPercent: number;
  lineSubtotal: number;
  lineGst: number;
  lineTotal: number;
}

export type PaymentStatus = 'Paid' | 'Pending';

export interface HospitalTreatmentRecord {
  id: string;
  patientHealthId: string;
  hospitalId: string;
  hospitalName: string;
  hospitalLicenseNo: string;
  hospitalLogoData: string | null;
  treatmentType: string;
  attendingDoctorId: string;
  attendingDoctorName: string;
  admissionDate: string;
  dischargeDate: string | null;
  clinicalSummary: string;
  dischargeMedicines: MedicineItem[];
  billItems: BillLineItem[];
  subtotal: number;
  totalGst: number;
  grandTotal: number;
  paymentStatus: PaymentStatus;
  createdAt: string;
}

export interface UploadedMedicalRecord {
  id: string;
  patientHealthId: string;
  recordType: 'Past Prescription' | 'Lab Report' | 'Discharge Summary' | 'Imaging Report';
  conditionName: string;
  recordDate: string;
  doctorOrHospital: string;
  notes: string;
  medications: string[];
  labTests: string[];
  imageData: string;
  ocrExtracted: boolean;
  createdAt: string;
}

export type TimelineCategoryFilter = 'all' | 'prescriptions' | 'hospital' | 'uploaded';

export type TimelineItem =
  | { kind: 'prescription'; sortDate: string; id: string; data: PrescriptionRecord }
  | { kind: 'hospital'; sortDate: string; id: string; data: HospitalTreatmentRecord }
  | { kind: 'uploaded'; sortDate: string; id: string; data: UploadedMedicalRecord };

export type ConsentStatus = 'pending' | 'approved' | 'denied';

export interface ConsentRequest {
  id: string;
  patientHealthId: string;
  requesterType: 'organization' | 'doctor' | 'hospital';
  requesterId: string;
  requesterName: string;
  organizationCategory: string;
  purpose: string;
  status: ConsentStatus;
  consentCode: string | null;
  requestedAt: string;
  respondedAt: string | null;
  expiresAt: string | null;
}

export interface AuditLogEntry {
  id: string;
  patientHealthId: string;
  actorType: 'patient' | 'doctor' | 'hospital' | 'organization';
  actorId: string;
  actorName: string;
  action: string;
  details: string;
  createdAt: string;
}

export interface OrganizationHealthSummary {
  healthId: string;
  patientName: string;
  age: number;
  gender: GenderOption;
  bloodGroup: BloodGroup;
  verifiedAt: string;
  knownAllergies: string[];
  chronicConditions: string[];
  majorTreatments: Array<{
    date: string;
    hospitalName: string;
    hospitalId: string;
    treatmentType: string;
    attendingDoctorName: string;
    attendingDoctorId: string;
  }>;
  verifiedDiagnoses: Array<{
    date: string;
    diagnosis: string;
    doctorName: string;
    doctorId: string;
    doctorRegNo: string;
    clinicName: string;
  }>;
  selfReportedConditions: Array<{
    date: string;
    conditionName: string;
    source: string;
  }>;
}

export interface PatientFullBundle {
  patient: PatientProfile;
  prescriptions: PrescriptionRecord[];
  treatments: HospitalTreatmentRecord[];
  uploadedRecords: UploadedMedicalRecord[];
  consentRequests: ConsentRequest[];
  auditLogs: AuditLogEntry[];
}

export interface CareProviderResult {
  kind: 'doctor' | 'hospital';
  uniqueId: string;
  name: string;
  subtitle: string;
  city: string;
  address: string;
  phone: string;
  consultationFee?: number;
  timings?: string;
  specialties: string[];
  logoOrPhoto: string | null;
}

export interface OtpIssueResponse {
  challengeId: string;
  channel: 'email';
  target: string;
  expiresAt: string;
  deliveryMode: 'smtp_email' | 'resend_email';
}

export interface OtpGatewayStatus {
  emailConfigured: boolean;
}

export interface OcrExtractionResult {
  conditionName: string;
  recordDate: string;
  doctorOrHospital: string;
  recordType: 'Past Prescription' | 'Lab Report' | 'Discharge Summary' | 'Imaging Report';
  medications: string[];
  labTests: string[];
  notes: string;
}
