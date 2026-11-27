import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { createServer as createViteServer } from 'vite';
import { db, safeJsonParse } from './server/db';
import {
  assertChallengeVerified,
  getOtpGatewayStatus,
  issueOtpChallenge,
  OtpConfigurationError,
  verifyOtpChallenge,
} from './server/otp';
import { extractMedicalRecordFromImage } from './server/gemini';
import {
  BLOOD_GROUPS,
  buildOrganizationHealthSummary,
  calculateBillTotals,
  generateRecordId,
  generateUniqueDoctorId,
  generateUniqueHealthId,
  generateUniqueHospitalId,
  isValidEmail,
  isValidPhone,
  normalizePhone,
  validateAndMaskAadhaar,
} from './src/lib/domain';
import type {
  AuditLogEntry,
  BillLineItem,
  CareProviderResult,
  ConsentRequest,
  DoctorProfile,
  HospitalProfile,
  HospitalTreatmentRecord,
  MedicineItem,
  PatientFullBundle,
  PatientProfile,
  PrescriptionRecord,
  UploadedMedicalRecord,
} from './src/types/health';

const PORT = 3000;

function mapPatientRow(row: Record<string, unknown>): PatientProfile {
  return {
    healthId: String(row.health_id),
    fullName: String(row.full_name),
    age: Number(row.age),
    gender: row.gender as PatientProfile['gender'],
    bloodGroup: row.blood_group as PatientProfile['bloodGroup'],
    phone: String(row.phone),
    email: String(row.email),
    aadhaarLinked: Boolean(row.aadhaar_linked),
    aadhaarMasked: row.aadhaar_masked ? String(row.aadhaar_masked) : null,
    selfieData: String(row.selfie_data),
    allergies: safeJsonParse<string[]>(row.allergies_json as string, []),
    chronicConditions: safeJsonParse<string[]>(row.chronic_conditions_json as string, []),
    phoneVerified: Boolean(row.phone_verified),
    emailVerified: Boolean(row.email_verified),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapDoctorRow(row: Record<string, unknown>): DoctorProfile {
  return {
    doctorId: String(row.doctor_id),
    fullName: String(row.full_name),
    specialization: String(row.specialization),
    clinicName: String(row.clinic_name),
    mciRegNo: String(row.mci_reg_no),
    phone: String(row.phone),
    email: String(row.email),
    degreeDocName: String(row.degree_doc_name),
    degreeDocData: String(row.degree_doc_data),
    selfieData: String(row.selfie_data),
    clinicLogoData: row.clinic_logo_data ? String(row.clinic_logo_data) : null,
    clinicAddress: String(row.clinic_address || ''),
    clinicTimings: String(row.clinic_timings || ''),
    qualifications: String(row.qualifications || ''),
    signatureData: row.signature_data ? String(row.signature_data) : null,
    consultationFee: Number(row.consultation_fee || 0),
    city: String(row.city || ''),
    verified: Boolean(row.verified),
    createdAt: String(row.created_at),
  };
}

function mapHospitalRow(row: Record<string, unknown>): HospitalProfile {
  return {
    hospitalId: String(row.hospital_id),
    name: String(row.name),
    licenseNo: String(row.license_no),
    address: String(row.address),
    city: String(row.city),
    phone: String(row.phone),
    email: String(row.email),
    logoData: row.logo_data ? String(row.logo_data) : null,
    licenseDocName: String(row.license_doc_name),
    licenseDocData: String(row.license_doc_data),
    specialties: safeJsonParse<string[]>(row.specialties_json as string, []),
    verified: Boolean(row.verified),
    createdAt: String(row.created_at),
  };
}

function mapPrescriptionRow(row: Record<string, unknown>): PrescriptionRecord {
  return {
    id: String(row.id),
    patientHealthId: String(row.patient_health_id),
    doctorId: String(row.doctor_id),
    doctorName: String(row.doctor_name),
    doctorRegNo: String(row.doctor_reg_no),
    clinicName: String(row.clinic_name),
    clinicAddress: String(row.clinic_address),
    clinicTimings: String(row.clinic_timings),
    clinicLogoData: row.clinic_logo_data ? String(row.clinic_logo_data) : null,
    qualifications: String(row.qualifications),
    signatureData: row.signature_data ? String(row.signature_data) : null,
    symptoms: safeJsonParse<string[]>(row.symptoms_json as string, []),
    diagnosis: String(row.diagnosis),
    clinicalNotes: String(row.clinical_notes || ''),
    medicines: safeJsonParse<MedicineItem[]>(row.medicines_json as string, []),
    labTests: safeJsonParse<string[]>(row.lab_tests_json as string, []),
    followUpDate: row.follow_up_date ? String(row.follow_up_date) : null,
    createdAt: String(row.created_at),
  };
}

function mapTreatmentRow(row: Record<string, unknown>): HospitalTreatmentRecord {
  return {
    id: String(row.id),
    patientHealthId: String(row.patient_health_id),
    hospitalId: String(row.hospital_id),
    hospitalName: String(row.hospital_name),
    hospitalLicenseNo: String(row.hospital_license_no),
    hospitalLogoData: row.hospital_logo_data ? String(row.hospital_logo_data) : null,
    treatmentType: String(row.treatment_type),
    attendingDoctorId: String(row.attending_doctor_id),
    attendingDoctorName: String(row.attending_doctor_name),
    admissionDate: String(row.admission_date),
    dischargeDate: row.discharge_date ? String(row.discharge_date) : null,
    clinicalSummary: String(row.clinical_summary || ''),
    dischargeMedicines: safeJsonParse<MedicineItem[]>(row.discharge_medicines_json as string, []),
    billItems: safeJsonParse<BillLineItem[]>(row.bill_items_json as string, []),
    subtotal: Number(row.subtotal),
    totalGst: Number(row.total_gst),
    grandTotal: Number(row.grand_total),
    paymentStatus: row.payment_status as HospitalTreatmentRecord['paymentStatus'],
    createdAt: String(row.created_at),
  };
}

function mapUploadedRecordRow(row: Record<string, unknown>): UploadedMedicalRecord {
  return {
    id: String(row.id),
    patientHealthId: String(row.patient_health_id),
    recordType: row.record_type as UploadedMedicalRecord['recordType'],
    conditionName: String(row.condition_name),
    recordDate: String(row.record_date),
    doctorOrHospital: String(row.doctor_or_hospital),
    notes: String(row.notes || ''),
    medications: safeJsonParse<string[]>(row.medications_json as string, []),
    labTests: safeJsonParse<string[]>(row.lab_tests_json as string, []),
    imageData: String(row.image_data),
    ocrExtracted: Boolean(row.ocr_extracted),
    createdAt: String(row.created_at),
  };
}

function mapConsentRow(row: Record<string, unknown>): ConsentRequest {
  return {
    id: String(row.id),
    patientHealthId: String(row.patient_health_id),
    requesterType: row.requester_type as ConsentRequest['requesterType'],
    requesterId: String(row.requester_id),
    requesterName: String(row.requester_name),
    organizationCategory: String(row.organization_category),
    purpose: String(row.purpose),
    status: row.status as ConsentRequest['status'],
    consentCode: row.consent_code ? String(row.consent_code) : null,
    requestedAt: String(row.requested_at),
    respondedAt: row.responded_at ? String(row.responded_at) : null,
    expiresAt: row.expires_at ? String(row.expires_at) : null,
  };
}

function mapAuditRow(row: Record<string, unknown>): AuditLogEntry {
  return {
    id: String(row.id),
    patientHealthId: String(row.patient_health_id),
    actorType: row.actor_type as AuditLogEntry['actorType'],
    actorId: String(row.actor_id),
    actorName: String(row.actor_name),
    action: String(row.action),
    details: String(row.details),
    createdAt: String(row.created_at),
  };
}

function appendAuditLog(
  patientHealthId: string,
  actorType: AuditLogEntry['actorType'],
  actorId: string,
  actorName: string,
  action: string,
  details: string
): void {
  db.prepare(
    `INSERT INTO audit_logs (id, patient_health_id, actor_type, actor_id, actor_name, action, details, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    generateRecordId('AUD'),
    patientHealthId,
    actorType,
    actorId,
    actorName,
    action,
    details,
    new Date().toISOString()
  );
}

function getPatientBundle(healthId: string): PatientFullBundle | null {
  const row = db
    .prepare(`SELECT * FROM patients WHERE UPPER(health_id) = UPPER(?)`)
    .get(healthId.trim()) as Record<string, unknown> | undefined;

  if (!row) return null;
  const patient = mapPatientRow(row);

  const prescriptions = (
    db
      .prepare(`SELECT * FROM prescriptions WHERE patient_health_id = ? ORDER BY created_at DESC`)
      .all(patient.healthId) as Record<string, unknown>[]
  ).map(mapPrescriptionRow);

  const treatments = (
    db
      .prepare(`SELECT * FROM hospital_treatments WHERE patient_health_id = ? ORDER BY created_at DESC`)
      .all(patient.healthId) as Record<string, unknown>[]
  ).map(mapTreatmentRow);

  const uploadedRecords = (
    db
      .prepare(`SELECT * FROM uploaded_records WHERE patient_health_id = ? ORDER BY record_date DESC, created_at DESC`)
      .all(patient.healthId) as Record<string, unknown>[]
  ).map(mapUploadedRecordRow);

  const consentRequests = (
    db
      .prepare(`SELECT * FROM consent_requests WHERE patient_health_id = ? ORDER BY requested_at DESC`)
      .all(patient.healthId) as Record<string, unknown>[]
  ).map(mapConsentRow);

  const auditLogs = (
    db
      .prepare(`SELECT * FROM audit_logs WHERE patient_health_id = ? ORDER BY created_at DESC LIMIT 100`)
      .all(patient.healthId) as Record<string, unknown>[]
  ).map(mapAuditRow);

  return {
    patient,
    prescriptions,
    treatments,
    uploadedRecords,
    consentRequests,
    auditLogs,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // OTP Endpoints
  app.get('/api/otp/status', (_req, res) => {
    res.json(getOtpGatewayStatus());
  });

  app.post('/api/otp/request', async (req, res) => {
    try {
      const { channel, target, purpose } = req.body as {
        channel?: 'email';
        target?: string;
        purpose?: string;
      };

      if (channel && channel !== 'email') {
        return res.status(400).json({ error: 'Only email OTP verification is supported.' });
      }
      if (!target || typeof target !== 'string') {
        return res.status(400).json({ error: 'Target email address is required.' });
      }

      const cleanTarget = target.trim();
      if (!isValidEmail(cleanTarget)) {
        return res.status(400).json({ error: 'Enter a valid email address.' });
      }

      const issued = await issueOtpChallenge(cleanTarget, purpose || 'registration');
      return res.json(issued);
    } catch (err) {
      const status = err instanceof OtpConfigurationError ? err.statusCode : 500;
      return res.status(status).json({
        error: err instanceof Error ? err.message : 'Failed to issue verification code.',
      });
    }
  });

  app.post('/api/otp/verify', (req, res) => {
    const { challengeId, code } = req.body as { challengeId?: string; code?: string };
    if (!challengeId || !code) {
      return res.status(400).json({ error: 'Challenge ID and verification code are required.' });
    }
    const result = verifyOtpChallenge(challengeId, code);
    if (!result.valid) {
      return res.status(400).json({ error: result.error });
    }
    return res.json(result);
  });

  // Patient Endpoints
  app.get('/api/patients', (_req, res) => {
    const rows = db
      .prepare(`SELECT * FROM patients ORDER BY created_at DESC`)
      .all() as Record<string, unknown>[];
    res.json(rows.map(mapPatientRow));
  });

  app.post('/api/patients', (req, res) => {
    try {
      const {
        fullName,
        age,
        gender,
        bloodGroup,
        phone,
        email,
        aadhaarLinked,
        aadhaarNumber,
        selfieData,
        allergies,
        chronicConditions,
        emailChallengeId,
        registeredBy,
      } = req.body as {
        fullName?: string;
        age?: number;
        gender?: PatientProfile['gender'];
        bloodGroup?: PatientProfile['bloodGroup'];
        phone?: string;
        email?: string;
        aadhaarLinked?: boolean;
        aadhaarNumber?: string;
        selfieData?: string;
        allergies?: string[];
        chronicConditions?: string[];
        emailChallengeId?: string;
        registeredBy?: {
          actorType: 'doctor' | 'hospital';
          actorId: string;
          actorName: string;
        };
      };

      if (!fullName || fullName.trim().length < 2) {
        return res.status(400).json({ error: 'Full name is required.' });
      }
      const parsedAge = Number(age);
      if (!Number.isFinite(parsedAge) || parsedAge < 0 || parsedAge > 130) {
        return res.status(400).json({ error: 'Enter a valid age between 0 and 130.' });
      }
      if (!bloodGroup || !(BLOOD_GROUPS as readonly string[]).includes(bloodGroup)) {
        return res.status(400).json({ error: 'Select a valid blood group.' });
      }
      const cleanPhone = normalizePhone(phone || '');
      const cleanEmail = (email || '').trim();
      if (!isValidPhone(cleanPhone)) {
        return res.status(400).json({ error: 'Valid phone number is required.' });
      }
      if (!isValidEmail(cleanEmail)) {
        return res.status(400).json({ error: 'Valid email address is required.' });
      }
      if (!emailChallengeId || !assertChallengeVerified(emailChallengeId, cleanEmail)) {
        return res.status(400).json({ error: 'Email OTP verification must be completed first.' });
      }
      if (!selfieData || !selfieData.startsWith('data:image/')) {
        return res.status(400).json({ error: 'Live human verification selfie photo is required.' });
      }

      let aadhaarMasked: string | null = null;
      if (aadhaarLinked) {
        const check = validateAndMaskAadhaar(aadhaarNumber || '');
        if (!check.valid) {
          return res.status(400).json({ error: check.error });
        }
        aadhaarMasked = check.masked;
      }

      let healthId = generateUniqueHealthId();
      while (db.prepare(`SELECT 1 FROM patients WHERE health_id = ?`).get(healthId)) {
        healthId = generateUniqueHealthId();
      }

      const now = new Date().toISOString();
      const cleanAllergies = Array.isArray(allergies)
        ? allergies.map((s) => s.trim()).filter(Boolean)
        : [];
      const cleanChronic = Array.isArray(chronicConditions)
        ? chronicConditions.map((s) => s.trim()).filter(Boolean)
        : [];

      db.prepare(
        `INSERT INTO patients (
          health_id, full_name, age, gender, blood_group, phone, email,
          aadhaar_linked, aadhaar_masked, selfie_data, allergies_json,
          chronic_conditions_json, phone_verified, email_verified, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1, ?, ?)`
      ).run(
        healthId,
        fullName.trim(),
        Math.round(parsedAge),
        gender || 'Prefer not to say',
        bloodGroup,
        cleanPhone,
        cleanEmail,
        aadhaarLinked ? 1 : 0,
        aadhaarMasked,
        selfieData,
        JSON.stringify(cleanAllergies),
        JSON.stringify(cleanChronic),
        now,
        now
      );

      if (registeredBy && registeredBy.actorId && registeredBy.actorName) {
        appendAuditLog(
          healthId,
          registeredBy.actorType,
          registeredBy.actorId,
          registeredBy.actorName,
          'Health ID Created',
          `Verified Digital Health ID issued via ${registeredBy.actorType} portal (${registeredBy.actorName}) after email OTP and photo verification.`
        );
      } else {
        appendAuditLog(
          healthId,
          'patient',
          healthId,
          fullName.trim(),
          'Health ID Created',
          'Verified Digital Health ID issued after email OTP and live human photo verification.'
        );
      }

      const bundle = getPatientBundle(healthId);
      return res.status(201).json(bundle);
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to register patient.',
      });
    }
  });

  app.get('/api/patients/:healthId', (req, res) => {
    const bundle = getPatientBundle(req.params.healthId);
    if (!bundle) {
      return res.status(404).json({ error: `No patient found with Health ID ${req.params.healthId}.` });
    }
    return res.json(bundle);
  });

  app.get('/api/patients/:healthId/lookup', (req, res) => {
    const bundle = getPatientBundle(req.params.healthId);
    if (!bundle) {
      return res.status(404).json({ error: `No patient found with Health ID ${req.params.healthId}.` });
    }

    const actorType = (req.query.actorType as AuditLogEntry['actorType']) || 'doctor';
    const actorId = String(req.query.actorId || '').trim();
    const actorName = String(req.query.actorName || '').trim();

    if (actorId && actorName) {
      appendAuditLog(
        bundle.patient.healthId,
        actorType,
        actorId,
        actorName,
        'Patient Profile Lookup',
        `Reviewed patient safety summary and clinical history via ${actorType} portal.`
      );
    }

    const refreshed = getPatientBundle(bundle.patient.healthId);
    return res.json(refreshed);
  });

  app.patch('/api/patients/:healthId/profile', (req, res) => {
    const existing = db
      .prepare(`SELECT health_id, full_name FROM patients WHERE UPPER(health_id) = UPPER(?)`)
      .get(req.params.healthId) as { health_id: string; full_name: string } | undefined;

    if (!existing) {
      return res.status(404).json({ error: 'Patient Health ID not found.' });
    }

    const { allergies, chronicConditions } = req.body as {
      allergies?: string[];
      chronicConditions?: string[];
    };

    const cleanAllergies = Array.isArray(allergies)
      ? allergies.map((a) => a.trim()).filter(Boolean)
      : [];
    const cleanChronic = Array.isArray(chronicConditions)
      ? chronicConditions.map((c) => c.trim()).filter(Boolean)
      : [];

    db.prepare(
      `UPDATE patients SET allergies_json = ?, chronic_conditions_json = ?, updated_at = ? WHERE health_id = ?`
    ).run(
      JSON.stringify(cleanAllergies),
      JSON.stringify(cleanChronic),
      new Date().toISOString(),
      existing.health_id
    );

    appendAuditLog(
      existing.health_id,
      'patient',
      existing.health_id,
      existing.full_name,
      'Safety Profile Updated',
      `Updated allergies (${cleanAllergies.length}) and chronic conditions (${cleanChronic.length}).`
    );

    return res.json(getPatientBundle(existing.health_id));
  });

  // Doctor Endpoints
  app.get('/api/doctors', (_req, res) => {
    const rows = db
      .prepare(`SELECT * FROM doctors ORDER BY created_at DESC`)
      .all() as Record<string, unknown>[];
    res.json(rows.map(mapDoctorRow));
  });

  app.post('/api/doctors', (req, res) => {
    try {
      const {
        fullName,
        specialization,
        clinicName,
        mciRegNo,
        phone,
        email,
        degreeDocName,
        degreeDocData,
        selfieData,
        city,
        clinicAddress,
        qualifications,
        consultationFee,
        emailChallengeId,
      } = req.body as {
        fullName?: string;
        specialization?: string;
        clinicName?: string;
        mciRegNo?: string;
        phone?: string;
        email?: string;
        degreeDocName?: string;
        degreeDocData?: string;
        selfieData?: string;
        city?: string;
        clinicAddress?: string;
        qualifications?: string;
        consultationFee?: number;
        emailChallengeId?: string;
      };

      if (!fullName || !specialization || !clinicName || !mciRegNo) {
        return res.status(400).json({
          error: 'Doctor name, specialization, clinic name, and Medical Council registration number are required.',
        });
      }
      const cleanPhone = normalizePhone(phone || '');
      const cleanEmail = (email || '').trim();
      if (!isValidPhone(cleanPhone) || !isValidEmail(cleanEmail)) {
        return res.status(400).json({ error: 'Valid phone number and email address are required.' });
      }
      if (!emailChallengeId || !assertChallengeVerified(emailChallengeId, cleanEmail)) {
        return res.status(400).json({ error: 'Email OTP verification must be completed first.' });
      }
      if (!degreeDocData || !degreeDocName) {
        return res.status(400).json({ error: 'Medical degree or practicing certificate upload is compulsory.' });
      }
      if (!selfieData || !selfieData.startsWith('data:image/')) {
        return res.status(400).json({ error: 'Live human verification selfie photo is required.' });
      }

      let doctorId = generateUniqueDoctorId();
      while (db.prepare(`SELECT 1 FROM doctors WHERE doctor_id = ?`).get(doctorId)) {
        doctorId = generateUniqueDoctorId();
      }

      const now = new Date().toISOString();
      db.prepare(
        `INSERT INTO doctors (
          doctor_id, full_name, specialization, clinic_name, mci_reg_no, phone, email,
          degree_doc_name, degree_doc_data, selfie_data, clinic_address, qualifications,
          consultation_fee, city, verified, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
      ).run(
        doctorId,
        fullName.trim(),
        specialization.trim(),
        clinicName.trim(),
        mciRegNo.trim(),
        cleanPhone,
        cleanEmail,
        degreeDocName.trim(),
        degreeDocData,
        selfieData,
        (clinicAddress || '').trim(),
        (qualifications || specialization).trim(),
        Math.max(0, Number(consultationFee) || 500),
        (city || '').trim(),
        now
      );

      const created = db
        .prepare(`SELECT * FROM doctors WHERE doctor_id = ?`)
        .get(doctorId) as Record<string, unknown>;
      return res.status(201).json(mapDoctorRow(created));
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to register doctor.',
      });
    }
  });

  app.put('/api/doctors/:doctorId/branding', (req, res) => {
    const existing = db
      .prepare(`SELECT * FROM doctors WHERE doctor_id = ?`)
      .get(req.params.doctorId) as Record<string, unknown> | undefined;
    if (!existing) {
      return res.status(404).json({ error: 'Doctor ID not found.' });
    }

    const {
      clinicName,
      clinicLogoData,
      clinicAddress,
      clinicTimings,
      qualifications,
      signatureData,
      consultationFee,
      city,
    } = req.body as Partial<DoctorProfile>;

    db.prepare(
      `UPDATE doctors SET
        clinic_name = ?,
        clinic_logo_data = ?,
        clinic_address = ?,
        clinic_timings = ?,
        qualifications = ?,
        signature_data = ?,
        consultation_fee = ?,
        city = ?
       WHERE doctor_id = ?`
    ).run(
      (clinicName ?? existing.clinic_name) as string,
      clinicLogoData !== undefined ? clinicLogoData : existing.clinic_logo_data,
      (clinicAddress ?? existing.clinic_address) as string,
      (clinicTimings ?? existing.clinic_timings) as string,
      (qualifications ?? existing.qualifications) as string,
      signatureData !== undefined ? signatureData : existing.signature_data,
      consultationFee !== undefined ? Math.max(0, Number(consultationFee) || 0) : existing.consultation_fee,
      (city ?? existing.city) as string,
      req.params.doctorId
    );

    const updated = db
      .prepare(`SELECT * FROM doctors WHERE doctor_id = ?`)
      .get(req.params.doctorId) as Record<string, unknown>;
    return res.json(mapDoctorRow(updated));
  });

  // Hospital Endpoints
  app.get('/api/hospitals', (_req, res) => {
    const rows = db
      .prepare(`SELECT * FROM hospitals ORDER BY created_at DESC`)
      .all() as Record<string, unknown>[];
    res.json(rows.map(mapHospitalRow));
  });

  app.post('/api/hospitals', (req, res) => {
    try {
      const {
        name,
        licenseNo,
        address,
        city,
        phone,
        email,
        logoData,
        licenseDocName,
        licenseDocData,
        specialties,
        emailChallengeId,
      } = req.body as {
        name?: string;
        licenseNo?: string;
        address?: string;
        city?: string;
        phone?: string;
        email?: string;
        logoData?: string | null;
        licenseDocName?: string;
        licenseDocData?: string;
        specialties?: string[];
        emailChallengeId?: string;
      };

      if (!name || !licenseNo || !address || !city) {
        return res.status(400).json({
          error: 'Hospital name, registration/license number, address, and city are required.',
        });
      }
      const cleanPhone = normalizePhone(phone || '');
      const cleanEmail = (email || '').trim();
      if (!isValidPhone(cleanPhone) || !isValidEmail(cleanEmail)) {
        return res.status(400).json({ error: 'Valid contact phone and email are required.' });
      }
      if (!emailChallengeId || !assertChallengeVerified(emailChallengeId, cleanEmail)) {
        return res.status(400).json({ error: 'Email OTP verification must be completed first.' });
      }
      if (!licenseDocData || !licenseDocName) {
        return res.status(400).json({ error: 'Hospital license/registration document upload is required.' });
      }

      let hospitalId = generateUniqueHospitalId(city);
      while (db.prepare(`SELECT 1 FROM hospitals WHERE hospital_id = ?`).get(hospitalId)) {
        hospitalId = generateUniqueHospitalId(city);
      }

      const cleanSpecialties = Array.isArray(specialties)
        ? specialties.map((s) => s.trim()).filter(Boolean)
        : ['Multi-Specialty Care'];

      const now = new Date().toISOString();
      db.prepare(
        `INSERT INTO hospitals (
          hospital_id, name, license_no, address, city, phone, email,
          logo_data, license_doc_name, license_doc_data, specialties_json, verified, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
      ).run(
        hospitalId,
        name.trim(),
        licenseNo.trim(),
        address.trim(),
        city.trim(),
        cleanPhone,
        cleanEmail,
        logoData || null,
        licenseDocName.trim(),
        licenseDocData,
        JSON.stringify(cleanSpecialties),
        now
      );

      const created = db
        .prepare(`SELECT * FROM hospitals WHERE hospital_id = ?`)
        .get(hospitalId) as Record<string, unknown>;
      return res.status(201).json(mapHospitalRow(created));
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to register hospital.',
      });
    }
  });

  // Prescription Creation & Sync
  app.post('/api/prescriptions', (req, res) => {
    try {
      const {
        patientHealthId,
        doctorId,
        symptoms,
        diagnosis,
        clinicalNotes,
        medicines,
        labTests,
        followUpDate,
      } = req.body as {
        patientHealthId?: string;
        doctorId?: string;
        symptoms?: string[];
        diagnosis?: string;
        clinicalNotes?: string;
        medicines?: MedicineItem[];
        labTests?: string[];
        followUpDate?: string | null;
      };

      if (!patientHealthId || !doctorId) {
        return res.status(400).json({ error: 'Patient Health ID and Doctor ID are required.' });
      }
      if (!diagnosis || !diagnosis.trim()) {
        return res.status(400).json({ error: 'Diagnosis is required to issue a prescription.' });
      }
      if (!Array.isArray(medicines) || medicines.length === 0) {
        return res.status(400).json({ error: 'Add at least one medicine to the prescription.' });
      }

      const patient = db
        .prepare(`SELECT health_id FROM patients WHERE UPPER(health_id) = UPPER(?)`)
        .get(patientHealthId.trim()) as { health_id: string } | undefined;
      if (!patient) {
        return res.status(404).json({ error: `Patient ${patientHealthId} not found.` });
      }

      const docRow = db
        .prepare(`SELECT * FROM doctors WHERE doctor_id = ?`)
        .get(doctorId.trim()) as Record<string, unknown> | undefined;
      if (!docRow) {
        return res.status(404).json({ error: `Doctor ${doctorId} not found.` });
      }
      const doc = mapDoctorRow(docRow);

      const id = generateRecordId('RX');
      const now = new Date().toISOString();

      db.prepare(
        `INSERT INTO prescriptions (
          id, patient_health_id, doctor_id, doctor_name, doctor_reg_no,
          clinic_name, clinic_address, clinic_timings, clinic_logo_data,
          qualifications, signature_data, symptoms_json, diagnosis,
          clinical_notes, medicines_json, lab_tests_json, follow_up_date, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        patient.health_id,
        doc.doctorId,
        doc.fullName,
        doc.mciRegNo,
        doc.clinicName,
        doc.clinicAddress,
        doc.clinicTimings,
        doc.clinicLogoData,
        doc.qualifications,
        doc.signatureData,
        JSON.stringify(Array.isArray(symptoms) ? symptoms.filter(Boolean) : []),
        diagnosis.trim(),
        (clinicalNotes || '').trim(),
        JSON.stringify(medicines),
        JSON.stringify(Array.isArray(labTests) ? labTests.filter(Boolean) : []),
        followUpDate || null,
        now
      );

      appendAuditLog(
        patient.health_id,
        'doctor',
        doc.doctorId,
        doc.fullName,
        'Prescription Issued',
        `Issued prescription ${id} for ${diagnosis.trim()} (${medicines.length} medication${medicines.length === 1 ? '' : 's'}).`
      );

      const created = db
        .prepare(`SELECT * FROM prescriptions WHERE id = ?`)
        .get(id) as Record<string, unknown>;
      return res.status(201).json(mapPrescriptionRow(created));
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to create prescription.',
      });
    }
  });

  // Hospital Treatment & Itemized Bill Creation
  app.post('/api/treatments', (req, res) => {
    try {
      const {
        patientHealthId,
        hospitalId,
        treatmentType,
        attendingDoctorId,
        attendingDoctorName,
        admissionDate,
        dischargeDate,
        clinicalSummary,
        dischargeMedicines,
        billItems,
        paymentStatus,
      } = req.body as {
        patientHealthId?: string;
        hospitalId?: string;
        treatmentType?: string;
        attendingDoctorId?: string;
        attendingDoctorName?: string;
        admissionDate?: string;
        dischargeDate?: string | null;
        clinicalSummary?: string;
        dischargeMedicines?: MedicineItem[];
        billItems?: Array<{
          id?: string;
          category: BillLineItem['category'];
          serviceName: string;
          plainDescription: string;
          quantity: number;
          unitPrice: number;
          gstPercent: number;
        }>;
        paymentStatus?: 'Paid' | 'Pending';
      };

      if (!patientHealthId || !hospitalId || !treatmentType || !admissionDate) {
        return res.status(400).json({
          error: 'Patient Health ID, Hospital ID, treatment type, and admission date are required.',
        });
      }
      if (!Array.isArray(billItems) || billItems.length === 0) {
        return res.status(400).json({ error: 'Add at least one itemized billing line item.' });
      }

      const patient = db
        .prepare(`SELECT health_id FROM patients WHERE UPPER(health_id) = UPPER(?)`)
        .get(patientHealthId.trim()) as { health_id: string } | undefined;
      if (!patient) {
        return res.status(404).json({ error: `Patient ${patientHealthId} not found.` });
      }

      const hospRow = db
        .prepare(`SELECT * FROM hospitals WHERE hospital_id = ?`)
        .get(hospitalId.trim()) as Record<string, unknown> | undefined;
      if (!hospRow) {
        return res.status(404).json({ error: `Hospital ${hospitalId} not found.` });
      }
      const hospital = mapHospitalRow(hospRow);

      let resolvedDoctorName = (attendingDoctorName || '').trim();
      const docIdClean = (attendingDoctorId || '').trim();
      if (docIdClean) {
        const docRow = db
          .prepare(`SELECT full_name FROM doctors WHERE doctor_id = ?`)
          .get(docIdClean) as { full_name: string } | undefined;
        if (docRow && !resolvedDoctorName) {
          resolvedDoctorName = docRow.full_name;
        }
      }

      const totals = calculateBillTotals(billItems);
      const id = generateRecordId('BILL');
      const now = new Date().toISOString();

      db.prepare(
        `INSERT INTO hospital_treatments (
          id, patient_health_id, hospital_id, hospital_name, hospital_license_no,
          hospital_logo_data, treatment_type, attending_doctor_id, attending_doctor_name,
          admission_date, discharge_date, clinical_summary, discharge_medicines_json,
          bill_items_json, subtotal, total_gst, grand_total, payment_status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        patient.health_id,
        hospital.hospitalId,
        hospital.name,
        hospital.licenseNo,
        hospital.logoData,
        treatmentType.trim(),
        docIdClean || 'STAFF-ON-DUTY',
        resolvedDoctorName || 'Attending Hospital Physician',
        admissionDate,
        dischargeDate || null,
        (clinicalSummary || '').trim(),
        JSON.stringify(Array.isArray(dischargeMedicines) ? dischargeMedicines : []),
        JSON.stringify(totals.items),
        totals.subtotal,
        totals.totalGst,
        totals.grandTotal,
        paymentStatus === 'Paid' ? 'Paid' : 'Pending',
        now
      );

      appendAuditLog(
        patient.health_id,
        'hospital',
        hospital.hospitalId,
        hospital.name,
        'Treatment & Bill Synced',
        `Synced ${treatmentType.trim()} record (${id}) · Total INR ${totals.grandTotal.toFixed(2)} (${paymentStatus === 'Paid' ? 'Paid' : 'Pending'}).`
      );

      const created = db
        .prepare(`SELECT * FROM hospital_treatments WHERE id = ?`)
        .get(id) as Record<string, unknown>;
      return res.status(201).json(mapTreatmentRow(created));
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to create treatment record and bill.',
      });
    }
  });

  app.patch('/api/treatments/:id/payment', (req, res) => {
    const existing = db
      .prepare(`SELECT * FROM hospital_treatments WHERE id = ?`)
      .get(req.params.id) as Record<string, unknown> | undefined;
    if (!existing) {
      return res.status(404).json({ error: 'Hospital bill not found.' });
    }
    const status = req.body?.paymentStatus === 'Paid' ? 'Paid' : 'Pending';
    db.prepare(`UPDATE hospital_treatments SET payment_status = ? WHERE id = ?`).run(
      status,
      req.params.id
    );
    const updated = db
      .prepare(`SELECT * FROM hospital_treatments WHERE id = ?`)
      .get(req.params.id) as Record<string, unknown>;
    return res.json(mapTreatmentRow(updated));
  });

  // Real Gemini Vision OCR Digitizer
  app.post('/api/records/ocr', async (req, res) => {
    try {
      const { imageData } = req.body as { imageData?: string };
      if (!imageData) {
        return res.status(400).json({ error: 'Document image data is required for OCR extraction.' });
      }
      const extracted = await extractMedicalRecordFromImage(imageData);
      return res.json(extracted);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'OCR extraction failed.';
      const status = msg.includes('GEMINI_API_KEY') ? 503 : 500;
      return res.status(status).json({ error: msg });
    }
  });

  // Save Uploaded / Digitized Past Medical Record
  app.post('/api/records', (req, res) => {
    try {
      const {
        patientHealthId,
        recordType,
        conditionName,
        recordDate,
        doctorOrHospital,
        notes,
        medications,
        labTests,
        imageData,
        ocrExtracted,
      } = req.body as {
        patientHealthId?: string;
        recordType?: UploadedMedicalRecord['recordType'];
        conditionName?: string;
        recordDate?: string;
        doctorOrHospital?: string;
        notes?: string;
        medications?: string[];
        labTests?: string[];
        imageData?: string;
        ocrExtracted?: boolean;
      };

      if (!patientHealthId || !conditionName || !recordDate || !doctorOrHospital || !imageData) {
        return res.status(400).json({
          error: 'Patient Health ID, condition name, date, doctor/hospital name, and document image are required.',
        });
      }

      const patient = db
        .prepare(`SELECT health_id, full_name FROM patients WHERE UPPER(health_id) = UPPER(?)`)
        .get(patientHealthId.trim()) as { health_id: string; full_name: string } | undefined;
      if (!patient) {
        return res.status(404).json({ error: 'Patient Health ID not found.' });
      }

      const id = generateRecordId('REC');
      const now = new Date().toISOString();

      db.prepare(
        `INSERT INTO uploaded_records (
          id, patient_health_id, record_type, condition_name, record_date,
          doctor_or_hospital, notes, medications_json, lab_tests_json,
          image_data, ocr_extracted, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        patient.health_id,
        recordType || 'Past Prescription',
        conditionName.trim(),
        recordDate,
        doctorOrHospital.trim(),
        (notes || '').trim(),
        JSON.stringify(Array.isArray(medications) ? medications.filter(Boolean) : []),
        JSON.stringify(Array.isArray(labTests) ? labTests.filter(Boolean) : []),
        imageData,
        ocrExtracted ? 1 : 0,
        now
      );

      appendAuditLog(
        patient.health_id,
        'patient',
        patient.health_id,
        patient.full_name,
        'Past Record Digitized',
        `Added ${recordType || 'Past Prescription'} for ${conditionName.trim()} (${recordDate}).`
      );

      const created = db
        .prepare(`SELECT * FROM uploaded_records WHERE id = ?`)
        .get(id) as Record<string, unknown>;
      return res.status(201).json(mapUploadedRecordRow(created));
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to save digitized medical record.',
      });
    }
  });

  // Nearby / Verified Care Provider Search (Real Registered Doctors & Hospitals)
  app.get('/api/care-providers', (req, res) => {
    const query = String(req.query.q || '').trim().toLowerCase();
    const specialty = String(req.query.specialty || '').trim().toLowerCase();

    const doctors = (db.prepare(`SELECT * FROM doctors ORDER BY created_at DESC`).all() as Record<string, unknown>[]).map(mapDoctorRow);
    const hospitals = (db.prepare(`SELECT * FROM hospitals ORDER BY created_at DESC`).all() as Record<string, unknown>[]).map(mapHospitalRow);

    const results: CareProviderResult[] = [];

    for (const d of doctors) {
      results.push({
        kind: 'doctor',
        uniqueId: d.doctorId,
        name: d.fullName,
        subtitle: `${d.specialization} · ${d.clinicName}`,
        city: d.city || 'Verified Clinic',
        address: d.clinicAddress || d.clinicName,
        phone: d.phone,
        consultationFee: d.consultationFee,
        timings: d.clinicTimings,
        specialties: [d.specialization],
        logoOrPhoto: d.clinicLogoData || d.selfieData,
      });
    }

    for (const h of hospitals) {
      results.push({
        kind: 'hospital',
        uniqueId: h.hospitalId,
        name: h.name,
        subtitle: h.specialties.join(', ') || 'Multi-Specialty Hospital',
        city: h.city,
        address: h.address,
        phone: h.phone,
        specialties: h.specialties,
        logoOrPhoto: h.logoData,
      });
    }

    const filtered = results.filter((item) => {
      const matchesQuery =
        !query ||
        item.name.toLowerCase().includes(query) ||
        item.subtitle.toLowerCase().includes(query) ||
        item.city.toLowerCase().includes(query) ||
        item.uniqueId.toLowerCase().includes(query);

      const matchesSpecialty =
        !specialty ||
        specialty === 'all' ||
        (specialty === 'hospital' && item.kind === 'hospital') ||
        item.specialties.some((s) => s.toLowerCase().includes(specialty)) ||
        item.subtitle.toLowerCase().includes(specialty);

      return matchesQuery && matchesSpecialty;
    });

    res.json(filtered);
  });

  // Patient Initiates Sharing Health ID with a Verified Doctor or Hospital
  app.post('/api/share-health-id', (req, res) => {
    const { patientHealthId, providerId, providerName, providerKind } = req.body as {
      patientHealthId?: string;
      providerId?: string;
      providerName?: string;
      providerKind?: 'doctor' | 'hospital';
    };

    if (!patientHealthId || !providerId || !providerName) {
      return res.status(400).json({ error: 'Patient Health ID and provider details are required.' });
    }

    const patient = db
      .prepare(`SELECT health_id, full_name FROM patients WHERE UPPER(health_id) = UPPER(?)`)
      .get(patientHealthId.trim()) as { health_id: string; full_name: string } | undefined;
    if (!patient) {
      return res.status(404).json({ error: 'Patient Health ID not found.' });
    }

    const id = generateRecordId('CON');
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();
    const consentCode = crypto.randomBytes(3).toString('hex').toUpperCase();

    db.prepare(
      `INSERT INTO consent_requests (
        id, patient_health_id, requester_type, requester_id, requester_name,
        organization_category, purpose, status, consent_code, requested_at, responded_at, expires_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'approved', ?, ?, ?, ?)`
    ).run(
      id,
      patient.health_id,
      providerKind === 'hospital' ? 'hospital' : 'doctor',
      providerId,
      providerName,
      providerKind === 'hospital' ? 'Hospital Care' : 'Doctor Consultation',
      'Patient-initiated Health ID share for clinical consultation',
      consentCode,
      now.toISOString(),
      now.toISOString(),
      expiresAt
    );

    appendAuditLog(
      patient.health_id,
      'patient',
      patient.health_id,
      patient.full_name,
      'Health ID Shared',
      `Shared Health ID with ${providerName} (${providerId}) · Passcode ${consentCode}.`
    );

    return res.status(201).json({ consentId: id, consentCode, expiresAt });
  });

  // Organization Consent-Based Verification Flow
  app.post('/api/consents/request', (req, res) => {
    const { patientHealthId, organizationName, organizationCategory, purpose } = req.body as {
      patientHealthId?: string;
      organizationName?: string;
      organizationCategory?: string;
      purpose?: string;
    };

    if (!patientHealthId || !organizationName || !purpose) {
      return res.status(400).json({
        error: 'Patient Health ID, organization name, and verification purpose are required.',
      });
    }

    const patient = db
      .prepare(`SELECT health_id FROM patients WHERE UPPER(health_id) = UPPER(?)`)
      .get(patientHealthId.trim()) as { health_id: string } | undefined;
    if (!patient) {
      return res.status(404).json({ error: `No patient found with Health ID ${patientHealthId}.` });
    }

    const id = generateRecordId('CON');
    const orgId = `ORG-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO consent_requests (
        id, patient_health_id, requester_type, requester_id, requester_name,
        organization_category, purpose, status, requested_at
      ) VALUES (?, ?, 'organization', ?, ?, ?, ?, 'pending', ?)`
    ).run(
      id,
      patient.health_id,
      orgId,
      organizationName.trim(),
      (organizationCategory || 'Employer / Insurer').trim(),
      purpose.trim(),
      now
    );

    appendAuditLog(
      patient.health_id,
      'organization',
      orgId,
      organizationName.trim(),
      'Consent Requested',
      `Requested patient approval for ${organizationCategory || 'verification'}: ${purpose.trim()}.`
    );

    const created = db
      .prepare(`SELECT * FROM consent_requests WHERE id = ?`)
      .get(id) as Record<string, unknown>;
    return res.status(201).json(mapConsentRow(created));
  });

  app.get('/api/consents/:requestId', (req, res) => {
    const row = db
      .prepare(`SELECT * FROM consent_requests WHERE id = ?`)
      .get(req.params.requestId) as Record<string, unknown> | undefined;

    if (!row) {
      return res.status(404).json({ error: 'Consent request not found.' });
    }

    const consent = mapConsentRow(row);
    if (consent.status !== 'approved') {
      return res.json({ consent, summary: null });
    }

    const bundle = getPatientBundle(consent.patientHealthId);
    if (!bundle) {
      return res.status(404).json({ error: 'Patient record no longer exists.' });
    }

    const summary = buildOrganizationHealthSummary(
      bundle.patient,
      bundle.prescriptions,
      bundle.treatments,
      bundle.uploadedRecords
    );

    return res.json({ consent, summary });
  });

  app.post('/api/consents/:requestId/respond', (req, res) => {
    const row = db
      .prepare(`SELECT * FROM consent_requests WHERE id = ?`)
      .get(req.params.requestId) as Record<string, unknown> | undefined;

    if (!row) {
      return res.status(404).json({ error: 'Consent request not found.' });
    }

    const consent = mapConsentRow(row);
    const decision = req.body?.decision === 'approved' ? 'approved' : 'denied';
    const now = new Date();
    const expiresAt =
      decision === 'approved' ? new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString() : null;
    const consentCode = decision === 'approved' ? crypto.randomBytes(3).toString('hex').toUpperCase() : null;

    db.prepare(
      `UPDATE consent_requests
       SET status = ?, consent_code = ?, responded_at = ?, expires_at = ?
       WHERE id = ?`
    ).run(decision, consentCode, now.toISOString(), expiresAt, consent.id);

    const patientRow = db
      .prepare(`SELECT full_name FROM patients WHERE health_id = ?`)
      .get(consent.patientHealthId) as { full_name: string } | undefined;

    appendAuditLog(
      consent.patientHealthId,
      'patient',
      consent.patientHealthId,
      patientRow?.full_name || consent.patientHealthId,
      decision === 'approved' ? 'Consent Approved' : 'Consent Denied',
      `${decision === 'approved' ? 'Approved' : 'Denied'} health summary access for ${consent.requesterName} (${consent.organizationCategory}).`
    );

    const updated = db
      .prepare(`SELECT * FROM consent_requests WHERE id = ?`)
      .get(consent.id) as Record<string, unknown>;
    return res.json(mapConsentRow(updated));
  });

  // Universal ID Verification Lookup (for QR Scan / Header ID Check)
  app.get('/api/verify/:uniqueId', (req, res) => {
    const id = req.params.uniqueId.trim().toUpperCase();
    if (id.startsWith('HID-')) {
      const row = db
        .prepare(`SELECT * FROM patients WHERE UPPER(health_id) = ?`)
        .get(id) as Record<string, unknown> | undefined;
      if (!row) return res.status(404).json({ error: `Health ID ${id} is not registered.` });
      const p = mapPatientRow(row);
      return res.json({
        type: 'patient',
        uniqueId: p.healthId,
        name: p.fullName,
        verified: p.emailVerified,
        details: `Age ${p.age} · ${p.gender} · Blood Group ${p.bloodGroup}`,
        issuedAt: p.createdAt,
      });
    }
    if (id.startsWith('DOC-')) {
      const row = db
        .prepare(`SELECT * FROM doctors WHERE UPPER(doctor_id) = ?`)
        .get(id) as Record<string, unknown> | undefined;
      if (!row) return res.status(404).json({ error: `Doctor ID ${id} is not registered.` });
      const d = mapDoctorRow(row);
      return res.json({
        type: 'doctor',
        uniqueId: d.doctorId,
        name: d.fullName,
        verified: d.verified,
        details: `${d.specialization} · Reg ${d.mciRegNo} · ${d.clinicName}`,
        issuedAt: d.createdAt,
      });
    }
    if (id.startsWith('HOSP-')) {
      const row = db
        .prepare(`SELECT * FROM hospitals WHERE UPPER(hospital_id) = ?`)
        .get(id) as Record<string, unknown> | undefined;
      if (!row) return res.status(404).json({ error: `Hospital ID ${id} is not registered.` });
      const h = mapHospitalRow(row);
      return res.json({
        type: 'hospital',
        uniqueId: h.hospitalId,
        name: h.name,
        verified: h.verified,
        details: `License ${h.licenseNo} · ${h.city}`,
        issuedAt: h.createdAt,
      });
    }
    return res.status(404).json({ error: `Unrecognized ID format: ${id}` });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MedVault ID server listening on http://localhost:${PORT}`);
  });
}

startServer();
