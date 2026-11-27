import type {
  BillCategory,
  CareProviderResult,
  ConsentRequest,
  DoctorProfile,
  HospitalProfile,
  HospitalTreatmentRecord,
  MedicineItem,
  OcrExtractionResult,
  OrganizationHealthSummary,
  OtpGatewayStatus,
  OtpIssueResponse,
  PatientFullBundle,
  PatientProfile,
  PaymentStatus,
  PrescriptionRecord,
  UploadedMedicalRecord,
} from '../types/health';

async function apiRequest<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  getOtpStatus: () => apiRequest<OtpGatewayStatus>('/api/otp/status'),

  requestOtp: (target: string, purpose: string) =>
    apiRequest<OtpIssueResponse>('/api/otp/request', {
      method: 'POST',
      body: JSON.stringify({ channel: 'email', target, purpose }),
    }),

  verifyOtp: (challengeId: string, code: string) =>
    apiRequest<{ valid: boolean; channel: string; target: string }>('/api/otp/verify', {
      method: 'POST',
      body: JSON.stringify({ challengeId, code }),
    }),

  listPatients: () => apiRequest<PatientProfile[]>('/api/patients'),

  registerPatient: (payload: {
    fullName: string;
    age: number;
    gender: PatientProfile['gender'];
    bloodGroup: PatientProfile['bloodGroup'];
    phone: string;
    email: string;
    aadhaarLinked: boolean;
    aadhaarNumber?: string;
    selfieData: string;
    allergies: string[];
    chronicConditions: string[];
    emailChallengeId: string;
    registeredBy?: {
      actorType: 'doctor' | 'hospital';
      actorId: string;
      actorName: string;
    };
  }) =>
    apiRequest<PatientFullBundle>('/api/patients', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getPatientBundle: (healthId: string) =>
    apiRequest<PatientFullBundle>(`/api/patients/${encodeURIComponent(healthId)}`),

  lookupPatientForClinical: (
    healthId: string,
    actorType: 'doctor' | 'hospital',
    actorId: string,
    actorName: string
  ) =>
    apiRequest<PatientFullBundle>(
      `/api/patients/${encodeURIComponent(healthId)}/lookup?actorType=${encodeURIComponent(
        actorType
      )}&actorId=${encodeURIComponent(actorId)}&actorName=${encodeURIComponent(actorName)}`
    ),

  updatePatientSafetyProfile: (
    healthId: string,
    allergies: string[],
    chronicConditions: string[]
  ) =>
    apiRequest<PatientFullBundle>(`/api/patients/${encodeURIComponent(healthId)}/profile`, {
      method: 'PATCH',
      body: JSON.stringify({ allergies, chronicConditions }),
    }),

  listDoctors: () => apiRequest<DoctorProfile[]>('/api/doctors'),

  registerDoctor: (payload: {
    fullName: string;
    specialization: string;
    clinicName: string;
    mciRegNo: string;
    phone: string;
    email: string;
    degreeDocName: string;
    degreeDocData: string;
    selfieData: string;
    city: string;
    clinicAddress: string;
    qualifications: string;
    consultationFee: number;
    emailChallengeId: string;
  }) =>
    apiRequest<DoctorProfile>('/api/doctors', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateDoctorBranding: (doctorId: string, payload: Partial<DoctorProfile>) =>
    apiRequest<DoctorProfile>(`/api/doctors/${encodeURIComponent(doctorId)}/branding`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  listHospitals: () => apiRequest<HospitalProfile[]>('/api/hospitals'),

  registerHospital: (payload: {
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
    emailChallengeId: string;
  }) =>
    apiRequest<HospitalProfile>('/api/hospitals', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createPrescription: (payload: {
    patientHealthId: string;
    doctorId: string;
    symptoms: string[];
    diagnosis: string;
    clinicalNotes: string;
    medicines: MedicineItem[];
    labTests: string[];
    followUpDate: string | null;
  }) =>
    apiRequest<PrescriptionRecord>('/api/prescriptions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createTreatment: (payload: {
    patientHealthId: string;
    hospitalId: string;
    treatmentType: string;
    attendingDoctorId: string;
    attendingDoctorName: string;
    admissionDate: string;
    dischargeDate: string | null;
    clinicalSummary: string;
    dischargeMedicines: MedicineItem[];
    billItems: Array<{
      id?: string;
      category: BillCategory;
      serviceName: string;
      plainDescription: string;
      quantity: number;
      unitPrice: number;
      gstPercent: number;
    }>;
    paymentStatus: PaymentStatus;
  }) =>
    apiRequest<HospitalTreatmentRecord>('/api/treatments', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateTreatmentPayment: (treatmentId: string, paymentStatus: PaymentStatus) =>
    apiRequest<HospitalTreatmentRecord>(
      `/api/treatments/${encodeURIComponent(treatmentId)}/payment`,
      {
        method: 'PATCH',
        body: JSON.stringify({ paymentStatus }),
      }
    ),

  extractRecordOcr: (imageData: string) =>
    apiRequest<OcrExtractionResult>('/api/records/ocr', {
      method: 'POST',
      body: JSON.stringify({ imageData }),
    }),

  saveUploadedRecord: (payload: {
    patientHealthId: string;
    recordType: UploadedMedicalRecord['recordType'];
    conditionName: string;
    recordDate: string;
    doctorOrHospital: string;
    notes: string;
    medications: string[];
    labTests: string[];
    imageData: string;
    ocrExtracted: boolean;
  }) =>
    apiRequest<UploadedMedicalRecord>('/api/records', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  searchCareProviders: (query: string, specialty: string) =>
    apiRequest<CareProviderResult[]>(
      `/api/care-providers?q=${encodeURIComponent(query)}&specialty=${encodeURIComponent(specialty)}`
    ),

  shareHealthId: (payload: {
    patientHealthId: string;
    providerId: string;
    providerName: string;
    providerKind: 'doctor' | 'hospital';
  }) =>
    apiRequest<{ consentId: string; consentCode: string; expiresAt: string }>(
      '/api/share-health-id',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  requestOrganizationConsent: (payload: {
    patientHealthId: string;
    organizationName: string;
    organizationCategory: string;
    purpose: string;
  }) =>
    apiRequest<ConsentRequest>('/api/consents/request', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getConsentStatus: (requestId: string) =>
    apiRequest<{ consent: ConsentRequest; summary: OrganizationHealthSummary | null }>(
      `/api/consents/${encodeURIComponent(requestId)}`
    ),

  respondToConsent: (requestId: string, decision: 'approved' | 'denied') =>
    apiRequest<ConsentRequest>(`/api/consents/${encodeURIComponent(requestId)}/respond`, {
      method: 'POST',
      body: JSON.stringify({ decision }),
    }),

  verifyUniqueId: (uniqueId: string) =>
    apiRequest<{
      type: 'patient' | 'doctor' | 'hospital';
      uniqueId: string;
      name: string;
      verified: boolean;
      details: string;
      issuedAt: string;
    }>(`/api/verify/${encodeURIComponent(uniqueId)}`),
};
