import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOrganizationHealthSummary,
  buildUnifiedTimeline,
  calculateBillTotals,
  generateUniqueDoctorId,
  generateUniqueHealthId,
  generateUniqueHospitalId,
  validateAndMaskAadhaar,
} from './domain';
import type {
  HospitalTreatmentRecord,
  PatientProfile,
  PrescriptionRecord,
  UploadedMedicalRecord,
} from '../types/health';

test('unique ID generators follow strict format patterns', () => {
  const hid = generateUniqueHealthId(2026);
  assert.match(hid, /^HID-2026-\d{4}[0-9A-F]{2}-IN$/);

  const docId = generateUniqueDoctorId();
  assert.match(docId, /^DOC-IND-\d{4}[0-9A-F]{2}$/);

  const hospId = generateUniqueHospitalId('Mumbai');
  assert.match(hospId, /^HOSP-MU-\d{4}[0-9A-F]{2}$/);
});

test('Aadhaar validation and masking handles valid and invalid inputs', () => {
  const ok = validateAndMaskAadhaar('4321 8765 1234');
  assert.equal(ok.valid, true);
  assert.equal(ok.masked, 'XXXX-XXXX-1234');

  const invalidLen = validateAndMaskAadhaar('12345');
  assert.equal(invalidLen.valid, false);
  assert.equal(invalidLen.masked, null);

  const repeating = validateAndMaskAadhaar('222222222222');
  assert.equal(repeating.valid, false);
});

test('calculateBillTotals computes exact line subtotals, GST, and grand total', () => {
  const result = calculateBillTotals([
    {
      category: 'Room/Bed Charges',
      serviceName: 'General Ward Bed',
      plainDescription: '2 days inpatient ward stay',
      quantity: 2,
      unitPrice: 1500,
      gstPercent: 0,
    },
    {
      category: 'Lab Diagnostics',
      serviceName: 'CBC Blood Panel',
      plainDescription: 'Complete blood count test',
      quantity: 1,
      unitPrice: 450,
      gstPercent: 5,
    },
    {
      category: 'Pharmacy/Medicines',
      serviceName: 'IV Fluids & Antibiotics',
      plainDescription: 'Saline drip and course of antibiotics',
      quantity: 3,
      unitPrice: 333.33,
      gstPercent: 12,
    },
  ]);

  assert.equal(result.items.length, 3);
  assert.equal(result.items[0].lineSubtotal, 3000);
  assert.equal(result.items[0].lineGst, 0);
  assert.equal(result.items[1].lineGst, 22.5);
  assert.equal(result.items[2].lineSubtotal, 999.99);
  assert.equal(result.items[2].lineGst, 120);
  assert.equal(result.subtotal, 4449.99);
  assert.equal(result.totalGst, 142.5);
  assert.equal(result.grandTotal, 4592.49);
});

test('buildUnifiedTimeline sorts newest-first and respects filters', () => {
  const rx: PrescriptionRecord = {
    id: 'RX-1',
    patientHealthId: 'HID-2026-1000AA-IN',
    doctorId: 'DOC-IND-1000AA',
    doctorName: 'Dr. Ananya Rao',
    doctorRegNo: 'MCI-99210',
    clinicName: 'Care Clinic',
    clinicAddress: '12 MG Road',
    clinicTimings: '9 AM - 5 PM',
    clinicLogoData: null,
    qualifications: 'MBBS, MD',
    signatureData: null,
    symptoms: ['Fever'],
    diagnosis: 'Viral Fever',
    clinicalNotes: 'Private clinical note',
    medicines: [],
    labTests: [],
    followUpDate: null,
    createdAt: '2026-11-20T10:00:00.000Z',
  };

  const tx: HospitalTreatmentRecord = {
    id: 'BILL-1',
    patientHealthId: 'HID-2026-1000AA-IN',
    hospitalId: 'HOSP-DL-2000BB',
    hospitalName: 'Metro Hospital',
    hospitalLicenseNo: 'LIC-881',
    hospitalLogoData: null,
    treatmentType: 'OPD Consultation',
    attendingDoctorId: 'DOC-IND-1000AA',
    attendingDoctorName: 'Dr. Ananya Rao',
    admissionDate: '2026-11-25T09:00:00.000Z',
    dischargeDate: null,
    clinicalSummary: 'Private ward notes',
    dischargeMedicines: [],
    billItems: [],
    subtotal: 500,
    totalGst: 0,
    grandTotal: 500,
    paymentStatus: 'Paid',
    createdAt: '2026-11-25T09:00:00.000Z',
  };

  const rec: UploadedMedicalRecord = {
    id: 'REC-1',
    patientHealthId: 'HID-2026-1000AA-IN',
    recordType: 'Past Prescription',
    conditionName: 'Sprained Ankle',
    recordDate: '2026-10-01',
    doctorOrHospital: 'City Ortho',
    notes: 'Rest 2 weeks',
    medications: [],
    labTests: [],
    imageData: 'data:image/png;base64,AAA',
    ocrExtracted: false,
    createdAt: '2026-11-26T00:00:00.000Z',
  };

  const all = buildUnifiedTimeline([rx], [tx], [rec], 'all');
  assert.deepEqual(
    all.map((i) => i.id),
    ['BILL-1', 'RX-1', 'REC-1']
  );

  const onlyRx = buildUnifiedTimeline([rx], [tx], [rec], 'prescriptions');
  assert.deepEqual(
    onlyRx.map((i) => i.id),
    ['RX-1']
  );
});

test('buildOrganizationHealthSummary strips private clinical notes and financial details', () => {
  const patient: PatientProfile = {
    healthId: 'HID-2026-1000AA-IN',
    fullName: 'Rohan Sharma',
    age: 32,
    gender: 'Male',
    bloodGroup: 'O+',
    phone: '+919876543210',
    email: 'rohan@example.com',
    aadhaarLinked: true,
    aadhaarMasked: 'XXXX-XXXX-4321',
    selfieData: 'data:image/png;base64,AAA',
    allergies: ['Penicillin'],
    chronicConditions: ['Mild Asthma'],
    phoneVerified: true,
    emailVerified: true,
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
  };

  const summary = buildOrganizationHealthSummary(
    patient,
    [
      {
        id: 'RX-1',
        patientHealthId: patient.healthId,
        doctorId: 'DOC-IND-1000AA',
        doctorName: 'Dr. Rao',
        doctorRegNo: 'MCI-123',
        clinicName: 'Care Clinic',
        clinicAddress: 'Addr',
        clinicTimings: '9-5',
        clinicLogoData: null,
        qualifications: 'MD',
        signatureData: null,
        symptoms: ['Wheezing'],
        diagnosis: 'Mild Asthma',
        clinicalNotes: 'SENSITIVE PRIVATE NOTE',
        medicines: [],
        labTests: [],
        followUpDate: null,
        createdAt: '2026-11-20T10:00:00.000Z',
      },
    ],
    [],
    []
  );

  assert.equal(summary.knownAllergies[0], 'Penicillin');
  assert.equal(summary.verifiedDiagnoses[0].diagnosis, 'Mild Asthma');
  assert.equal(JSON.stringify(summary).includes('SENSITIVE PRIVATE NOTE'), false);
  assert.equal(JSON.stringify(summary).includes('XXXX-XXXX-4321'), false);
});




