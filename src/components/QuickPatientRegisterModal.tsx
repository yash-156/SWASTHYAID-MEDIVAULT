import { useState } from 'react';
import { UserPlus, X } from 'lucide-react';
import { api } from '../lib/api';
import { BLOOD_GROUPS } from '../lib/domain';
import type { BloodGroup, GenderOption, PatientFullBundle } from '../types/health';
import { OtpVerificationStep } from './OtpVerificationStep';
import { WebcamCapture } from './WebcamCapture';

interface QuickPatientRegisterModalProps {
  open: boolean;
  onClose: () => void;
  registeredBy: {
    actorType: 'doctor' | 'hospital';
    actorId: string;
    actorName: string;
  };
  onCreated: (bundle: PatientFullBundle) => void;
}

export function QuickPatientRegisterModal({
  open,
  onClose,
  registeredBy,
  onCreated,
}: QuickPatientRegisterModalProps) {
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
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const bundle = await api.registerPatient({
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
        registeredBy,
      });

      onCreated(bundle);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register patient Health ID.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-6 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Register New Patient Health ID"
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Add &amp; Verify New Patient Health ID
            </h2>
            <p className="text-xs text-slate-600">
              Assisted registration by {registeredBy.actorName} ({registeredBy.actorId})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Add Patient ID dialog"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div>
              <label htmlFor="qp-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Full Name *
              </label>
              <input
                id="qp-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Patient full name"
                className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="qp-age" className="block text-xs font-semibold text-slate-700 mb-1">
                Age (Years) *
              </label>
              <input
                id="qp-age"
                type="number"
                min={0}
                max={130}
                required
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="qp-gender" className="block text-xs font-semibold text-slate-700 mb-1">
                Gender *
              </label>
              <select
                id="qp-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value as GenderOption)}
                className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Non-Binary">Non-Binary</option>
                <option value="Prefer not to say">Prefer not to say</option>
              </select>
            </div>

            <div>
              <label htmlFor="qp-blood" className="block text-xs font-semibold text-slate-700 mb-1">
                Blood Group *
              </label>
              <select
                id="qp-blood"
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value as BloodGroup)}
                className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="qp-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                Patient Phone *
              </label>
              <input
                id="qp-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+919876543210"
                className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label htmlFor="qp-email" className="block text-xs font-semibold text-slate-700 mb-1">
                Patient Email *
              </label>
              <input
                id="qp-email"
                type="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setEmailChallengeId('');
                }}
                placeholder="patient@example.com"
                className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="qp-allergies"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Known Allergies
              </label>
              <input
                id="qp-allergies"
                type="text"
                value={allergiesText}
                onChange={(e) => setAllergiesText(e.target.value)}
                placeholder="e.g. Penicillin"
                className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="qp-chronic"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Chronic Conditions
              </label>
              <input
                id="qp-chronic"
                type="text"
                value={chronicText}
                onChange={(e) => setChronicText(e.target.value)}
                placeholder="e.g. Diabetes"
                className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex flex-col justify-end">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer min-h-[44px]">
                <input
                  type="checkbox"
                  checked={aadhaarLinked}
                  onChange={(e) => setAadhaarLinked(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-teal-600"
                />
                Link Aadhaar (Masked)
              </label>
              {aadhaarLinked && (
                <input
                  aria-label="12-Digit Aadhaar Number"
                  type="text"
                  maxLength={14}
                  value={aadhaarNumber}
                  onChange={(e) => setAadhaarNumber(e.target.value)}
                  placeholder="12-digit Aadhaar"
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono"
                />
              )}
            </div>
          </div>

          <OtpVerificationStep
            email={email}
            purpose="provider-patient-registration"
            emailChallengeId={emailChallengeId}
            onEmailVerified={setEmailChallengeId}
          />

          <WebcamCapture
            value={selfieData}
            onChange={setSelfieData}
            title="Patient Live Photo Verification *"
            facingMode="user"
            inputId="qp-selfie-upload"
          />

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-teal-600 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              {submitting ? 'Creating Health ID...' : 'Create & Load Patient ID'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
