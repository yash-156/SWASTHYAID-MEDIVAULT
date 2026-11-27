import { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Download,
  FileCheck2,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
import { api } from '../lib/api';
import { BILL_CATEGORIES, calculateBillTotals } from '../lib/domain';
import { formatDisplayDate, formatInr, readFileAsDataUrl } from '../lib/imageUtils';
import { downloadHospitalBillPdf } from '../lib/pdfExport';
import type {
  BillCategory,
  HospitalProfile,
  HospitalTreatmentRecord,
  MedicineItem,
  PatientFullBundle,
  PatientProfile,
  PaymentStatus,
} from '../types/health';
import { OtpVerificationStep } from './OtpVerificationStep';
import { PrintModal } from './PrintModal';
import { PrintableHospitalBillSheet } from './DocumentViews';
import { QuickPatientRegisterModal } from './QuickPatientRegisterModal';

interface HospitalPortalProps {
  onPatientUpdated?: (healthId: string) => void;
}

interface DraftBillLine {
  id: string;
  category: BillCategory;
  serviceName: string;
  plainDescription: string;
  quantity: number;
  unitPrice: number;
  gstPercent: number;
}

export function HospitalPortal({ onPatientUpdated }: HospitalPortalProps) {
  const [hospitals, setHospitals] = useState<HospitalProfile[]>([]);
  const [activeHospital, setActiveHospital] = useState<HospitalProfile | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(true);

  // Onboarding Form State
  const [name, setName] = useState('');
  const [licenseNo, setLicenseNo] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [specialtiesText, setSpecialtiesText] = useState('Emergency Care, General Surgery, Diagnostics');
  const [logoData, setLogoData] = useState<string | null>(null);
  const [licenseDocName, setLicenseDocName] = useState('');
  const [licenseDocData, setLicenseDocData] = useState('');
  const [emailChallengeId, setEmailChallengeId] = useState('');
  const [registering, setRegistering] = useState(false);
  const [registerError, setRegisterError] = useState<string | null>(null);

  // Patient Lookup & Registration
  const [patientsList, setPatientsList] = useState<PatientProfile[]>([]);
  const [patientIdInput, setPatientIdInput] = useState('');
  const [patientBundle, setPatientBundle] = useState<PatientFullBundle | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [showAddPatientModal, setShowAddPatientModal] = useState(false);

  // Admission / Treatment Logger
  const [treatmentType, setTreatmentType] = useState('OPD Consultation');
  const [attendingDoctorId, setAttendingDoctorId] = useState('');
  const [attendingDoctorName, setAttendingDoctorName] = useState('');
  const [admissionDate, setAdmissionDate] = useState(new Date().toISOString().slice(0, 10));
  const [dischargeDate, setDischargeDate] = useState('');
  const [clinicalSummary, setClinicalSummary] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('Pending');

  // Discharge Medicines
  const [dischargeMeds, setDischargeMeds] = useState<MedicineItem[]>([]);
  const [medNameInput, setMedNameInput] = useState('');
  const [medDosageInput, setMedDosageInput] = useState('1-0-1');
  const [medTimingInput, setMedTimingInput] = useState('After Food');
  const [medDurationInput, setMedDurationInput] = useState('5 Days');

  // Dynamic Itemized Bill Builder
  const [billLines, setBillLines] = useState<DraftBillLine[]>([
    {
      id: 'line-1',
      category: 'Doctor Consultation',
      serviceName: 'Specialist Consultation Fee',
      plainDescription: 'In-person physician assessment and treatment plan review',
      quantity: 1,
      unitPrice: 600,
      gstPercent: 0,
    },
  ]);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [publishedTreatment, setPublishedTreatment] = useState<HospitalTreatmentRecord | null>(null);
  const [lastIssuedTreatment, setLastIssuedTreatment] = useState<HospitalTreatmentRecord | null>(
    null
  );

  useEffect(() => {
    void api.listHospitals().then((list) => {
      setHospitals(list);
      if (list.length > 0) {
        setActiveHospital(list[0]);
        setShowOnboarding(false);
      }
    });
    void api
      .listPatients()
      .then(setPatientsList)
      .catch(() => {
        // Ignore initial patient list load error
      });
  }, []);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await readFileAsDataUrl(file, 600);
    setLogoData(dataUrl);
  };

  const handleLicenseUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await readFileAsDataUrl(file, 1400);
    setLicenseDocName(file.name);
    setLicenseDocData(dataUrl);
  };

  const handleRegisterHospital = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegisterError(null);
    setRegistering(true);
    try {
      const created = await api.registerHospital({
        name,
        licenseNo,
        address,
        city,
        phone,
        email,
        logoData,
        licenseDocName,
        licenseDocData,
        specialties: specialtiesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        emailChallengeId,
      });
      setHospitals((prev) => [created, ...prev]);
      setActiveHospital(created);
      setShowOnboarding(false);
    } catch (err) {
      setRegisterError(err instanceof Error ? err.message : 'Hospital registration failed.');
    } finally {
      setRegistering(false);
    }
  };

  const loadPatientById = async (healthId: string) => {
    if (!activeHospital || !healthId.trim()) return;
    setLookupLoading(true);
    setLookupError(null);
    setLastIssuedTreatment(null);
    try {
      const data = await api.lookupPatientForClinical(
        healthId.trim(),
        'hospital',
        activeHospital.hospitalId,
        activeHospital.name
      );
      setPatientBundle(data);
      setPatientIdInput(data.patient.healthId);
    } catch (err) {
      setPatientBundle(null);
      setLookupError(err instanceof Error ? err.message : 'Patient lookup failed.');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleLookupPatient = async (e: React.FormEvent) => {
    e.preventDefault();
    await loadPatientById(patientIdInput);
  };

  const resolveDoctorById = async (docId: string) => {
    setAttendingDoctorId(docId);
    if (!docId.trim().toUpperCase().startsWith('DOC-')) return;
    try {
      const info = await api.verifyUniqueId(docId.trim());
      if (info.type === 'doctor') {
        setAttendingDoctorName(info.name);
      }
    } catch {
      // Allow manual doctor entry if not registered locally
    }
  };

  const addBillLine = () => {
    setBillLines((prev) => [
      ...prev,
      {
        id: `line-${Date.now()}-${prev.length + 1}`,
        category: 'Lab Diagnostics',
        serviceName: '',
        plainDescription: '',
        quantity: 1,
        unitPrice: 0,
        gstPercent: 0,
      },
    ]);
  };

  const updateBillLine = (id: string, patch: Partial<DraftBillLine>) => {
    setBillLines((prev) => prev.map((line) => (line.id === id ? { ...line, ...patch } : line)));
  };

  const removeBillLine = (id: string) => {
    setBillLines((prev) => (prev.length > 1 ? prev.filter((l) => l.id !== id) : prev));
  };

  const addDischargeMed = () => {
    if (!medNameInput.trim()) return;
    setDischargeMeds((prev) => [
      ...prev,
      {
        name: medNameInput.trim(),
        dosage: medDosageInput,
        timing: medTimingInput,
        duration: medDurationInput,
      },
    ]);
    setMedNameInput('');
  };

  const computedTotals = calculateBillTotals(billLines);

  const handleFinalizeTreatment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeHospital || !patientBundle) return;
    setSubmitError(null);

    if (billLines.some((l) => !l.serviceName.trim())) {
      setSubmitError('Every bill line item must have a service name.');
      return;
    }

    const finalDischargeMeds = [...dischargeMeds];
    if (medNameInput.trim()) {
      finalDischargeMeds.push({
        name: medNameInput.trim(),
        dosage: medDosageInput,
        timing: medTimingInput,
        duration: medDurationInput,
      });
    }

    setSubmitting(true);
    try {
      const created = await api.createTreatment({
        patientHealthId: patientBundle.patient.healthId,
        hospitalId: activeHospital.hospitalId,
        treatmentType,
        attendingDoctorId,
        attendingDoctorName,
        admissionDate,
        dischargeDate: dischargeDate || null,
        clinicalSummary,
        dischargeMedicines: finalDischargeMeds,
        billItems: billLines,
        paymentStatus,
      });

      setPublishedTreatment(created);
      setLastIssuedTreatment(created);
      onPatientUpdated?.(patientBundle.patient.healthId);
      setClinicalSummary('');
      setDischargeMeds([]);
      setMedNameInput('');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to finalize record and bill.');
    } finally {
      setSubmitting(false);
    }
  };

  if (showOnboarding || !activeHospital) {
    return (
      <div className="space-y-6">
        {hospitals.length > 0 && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Select Verified Hospital</h2>
              <p className="text-xs text-slate-600">
                Open a registered hospital billing desk or register a new facility below.
              </p>
            </div>
            <select
              aria-label="Select verified hospital"
              value=""
              onChange={(e) => {
                const found = hospitals.find((h) => h.hospitalId === e.target.value);
                if (found) {
                  setActiveHospital(found);
                  setShowOnboarding(false);
                }
              }}
              className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="">Choose Registered Hospital ({hospitals.length})</option>
              {hospitals.map((h) => (
                <option key={h.hospitalId} value={h.hospitalId}>
                  {h.name} ({h.hospitalId}) — {h.city}
                </option>
              ))}
            </select>
          </section>
        )}

        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-8">
          <div className="mb-6 border-b border-slate-200 pb-4">
            <h1 className="text-2xl font-bold text-slate-900">
              Hospital Onboarding &amp; Licensing Verification
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Register your hospital with its registration license, custom letterhead logo, and OTP
              contact verification to issue transparent bills and treatment records.
            </p>
          </div>

          <form onSubmit={handleRegisterHospital} className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label htmlFor="h-name" className="block text-sm font-medium text-slate-700 mb-1">
                  Hospital Name *
                </label>
                <input
                  id="h-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Sahyadri Multi-Specialty Hospital"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label htmlFor="h-lic" className="block text-sm font-medium text-slate-700 mb-1">
                  Registration / License Number *
                </label>
                <input
                  id="h-lic"
                  type="text"
                  required
                  value={licenseNo}
                  onChange={(e) => setLicenseNo(e.target.value)}
                  placeholder="e.g. CEA-UP-2024-8821"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-mono"
                />
              </div>

              <div>
                <label htmlFor="h-city" className="block text-sm font-medium text-slate-700 mb-1">
                  City *
                </label>
                <input
                  id="h-city"
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Bengaluru"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="h-addr" className="block text-sm font-medium text-slate-700 mb-1">
                  Hospital Street Address *
                </label>
                <input
                  id="h-addr"
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="14 Residency Road, Ashok Nagar"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label htmlFor="h-specs" className="block text-sm font-medium text-slate-700 mb-1">
                  Departments (comma separated)
                </label>
                <input
                  id="h-specs"
                  type="text"
                  value={specialtiesText}
                  onChange={(e) => setSpecialtiesText(e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label htmlFor="h-phone" className="block text-sm font-medium text-slate-700 mb-1">
                  Official Phone *
                </label>
                <input
                  id="h-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+918040123456"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-mono"
                />
              </div>

              <div>
                <label htmlFor="h-email" className="block text-sm font-medium text-slate-700 mb-1">
                  Official Email *
                </label>
                <input
                  id="h-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setEmailChallengeId('');
                  }}
                  placeholder="billing@sahyadrihospital.in"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex items-center justify-between gap-3">
                <div>
                  <span className="block text-sm font-semibold text-slate-900">
                    Hospital License Document *
                  </span>
                  <span className="text-xs text-slate-600">
                    {licenseDocName ? `Attached: ${licenseDocName}` : 'Upload registration certificate'}
                  </span>
                </div>
                <label
                  htmlFor="h-lic-upload"
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                >
                  <FileCheck2 className="h-4 w-4 text-teal-600" aria-hidden="true" />
                  Upload License
                </label>
                <input
                  id="h-lic-upload"
                  type="file"
                  accept="image/*,.pdf"
                  onChange={handleLicenseUpload}
                  className="sr-only"
                />
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {logoData && (
                    <img
                      src={logoData}
                      alt="Hospital logo"
                      className="h-11 w-11 rounded-lg object-contain border border-slate-200 bg-white p-0.5"
                      referrerPolicy="no-referrer"
                    />
                  )}
                  <div>
                    <span className="block text-sm font-semibold text-slate-900">
                      Custom Hospital Logo
                    </span>
                    <span className="text-xs text-slate-600">
                      Appears on itemized patient bills
                    </span>
                  </div>
                </div>
                <label
                  htmlFor="h-logo-upload"
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                >
                  <Upload className="h-4 w-4 text-teal-600" aria-hidden="true" />
                  {logoData ? 'Change Logo' : 'Upload Logo'}
                </label>
                <input
                  id="h-logo-upload"
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="sr-only"
                />
              </div>
            </div>

            <OtpVerificationStep
              email={email}
              purpose="hospital-registration"
              emailChallengeId={emailChallengeId}
              onEmailVerified={setEmailChallengeId}
            />

            {registerError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                {registerError}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={registering}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-teal-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
              >
                <Building2 className="h-4 w-4" aria-hidden="true" />
                {registering ? 'Verifying Hospital...' : 'Generate Verified Hospital ID'}
              </button>
            </div>
          </form>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Hospital Branding Header */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {activeHospital.logoData ? (
              <img
                src={activeHospital.logoData}
                alt={activeHospital.name}
                className="h-16 w-16 rounded-xl object-contain border border-slate-200 p-1 shrink-0"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="h-16 w-16 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center shrink-0">
                <Building2 className="h-7 w-7 text-teal-700" aria-hidden="true" />
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-teal-700">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>Verified Hospital Facility</span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="font-mono text-slate-900">{activeHospital.hospitalId}</span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="font-mono text-slate-600">
                  License {activeHospital.licenseNo}
                </span>
              </div>
              <h1 className="text-xl font-bold text-slate-900 mt-0.5">{activeHospital.name}</h1>
              <p className="text-sm text-slate-600">
                {activeHospital.address} · {activeHospital.city}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hospitals.length > 1 && (
              <select
                aria-label="Switch hospital"
                value={activeHospital.hospitalId}
                onChange={(e) => {
                  const found = hospitals.find((h) => h.hospitalId === e.target.value);
                  if (found) setActiveHospital(found);
                }}
                className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
              >
                {hospitals.map((h) => (
                  <option key={h.hospitalId} value={h.hospitalId}>
                    {h.name} ({h.hospitalId})
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => setShowOnboarding(true)}
              className="min-h-[44px] rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 whitespace-nowrap"
            >
              + Register Hospital
            </button>
          </div>
        </div>
      </section>

      {/* Patient Admission Lookup & Registration */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Patient Admission &amp; Billing Lookup
            </h2>
            <p className="text-xs text-slate-600">
              Load an existing Patient Health ID or register a new verified Patient ID at the
              hospital admissions desk.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddPatientModal(true)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-teal-600 bg-white px-4 py-2 text-xs font-semibold text-teal-700 hover:bg-teal-50 whitespace-nowrap"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            + Add Patient ID
          </button>
        </div>

        <form onSubmit={handleLookupPatient} className="flex flex-col md:flex-row gap-3">
          {patientsList.length > 0 && (
            <div className="md:w-64">
              <label htmlFor="hosp-patient-select" className="block text-xs font-semibold text-slate-700 mb-1">
                Registered Patients ({patientsList.length})
              </label>
              <select
                id="hosp-patient-select"
                value={patientBundle?.patient.healthId || ''}
                onChange={(e) => {
                  if (e.target.value) {
                    void loadPatientById(e.target.value);
                  }
                }}
                className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-600 focus:outline-none"
              >
                <option value="">Choose patient...</option>
                {patientsList.map((p) => (
                  <option key={p.healthId} value={p.healthId}>
                    {p.fullName} ({p.healthId})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex-1">
            <label htmlFor="hosp-patient-lookup" className="block text-xs font-semibold text-slate-700 mb-1">
              Patient Health ID
            </label>
            <input
              id="hosp-patient-lookup"
              type="text"
              value={patientIdInput}
              onChange={(e) => setPatientIdInput(e.target.value)}
              placeholder="Enter Patient Health ID (e.g. HID-2026-...)"
              className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-mono uppercase text-slate-900 focus:border-teal-600 focus:outline-none"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={lookupLoading || !patientIdInput.trim()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              {lookupLoading ? 'Looking up...' : 'Load Patient'}
            </button>
          </div>
        </form>

        {lookupError && <p className="text-sm font-medium text-red-600">{lookupError}</p>}

        {patientBundle && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <img
                src={patientBundle.patient.selfieData}
                alt={patientBundle.patient.fullName}
                className="h-11 w-11 rounded-lg object-cover border border-slate-200"
                referrerPolicy="no-referrer"
              />
              <div>
                <p className="text-sm font-bold text-slate-900">{patientBundle.patient.fullName}</p>
                <p className="text-xs text-slate-600 tabular-nums">
                  <span className="font-mono font-semibold text-slate-900">
                    {patientBundle.patient.healthId}
                  </span>{' '}
                  · {patientBundle.patient.age} yrs · Blood{' '}
                  <strong className="text-red-700">{patientBundle.patient.bloodGroup}</strong>
                </p>
              </div>
            </div>
            <p className="text-xs text-red-700 font-medium">
              Allergies:{' '}
              {patientBundle.patient.allergies.length > 0
                ? patientBundle.patient.allergies.join(', ')
                : 'None reported'}
            </p>
          </div>
        )}
      </section>

      {lastIssuedTreatment && (
        <section className="rounded-2xl border border-teal-200 bg-teal-50 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5 text-teal-700 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold text-teal-950">
                Hospital Bill {lastIssuedTreatment.id} Synced to Patient Timeline
              </p>
              <p className="text-xs text-teal-800">
                {lastIssuedTreatment.treatmentType} · Total{' '}
                {formatInr(lastIssuedTreatment.grandTotal)} ({lastIssuedTreatment.paymentStatus})
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                void downloadHospitalBillPdf(lastIssuedTreatment, patientBundle?.patient.fullName)
              }
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Download Bill PDF
            </button>
            <button
              type="button"
              onClick={() => setPublishedTreatment(lastIssuedTreatment)}
              className="inline-flex min-h-[42px] items-center rounded-lg border border-teal-300 bg-white px-4 py-2 text-xs font-semibold text-teal-900 hover:bg-teal-100/60 whitespace-nowrap"
            >
              Preview &amp; Print
            </button>
          </div>
        </section>
      )}

      {/* Admission Treatment & Transparent Itemized Billing Form */}
      {patientBundle && (
        <form onSubmit={handleFinalizeTreatment} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-6">
            {/* Treatment Details */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
              <h2 className="text-lg font-bold text-slate-900 border-b border-slate-100 pb-3">
                1. Treatment &amp; Admission Record
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="tx-type"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Treatment / Procedure Type *
                  </label>
                  <select
                    id="tx-type"
                    value={treatmentType}
                    onChange={(e) => setTreatmentType(e.target.value)}
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="OPD Consultation">OPD Consultation</option>
                    <option value="Emergency Care">Emergency Care</option>
                    <option value="Diagnostics">Diagnostics</option>
                    <option value="Minor Surgery">Minor Surgery</option>
                    <option value="Inpatient Admission">Inpatient Admission</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="tx-doc-id"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Attending Doctor Unique ID
                  </label>
                  <input
                    id="tx-doc-id"
                    type="text"
                    value={attendingDoctorId}
                    onChange={(e) => void resolveDoctorById(e.target.value)}
                    placeholder="DOC-IND-..."
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono uppercase"
                  />
                </div>

                <div>
                  <label
                    htmlFor="tx-doc-name"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Attending Doctor Name
                  </label>
                  <input
                    id="tx-doc-name"
                    type="text"
                    value={attendingDoctorName}
                    onChange={(e) => setAttendingDoctorName(e.target.value)}
                    placeholder="Dr. ..."
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label
                      htmlFor="tx-admit"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Admission Date *
                    </label>
                    <input
                      id="tx-admit"
                      type="date"
                      required
                      value={admissionDate}
                      onChange={(e) => setAdmissionDate(e.target.value)}
                      className="w-full min-h-[44px] rounded-lg border border-slate-300 px-2.5 py-2 text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="tx-discharge"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Discharge Date
                    </label>
                    <input
                      id="tx-discharge"
                      type="date"
                      value={dischargeDate}
                      onChange={(e) => setDischargeDate(e.target.value)}
                      className="w-full min-h-[44px] rounded-lg border border-slate-300 px-2.5 py-2 text-xs tabular-nums"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="tx-summary"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Clinical &amp; Procedure Summary
                  </label>
                  <textarea
                    id="tx-summary"
                    rows={2}
                    value={clinicalSummary}
                    onChange={(e) => setClinicalSummary(e.target.value)}
                    placeholder="Summary of clinical care, observations, and recovery instructions..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {/* Discharge Medicines */}
              <div className="border-t border-slate-100 pt-3 space-y-2">
                <span className="block text-xs font-semibold text-slate-700">
                  Discharge / Prescribed Medicines (Optional)
                </span>
                <div className="flex flex-wrap gap-2">
                  <input
                    aria-label="Discharge medicine name"
                    type="text"
                    value={medNameInput}
                    onChange={(e) => setMedNameInput(e.target.value)}
                    placeholder="Medicine name"
                    className="flex-1 min-w-[160px] min-h-[40px] rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                  <input
                    aria-label="Dosage"
                    type="text"
                    value={medDosageInput}
                    onChange={(e) => setMedDosageInput(e.target.value)}
                    className="w-20 min-h-[40px] rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono"
                  />
                  <input
                    aria-label="Timing"
                    type="text"
                    value={medTimingInput}
                    onChange={(e) => setMedTimingInput(e.target.value)}
                    className="w-28 min-h-[40px] rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                  <input
                    aria-label="Duration"
                    type="text"
                    value={medDurationInput}
                    onChange={(e) => setMedDurationInput(e.target.value)}
                    className="w-24 min-h-[40px] rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={addDischargeMed}
                    className="min-h-[40px] rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    + Add
                  </button>
                </div>
                {dischargeMeds.length > 0 && (
                  <ul className="space-y-1 text-xs text-slate-700 pt-1">
                    {dischargeMeds.map((m, idx) => (
                      <li key={idx} className="flex items-center justify-between">
                        <span>
                          <strong>{m.name}</strong> ({m.dosage} · {m.timing} · {m.duration})
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setDischargeMeds((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-red-600 hover:underline"
                        >
                          Remove
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>

            {/* Transparent Itemized Bill Builder */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    2. Transparent Itemized Bill Builder
                  </h2>
                  <p className="text-xs text-slate-600">
                    Add plain-English notes on every charge so the patient understands each service.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addBillLine}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add Line Item
                </button>
              </div>

              <div className="space-y-4">
                {billLines.map((line, index) => (
                  <div
                    key={line.id}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500 tabular-nums">
                        Line Item #{index + 1}
                      </span>
                      {billLines.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeBillLine(line.id)}
                          aria-label={`Remove line item ${index + 1}`}
                          className="text-xs font-medium text-red-600 hover:underline flex items-center gap-1"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Remove
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Category
                        </label>
                        <select
                          value={line.category}
                          onChange={(e) =>
                            updateBillLine(line.id, {
                              category: e.target.value as BillCategory,
                            })
                          }
                          className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                        >
                          {BILL_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Service Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={line.serviceName}
                          onChange={(e) => updateBillLine(line.id, { serviceName: e.target.value })}
                          placeholder="e.g. CBC Blood Test"
                          className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Plain-Language Explanation for Patient
                        </label>
                        <input
                          type="text"
                          value={line.plainDescription}
                          onChange={(e) =>
                            updateBillLine(line.id, { plainDescription: e.target.value })
                          }
                          placeholder="e.g. Complete blood count check for infection & hemoglobin"
                          className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-2 sm:col-span-2">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Qty
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={line.quantity}
                            onChange={(e) =>
                              updateBillLine(line.id, { quantity: Number(e.target.value) || 0 })
                            }
                            className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-mono tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Unit Price (INR)
                          </label>
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            value={line.unitPrice}
                            onChange={(e) =>
                              updateBillLine(line.id, { unitPrice: Number(e.target.value) || 0 })
                            }
                            className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-mono tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            GST %
                          </label>
                          <select
                            value={line.gstPercent}
                            onChange={(e) =>
                              updateBillLine(line.id, { gstPercent: Number(e.target.value) })
                            }
                            className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-mono tabular-nums"
                          >
                            <option value={0}>0% (Exempt)</option>
                            <option value={5}>5%</option>
                            <option value={12}>12%</option>
                            <option value={18}>18%</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Live Branded Bill Preview & Finalize */}
          <div className="lg:col-span-5 space-y-5">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 sticky top-20 space-y-5">
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
                <div className="flex items-center gap-3">
                  {activeHospital.logoData && (
                    <img
                      src={activeHospital.logoData}
                      alt={activeHospital.name}
                      className="h-11 w-11 rounded-lg object-contain border border-slate-200 p-0.5"
                      referrerPolicy="no-referrer"
                    />
                  )}
                  <div>
                    <h3 className="text-base font-bold text-slate-900">{activeHospital.name}</h3>
                    <p className="text-xs text-slate-500 font-mono">{activeHospital.hospitalId}</p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-teal-700">Live Bill Preview</span>
              </div>

              <div className="text-xs space-y-1 text-slate-600">
                <p>
                  Patient: <strong className="text-slate-900">{patientBundle.patient.fullName}</strong>{' '}
                  (<span className="font-mono">{patientBundle.patient.healthId}</span>)
                </p>
                <p>
                  Care: <strong className="text-slate-900">{treatmentType}</strong> ·{' '}
                  {formatDisplayDate(admissionDate)}
                </p>
              </div>

              <div className="divide-y divide-slate-100 border-y border-slate-200">
                {computedTotals.items.map((item) => (
                  <div key={item.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                    <div>
                      <span className="text-slate-500 block">{item.category}</span>
                      <span className="font-semibold text-slate-900">
                        {item.serviceName || 'Untitled Service'}
                      </span>
                      {item.plainDescription && (
                        <span className="block text-slate-500">{item.plainDescription}</span>
                      )}
                      <span className="block text-slate-500 font-mono tabular-nums mt-0.5">
                        {item.quantity} x {formatInr(item.unitPrice)} + {item.gstPercent}% GST
                      </span>
                    </div>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                      {formatInr(item.lineTotal)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">
                    {formatInr(computedTotals.subtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Total GST</span>
                  <span className="font-mono tabular-nums">
                    {formatInr(computedTotals.totalGst)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
                  <span>Grand Total</span>
                  <span className="font-mono tabular-nums">
                    {formatInr(computedTotals.grandTotal)}
                  </span>
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <span className="block text-xs font-semibold text-slate-700">Payment Status</span>
                <div className="grid grid-cols-2 gap-2">
                  {(['Pending', 'Paid'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setPaymentStatus(status)}
                      className={`min-h-[44px] rounded-lg text-sm font-semibold transition-colors ${
                        paymentStatus === status
                          ? 'bg-slate-900 text-white'
                          : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>

              {submitError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {submitError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                {submitting ? 'Finalizing & Syncing...' : 'Finalize Record & Send Bill'}
              </button>
            </section>
          </div>
        </form>
      )}

      {/* Printable Hospital Bill Modal */}
      <PrintModal
        open={Boolean(publishedTreatment)}
        title={`Hospital Bill ${publishedTreatment?.id || ''}`}
        onClose={() => setPublishedTreatment(null)}
        onDownloadPdf={() => {
          if (!publishedTreatment) return;
          return downloadHospitalBillPdf(publishedTreatment, patientBundle?.patient.fullName);
        }}
        downloadLabel="Download Bill PDF"
      >
        {publishedTreatment && (
          <div className="space-y-4">
            <div className="no-print rounded-lg border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-800 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Treatment record and itemized bill synced to Patient Health ID{' '}
              {publishedTreatment.patientHealthId}.
            </div>
            <PrintableHospitalBillSheet
              tx={publishedTreatment}
              patientName={patientBundle?.patient.fullName}
            />
          </div>
        )}
      </PrintModal>

      {activeHospital && (
        <QuickPatientRegisterModal
          open={showAddPatientModal}
          onClose={() => setShowAddPatientModal(false)}
          registeredBy={{
            actorType: 'hospital',
            actorId: activeHospital.hospitalId,
            actorName: activeHospital.name,
          }}
          onCreated={(newBundle) => {
            setPatientsList((prev) => [newBundle.patient, ...prev]);
            setPatientBundle(newBundle);
            setPatientIdInput(newBundle.patient.healthId);
            setLookupError(null);
            onPatientUpdated?.(newBundle.patient.healthId);
          }}
        />
      )}
    </div>
  );
}
