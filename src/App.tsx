import { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Search,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  X,
} from 'lucide-react';
import { api } from './lib/api';
import { formatDisplayDate } from './lib/imageUtils';
import type { PortalRole } from './types/health';
import { PatientPortal } from './components/PatientPortal';
import { DoctorPortal } from './components/DoctorPortal';
import { HospitalPortal } from './components/HospitalPortal';
import { OrganizationPortal } from './components/OrganizationPortal';

const ACTIVE_PATIENT_STORAGE_KEY = 'medvault_active_health_id';
const ACTIVE_CONSENT_STORAGE_KEY = 'medvault_active_consent_id';

export default function App() {
  const [activePortal, setActivePortal] = useState<PortalRole>('patient');
  const [activeHealthId, setActiveHealthId] = useState<string>(() => {
    try {
      return localStorage.getItem(ACTIVE_PATIENT_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [activeConsentId, setActiveConsentId] = useState<string>(() => {
    try {
      return localStorage.getItem(ACTIVE_CONSENT_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [patientRefreshNonce, setPatientRefreshNonce] = useState(0);

  // Universal ID Verification Modal (from Top Bar CTA or QR ?verify=...)
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [verifyInput, setVerifyInput] = useState('');
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verifyResult, setVerifyResult] = useState<{
    type: 'patient' | 'doctor' | 'hospital';
    uniqueId: string;
    name: string;
    verified: boolean;
    details: string;
    issuedAt: string;
  } | null>(null);

  const handleSelectHealthId = (healthId: string) => {
    setActiveHealthId(healthId);
    try {
      localStorage.setItem(ACTIVE_PATIENT_STORAGE_KEY, healthId);
    } catch {
      // Ignore storage errors
    }
  };

  const handleSelectConsentId = (consentId: string) => {
    setActiveConsentId(consentId);
    try {
      if (consentId) {
        localStorage.setItem(ACTIVE_CONSENT_STORAGE_KEY, consentId);
      } else {
        localStorage.removeItem(ACTIVE_CONSENT_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  };

  const runIdVerification = async (idToCheck: string) => {
    if (!idToCheck.trim()) return;
    setVerifyLoading(true);
    setVerifyError(null);
    setVerifyResult(null);
    try {
      const res = await api.verifyUniqueId(idToCheck.trim());
      setVerifyResult(res);
    } catch (err) {
      setVerifyError(err instanceof Error ? err.message : 'ID verification lookup failed.');
    } finally {
      setVerifyLoading(false);
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const verifyParam = params.get('verify');
    if (verifyParam) {
      setVerifyInput(verifyParam);
      setVerifyOpen(true);
      void runIdVerification(verifyParam);
    }
  }, []);

  const navItems: Array<{
    id: PortalRole;
    label: string;
    shortLabel: string;
    icon: typeof UserCheck;
  }> = [
    { id: 'patient', label: 'Patient Portal', shortLabel: 'Patient', icon: UserCheck },
    { id: 'doctor', label: 'Doctor Portal', shortLabel: 'Doctor', icon: Stethoscope },
    { id: 'hospital', label: 'Hospital Portal', shortLabel: 'Hospital', icon: Building2 },
    { id: 'organization', label: 'Verification', shortLabel: 'Verify', icon: ShieldCheck },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 pb-20 sm:pb-8">
      {/* Desktop & Mobile Top Navigation Bar (Strict 3-Zone Contract) */}
      <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 sm:h-16 max-w-7xl items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActivePortal('patient');
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            MedVault ID
          </a>

          {/* Zone 2: Single-line Navigation Links (Desktop / Tablet) */}
          <nav
            aria-label="Primary portal navigation"
            className="hidden sm:flex items-center gap-6 text-sm font-medium"
          >
            {navItems.map((item) => {
              const active = activePortal === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActivePortal(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? 'border-teal-600 text-teal-700 font-semibold'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setVerifyOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700 transition-colors whitespace-nowrap shrink-0"
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              Verify ID
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main id="top" className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 py-6 sm:py-8">
        {activePortal === 'patient' && (
          <PatientPortal
            key={`patient-${patientRefreshNonce}`}
            activeHealthId={activeHealthId}
            onSelectHealthId={handleSelectHealthId}
            onSwitchPortal={setActivePortal}
          />
        )}

        {activePortal === 'doctor' && (
          <DoctorPortal
            onPatientUpdated={(hid) => {
              if (hid === activeHealthId) {
                setPatientRefreshNonce((n) => n + 1);
              }
            }}
          />
        )}

        {activePortal === 'hospital' && (
          <HospitalPortal
            onPatientUpdated={(hid) => {
              if (hid === activeHealthId) {
                setPatientRefreshNonce((n) => n + 1);
              }
            }}
          />
        )}

        {activePortal === 'organization' && (
          <OrganizationPortal
            activeConsentId={activeConsentId}
            onActiveConsentChange={handleSelectConsentId}
            onSwitchPortal={setActivePortal}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="no-print border-t border-slate-200 bg-white mt-auto">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>MedVault ID · Digital Health Identity &amp; Clinical Records Platform</span>
          <span>Encrypted OTP Verification · Consent-Gated Record Sharing</span>
        </div>
      </footer>

      {/* Mobile Bottom Sticky Navigation Bar (< 640px, compact <= 64px to stay under 15% sticky cap) */}
      <nav
        aria-label="Mobile portal switcher"
        className="no-print sm:hidden fixed bottom-0 left-0 right-0 z-40 h-16 border-t border-slate-200 bg-white/95 backdrop-blur-md grid grid-cols-4 items-center px-1"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activePortal === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActivePortal(item.id)}
              className={`flex flex-col items-center justify-center min-h-[48px] rounded-lg transition-colors ${
                active ? 'text-teal-700 font-semibold' : 'text-slate-600'
              }`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span className="text-[11px] mt-0.5 whitespace-nowrap">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Universal ID / QR Verification Lookup Modal */}
      {verifyOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Verify Digital Health, Doctor, or Hospital ID"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <h2 className="text-lg font-bold text-slate-900">
                Verify Health, Doctor, or Hospital ID
              </h2>
              <button
                type="button"
                onClick={() => setVerifyOpen(false)}
                aria-label="Close Verify ID dialog"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runIdVerification(verifyInput);
              }}
              className="flex gap-2"
            >
              <label htmlFor="global-verify-input" className="sr-only">
                Enter HID, DOC, or HOSP ID
              </label>
              <input
                id="global-verify-input"
                type="text"
                value={verifyInput}
                onChange={(e) => setVerifyInput(e.target.value)}
                placeholder="HID-2026-... / DOC-IND-... / HOSP-..."
                className="flex-1 min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-mono uppercase text-slate-900 focus:border-teal-600 focus:outline-none"
              />
              <button
                type="submit"
                disabled={verifyLoading || !verifyInput.trim()}
                className="min-h-[44px] rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50 whitespace-nowrap"
              >
                {verifyLoading ? 'Checking...' : 'Verify'}
              </button>
            </form>

            {verifyError && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                {verifyError}
              </p>
            )}

            {verifyResult && (
              <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-teal-800">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Verified {verifyResult.type}
                  </span>
                  <span className="font-mono text-xs font-semibold text-slate-900">
                    {verifyResult.uniqueId}
                  </span>
                </div>
                <p className="text-base font-bold text-slate-900">{verifyResult.name}</p>
                <p className="text-xs text-slate-700">{verifyResult.details}</p>
                <p className="text-xs text-slate-500 tabular-nums">
                  Issued {formatDisplayDate(verifyResult.issuedAt)}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
