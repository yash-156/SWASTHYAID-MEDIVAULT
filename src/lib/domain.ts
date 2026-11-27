import crypto from 'node:crypto';
import type {
  BillCategory,
  BillLineItem,
  HospitalTreatmentRecord,
  OrganizationHealthSummary,
  PatientProfile,
  PrescriptionRecord,
  TimelineCategoryFilter,
  TimelineItem,
  UploadedMedicalRecord,
} from '../types/health';

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;

export const BILL_CATEGORIES: BillCategory[] = [
  'Room/Bed Charges',
  'Doctor Consultation',
  'Lab Diagnostics',
  'Pharmacy/Medicines',
  'Procedure Fee',
];

export const COMMON_DIAGNOSES = [
  'Viral Fever',
  'Upper Respiratory Tract Infection',
  'Hypertension (Essential)',
  'Type 2 Diabetes Mellitus',
  'Acute Gastritis',
  'Seasonal Allergic Rhinitis',
  'Migraine Headache',
  'Urinary Tract Infection',
  'Iron Deficiency Anemia',
  'Acute Bronchitis',
  'Hypothyroidism',
  'Lumbar Strain / Back Pain',
];

export const COMMON_SYMPTOMS = [
  'Fever',
  'Dry Cough',
  'Sore Throat',
  'Headache',
  'Fatigue',
  'Nausea',
  'Epigastric Pain',
  'Shortness of Breath',
  'Dizziness',
  'Body Ache',
  'Joint Pain',
  'Skin Rash',
];

export const COMMON_MEDICINES = [
  { name: 'Paracetamol 650mg', defaultDosage: '1-0-1', defaultTiming: 'After Food', defaultDuration: '3 Days' },
  { name: 'Amoxicillin + Clavulanate 625mg', defaultDosage: '1-0-1', defaultTiming: 'After Food', defaultDuration: '5 Days' },
  { name: 'Azithromycin 500mg', defaultDosage: '1-0-0', defaultTiming: 'After Food', defaultDuration: '3 Days' },
  { name: 'Pantoprazole 40mg', defaultDosage: '1-0-0', defaultTiming: 'Before Food', defaultDuration: '7 Days' },
  { name: 'Metformin 500mg SR', defaultDosage: '1-0-1', defaultTiming: 'After Food', defaultDuration: '1 Month' },
  { name: 'Amlodipine 5mg', defaultDosage: '1-0-0', defaultTiming: 'After Food', defaultDuration: '1 Month' },
  { name: 'Cetirizine 10mg', defaultDosage: '0-0-1', defaultTiming: 'Bedtime', defaultDuration: '5 Days' },
  { name: 'Montelukast 10mg + Levocetirizine 5mg', defaultDosage: '0-0-1', defaultTiming: 'After Food', defaultDuration: '7 Days' },
  { name: 'Telmisartan 40mg', defaultDosage: '1-0-0', defaultTiming: 'Before Food', defaultDuration: '1 Month' },
  { name: 'Atorvastatin 10mg', defaultDosage: '0-0-1', defaultTiming: 'Bedtime', defaultDuration: '1 Month' },
  { name: 'ORS Electrolytes Sachet', defaultDosage: '1-1-1', defaultTiming: 'With Water', defaultDuration: '3 Days' },
  { name: 'Vitamin D3 60000 IU', defaultDosage: 'Weekly', defaultTiming: 'After Food', defaultDuration: '1 Month' },
];

export const COMMON_LAB_TESTS = [
  'Complete Blood Count (CBC)',
  'Fasting Blood Sugar (FBS) & HbA1c',
  'Lipid Profile',
  'Liver Function Test (LFT)',
  'Kidney Function Test (KFT)',
  'Thyroid Profile (TSH, T3, T4)',
  'Urine Routine & Microscopy',
  'Chest X-Ray (PA View)',
  'ECG (12-Lead)',
  'CRP & ESR Inflammatory Markers',
];

export const DOSAGE_OPTIONS = ['1-0-1', '1-0-0', '0-0-1', '1-1-1', '0-1-0', 'SOS', 'Weekly'];
export const TIMING_OPTIONS = ['After Food', 'Before Food', 'With Water', 'Bedtime'];
export const DURATION_OPTIONS = ['3 Days', '5 Days', '7 Days', '14 Days', '1 Month'];

export function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function generateUniqueHealthId(year = new Date().getFullYear()): string {
  const num = crypto.randomInt(1000, 9999);
  const suffix = crypto.randomBytes(1).toString('hex').toUpperCase();
  return `HID-${year}-${num}${suffix}-IN`;
}

export function generateUniqueDoctorId(): string {
  const num = crypto.randomInt(1000, 9999);
  const suffix = crypto.randomBytes(1).toString('hex').toUpperCase();
  return `DOC-IND-${num}${suffix}`;
}

export function generateUniqueHospitalId(city = 'IN'): string {
  const cleanCode = city.replace(/[^a-zA-Z]/g, '').slice(0, 2).toUpperCase() || 'IN';
  const num = crypto.randomInt(1000, 9999);
  const suffix = crypto.randomBytes(1).toString('hex').toUpperCase();
  return `HOSP-${cleanCode}-${num}${suffix}`;
}

export function generateRecordId(prefix: 'RX' | 'BILL' | 'REC' | 'CON' | 'AUD' | 'OTP'): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `${prefix}-${ts}-${rand}`;
}

export function validateAndMaskAadhaar(rawInput: string): { valid: boolean; masked: string | null; error?: string } {
  const digits = rawInput.replace(/[\s-]/g, '');
  if (!/^\d{12}$/.test(digits)) {
    return { valid: false, masked: null, error: 'Aadhaar number must be exactly 12 digits.' };
  }
  if (/^(\d)\1{11}$/.test(digits) || digits.startsWith('0') || digits.startsWith('1')) {
    return { valid: false, masked: null, error: 'Enter a valid 12-digit Aadhaar number.' };
  }
  return {
    valid: true,
    masked: `XXXX-XXXX-${digits.slice(8)}`,
  };
}

export function normalizePhone(rawPhone: string): string {
  return rawPhone.replace(/[^\d+]/g, '').trim();
}

export function isValidPhone(rawPhone: string): boolean {
  const digits = rawPhone.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export interface RawBillItemInput {
  id?: string;
  category: BillCategory;
  serviceName: string;
  plainDescription: string;
  quantity: number;
  unitPrice: number;
  gstPercent: number;
}

export function calculateBillTotals(rawItems: RawBillItemInput[]): {
  items: BillLineItem[];
  subtotal: number;
  totalGst: number;
  grandTotal: number;
} {
  const items: BillLineItem[] = rawItems.map((item, idx) => {
    const qty = Math.max(0, Number(item.quantity) || 0);
    const unit = Math.max(0, Number(item.unitPrice) || 0);
    const gstPct = Math.max(0, Math.min(28, Number(item.gstPercent) || 0));
    const lineSubtotal = roundCurrency(qty * unit);
    const lineGst = roundCurrency((lineSubtotal * gstPct) / 100);
    const lineTotal = roundCurrency(lineSubtotal + lineGst);

    return {
      id: item.id || `item-${idx + 1}`,
      category: item.category,
      serviceName: item.serviceName.trim(),
      plainDescription: item.plainDescription.trim(),
      quantity: qty,
      unitPrice: roundCurrency(unit),
      gstPercent: gstPct,
      lineSubtotal,
      lineGst,
      lineTotal,
    };
  });

  const subtotal = roundCurrency(items.reduce((sum, item) => sum + item.lineSubtotal, 0));
  const totalGst = roundCurrency(items.reduce((sum, item) => sum + item.lineGst, 0));
  const grandTotal = roundCurrency(subtotal + totalGst);

  return { items, subtotal, totalGst, grandTotal };
}

export function buildUnifiedTimeline(
  prescriptions: PrescriptionRecord[],
  treatments: HospitalTreatmentRecord[],
  uploadedRecords: UploadedMedicalRecord[],
  filter: TimelineCategoryFilter = 'all'
): TimelineItem[] {
  const items: TimelineItem[] = [];

  if (filter === 'all' || filter === 'prescriptions') {
    for (const rx of prescriptions) {
      items.push({ kind: 'prescription', sortDate: rx.createdAt, id: rx.id, data: rx });
    }
  }

  if (filter === 'all' || filter === 'hospital') {
    for (const tx of treatments) {
      items.push({ kind: 'hospital', sortDate: tx.admissionDate || tx.createdAt, id: tx.id, data: tx });
    }
  }

  if (filter === 'all' || filter === 'uploaded') {
    for (const rec of uploadedRecords) {
      items.push({ kind: 'uploaded', sortDate: rec.recordDate || rec.createdAt, id: rec.id, data: rec });
    }
  }

  return items.sort((a, b) => {
    const timeA = new Date(a.sortDate).getTime() || 0;
    const timeB = new Date(b.sortDate).getTime() || 0;
    if (timeB !== timeA) return timeB - timeA;
    return b.id.localeCompare(a.id);
  });
}

/**
 * Privacy-first summary for Organization Verification Portal.
 * Exposes verified conditions, major hospital treatments, allergies, and practitioner stamps
 * WITHOUT exposing granular consultation notes or itemized billing financials.
 */
export function buildOrganizationHealthSummary(
  patient: PatientProfile,
  prescriptions: PrescriptionRecord[],
  treatments: HospitalTreatmentRecord[],
  uploadedRecords: UploadedMedicalRecord[]
): OrganizationHealthSummary {
  return {
    healthId: patient.healthId,
    patientName: patient.fullName,
    age: patient.age,
    gender: patient.gender,
    bloodGroup: patient.bloodGroup,
    verifiedAt: new Date().toISOString(),
    knownAllergies: [...patient.allergies],
    chronicConditions: [...patient.chronicConditions],
    majorTreatments: treatments.map((t) => ({
      date: t.admissionDate,
      hospitalName: t.hospitalName,
      hospitalId: t.hospitalId,
      treatmentType: t.treatmentType,
      attendingDoctorName: t.attendingDoctorName,
      attendingDoctorId: t.attendingDoctorId,
    })),
    verifiedDiagnoses: prescriptions.map((rx) => ({
      date: rx.createdAt,
      diagnosis: rx.diagnosis,
      doctorName: rx.doctorName,
      doctorId: rx.doctorId,
      doctorRegNo: rx.doctorRegNo,
      clinicName: rx.clinicName,
    })),
    selfReportedConditions: uploadedRecords.map((rec) => ({
      date: rec.recordDate,
      conditionName: rec.conditionName,
      source: rec.doctorOrHospital,
    })),
  };
}
