import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'medvault.db');
export const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS otp_challenges (
    id TEXT PRIMARY KEY,
    channel TEXT NOT NULL,
    target TEXT NOT NULL,
    purpose TEXT NOT NULL,
    code_hash TEXT NOT NULL,
    salt TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    verified INTEGER NOT NULL DEFAULT 0,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS patients (
    health_id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    age INTEGER NOT NULL,
    gender TEXT NOT NULL,
    blood_group TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT NOT NULL,
    aadhaar_linked INTEGER NOT NULL DEFAULT 0,
    aadhaar_masked TEXT,
    selfie_data TEXT NOT NULL,
    allergies_json TEXT NOT NULL DEFAULT '[]',
    chronic_conditions_json TEXT NOT NULL DEFAULT '[]',
    phone_verified INTEGER NOT NULL DEFAULT 0,
    email_verified INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS doctors (
    doctor_id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    specialization TEXT NOT NULL,
    clinic_name TEXT NOT NULL,
    mci_reg_no TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT NOT NULL,
    degree_doc_name TEXT NOT NULL,
    degree_doc_data TEXT NOT NULL,
    selfie_data TEXT NOT NULL,
    clinic_logo_data TEXT,
    clinic_address TEXT NOT NULL DEFAULT '',
    clinic_timings TEXT NOT NULL DEFAULT '09:00 AM - 06:00 PM',
    qualifications TEXT NOT NULL DEFAULT '',
    signature_data TEXT,
    consultation_fee INTEGER NOT NULL DEFAULT 500,
    city TEXT NOT NULL DEFAULT '',
    verified INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS hospitals (
    hospital_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    license_no TEXT NOT NULL,
    address TEXT NOT NULL,
    city TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT NOT NULL,
    logo_data TEXT,
    license_doc_name TEXT NOT NULL,
    license_doc_data TEXT NOT NULL,
    specialties_json TEXT NOT NULL DEFAULT '[]',
    verified INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS prescriptions (
    id TEXT PRIMARY KEY,
    patient_health_id TEXT NOT NULL,
    doctor_id TEXT NOT NULL,
    doctor_name TEXT NOT NULL,
    doctor_reg_no TEXT NOT NULL,
    clinic_name TEXT NOT NULL,
    clinic_address TEXT NOT NULL,
    clinic_timings TEXT NOT NULL,
    clinic_logo_data TEXT,
    qualifications TEXT NOT NULL,
    signature_data TEXT,
    symptoms_json TEXT NOT NULL DEFAULT '[]',
    diagnosis TEXT NOT NULL,
    clinical_notes TEXT NOT NULL DEFAULT '',
    medicines_json TEXT NOT NULL DEFAULT '[]',
    lab_tests_json TEXT NOT NULL DEFAULT '[]',
    follow_up_date TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (patient_health_id) REFERENCES patients(health_id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS hospital_treatments (
    id TEXT PRIMARY KEY,
    patient_health_id TEXT NOT NULL,
    hospital_id TEXT NOT NULL,
    hospital_name TEXT NOT NULL,
    hospital_license_no TEXT NOT NULL,
    hospital_logo_data TEXT,
    treatment_type TEXT NOT NULL,
    attending_doctor_id TEXT NOT NULL,
    attending_doctor_name TEXT NOT NULL,
    admission_date TEXT NOT NULL,
    discharge_date TEXT,
    clinical_summary TEXT NOT NULL DEFAULT '',
    discharge_medicines_json TEXT NOT NULL DEFAULT '[]',
    bill_items_json TEXT NOT NULL DEFAULT '[]',
    subtotal REAL NOT NULL DEFAULT 0,
    total_gst REAL NOT NULL DEFAULT 0,
    grand_total REAL NOT NULL DEFAULT 0,
    payment_status TEXT NOT NULL DEFAULT 'Pending',
    created_at TEXT NOT NULL,
    FOREIGN KEY (patient_health_id) REFERENCES patients(health_id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS uploaded_records (
    id TEXT PRIMARY KEY,
    patient_health_id TEXT NOT NULL,
    record_type TEXT NOT NULL,
    condition_name TEXT NOT NULL,
    record_date TEXT NOT NULL,
    doctor_or_hospital TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    medications_json TEXT NOT NULL DEFAULT '[]',
    lab_tests_json TEXT NOT NULL DEFAULT '[]',
    image_data TEXT NOT NULL,
    ocr_extracted INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    FOREIGN KEY (patient_health_id) REFERENCES patients(health_id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS consent_requests (
    id TEXT PRIMARY KEY,
    patient_health_id TEXT NOT NULL,
    requester_type TEXT NOT NULL,
    requester_id TEXT NOT NULL,
    requester_name TEXT NOT NULL,
    organization_category TEXT NOT NULL,
    purpose TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    consent_code TEXT,
    requested_at TEXT NOT NULL,
    responded_at TEXT,
    expires_at TEXT,
    FOREIGN KEY (patient_health_id) REFERENCES patients(health_id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    patient_health_id TEXT NOT NULL,
    actor_type TEXT NOT NULL,
    actor_id TEXT NOT NULL,
    actor_name TEXT NOT NULL,
    action TEXT NOT NULL,
    details TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (patient_health_id) REFERENCES patients(health_id) ON DELETE CASCADE
  );
`);

export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
