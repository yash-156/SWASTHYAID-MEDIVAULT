import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Mail, Send } from 'lucide-react';
import { api } from '../lib/api';
import type { OtpGatewayStatus } from '../types/health';

interface OtpVerificationStepProps {
  email: string;
  purpose: string;
  emailChallengeId: string;
  onEmailVerified: (challengeId: string) => void;
}

export function OtpVerificationStep({
  email,
  purpose,
  emailChallengeId,
  onEmailVerified,
}: OtpVerificationStepProps) {
  const [gatewayStatus, setGatewayStatus] = useState<OtpGatewayStatus | null>(null);
  const [statusLoaded, setStatusLoaded] = useState(false);

  const [challengeId, setChallengeId] = useState(emailChallengeId);
  const [verified, setVerified] = useState(Boolean(emailChallengeId));
  const [sentMessage, setSentMessage] = useState<string | undefined>(undefined);
  const [codeInput, setCodeInput] = useState('');
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void api
      .getOtpStatus()
      .then((status) => {
        if (active) {
          setGatewayStatus(status);
          setStatusLoaded(true);
        }
      })
      .catch(() => {
        if (active) {
          setStatusLoaded(true);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!emailChallengeId) {
      setVerified(false);
      setChallengeId('');
      setSentMessage(undefined);
      setCodeInput('');
    }
  }, [emailChallengeId]);

  const sendCode = async () => {
    setSending(true);
    setError(null);
    setVerified(false);
    setSentMessage(undefined);

    try {
      const res = await api.requestOtp(email, purpose);
      const modeLabel = res.deliveryMode === 'resend_email' ? 'Email (Resend)' : 'Gmail SMTP';
      setChallengeId(res.challengeId);
      setSentMessage(
        `6-digit OTP sent to ${res.target} via ${modeLabel}. Check your email inbox.`
      );
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send verification email.');
    } finally {
      setSending(false);
    }
  };

  const verifyCode = async () => {
    if (!challengeId) {
      setError('Request an email verification code first.');
      return;
    }

    setVerifying(true);
    setError(null);
    try {
      await api.verifyOtp(challengeId, codeInput);
      setVerified(true);
      setError(null);
      onEmailVerified(challengeId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid verification code.');
    } finally {
      setVerifying(false);
    }
  };

  const emailConfigured = !statusLoaded || (gatewayStatus?.emailConfigured ?? false);
  const inputId = `${purpose}-email-otp`;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Mail className="h-4 w-4 text-teal-600" aria-hidden="true" />
          <span>Gmail / Email OTP Verification</span>
        </div>
        {verified ? (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Email Verified
          </span>
        ) : (
          <span className="text-xs font-mono text-slate-500">
            {email.trim() || 'Enter email above'}
          </span>
        )}
      </div>

      {!verified && (
        <div className="space-y-2.5">
          {!emailConfigured && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Live Email gateway is not configured on the server yet (set SMTP_HOST, SMTP_USER,
                SMTP_PASS in Settings &gt; Secrets).
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void sendCode()}
              disabled={sending || !email.trim()}
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {sending
                ? 'Sending Email OTP...'
                : challengeId
                  ? 'Resend Email OTP'
                  : 'Send Email OTP'}
            </button>

            {challengeId && (
              <>
                <label htmlFor={inputId} className="sr-only">
                  Email OTP Verification Code
                </label>
                <input
                  id={inputId}
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="6-digit OTP"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.replace(/\D/g, ''))}
                  className="w-32 min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => void verifyCode()}
                  disabled={verifying || codeInput.length < 6}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  {verifying ? 'Checking...' : 'Verify Email OTP'}
                </button>
              </>
            )}
          </div>

          {sentMessage && (
            <div className="rounded-lg border border-teal-200 bg-teal-50/70 px-3 py-2 text-xs text-teal-900 flex items-start gap-2">
              <Send className="h-3.5 w-3.5 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{sentMessage}</span>
            </div>
          )}

          {error && <p className="text-xs font-medium text-red-600">{error}</p>}
        </div>
      )}
    </div>
  );
}
