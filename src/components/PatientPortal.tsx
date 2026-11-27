import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileText,
  Printer,
  ScanLine,
  Search,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { BLOOD_GROUPS, buildUnifiedTimeline } from '../lib/domain';
import { formatDisplayDate, formatDisplayDateTime, formatInr, readFileAsDataUrl } from '../lib/imageUtils';
import {
  downloadHealthIdPdf,
  downloadHospitalBillPdf,
  downloadPrescriptionPdf,
  downloadUploadedRecordPdf,
} from '../lib/pdfExport';
import type {
  BloodGroup,
  CareProviderResult,
  GenderOption,
  PatientFullBundle,
  PatientProfile,
  PortalRole,
  TimelineCategoryFilter,
  TimelineItem,
  UploadedMedicalRecord,
} from '../types/health';
import { QrCodeDisplay } from './QrCodeDisplay';
import { WebcamCapture } from './WebcamCapture';
import { OtpVerificationStep } from './OtpVerificationStep';
import { PrintModal } from './PrintModal';
import {
  PrintableHealthIdCard,
  PrintableHospitalBillSheet,
  PrintablePrescriptionSheet,
  PrintableUploadedRecordSheet,
} from './DocumentViews';

interface PatientPortalProps {
  activeHealthId: string;
  onSelectHealthId: (healthId: string) => void;
  onSwitchPortal: (portal: PortalRole) => void;
}

export function PatientPortal({
  activeHealthId,
  onSelectHealthId,
  onSwitchPortal,
}: PatientPortalProps) {
  const [patientsList, setPatientsList] = useState<PatientProfile[]>([]);
  const [bundle, setBundle] = useState<PatientFullBundle | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [lookupInput, setLookupInput] = useState(activeHealthId);
  const [showOnboarding, setShowOnboarding] = useState(!activeHealthId);

  // Patient Dashboard Sub-Tabs
  const [activeTab, setActiveTab] = useState<'timeline' | 'care' | 'consents'>('timeline');
  const [timelineFilter, setTimelineFilter] = useState<TimelineCategoryFilter>('all');

  // Registration Form State
  const [fullName, setFullName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState<GenderOption>('Female');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O+');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [aadhaarLinked, setAadhaarLinked] = useState(false);
  const [aadhaarNumber, setAadhaarNumber] = useState('');
  const [allergiesText, setAllergiesText] = useState('');
  const [chronicText, setChronicText] = useState('');
  const [emailChallengeId, setEmailChallengeId] = useState('');
  const [selfieData, setSelfieData] = useState('');
  const [registering, setRegistering] = useState(false);
  const [registerError, setRegisterError] = useState<string | null>(null);

  // Safety Profile Editing
  const [editingSafety, setEditingSafety] = useState(false);
  const [editAllergies, setEditAllergies] = useState('');
  const [editChronic, setEditChronic] = useState('');
  const [savingSafety, setSavingSafety] = useState(false);

  // Copy Health ID Feedback
  const [copiedId, setCopiedId] = useState(false);

  // OCR / Past Record Digitizer
  const [showDigitizer, setShowDigitizer] = useState(false);
  const [scanImage, setScanImage] = useState('');
  const [recordType, setRecordType] =
    useState<UploadedMedicalRecord['recordType']>('Past Prescription');
  const [conditionName, setConditionName] = useState('');
  const [recordDate, setRecordDate] = useState(new Date().toISOString().slice(0, 10));
  const [doctorOrHospital, setDoctorOrHospital] = useState('');
  const [medsText, setMedsText] = useState('');
  const [labsText, setLabsText] = useState('');
  const [notesText, setNotesText] = useState('');
  const [ocrExtracted, setOcrExtracted] = useState(false);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [savingRecord, setSavingRecord] = useState(false);

  // Care Provider Search
  const [careQuery, setCareQuery] = useState('');
  const [careSpecialty, setCareSpecialty] = useState('all');
  const [careResults, setCareResults] = useState<CareProviderResult[]>([]);
  const [careLoading, setCareLoading] = useState(false);
  const [sharedFeedback, setSharedFeedback] = useState<Record<string, string>>({});

  // Print / Detail Modal State
  const [printHealthCard, setPrintHealthCard] = useState(false);
  const [selectedTimelineItem, setSelectedTimelineItem] = useState<TimelineItem | null>(null);

  const refreshPatientsList = async () => {
    try {
      const list = await api.listPatients();
      setPatientsList(list);
    } catch {
      // Ignore list refresh error
    }
  };

  const loadBundle = async (healthId: string) => {
    if (!healthId.trim()) return;
    setLoading(true);
    setLoadError(null);
    try {
      const data = await api.getPatientBundle(healthId.trim());
      setBundle(data);
      setShowOnboarding(false);
      setEditAllergies(data.patient.allergies.join(', '));
      setEditChronic(data.patient.chronicConditions.join(', '));
      onSelectHealthId(data.patient.healthId);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load patient record.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refreshPatientsList();
  }, []);

  useEffect(() => {
    if (activeHealthId) {
      setLookupInput(activeHealthId);
      void loadBundle(activeHealthId);
    }
  }, [activeHealthId]);

  const loadCareProviders = async (q = careQuery, spec = careSpecialty) => {
    setCareLoading(true);
    try {
      const data = await api.searchCareProviders(q, spec);
      setCareResults(data);
    } catch {
      setCareResults([]);
    } finally {
      setCareLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'care') {
      void loadCareProviders();
    }
  }, [activeTab]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegisterError(null);
    setRegistering(true);
    try {
      const created = await api.registerPatient({
        fullName,
        age: Number(age),
        gender,
        bloodGroup,
        phone,
        email,
        aadhaarLinked,
        aadhaarNumber: aadhaarLinked ? aadhaarNumber : undefined,
        selfieData,
        allergies: allergiesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        chronicConditions: chronicText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        emailChallengeId,
      });

      setBundle(created);
      setShowOnboarding(false);
      onSelectHealthId(created.patient.healthId);
      setEditAllergies(created.patient.allergies.join(', '));
      setEditChronic(created.patient.chronicConditions.join(', '));
      void refreshPatientsList();
    } catch (err) {
      setRegisterError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setRegistering(false);
    }
  };

  const handleCopyId = async (healthId: string) => {
    try {
      await navigator.clipboard.writeText(healthId);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleSaveSafetyProfile = async () => {
    if (!bundle) return;
    setSavingSafety(true);
    try {
      const updated = await api.updatePatientSafetyProfile(
        bundle.patient.healthId,
        editAllergies
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        editChronic
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      );
      setBundle(updated);
      setEditingSafety(false);
    } finally {
      setSavingSafety(false);
    }
  };

  const handleScanFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setOcrError(null);
    try {
      const dataUrl = await readFileAsDataUrl(file, 1400);
      setScanImage(dataUrl);
      setOcrExtracted(false);
    } catch (err) {
      setOcrError(err instanceof Error ? err.message : 'Unable to read image.');
    }
  };

  const handleRunGeminiOcr = async () => {
    if (!scanImage) {
      setOcrError('Capture or upload a prescription/report image first.');
      return;
    }
    setOcrLoading(true);
    setOcrError(null);
    try {
      const result = await api.extractRecordOcr(scanImage);
      if (result.conditionName) setConditionName(result.conditionName);
      if (result.recordDate) setRecordDate(result.recordDate);
      if (result.doctorOrHospital) setDoctorOrHospital(result.doctorOrHospital);
      setRecordType(result.recordType);
      setMedsText(result.medications.join(', '));
      setLabsText(result.labTests.join(', '));
      setNotesText(result.notes);
      setOcrExtracted(true);
    } catch (err) {
      setOcrError(
        err instanceof Error
          ? err.message
          : 'AI OCR extraction failed. You can still enter the details manually below.'
      );
    } finally {
      setOcrLoading(false);
    }
  };

  const handleSaveDigitizedRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bundle) return;
    setOcrError(null);
    setSavingRecord(true);
    try {
      await api.saveUploadedRecord({
        patientHealthId: bundle.patient.healthId,
        recordType,
        conditionName,
        recordDate,
        doctorOrHospital,
        notes: notesText,
        medications: medsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        labTests: labsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        imageData: scanImage,
        ocrExtracted,
      });
      await loadBundle(bundle.patient.healthId);
      setShowDigitizer(false);
      setScanImage('');
      setConditionName('');
      setDoctorOrHospital('');
      setMedsText('');
      setLabsText('');
      setNotesText('');
      setOcrExtracted(false);
    } catch (err) {
      setOcrError(err instanceof Error ? err.message : 'Failed to save medical record.');
    } finally {
      setSavingRecord(false);
    }
  };

  const handleShareHealthId = async (provider: CareProviderResult) => {
    if (!bundle) return;
    try {
      const res = await api.shareHealthId({
        patientHealthId: bundle.patient.healthId,
        providerId: provider.uniqueId,
        providerName: provider.name,
        providerKind: provider.kind,
      });
      setSharedFeedback((prev) => ({
        ...prev,
        [provider.uniqueId]: `Shared · Passcode ${res.consentCode}`,
      }));
      await loadBundle(bundle.patient.healthId);
    } catch {
      // Ignore error
    }
  };

  const handleConsentDecision = async (requestId: string, decision: 'approved' | 'denied') => {
    if (!bundle) return;
    await api.respondToConsent(requestId, decision);
    await loadBundle(bundle.patient.healthId);
  };

  const handleToggleBillPayment = async (txId: string, nextStatus: 'Paid' | 'Pending') => {
    if (!bundle) return;
    await api.updateTreatmentPayment(txId, nextStatus);
    await loadBundle(bundle.patient.healthId);
  };

  if (showOnboarding || !bundle) {
    return (
      <div className="space-y-8">
        {/* Existing Patient Sign-In Bar */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-1">
              <h1 className="text-2xl font-bold text-slate-900">Patient Digital Health ID</h1>
              <p className="text-sm text-slate-600">
                Register for a verified Health ID with live OTP and photo verification, or open an
                existing Health ID wallet.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              {patientsList.length > 0 && (
                <select
                  aria-label="Select registered patient"
                  value=""
                  onChange={(e) => {
                    if (e.target.value) {
                      setLookupInput(e.target.value);
                      void loadBundle(e.target.value);
                    }
                  }}
                  className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-600 focus:outline-none"
                >
                  <option value="">
                    Load Registered Patient ({patientsList.length})
                  </option>
                  {patientsList.map((p) => (
                    <option key={p.healthId} value={p.healthId}>
                      {p.fullName} ({p.healthId})
                    </option>
                  ))}
                </select>
              )}

              <div className="flex items-center gap-2">
                <label htmlFor="patient-signin-id" className="sr-only">
                  Enter Health ID
                </label>
                <input
                  id="patient-signin-id"
                  type="text"
                  placeholder="HID-2026-..."
                  value={lookupInput}
                  onChange={(e) => setLookupInput(e.target.value)}
                  className="min-h-[44px] w-full sm:w-48 rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono uppercase text-slate-900 focus:border-teal-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => void loadBundle(lookupInput)}
                  disabled={loading || !lookupInput.trim()}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
                >
                  <Search className="h-4 w-4" aria-hidden="true" />
                  {loading ? 'Loading...' : 'Open ID'}
                </button>
              </div>
            </div>
          </div>

          {loadError && <p className="mt-3 text-sm font-medium text-red-600">{loadError}</p>}
        </section>

        {/* Patient Onboarding Form */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-8">
          <div className="mb-6 border-b border-slate-200 pb-4">
            <h2 className="text-xl font-bold text-slate-900">
              Create Verified Patient Health ID
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Complete personal details, verify your email via 6-digit OTP, and capture a live photo
              to issue your scannable Health ID card.
            </p>
          </div>

          <form onSubmit={handleRegister} className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label htmlFor="p-name" className="block text-sm font-medium text-slate-700 mb-1">
                  Full Name *
                </label>
                <input
                  id="p-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Aarav Mehta"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="p-age" className="block text-sm font-medium text-slate-700 mb-1">
                  Age (Years) *
                </label>
                <input
                  id="p-age"
                  type="number"
                  min={0}
                  max={130}
                  required
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="e.g. 29"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="p-gender" className="block text-sm font-medium text-slate-700 mb-1">
                  Gender *
                </label>
                <select
                  id="p-gender"
                  value={gender}
                  onChange={(e) => setGender(e.target.value as GenderOption)}
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                >
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Non-Binary">Non-Binary</option>
                  <option value="Prefer not to say">Prefer not to say</option>
                </select>
              </div>

              <div>
                <label htmlFor="p-blood" className="block text-sm font-medium text-slate-700 mb-1">
                  Blood Group *
                </label>
                <select
                  id="p-blood"
                  value={bloodGroup}
                  onChange={(e) => setBloodGroup(e.target.value as BloodGroup)}
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                >
                  {BLOOD_GROUPS.map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="p-phone" className="block text-sm font-medium text-slate-700 mb-1">
                  Phone Number *
                </label>
                <input
                  id="p-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+919876543210"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-mono text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="p-email" className="block text-sm font-medium text-slate-700 mb-1">
                  Email ID *
                </label>
                <input
                  id="p-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setEmailChallengeId('');
                  }}
                  placeholder="aarav@example.com"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>

            {/* Optional Aadhaar Link + Allergies & Chronic Conditions */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div>
                <label className="flex items-center gap-2.5 text-sm font-medium text-slate-800 cursor-pointer min-h-[44px]">
                  <input
                    type="checkbox"
                    checked={aadhaarLinked}
                    onChange={(e) => setAadhaarLinked(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
                  />
                  Link Aadhaar Number (Masked Storage)
                </label>
                {aadhaarLinked && (
                  <div className="mt-2">
                    <label htmlFor="p-aadhaar" className="sr-only">
                      12-Digit Aadhaar Number
                    </label>
                    <input
                      id="p-aadhaar"
                      type="text"
                      inputMode="numeric"
                      maxLength={14}
                      value={aadhaarNumber}
                      onChange={(e) => setAadhaarNumber(e.target.value)}
                      placeholder="12-digit Aadhaar (e.g. 432187651234)"
                      className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="p-allergies"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Known Allergies (comma separated)
                </label>
                <input
                  id="p-allergies"
                  type="text"
                  value={allergiesText}
                  onChange={(e) => setAllergiesText(e.target.value)}
                  placeholder="e.g. Penicillin, Peanuts"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="p-chronic" className="block text-sm font-medium text-slate-700 mb-1">
                  Existing Chronic Conditions
                </label>
                <input
                  id="p-chronic"
                  type="text"
                  value={chronicText}
                  onChange={(e) => setChronicText(e.target.value)}
                  placeholder="e.g. Asthma, Type 2 Diabetes"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>

            {/* Step 2: Real Gmail / Email OTP Verification */}
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-slate-900">
                1. Email OTP Verification
              </h3>
              <OtpVerificationStep
                email={email}
                purpose="patient-registration"
                emailChallengeId={emailChallengeId}
                onEmailVerified={setEmailChallengeId}
              />
            </div>

            {/* Step 3: Live Human Verification Selfie */}
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-slate-900">
                2. Live Human Selfie Verification
              </h3>
              <WebcamCapture
                value={selfieData}
                onChange={setSelfieData}
                title="Patient Live Selfie Photo"
                facingMode="user"
                inputId="patient-selfie-upload"
              />
            </div>

            {registerError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                {registerError}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <button
                type="submit"
                disabled={registering}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-teal-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50 transition-colors"
              >
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                {registering ? 'Generating Verified Health ID...' : 'Generate Verified Health ID'}
              </button>
            </div>
          </form>
        </section>
      </div>
    );
  }

  const { patient, prescriptions, treatments, uploadedRecords, consentRequests, auditLogs } = bundle;
  const timeline = buildUnifiedTimeline(prescriptions, treatments, uploadedRecords, timelineFilter);
  const pendingConsents = consentRequests.filter((c) => c.status === 'pending');

  return (
    <div className="space-y-6">
      {/* Top Wallet Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {patientsList.length > 1 && (
            <select
              aria-label="Switch patient wallet"
              value={patient.healthId}
              onChange={(e) => void loadBundle(e.target.value)}
              className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-600 focus:outline-none"
            >
              {patientsList.map((p) => (
                <option key={p.healthId} value={p.healthId}>
                  {p.fullName} · {p.healthId}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => void loadBundle(patient.healthId)}
            className="inline-flex min-h-[44px] items-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Refresh Records
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowOnboarding(true)}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
        >
          <UserPlus className="h-4 w-4 text-teal-600" aria-hidden="true" />
          Register / Switch Patient
        </button>
      </div>

      {/* Digital Health ID Wallet Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <img
              src={patient.selfieData}
              alt={patient.fullName}
              className="h-24 w-24 rounded-2xl object-cover border border-slate-200 shrink-0"
              referrerPolicy="no-referrer"
            />
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-teal-700 font-semibold">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>Verified Digital Health ID</span>
                {patient.aadhaarLinked && patient.aadhaarMasked && (
                  <>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="text-slate-600 font-mono">
                      Aadhaar {patient.aadhaarMasked}
                    </span>
                  </>
                )}
              </div>

              <h1 className="text-2xl font-bold text-slate-900">{patient.fullName}</h1>

              <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600 tabular-nums">
                <span className="font-mono font-semibold text-slate-900">{patient.healthId}</span>
                <button
                  type="button"
                  onClick={() => void handleCopyId(patient.healthId)}
                  aria-label="Copy Health ID"
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {copiedId ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-teal-600" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copy ID
                    </>
                  )}
                </button>
                <span aria-hidden="true">·</span>
                <span>
                  {patient.age} yrs · {patient.gender}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-red-700">Blood {patient.bloodGroup}</span>
              </div>

              {/* Allergies & Chronic Conditions */}
              <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                <span className="flex items-center gap-1.5 text-red-700 font-medium">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Allergies:{' '}
                  {patient.allergies.length > 0 ? patient.allergies.join(', ') : 'None recorded'}
                </span>
                <span className="text-slate-600">
                  Chronic:{' '}
                  {patient.chronicConditions.length > 0
                    ? patient.chronicConditions.join(', ')
                    : 'None recorded'}
                </span>
                <button
                  type="button"
                  onClick={() => setEditingSafety((v) => !v)}
                  className="text-teal-700 font-semibold hover:underline"
                >
                  {editingSafety ? 'Close Edit' : 'Update Allergies / Conditions'}
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0 border-t lg:border-t-0 pt-4 lg:pt-0 border-slate-100">
            <QrCodeDisplay
              value={`${window.location.origin}/?verify=${encodeURIComponent(patient.healthId)}`}
              size={92}
              label={`Scannable QR for ${patient.healthId}`}
            />
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void downloadHealthIdPdf(patient)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                >
                  <Download className="h-4 w-4 text-teal-600" aria-hidden="true" />
                  Download ID PDF
                </button>
                <button
                  type="button"
                  onClick={() => setPrintHealthCard(true)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                >
                  <Printer className="h-4 w-4 text-slate-600" aria-hidden="true" />
                  View / Print
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('timeline');
                  setShowDigitizer(true);
                }}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 whitespace-nowrap"
              >
                <ScanLine className="h-4 w-4" aria-hidden="true" />
                Scan Past Report
              </button>
            </div>
          </div>
        </div>

        {editingSafety && (
          <div className="mt-5 border-t border-slate-200 pt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="edit-allergies"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Known Allergies (comma separated)
              </label>
              <input
                id="edit-allergies"
                type="text"
                value={editAllergies}
                onChange={(e) => setEditAllergies(e.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="edit-chronic"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Chronic Conditions (comma separated)
              </label>
              <input
                id="edit-chronic"
                type="text"
                value={editChronic}
                onChange={(e) => setEditChronic(e.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2 flex justify-end">
              <button
                type="button"
                onClick={handleSaveSafetyProfile}
                disabled={savingSafety}
                className="inline-flex min-h-[44px] items-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {savingSafety ? 'Saving...' : 'Save Safety Profile'}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Pending Organization Consent Alert Banner */}
      {pendingConsents.length > 0 && (
        <section className="rounded-xl border border-amber-300 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <ShieldAlert className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-amber-950">
                {pendingConsents.length} Pending Organization Consent Request
                {pendingConsents.length > 1 ? 's' : ''}
              </p>
              <p className="text-xs text-amber-800">
                {pendingConsents[0].requesterName} ({pendingConsents[0].organizationCategory}) is
                requesting access to your verified health summary.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('consents')}
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-amber-900 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-950 whitespace-nowrap shrink-0"
          >
            Review Consent Requests
          </button>
        </section>
      )}

      {/* Portal Sub-Navigation Segmented Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('timeline')}
          className={`min-h-[44px] rounded-lg px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
            activeTab === 'timeline'
              ? 'bg-slate-900 text-white'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          Medical Timeline ({prescriptions.length + treatments.length + uploadedRecords.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('care')}
          className={`min-h-[44px] rounded-lg px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
            activeTab === 'care'
              ? 'bg-slate-900 text-white'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          Find Nearby Doctors &amp; Hospitals
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('consents')}
          className={`min-h-[44px] rounded-lg px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
            activeTab === 'consents'
              ? 'bg-slate-900 text-white'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          Consents &amp; Access Log ({consentRequests.length} / {auditLogs.length})
        </button>
      </div>

      {/* TAB 1: TIMELINE & OCR DIGITIZER */}
      {activeTab === 'timeline' && (
        <div className="space-y-6">
          {/* Camera / Upload Past History OCR Digitizer */}
          {showDigitizer && (
            <section className="rounded-2xl border border-teal-200 bg-white p-5 sm:p-6">
              <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-3 mb-5">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Scan &amp; Digitize Past Prescription or Lab Report
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Capture with your camera or upload an image, then extract clinical details with
                    AI Vision or enter them directly.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDigitizer(false)}
                  aria-label="Close record scanner"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <form onSubmit={handleSaveDigitizedRecord} className="space-y-5">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="space-y-3">
                    <WebcamCapture
                      value={scanImage}
                      onChange={(dataUrl) => {
                        setScanImage(dataUrl);
                        setOcrExtracted(false);
                      }}
                      title="Capture Document via Camera or Upload"
                      facingMode="environment"
                      inputId="ocr-doc-upload"
                    />

                    <div className="flex flex-wrap items-center gap-2">
                      <label
                        htmlFor="ocr-direct-file"
                        className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Upload className="h-4 w-4" aria-hidden="true" />
                        Choose File from Device
                      </label>
                      <input
                        id="ocr-direct-file"
                        type="file"
                        accept="image/*"
                        onChange={handleScanFileChange}
                        className="sr-only"
                      />

                      <button
                        type="button"
                        onClick={handleRunGeminiOcr}
                        disabled={!scanImage || ocrLoading}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                      >
                        <Camera className="h-4 w-4" aria-hidden="true" />
                        {ocrLoading ? 'Extracting with AI Vision...' : 'Auto-Extract Text (AI OCR)'}
                      </button>
                    </div>

                    {ocrError && (
                      <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                        {ocrError}
                      </p>
                    )}

                    {ocrExtracted && (
                      <p className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs text-teal-800 font-medium">
                        Document details extracted. Review and adjust any fields on the right before
                        saving.
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label
                        htmlFor="rec-type"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Record Category *
                      </label>
                      <select
                        id="rec-type"
                        value={recordType}
                        onChange={(e) =>
                          setRecordType(e.target.value as UploadedMedicalRecord['recordType'])
                        }
                        className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                      >
                        <option value="Past Prescription">Past Prescription</option>
                        <option value="Lab Report">Lab Report</option>
                        <option value="Discharge Summary">Discharge Summary</option>
                        <option value="Imaging Report">Imaging Report</option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="rec-date"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Document Date *
                      </label>
                      <input
                        id="rec-date"
                        type="date"
                        required
                        value={recordDate}
                        onChange={(e) => setRecordDate(e.target.value)}
                        className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums text-slate-900"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor="rec-condition"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Condition / Disease Name *
                      </label>
                      <input
                        id="rec-condition"
                        type="text"
                        required
                        value={conditionName}
                        onChange={(e) => setConditionName(e.target.value)}
                        placeholder="e.g. Seasonal Bronchitis or Thyroid Panel"
                        className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor="rec-doctor"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Doctor or Hospital Name *
                      </label>
                      <input
                        id="rec-doctor"
                        type="text"
                        required
                        value={doctorOrHospital}
                        onChange={(e) => setDoctorOrHospital(e.target.value)}
                        placeholder="e.g. Dr. K. Nair / City Diagnostics"
                        className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="rec-meds"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Medications (comma separated)
                      </label>
                      <input
                        id="rec-meds"
                        type="text"
                        value={medsText}
                        onChange={(e) => setMedsText(e.target.value)}
                        placeholder="e.g. Azithromycin 500mg"
                        className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="rec-labs"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Lab Tests (comma separated)
                      </label>
                      <input
                        id="rec-labs"
                        type="text"
                        value={labsText}
                        onChange={(e) => setLabsText(e.target.value)}
                        placeholder="e.g. CBC, Chest X-Ray"
                        className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor="rec-notes"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Clinical Notes / Observations
                      </label>
                      <textarea
                        id="rec-notes"
                        rows={2}
                        value={notesText}
                        onChange={(e) => setNotesText(e.target.value)}
                        placeholder="Key findings, dosage advice, or test values"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setShowDigitizer(false)}
                    className="min-h-[44px] rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingRecord || !scanImage}
                    className="min-h-[44px] rounded-lg bg-teal-600 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
                  >
                    {savingRecord ? 'Saving...' : 'Save to Health Timeline'}
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-100 p-1">
              {(
                [
                  { id: 'all', label: 'All Records' },
                  { id: 'prescriptions', label: 'Prescriptions' },
                  { id: 'hospital', label: 'Hospital Treatments & Bills' },
                  { id: 'uploaded', label: 'Uploaded Past History' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTimelineFilter(tab.id)}
                  className={`min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    timelineFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {!showDigitizer && (
              <button
                type="button"
                onClick={() => setShowDigitizer(true)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-teal-600 bg-white px-4 py-2 text-sm font-semibold text-teal-700 hover:bg-teal-50 whitespace-nowrap"
              >
                <ScanLine className="h-4 w-4" aria-hidden="true" />
                Scan Past Prescription / Report
              </button>
            )}
          </div>

          {/* Chronological Timeline List */}
          {timeline.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <FileText className="h-8 w-8 text-slate-400 mx-auto mb-3" aria-hidden="true" />
              <h3 className="text-base font-semibold text-slate-900">
                No medical records in this view yet
              </h3>
              <p className="mt-1 text-sm text-slate-600 max-w-md mx-auto">
                Scan and digitize an existing paper prescription, or receive a synced prescription
                from a Doctor or itemized bill from a Hospital using your Health ID{' '}
                <span className="font-mono font-semibold">{patient.healthId}</span>.
              </p>
              <button
                type="button"
                onClick={() => setShowDigitizer(true)}
                className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
              >
                <ScanLine className="h-4 w-4" aria-hidden="true" />
                Digitize First Paper Record
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {timeline.map((item) => {
                if (item.kind === 'prescription') {
                  const rx = item.data;
                  return (
                    <article
                      key={item.id}
                      className="rounded-2xl border border-slate-200 bg-white p-5 hover:border-slate-300 transition-colors"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span className="font-semibold text-teal-700">Digital Prescription</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{formatDisplayDate(rx.createdAt)}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">{rx.id}</span>
                          </div>
                          <h3 className="text-lg font-bold text-slate-900">{rx.diagnosis}</h3>
                          <p className="text-sm text-slate-600">
                            {rx.doctorName} ({rx.doctorId}) · {rx.clinicName}
                          </p>
                          <p className="text-xs text-slate-500">
                            {rx.medicines.length} medicine{rx.medicines.length === 1 ? '' : 's'}
                            {rx.labTests.length > 0 ? ` · ${rx.labTests.length} lab test(s)` : ''}
                            {rx.followUpDate
                              ? ` · Follow-up ${formatDisplayDate(rx.followUpDate)}`
                              : ''}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              void downloadPrescriptionPdf(rx, {
                                name: patient.fullName,
                                age: patient.age,
                                gender: patient.gender,
                                bloodGroup: patient.bloodGroup,
                              })
                            }
                            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700 whitespace-nowrap"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            Download Rx PDF
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedTimelineItem(item)}
                            className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                          >
                            View &amp; Print Rx
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                }

                if (item.kind === 'hospital') {
                  const tx = item.data;
                  return (
                    <article
                      key={item.id}
                      className="rounded-2xl border border-slate-200 bg-white p-5 hover:border-slate-300 transition-colors"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span className="font-semibold text-slate-900">
                              Hospital Treatment &amp; Bill
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {formatDisplayDate(tx.admissionDate)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">{tx.id}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={`font-semibold ${
                                tx.paymentStatus === 'Paid' ? 'text-teal-700' : 'text-amber-700'
                              }`}
                            >
                              {tx.paymentStatus}
                            </span>
                          </div>
                          <h3 className="text-lg font-bold text-slate-900">
                            {tx.treatmentType} — {tx.hospitalName}
                          </h3>
                          <p className="text-sm text-slate-600">
                            Attending: {tx.attendingDoctorName} · {tx.billItems.length} itemized
                            charge{tx.billItems.length === 1 ? '' : 's'} · Total{' '}
                            <strong className="font-mono tabular-nums text-slate-900">
                              {formatInr(tx.grandTotal)}
                            </strong>
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {tx.paymentStatus === 'Pending' && (
                            <button
                              type="button"
                              onClick={() => void handleToggleBillPayment(tx.id, 'Paid')}
                              className="inline-flex min-h-[44px] items-center rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700 whitespace-nowrap"
                            >
                              Mark Bill Paid
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void downloadHospitalBillPdf(tx, patient.fullName)}
                            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                          >
                            <Download className="h-3.5 w-3.5 text-teal-600" aria-hidden="true" />
                            Download Bill PDF
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedTimelineItem(item)}
                            className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                          >
                            View Itemized Bill
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                }

                const rec = item.data;
                return (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 hover:border-slate-300 transition-colors"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="flex items-start gap-4">
                        <img
                          src={rec.imageData}
                          alt={rec.conditionName}
                          className="h-16 w-16 rounded-lg object-cover border border-slate-200 shrink-0"
                          referrerPolicy="no-referrer"
                        />
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span className="font-semibold text-slate-800">{rec.recordType}</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{formatDisplayDate(rec.recordDate)}</span>
                            {rec.ocrExtracted && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-teal-700 font-medium">AI Digitized</span>
                              </>
                            )}
                          </div>
                          <h3 className="text-lg font-bold text-slate-900">{rec.conditionName}</h3>
                          <p className="text-sm text-slate-600">{rec.doctorOrHospital}</p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedTimelineItem(item)}
                        className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 shrink-0 whitespace-nowrap"
                      >
                        Open Record
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: NEARBY VERIFIED CARE FINDER */}
      {activeTab === 'care' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex flex-col md:flex-row gap-3">
              <div className="flex-1 relative">
                <label htmlFor="care-search-input" className="sr-only">
                  Search verified doctors or hospitals
                </label>
                <input
                  id="care-search-input"
                  type="text"
                  value={careQuery}
                  onChange={(e) => setCareQuery(e.target.value)}
                  placeholder="Search by doctor name, hospital, city, or Unique ID..."
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>

              <select
                aria-label="Filter by specialty"
                value={careSpecialty}
                onChange={(e) => {
                  setCareSpecialty(e.target.value);
                  void loadCareProviders(careQuery, e.target.value);
                }}
                className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-800"
              >
                <option value="all">All Verified Providers</option>
                <option value="general">General Physician</option>
                <option value="cardio">Cardiologist</option>
                <option value="dentist">Dentist</option>
                <option value="ortho">Orthopedic</option>
                <option value="hospital">Multi-Specialty Hospital</option>
              </select>

              <button
                type="button"
                onClick={() => void loadCareProviders()}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
                Search Care
              </button>
            </div>
          </div>

          {careLoading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Searching verified doctors and hospitals...
            </div>
          ) : careResults.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <Stethoscope className="h-8 w-8 text-slate-400 mx-auto mb-3" aria-hidden="true" />
              <h3 className="text-base font-semibold text-slate-900">
                No verified providers match this search yet
              </h3>
              <p className="mt-1 text-sm text-slate-600 max-w-md mx-auto">
                Only real verified Doctors and Hospitals registered on MedVault ID appear here.
                Register a practitioner or hospital in their respective portal to list them.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => onSwitchPortal('doctor')}
                  className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
                >
                  Open Doctor Portal
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchPortal('hospital')}
                  className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
                >
                  Open Hospital Portal
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {careResults.map((provider) => (
                <article
                  key={provider.uniqueId}
                  className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start gap-4">
                    {provider.logoOrPhoto ? (
                      <img
                        src={provider.logoOrPhoto}
                        alt={provider.name}
                        className="h-14 w-14 rounded-xl object-cover border border-slate-200 shrink-0"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="h-14 w-14 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center shrink-0">
                        {provider.kind === 'hospital' ? (
                          <Building2 className="h-6 w-6 text-teal-700" aria-hidden="true" />
                        ) : (
                          <Stethoscope className="h-6 w-6 text-teal-700" aria-hidden="true" />
                        )}
                      </div>
                    )}

                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-semibold text-teal-700">
                          {provider.kind === 'hospital' ? 'Verified Hospital' : 'Verified Doctor'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{provider.uniqueId}</span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900 truncate">{provider.name}</h3>
                      <p className="text-sm text-slate-600">{provider.subtitle}</p>
                      <p className="text-xs text-slate-500">
                        {provider.address} · {provider.city}
                        {provider.consultationFee !== undefined
                          ? ` · Fee ${formatInr(provider.consultationFee)}`
                          : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <span className="text-xs font-mono text-slate-500">{provider.phone}</span>
                    {sharedFeedback[provider.uniqueId] ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700">
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        {sharedFeedback[provider.uniqueId]}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleShareHealthId(provider)}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700 whitespace-nowrap"
                      >
                        <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Share My Health ID
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: CONSENTS & ACCESS AUDIT LOG */}
      {activeTab === 'consents' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Consent Requests */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Third-Party &amp; Provider Consent Requests
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Approve or deny organizations requesting your verified Health Fitness &amp; History
                Summary.
              </p>
            </div>

            {consentRequests.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center border border-dashed border-slate-200 rounded-xl">
                No consent requests recorded for this Health ID yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {consentRequests.map((req) => (
                  <div key={req.id} className="py-3.5 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{req.requesterName}</p>
                        <p className="text-xs text-slate-500">
                          {req.organizationCategory} ·{' '}
                          <span className="font-mono">{req.requesterId}</span>
                        </p>
                        <p className="text-xs text-slate-700 mt-1">Purpose: {req.purpose}</p>
                      </div>
                      <span
                        className={`text-xs font-semibold capitalize ${
                          req.status === 'approved'
                            ? 'text-teal-700'
                            : req.status === 'denied'
                              ? 'text-red-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {req.status}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="tabular-nums">
                        Requested {formatDisplayDateTime(req.requestedAt)}
                      </span>

                      {req.status === 'pending' ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleConsentDecision(req.id, 'denied')}
                            className="min-h-[40px] rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Deny
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleConsentDecision(req.id, 'approved')}
                            className="min-h-[40px] rounded-lg bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
                          >
                            Approve Summary Access
                          </button>
                        </div>
                      ) : (
                        req.consentCode && (
                          <span className="font-mono text-slate-700">
                            Code: {req.consentCode}
                          </span>
                        )
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Audit Log */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Health ID Access Audit Log</h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Immutable log of every doctor, hospital, and organization that accessed or updated
                your records.
              </p>
            </div>

            {auditLogs.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">No audit entries yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 max-h-[480px] overflow-y-auto pr-1">
                {auditLogs.map((entry) => (
                  <div key={entry.id} className="py-3 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-900">{entry.action}</span>
                      <span className="font-mono text-slate-500 tabular-nums flex items-center gap-1">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {formatDisplayDateTime(entry.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700">{entry.details}</p>
                    <p className="text-xs text-slate-500">
                      Actor: {entry.actorName} (
                      <span className="font-mono">{entry.actorId}</span>)
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Printable Health ID Card Modal */}
      <PrintModal
        open={printHealthCard}
        title={`Digital Health ID Card — ${patient.fullName}`}
        onClose={() => setPrintHealthCard(false)}
        onDownloadPdf={() => downloadHealthIdPdf(patient)}
        downloadLabel="Download ID PDF"
      >
        <PrintableHealthIdCard patient={patient} />
      </PrintModal>

      {/* Printable / Readable Timeline Record Modal */}
      <PrintModal
        open={Boolean(selectedTimelineItem)}
        title={
          selectedTimelineItem?.kind === 'prescription'
            ? `Prescription ${selectedTimelineItem.data.id}`
            : selectedTimelineItem?.kind === 'hospital'
              ? `Hospital Invoice ${selectedTimelineItem.data.id}`
              : selectedTimelineItem?.kind === 'uploaded'
                ? selectedTimelineItem.data.conditionName
                : 'Medical Record'
        }
        onClose={() => setSelectedTimelineItem(null)}
        onDownloadPdf={() => {
          if (!selectedTimelineItem) return;
          if (selectedTimelineItem.kind === 'prescription') {
            return downloadPrescriptionPdf(selectedTimelineItem.data, {
              name: patient.fullName,
              age: patient.age,
              gender: patient.gender,
              bloodGroup: patient.bloodGroup,
            });
          }
          if (selectedTimelineItem.kind === 'hospital') {
            return downloadHospitalBillPdf(selectedTimelineItem.data, patient.fullName);
          }
          return downloadUploadedRecordPdf(selectedTimelineItem.data);
        }}
      >
        {selectedTimelineItem?.kind === 'prescription' && (
          <PrintablePrescriptionSheet
            rx={selectedTimelineItem.data}
            patientName={patient.fullName}
            patientAge={patient.age}
            patientGender={patient.gender}
            patientBloodGroup={patient.bloodGroup}
          />
        )}
        {selectedTimelineItem?.kind === 'hospital' && (
          <PrintableHospitalBillSheet
            tx={selectedTimelineItem.data}
            patientName={patient.fullName}
          />
        )}
        {selectedTimelineItem?.kind === 'uploaded' && (
          <PrintableUploadedRecordSheet rec={selectedTimelineItem.data} />
        )}
      </PrintModal>
    </div>
  );
}
