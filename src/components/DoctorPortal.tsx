import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileCheck2,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Stethoscope,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  COMMON_DIAGNOSES,
  COMMON_LAB_TESTS,
  COMMON_MEDICINES,
  COMMON_SYMPTOMS,
  DOSAGE_OPTIONS,
  DURATION_OPTIONS,
  TIMING_OPTIONS,
} from '../lib/domain';
import { formatDisplayDate, readFileAsDataUrl } from '../lib/imageUtils';
import { downloadPrescriptionPdf } from '../lib/pdfExport';
import type {
  DoctorProfile,
  MedicineItem,
  PatientFullBundle,
  PatientProfile,
  PrescriptionRecord,
} from '../types/health';
import { OtpVerificationStep } from './OtpVerificationStep';
import { WebcamCapture } from './WebcamCapture';
import { SignaturePad } from './SignaturePad';
import { PrintModal } from './PrintModal';
import { PrintablePrescriptionSheet } from './DocumentViews';
import { QuickPatientRegisterModal } from './QuickPatientRegisterModal';

interface DoctorPortalProps {
  onPatientUpdated?: (healthId: string) => void;
}

export function DoctorPortal({ onPatientUpdated }: DoctorPortalProps) {
  const [doctors, setDoctors] = useState<DoctorProfile[]>([]);
  const [activeDoctor, setActiveDoctor] = useState<DoctorProfile | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(true);
  const [showBrandingEditor, setShowBrandingEditor] = useState(false);

  // Onboarding Form State
  const [fullName, setFullName] = useState('');
  const [specialization, setSpecialization] = useState('General Physician');
  const [clinicName, setClinicName] = useState('');
  const [mciRegNo, setMciRegNo] = useState('');
  const [city, setCity] = useState('');
  const [clinicAddress, setClinicAddress] = useState('');
  const [qualifications, setQualifications] = useState('');
  const [consultationFee, setConsultationFee] = useState('500');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [degreeDocName, setDegreeDocName] = useState('');
  const [degreeDocData, setDegreeDocData] = useState('');
  const [selfieData, setSelfieData] = useState('');
  const [emailChallengeId, setEmailChallengeId] = useState('');
  const [registering, setRegistering] = useState(false);
  const [registerError, setRegisterError] = useState<string | null>(null);

  // White-label Branding Edit State
  const [brandClinicName, setBrandClinicName] = useState('');
  const [brandAddress, setBrandAddress] = useState('');
  const [brandTimings, setBrandTimings] = useState('');
  const [brandQualifications, setBrandQualifications] = useState('');
  const [brandFee, setBrandFee] = useState('500');
  const [brandCity, setBrandCity] = useState('');
  const [brandLogo, setBrandLogo] = useState<string | null>(null);
  const [brandSignature, setBrandSignature] = useState<string | null>(null);
  const [savingBrand, setSavingBrand] = useState(false);
  const [brandSavedMsg, setBrandSavedMsg] = useState<string | null>(null);

  // Patient Lookup & Registration State
  const [patientsList, setPatientsList] = useState<PatientProfile[]>([]);
  const [patientIdInput, setPatientIdInput] = useState('');
  const [patientBundle, setPatientBundle] = useState<PatientFullBundle | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [showAddPatientModal, setShowAddPatientModal] = useState(false);

  // Smart Prescription Builder State
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [customSymptom, setCustomSymptom] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [clinicalNotes, setClinicalNotes] = useState('');
  const [medicines, setMedicines] = useState<MedicineItem[]>([]);
  const [medSearch, setMedSearch] = useState('');
  const [draftMedDosage, setDraftMedDosage] = useState('1-0-1');
  const [draftMedTiming, setDraftMedTiming] = useState('After Food');
  const [draftMedDuration, setDraftMedDuration] = useState('5 Days');
  const [draftMedInstructions, setDraftMedInstructions] = useState('');
  const [labTests, setLabTests] = useState<string[]>([]);
  const [customLab, setCustomLab] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [publishingRx, setPublishingRx] = useState(false);
  const [rxError, setRxError] = useState<string | null>(null);
  const [publishedRx, setPublishedRx] = useState<PrescriptionRecord | null>(null);
  const [lastIssuedRx, setLastIssuedRx] = useState<PrescriptionRecord | null>(null);

  const syncBrandingFields = (doc: DoctorProfile) => {
    setBrandClinicName(doc.clinicName);
    setBrandAddress(doc.clinicAddress);
    setBrandTimings(doc.clinicTimings);
    setBrandQualifications(doc.qualifications);
    setBrandFee(String(doc.consultationFee));
    setBrandCity(doc.city);
    setBrandLogo(doc.clinicLogoData);
    setBrandSignature(doc.signatureData);
  };

  useEffect(() => {
    void api.listDoctors().then((list) => {
      setDoctors(list);
      if (list.length > 0) {
        setActiveDoctor(list[0]);
        syncBrandingFields(list[0]);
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

  const handleDegreeUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await readFileAsDataUrl(file, 1400);
    setDegreeDocName(file.name);
    setDegreeDocData(dataUrl);
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await readFileAsDataUrl(file, 600);
    setBrandLogo(dataUrl);
  };

  const handleRegisterDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegisterError(null);
    setRegistering(true);
    try {
      const created = await api.registerDoctor({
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
        consultationFee: Number(consultationFee) || 500,
        emailChallengeId,
      });

      setDoctors((prev) => [created, ...prev]);
      setActiveDoctor(created);
      syncBrandingFields(created);
      setShowOnboarding(false);
    } catch (err) {
      setRegisterError(err instanceof Error ? err.message : 'Doctor registration failed.');
    } finally {
      setRegistering(false);
    }
  };

  const handleSaveBranding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDoctor) return;
    setSavingBrand(true);
    setBrandSavedMsg(null);
    try {
      const updated = await api.updateDoctorBranding(activeDoctor.doctorId, {
        clinicName: brandClinicName,
        clinicAddress: brandAddress,
        clinicTimings: brandTimings,
        qualifications: brandQualifications,
        consultationFee: Number(brandFee) || 0,
        city: brandCity,
        clinicLogoData: brandLogo,
        signatureData: brandSignature,
      });
      setActiveDoctor(updated);
      setDoctors((prev) => prev.map((d) => (d.doctorId === updated.doctorId ? updated : d)));
      setBrandSavedMsg('Clinic branding and digital signature saved.');
    } finally {
      setSavingBrand(false);
    }
  };

  const loadPatientById = async (healthId: string) => {
    if (!activeDoctor || !healthId.trim()) return;
    setLookupLoading(true);
    setLookupError(null);
    setLastIssuedRx(null);
    try {
      const data = await api.lookupPatientForClinical(
        healthId.trim(),
        'doctor',
        activeDoctor.doctorId,
        activeDoctor.fullName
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

  const handleLookupPatient = async (e?: React.FormEvent) => {
    e?.preventDefault();
    await loadPatientById(patientIdInput);
  };

  const toggleSymptom = (sym: string) => {
    setSymptoms((prev) => (prev.includes(sym) ? prev.filter((s) => s !== sym) : [...prev, sym]));
  };

  const addCustomSymptom = () => {
    const clean = customSymptom.trim();
    if (!clean) return;
    if (!symptoms.includes(clean)) setSymptoms((prev) => [...prev, clean]);
    setCustomSymptom('');
  };

  const toggleLab = (lab: string) => {
    setLabTests((prev) => (prev.includes(lab) ? prev.filter((l) => l !== lab) : [...prev, lab]));
  };

  const addCustomLab = () => {
    const clean = customLab.trim();
    if (!clean) return;
    if (!labTests.includes(clean)) setLabTests((prev) => [...prev, clean]);
    setCustomLab('');
  };

  const addMedicineToRx = (nameOverride?: string) => {
    const medName = (nameOverride ?? medSearch).trim();
    if (!medName) return;
    setMedicines((prev) => [
      ...prev,
      {
        name: medName,
        dosage: draftMedDosage,
        timing: draftMedTiming,
        duration: draftMedDuration,
        instructions: draftMedInstructions.trim() || undefined,
      },
    ]);
    if (!nameOverride) setMedSearch('');
    setDraftMedInstructions('');
  };

  const handlePublishPrescription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDoctor || !patientBundle) return;
    setRxError(null);

    const finalMedicines: MedicineItem[] = [...medicines];
    if (medSearch.trim()) {
      finalMedicines.push({
        name: medSearch.trim(),
        dosage: draftMedDosage,
        timing: draftMedTiming,
        duration: draftMedDuration,
        instructions: draftMedInstructions.trim() || undefined,
      });
    }

    if (!diagnosis.trim()) {
      setRxError('Please enter a diagnosis before saving the prescription.');
      return;
    }
    if (finalMedicines.length === 0) {
      setRxError('Add at least one medicine (or type a medicine name) before saving.');
      return;
    }

    setPublishingRx(true);
    try {
      const created = await api.createPrescription({
        patientHealthId: patientBundle.patient.healthId,
        doctorId: activeDoctor.doctorId,
        symptoms,
        diagnosis: diagnosis.trim(),
        clinicalNotes,
        medicines: finalMedicines,
        labTests,
        followUpDate: followUpDate || null,
      });

      setPublishedRx(created);
      setLastIssuedRx(created);

      // Refresh patient bundle and notify parent
      const refreshed = await api.getPatientBundle(patientBundle.patient.healthId);
      setPatientBundle(refreshed);
      onPatientUpdated?.(patientBundle.patient.healthId);

      // Reset prescription builder
      setSymptoms([]);
      setDiagnosis('');
      setClinicalNotes('');
      setMedicines([]);
      setMedSearch('');
      setDraftMedInstructions('');
      setLabTests([]);
      setFollowUpDate('');
    } catch (err) {
      setRxError(err instanceof Error ? err.message : 'Failed to publish prescription.');
    } finally {
      setPublishingRx(false);
    }
  };

  if (showOnboarding || !activeDoctor) {
    return (
      <div className="space-y-6">
        {doctors.length > 0 && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Select Verified Practitioner</h2>
              <p className="text-xs text-slate-600">
                Sign in with an existing verified Doctor ID or register a new practitioner below.
              </p>
            </div>
            <select
              aria-label="Select verified doctor"
              value=""
              onChange={(e) => {
                const found = doctors.find((d) => d.doctorId === e.target.value);
                if (found) {
                  setActiveDoctor(found);
                  syncBrandingFields(found);
                  setShowOnboarding(false);
                }
              }}
              className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="">Choose Registered Doctor ({doctors.length})</option>
              {doctors.map((d) => (
                <option key={d.doctorId} value={d.doctorId}>
                  {d.fullName} ({d.doctorId}) — {d.clinicName}
                </option>
              ))}
            </select>
          </section>
        )}

        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-8">
          <div className="mb-6 border-b border-slate-200 pb-4">
            <h1 className="text-2xl font-bold text-slate-900">
              Doctor Onboarding &amp; Medical Verification
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Verify your Medical Council credentials, upload your practicing degree certificate,
              complete Email OTP verification, and capture a live photo to receive your Verified
              Doctor ID.
            </p>
          </div>

          <form onSubmit={handleRegisterDoctor} className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label htmlFor="d-name" className="block text-sm font-medium text-slate-700 mb-1">
                  Doctor Full Name *
                </label>
                <input
                  id="d-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Dr. Priya Kulkarni"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                />
              </div>

              <div>
                <label htmlFor="d-spec" className="block text-sm font-medium text-slate-700 mb-1">
                  Specialization *
                </label>
                <input
                  id="d-spec"
                  type="text"
                  required
                  value={specialization}
                  onChange={(e) => setSpecialization(e.target.value)}
                  placeholder="e.g. Cardiologist, General Physician"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                />
              </div>

              <div>
                <label htmlFor="d-clinic" className="block text-sm font-medium text-slate-700 mb-1">
                  Clinic / Hospital Name *
                </label>
                <input
                  id="d-clinic"
                  type="text"
                  required
                  value={clinicName}
                  onChange={(e) => setClinicName(e.target.value)}
                  placeholder="e.g. Pulse Heart & Medical Clinic"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                />
              </div>

              <div>
                <label htmlFor="d-mci" className="block text-sm font-medium text-slate-700 mb-1">
                  Medical Council Reg. Number *
                </label>
                <input
                  id="d-mci"
                  type="text"
                  required
                  value={mciRegNo}
                  onChange={(e) => setMciRegNo(e.target.value)}
                  placeholder="e.g. NMC-MH-2018-44910"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-mono text-slate-900"
                />
              </div>

              <div>
                <label htmlFor="d-qual" className="block text-sm font-medium text-slate-700 mb-1">
                  Qualifications
                </label>
                <input
                  id="d-qual"
                  type="text"
                  value={qualifications}
                  onChange={(e) => setQualifications(e.target.value)}
                  placeholder="e.g. MBBS, MD (Internal Medicine)"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                />
              </div>

              <div>
                <label htmlFor="d-fee" className="block text-sm font-medium text-slate-700 mb-1">
                  Consultation Fee (INR)
                </label>
                <input
                  id="d-fee"
                  type="number"
                  min={0}
                  value={consultationFee}
                  onChange={(e) => setConsultationFee(e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-mono tabular-nums text-slate-900"
                />
              </div>

              <div>
                <label htmlFor="d-city" className="block text-sm font-medium text-slate-700 mb-1">
                  City
                </label>
                <input
                  id="d-city"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Pune"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="d-addr" className="block text-sm font-medium text-slate-700 mb-1">
                  Clinic Address
                </label>
                <input
                  id="d-addr"
                  type="text"
                  value={clinicAddress}
                  onChange={(e) => setClinicAddress(e.target.value)}
                  placeholder="Suite 204, Medical Plaza, MG Road"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                />
              </div>

              <div>
                <label htmlFor="d-phone" className="block text-sm font-medium text-slate-700 mb-1">
                  Phone Number *
                </label>
                <input
                  id="d-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+919820012345"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-mono text-slate-900"
                />
              </div>

              <div>
                <label htmlFor="d-email" className="block text-sm font-medium text-slate-700 mb-1">
                  Email Address *
                </label>
                <input
                  id="d-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setEmailChallengeId('');
                  }}
                  placeholder="dr.kulkarni@clinic.in"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                />
              </div>
            </div>

            {/* Compulsory Degree Certificate Upload */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Compulsory Medical Degree / Practicing Certificate *
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Upload an image or PDF scan of your NMC/State Medical Council certificate.
                  </p>
                </div>
                <label
                  htmlFor="d-degree-upload"
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
                >
                  <Upload className="h-4 w-4 text-teal-600" aria-hidden="true" />
                  {degreeDocName ? 'Change Document' : 'Upload Certificate'}
                </label>
                <input
                  id="d-degree-upload"
                  type="file"
                  accept="image/*,.pdf"
                  onChange={handleDegreeUpload}
                  className="sr-only"
                />
              </div>
              {degreeDocName && (
                <p className="mt-2.5 flex items-center gap-2 text-xs font-semibold text-teal-700">
                  <FileCheck2 className="h-4 w-4" aria-hidden="true" />
                  Attached: {degreeDocName}
                </p>
              )}
            </div>

            <OtpVerificationStep
              email={email}
              purpose="doctor-registration"
              emailChallengeId={emailChallengeId}
              onEmailVerified={setEmailChallengeId}
            />

            <WebcamCapture
              value={selfieData}
              onChange={setSelfieData}
              title="Practitioner Live Selfie Verification *"
              facingMode="user"
              inputId="doctor-selfie-upload"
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
                <Stethoscope className="h-4 w-4" aria-hidden="true" />
                {registering ? 'Verifying & Issuing Doctor ID...' : 'Complete Doctor Verification'}
              </button>
            </div>
          </form>
        </section>
      </div>
    );
  }

  const filteredMedicineSuggestions = COMMON_MEDICINES.filter((m) =>
    m.name.toLowerCase().includes(medSearch.toLowerCase())
  ).slice(0, 6);

  return (
    <div className="space-y-6">
      {/* Verified Doctor Header Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <img
              src={activeDoctor.selfieData}
              alt={activeDoctor.fullName}
              className="h-16 w-16 rounded-xl object-cover border border-slate-200 shrink-0"
              referrerPolicy="no-referrer"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-teal-700">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>Verified Practitioner</span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="font-mono text-slate-900">{activeDoctor.doctorId}</span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="font-mono text-slate-600">Reg {activeDoctor.mciRegNo}</span>
              </div>
              <h1 className="text-xl font-bold text-slate-900 mt-0.5">{activeDoctor.fullName}</h1>
              <p className="text-sm text-slate-600">
                {activeDoctor.specialization} · {activeDoctor.clinicName}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {doctors.length > 1 && (
              <select
                aria-label="Switch active doctor"
                value={activeDoctor.doctorId}
                onChange={(e) => {
                  const found = doctors.find((d) => d.doctorId === e.target.value);
                  if (found) {
                    setActiveDoctor(found);
                    syncBrandingFields(found);
                  }
                }}
                className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
              >
                {doctors.map((d) => (
                  <option key={d.doctorId} value={d.doctorId}>
                    {d.fullName} ({d.doctorId})
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => setShowBrandingEditor((v) => !v)}
              className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              {showBrandingEditor ? 'Hide Clinic Branding' : 'Clinic Branding & Signature'}
            </button>
            <button
              type="button"
              onClick={() => setShowOnboarding(true)}
              className="min-h-[44px] rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 whitespace-nowrap"
            >
              + New Doctor
            </button>
          </div>
        </div>
      </section>

      {/* White-Label Clinic Branding Setup */}
      {showBrandingEditor && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="border-b border-slate-200 pb-3 mb-5">
            <h2 className="text-lg font-bold text-slate-900">
              White-Label Clinic Letterhead &amp; Signature Setup
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Customize your clinic logo, timings, qualifications, and digital signature. Changes
              update your live prescription letterhead below.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form onSubmit={handleSaveBranding} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="b-clinic"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Clinic / Hospital Name
                  </label>
                  <input
                    id="b-clinic"
                    type="text"
                    value={brandClinicName}
                    onChange={(e) => setBrandClinicName(e.target.value)}
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="b-qual"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Qualifications
                  </label>
                  <input
                    id="b-qual"
                    type="text"
                    value={brandQualifications}
                    onChange={(e) => setBrandQualifications(e.target.value)}
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="b-timings"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Clinic Timings
                  </label>
                  <input
                    id="b-timings"
                    type="text"
                    value={brandTimings}
                    onChange={(e) => setBrandTimings(e.target.value)}
                    placeholder="Mon-Sat 09:00 AM - 07:00 PM"
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="b-city"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    City &amp; Fee (INR)
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="b-city"
                      type="text"
                      value={brandCity}
                      onChange={(e) => setBrandCity(e.target.value)}
                      placeholder="City"
                      className="w-1/2 min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                    <input
                      aria-label="Consultation Fee"
                      type="number"
                      value={brandFee}
                      onChange={(e) => setBrandFee(e.target.value)}
                      className="w-1/2 min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums"
                    />
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label
                    htmlFor="b-addr"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Clinic Address
                  </label>
                  <input
                    id="b-addr"
                    type="text"
                    value={brandAddress}
                    onChange={(e) => setBrandAddress(e.target.value)}
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 p-3">
                <span className="text-xs font-semibold text-slate-700">Clinic Logo</span>
                <label
                  htmlFor="b-logo-upload"
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  {brandLogo ? 'Replace Logo' : 'Upload Logo'}
                </label>
                <input
                  id="b-logo-upload"
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="sr-only"
                />
              </div>

              <SignaturePad value={brandSignature} onChange={setBrandSignature} />

              {brandSavedMsg && (
                <p className="text-xs font-semibold text-teal-700">{brandSavedMsg}</p>
              )}

              <button
                type="submit"
                disabled={savingBrand}
                className="min-h-[44px] rounded-lg bg-teal-600 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
              >
                {savingBrand ? 'Saving...' : 'Save Branding & Signature'}
              </button>
            </form>

            {/* Live Letterhead Preview */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 flex flex-col justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                  Live Prescription Letterhead Preview
                </p>
                <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3 border-b-2 border-slate-900 pb-3">
                    <div className="flex items-start gap-3">
                      {brandLogo && (
                        <img
                          src={brandLogo}
                          alt="Clinic logo preview"
                          className="h-12 w-12 rounded-lg object-contain border border-slate-200 p-0.5"
                          referrerPolicy="no-referrer"
                        />
                      )}
                      <div>
                        <h3 className="font-bold text-slate-900">{brandClinicName || 'Clinic'}</h3>
                        <p className="text-xs font-semibold text-teal-700">
                          {activeDoctor.fullName}
                          {brandQualifications ? ` · ${brandQualifications}` : ''}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {brandAddress || 'Clinic Address'} {brandCity ? `· ${brandCity}` : ''}
                        </p>
                        <p className="text-xs text-slate-500">{brandTimings}</p>
                      </div>
                    </div>
                    <span className="font-mono text-xs text-slate-500">{activeDoctor.doctorId}</span>
                  </div>

                  <div className="py-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
                    Prescribed diagnosis, medicines, and lab tests appear here
                  </div>

                  <div className="flex justify-end pt-2">
                    <div className="text-right">
                      {brandSignature && (
                        <img
                          src={brandSignature}
                          alt="Signature preview"
                          className="h-10 ml-auto object-contain mb-1"
                          referrerPolicy="no-referrer"
                        />
                      )}
                      <p className="text-xs font-semibold text-slate-900">
                        {activeDoctor.fullName}
                      </p>
                      <p className="text-[11px] text-slate-500">Reg: {activeDoctor.mciRegNo}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Patient Lookup by Unique Health ID + Direct Registration */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Patient Health ID Lookup &amp; Registration
            </h2>
            <p className="text-xs text-slate-600">
              Search an existing Patient Health ID, pick from registered patients, or issue a new
              Patient ID at the desk.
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
              <label htmlFor="doc-patient-select" className="block text-xs font-semibold text-slate-700 mb-1">
                Registered Patients ({patientsList.length})
              </label>
              <select
                id="doc-patient-select"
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
            <label htmlFor="doc-patient-lookup" className="block text-xs font-semibold text-slate-700 mb-1">
              Patient Unique Health ID
            </label>
            <input
              id="doc-patient-lookup"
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
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              {lookupLoading ? 'Fetching...' : 'Fetch Patient History'}
            </button>
          </div>
        </form>

        {lookupError && <p className="text-sm font-medium text-red-600">{lookupError}</p>}

        {patientBundle && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src={patientBundle.patient.selfieData}
                  alt={patientBundle.patient.fullName}
                  className="h-12 w-12 rounded-lg object-cover border border-slate-200"
                  referrerPolicy="no-referrer"
                />
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {patientBundle.patient.fullName}
                  </h3>
                  <p className="text-xs text-slate-600 tabular-nums">
                    <span className="font-mono font-semibold text-slate-900">
                      {patientBundle.patient.healthId}
                    </span>{' '}
                    · {patientBundle.patient.age} yrs · {patientBundle.patient.gender} · Blood{' '}
                    <strong className="text-red-700">{patientBundle.patient.bloodGroup}</strong>
                  </p>
                </div>
              </div>
              <span className="text-xs font-medium text-slate-600">
                {patientBundle.prescriptions.length} past Rx ·{' '}
                {patientBundle.treatments.length} hospital visits ·{' '}
                {patientBundle.uploadedRecords.length} uploaded records
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-red-900">
                <span className="font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  Known Allergies
                </span>
                <p className="mt-1">
                  {patientBundle.patient.allergies.length > 0
                    ? patientBundle.patient.allergies.join(', ')
                    : 'No allergies reported'}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-slate-800">
                <span className="font-semibold">Chronic Conditions &amp; Past Diagnoses</span>
                <p className="mt-1 text-slate-600">
                  {patientBundle.patient.chronicConditions.length > 0
                    ? patientBundle.patient.chronicConditions.join(', ')
                    : 'None reported'}
                  {patientBundle.prescriptions.length > 0 &&
                    ` · Recent: ${patientBundle.prescriptions
                      .slice(0, 3)
                      .map((p) => p.diagnosis)
                      .join(', ')}`}
                </p>
              </div>
            </div>
          </div>
        )}
      </section>

      {lastIssuedRx && (
        <section className="rounded-2xl border border-teal-200 bg-teal-50 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5 text-teal-700 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold text-teal-950">
                Prescription {lastIssuedRx.id} Saved &amp; Synced to Patient Timeline
              </p>
              <p className="text-xs text-teal-800">
                {lastIssuedRx.diagnosis} · {lastIssuedRx.medicines.length} medicine(s)
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                void downloadPrescriptionPdf(lastIssuedRx, {
                  name: patientBundle?.patient.fullName,
                  age: patientBundle?.patient.age,
                  gender: patientBundle?.patient.gender,
                  bloodGroup: patientBundle?.patient.bloodGroup,
                })
              }
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Download Rx PDF
            </button>
            <button
              type="button"
              onClick={() => setPublishedRx(lastIssuedRx)}
              className="inline-flex min-h-[42px] items-center rounded-lg border border-teal-300 bg-white px-4 py-2 text-xs font-semibold text-teal-900 hover:bg-teal-100/60 whitespace-nowrap"
            >
              Preview &amp; Print
            </button>
          </div>
        </section>
      )}

      {/* Dual-Mode Smart Prescription Builder */}
      {patientBundle && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="border-b border-slate-200 pb-3 mb-5">
            <h2 className="text-lg font-bold text-slate-900">
              Smart Prescription Builder for {patientBundle.patient.fullName}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Select from common clinical suggestions or type custom diagnoses, medications, and
              instructions.
            </p>
          </div>

          <form onSubmit={handlePublishPrescription} className="space-y-6">
            {/* Symptoms */}
            <div className="space-y-2">
              <span className="block text-sm font-semibold text-slate-900">Symptoms</span>
              <div className="flex flex-wrap gap-1.5">
                {COMMON_SYMPTOMS.map((sym) => {
                  const active = symptoms.includes(sym);
                  return (
                    <button
                      key={sym}
                      type="button"
                      onClick={() => toggleSymptom(sym)}
                      className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? 'bg-teal-600 text-white'
                          : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {sym}
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2 pt-1">
                <label htmlFor="custom-symptom" className="sr-only">
                  Add custom symptom
                </label>
                <input
                  id="custom-symptom"
                  type="text"
                  value={customSymptom}
                  onChange={(e) => setCustomSymptom(e.target.value)}
                  placeholder="Type another symptom..."
                  className="flex-1 min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  onClick={addCustomSymptom}
                  className="min-h-[44px] rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  Add Symptom
                </button>
              </div>
            </div>

            {/* Diagnosis & Clinical Notes */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="rx-diagnosis"
                  className="block text-sm font-semibold text-slate-900 mb-1"
                >
                  Diagnosis * (choose suggestion or type freely)
                </label>
                <input
                  id="rx-diagnosis"
                  list="diagnosis-suggestions"
                  type="text"
                  required
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                  placeholder="e.g. Viral Fever or custom diagnosis"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                />
                <datalist id="diagnosis-suggestions">
                  {COMMON_DIAGNOSES.map((d) => (
                    <option key={d} value={d} />
                  ))}
                </datalist>
              </div>

              <div>
                <label
                  htmlFor="rx-followup"
                  className="block text-sm font-semibold text-slate-900 mb-1"
                >
                  Follow-Up Date (Optional)
                </label>
                <input
                  id="rx-followup"
                  type="date"
                  value={followUpDate}
                  onChange={(e) => setFollowUpDate(e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm tabular-nums text-slate-900"
                />
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="rx-notes"
                  className="block text-sm font-semibold text-slate-900 mb-1"
                >
                  Clinical Notes &amp; Dietary / Lifestyle Advice
                </label>
                <textarea
                  id="rx-notes"
                  rows={2}
                  value={clinicalNotes}
                  onChange={(e) => setClinicalNotes(e.target.value)}
                  placeholder="Hydration advice, warning signs, or physical exam notes..."
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                />
              </div>
            </div>

            {/* Medicine Prescriber */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-4">
              <h3 className="text-sm font-bold text-slate-900">Medicine Prescriber</h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="rx-med-name"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Search Medicine or Type Custom Name
                  </label>
                  <input
                    id="rx-med-name"
                    type="text"
                    value={medSearch}
                    onChange={(e) => setMedSearch(e.target.value)}
                    placeholder="e.g. Paracetamol 650mg"
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="rx-med-note"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Special Instruction (Optional)
                  </label>
                  <input
                    id="rx-med-note"
                    type="text"
                    value={draftMedInstructions}
                    onChange={(e) => setDraftMedInstructions(e.target.value)}
                    placeholder="e.g. Take with warm water"
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {/* Quick Suggestions */}
              <div className="flex flex-wrap gap-1.5">
                {filteredMedicineSuggestions.map((m) => (
                  <button
                    key={m.name}
                    type="button"
                    onClick={() => {
                      setMedSearch(m.name);
                      setDraftMedDosage(m.defaultDosage);
                      setDraftMedTiming(m.defaultTiming);
                      setDraftMedDuration(m.defaultDuration);
                    }}
                    className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-teal-600 hover:text-teal-700"
                  >
                    + {m.name}
                  </button>
                ))}
              </div>

              {/* Quick Tap Dosage / Timing / Duration Controls */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 text-xs">
                <div className="lg:col-span-5">
                  <span className="block font-semibold text-slate-700 mb-1.5">Dosage</span>
                  <div className="flex flex-wrap gap-1">
                    {DOSAGE_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setDraftMedDosage(opt)}
                        className={`min-h-[36px] rounded-md px-2 py-1 font-mono tabular-nums font-medium ${
                          draftMedDosage === opt
                            ? 'bg-slate-900 text-white'
                            : 'border border-slate-200 bg-white text-slate-700'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-4">
                  <span className="block font-semibold text-slate-700 mb-1.5">Timing</span>
                  <div className="flex flex-wrap gap-1">
                    {TIMING_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setDraftMedTiming(opt)}
                        className={`min-h-[36px] rounded-md px-2 py-1 font-medium ${
                          draftMedTiming === opt
                            ? 'bg-slate-900 text-white'
                            : 'border border-slate-200 bg-white text-slate-700'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-3">
                  <span className="block font-semibold text-slate-700 mb-1.5">Duration</span>
                  <div className="flex flex-wrap gap-1">
                    {DURATION_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setDraftMedDuration(opt)}
                        className={`min-h-[36px] rounded-md px-2 py-1 font-medium tabular-nums ${
                          draftMedDuration === opt
                            ? 'bg-slate-900 text-white'
                            : 'border border-slate-200 bg-white text-slate-700'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => addMedicineToRx()}
                  disabled={!medSearch.trim()}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add Medicine to Prescription
                </button>
              </div>

              {medicines.length > 0 && (
                <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
                  {medicines.map((m, idx) => (
                    <div
                      key={`${m.name}-${idx}`}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
                    >
                      <div>
                        <span className="font-semibold text-slate-900">{m.name}</span>
                        <span className="ml-2 text-xs font-mono text-slate-600 tabular-nums">
                          {m.dosage} · {m.timing} · {m.duration}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setMedicines((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label={`Remove ${m.name}`}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md text-slate-500 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Lab Tests */}
            <div className="space-y-2">
              <span className="block text-sm font-semibold text-slate-900">
                Suggested Lab Tests (Optional)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {COMMON_LAB_TESTS.map((lab) => {
                  const active = labTests.includes(lab);
                  return (
                    <button
                      key={lab}
                      type="button"
                      onClick={() => toggleLab(lab)}
                      className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? 'bg-teal-600 text-white'
                          : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {lab}
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2 pt-1">
                <label htmlFor="custom-lab" className="sr-only">
                  Add custom lab test
                </label>
                <input
                  id="custom-lab"
                  type="text"
                  value={customLab}
                  onChange={(e) => setCustomLab(e.target.value)}
                  placeholder="Type custom lab test..."
                  className="flex-1 min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  onClick={addCustomLab}
                  className="min-h-[44px] rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  Add Test
                </button>
              </div>
            </div>

            {rxError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                {rxError}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
              <p className="text-xs text-slate-500">
                Publishing syncs this prescription directly to{' '}
                <strong className="font-mono">{patientBundle.patient.healthId}</strong>.
              </p>
              <button
                type="submit"
                disabled={publishingRx}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-teal-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                {publishingRx ? 'Syncing Prescription...' : 'Generate & Send Prescription'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Recent Prescriptions Issued to Patient */}
      {patientBundle && patientBundle.prescriptions.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900">
            Issued Prescriptions for {patientBundle.patient.fullName} (
            {patientBundle.prescriptions.length})
          </h2>
          <div className="divide-y divide-slate-100">
            {patientBundle.prescriptions.map((rx) => (
              <div
                key={rx.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {rx.diagnosis}{' '}
                    <span className="font-mono text-xs font-normal text-slate-500">({rx.id})</span>
                  </p>
                  <p className="text-xs text-slate-600">
                    {rx.doctorName} · {formatDisplayDate(rx.createdAt)} · {rx.medicines.length}{' '}
                    medicine(s)
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      void downloadPrescriptionPdf(rx, {
                        name: patientBundle.patient.fullName,
                        age: patientBundle.patient.age,
                        gender: patientBundle.patient.gender,
                        bloodGroup: patientBundle.patient.bloodGroup,
                      })
                    }
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Download PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => setPublishedRx(rx)}
                    className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                  >
                    View / Print
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Printable Published Prescription */}
      <PrintModal
        open={Boolean(publishedRx)}
        title={`Issued Prescription ${publishedRx?.id || ''}`}
        onClose={() => setPublishedRx(null)}
        onDownloadPdf={() => {
          if (!publishedRx) return;
          return downloadPrescriptionPdf(publishedRx, {
            name: patientBundle?.patient.fullName,
            age: patientBundle?.patient.age,
            gender: patientBundle?.patient.gender,
            bloodGroup: patientBundle?.patient.bloodGroup,
          });
        }}
        downloadLabel="Download Rx PDF"
      >
        {publishedRx && (
          <div className="space-y-4">
            <div className="no-print rounded-lg border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-800 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Prescription synced to Patient Health ID {publishedRx.patientHealthId} on{' '}
              {formatDisplayDate(publishedRx.createdAt)}.
            </div>
            <PrintablePrescriptionSheet
              rx={publishedRx}
              patientName={patientBundle?.patient.fullName}
              patientAge={patientBundle?.patient.age}
              patientGender={patientBundle?.patient.gender}
              patientBloodGroup={patientBundle?.patient.bloodGroup}
            />
          </div>
        )}
      </PrintModal>

      {activeDoctor && (
        <QuickPatientRegisterModal
          open={showAddPatientModal}
          onClose={() => setShowAddPatientModal(false)}
          registeredBy={{
            actorType: 'doctor',
            actorId: activeDoctor.doctorId,
            actorName: activeDoctor.fullName,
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
