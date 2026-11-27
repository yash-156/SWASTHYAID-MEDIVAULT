import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Lock,
  Printer,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatDisplayDate, formatDisplayDateTime } from '../lib/imageUtils';
import type {
  ConsentRequest,
  OrganizationHealthSummary,
  PortalRole,
} from '../types/health';

interface OrganizationPortalProps {
  activeConsentId: string;
  onActiveConsentChange: (consentId: string) => void;
  onSwitchPortal: (portal: PortalRole) => void;
}

export function OrganizationPortal({
  activeConsentId,
  onActiveConsentChange,
  onSwitchPortal,
}: OrganizationPortalProps) {
  const [organizationName, setOrganizationName] = useState('');
  const [organizationCategory, setOrganizationCategory] = useState('Employer Wellness');
  const [purpose, setPurpose] = useState('');
  const [patientHealthId, setPatientHealthId] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activeConsent, setActiveConsent] = useState<ConsentRequest | null>(null);
  const [summary, setSummary] = useState<OrganizationHealthSummary | null>(null);
  const [checking, setChecking] = useState(false);

  const handleRequestConsent = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const consent = await api.requestOrganizationConsent({
        patientHealthId,
        organizationName,
        organizationCategory,
        purpose,
      });
      setActiveConsent(consent);
      setSummary(null);
      onActiveConsentChange(consent.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send consent request.');
    } finally {
      setSubmitting(false);
    }
  };

  const refreshStatus = async (requestId: string) => {
    if (!requestId) return;
    setChecking(true);
    try {
      const res = await api.getConsentStatus(requestId);
      setActiveConsent(res.consent);
      setSummary(res.summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch consent status.');
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    if (activeConsentId) {
      void refreshStatus(activeConsentId);
    }
  }, [activeConsentId]);

  useEffect(() => {
    if (!activeConsent || activeConsent.status !== 'pending') return;
    const timer = setInterval(() => {
      void refreshStatus(activeConsent.id);
    }, 3000);
    return () => clearInterval(timer);
  }, [activeConsent?.id, activeConsent?.status]);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-8">
        <div className="border-b border-slate-200 pb-4 mb-6">
          <h1 className="text-2xl font-bold text-slate-900">
            Organization Consent-Based Health Verification
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-3xl">
            Employers, insurers, and sports authorities can request a privacy-filtered Health
            Fitness &amp; History Summary. Access remains locked until the patient explicitly
            approves the request in their Patient Portal.
          </p>
        </div>

        <form onSubmit={handleRequestConsent} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label htmlFor="org-name" className="block text-sm font-medium text-slate-700 mb-1">
                Organization Name *
              </label>
              <input
                id="org-name"
                type="text"
                required
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                placeholder="e.g. National Sports Authority"
                className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="org-cat" className="block text-sm font-medium text-slate-700 mb-1">
                Organization Type *
              </label>
              <select
                id="org-cat"
                value={organizationCategory}
                onChange={(e) => setOrganizationCategory(e.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm"
              >
                <option value="Employer Wellness">Employer Wellness</option>
                <option value="Health Insurer">Health Insurer</option>
                <option value="Sports Authority">Sports Authority</option>
                <option value="University / Travel">University / Travel</option>
              </select>
            </div>

            <div>
              <label htmlFor="org-hid" className="block text-sm font-medium text-slate-700 mb-1">
                Patient Unique Health ID *
              </label>
              <input
                id="org-hid"
                type="text"
                required
                value={patientHealthId}
                onChange={(e) => setPatientHealthId(e.target.value)}
                placeholder="HID-2026-..."
                className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-mono uppercase"
              />
            </div>

            <div>
              <label htmlFor="org-purpose" className="block text-sm font-medium text-slate-700 mb-1">
                Verification Purpose *
              </label>
              <input
                id="org-purpose"
                type="text"
                required
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                placeholder="e.g. Pre-tournament fitness clearance"
                className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
              {error}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
            >
              <Lock className="h-4 w-4" aria-hidden="true" />
              {submitting ? 'Sending Consent Request...' : 'Request Patient Consent'}
            </button>
          </div>
        </form>
      </section>

      {/* Active Consent Gate Status */}
      {activeConsent && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="font-mono font-semibold text-slate-900">{activeConsent.id}</span>
                <span aria-hidden="true">·</span>
                <span>{activeConsent.requesterName}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{activeConsent.patientHealthId}</span>
              </div>
              <h2 className="mt-1 text-lg font-bold text-slate-900">
                {activeConsent.status === 'pending' && 'Awaiting Patient Consent Approval'}
                {activeConsent.status === 'approved' && 'Consent Approved — Verified Summary Unlocked'}
                {activeConsent.status === 'denied' && 'Consent Request Denied by Patient'}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeConsent.status === 'pending' && (
                <>
                  <button
                    type="button"
                    onClick={() => void refreshStatus(activeConsent.id)}
                    disabled={checking}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    {checking ? 'Checking...' : 'Check Approval Status'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSwitchPortal('patient')}
                    className="inline-flex min-h-[44px] items-center rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Open Patient Portal to Approve
                  </button>
                </>
              )}

              {activeConsent.status === 'approved' && summary && (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="no-print inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  <Printer className="h-4 w-4" aria-hidden="true" />
                  Print Verified Summary
                </button>
              )}
            </div>
          </div>

          {activeConsent.status === 'pending' && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 flex items-start gap-3">
              <Clock className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-sm text-amber-950 space-y-1">
                <p className="font-semibold">Patient authorization required</p>
                <p className="text-xs text-amber-800">
                  No medical data is visible until the patient opens{' '}
                  <strong>Patient Portal → Consents &amp; Access Log</strong> and approves request{' '}
                  <span className="font-mono font-semibold">{activeConsent.id}</span>. This panel
                  checks automatically every 3 seconds.
                </p>
              </div>
            </div>
          )}

          {activeConsent.status === 'denied' && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-5 flex items-start gap-3">
              <XCircle className="h-5 w-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-sm text-red-900">
                <p className="font-semibold">Access denied by patient</p>
                <p className="text-xs text-red-700 mt-0.5">
                  The patient declined to share their health summary for this request.
                </p>
              </div>
            </div>
          )}

          {activeConsent.status === 'approved' && summary && (
            <div className="print-only-sheet space-y-6">
              <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-teal-900">
                  <CheckCircle2 className="h-5 w-5 text-teal-700" aria-hidden="true" />
                  <span>
                    Privacy-Filtered Health Fitness Summary · Consent Code{' '}
                    <span className="font-mono">{activeConsent.consentCode}</span>
                  </span>
                </div>
                <span className="text-xs text-teal-800 tabular-nums">
                  Verified {formatDisplayDateTime(summary.verifiedAt)}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 rounded-xl border border-slate-200 p-4 text-sm">
                <div>
                  <span className="block text-xs text-slate-500">Patient Name</span>
                  <strong className="text-slate-900">{summary.patientName}</strong>
                </div>
                <div>
                  <span className="block text-xs text-slate-500">Health ID</span>
                  <strong className="font-mono text-slate-900">{summary.healthId}</strong>
                </div>
                <div>
                  <span className="block text-xs text-slate-500">Age / Gender</span>
                  <strong className="text-slate-900 tabular-nums">
                    {summary.age} yrs · {summary.gender}
                  </strong>
                </div>
                <div>
                  <span className="block text-xs text-slate-500">Blood Group</span>
                  <strong className="text-red-700">{summary.bloodGroup}</strong>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 p-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                    Chronic Conditions
                  </h3>
                  <p className="text-sm font-medium text-slate-900">
                    {summary.chronicConditions.length > 0
                      ? summary.chronicConditions.join(', ')
                      : 'None recorded'}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 p-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                    Known Allergies
                  </h3>
                  <p className="text-sm font-medium text-red-700">
                    {summary.knownAllergies.length > 0
                      ? summary.knownAllergies.join(', ')
                      : 'None reported'}
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-teal-600" aria-hidden="true" />
                  Verified Clinical Diagnoses &amp; Practitioner Stamps
                </h3>
                {summary.verifiedDiagnoses.length === 0 ? (
                  <p className="text-xs text-slate-500">No verified doctor diagnoses recorded yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                    {summary.verifiedDiagnoses.map((d, i) => (
                      <div key={i} className="p-3.5 flex flex-wrap justify-between gap-2 text-sm">
                        <div>
                          <strong className="text-slate-900">{d.diagnosis}</strong>
                          <p className="text-xs text-slate-600">
                            Verified by {d.doctorName} ({d.doctorId} · Reg {d.doctorRegNo}) at{' '}
                            {d.clinicName}
                          </p>
                        </div>
                        <span className="text-xs font-mono text-slate-500 tabular-nums">
                          {formatDisplayDate(d.date)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-bold text-slate-900">
                  Major Hospital Treatments &amp; Procedures
                </h3>
                {summary.majorTreatments.length === 0 ? (
                  <p className="text-xs text-slate-500">No hospital admissions or treatments recorded.</p>
                ) : (
                  <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                    {summary.majorTreatments.map((t, i) => (
                      <div key={i} className="p-3.5 flex flex-wrap justify-between gap-2 text-sm">
                        <div>
                          <strong className="text-slate-900">{t.treatmentType}</strong>
                          <p className="text-xs text-slate-600">
                            {t.hospitalName} ({t.hospitalId}) · Attending {t.attendingDoctorName}
                          </p>
                        </div>
                        <span className="text-xs font-mono text-slate-500 tabular-nums">
                          {formatDisplayDate(t.date)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <p className="text-xs text-slate-500 border-t border-slate-200 pt-3">
                Privacy notice: Private consultation notes, Aadhaar numbers, and itemized hospital
                billing financials are withheld from third-party organization summaries.
              </p>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
