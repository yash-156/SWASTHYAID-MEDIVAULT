import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import { db } from './db';
import { generateRecordId } from '../src/lib/domain';
import type { OtpGatewayStatus, OtpIssueResponse } from '../src/types/health';

const OTP_TTL_MS = 5 * 60 * 1000;
const VERIFIED_GRACE_TTL_MS = 30 * 60 * 1000;
const MAX_ATTEMPTS = 5;

export class OtpConfigurationError extends Error {
  statusCode = 503;
}

function hashOtp(code: string, salt: string): string {
  return crypto.createHash('sha256').update(`${salt}:${code}`).digest('hex');
}

export function getOtpGatewayStatus(): OtpGatewayStatus {
  const emailConfigured = Boolean(
    (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) ||
      (process.env.RESEND_API_KEY && process.env.RESEND_FROM_EMAIL)
  );
  return { emailConfigured };
}

async function sendRealEmailOtp(
  email: string,
  code: string
): Promise<OtpIssueResponse['deliveryMode']> {
  // 1. Standard SMTP via Nodemailer (e.g., Gmail SMTP)
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    const port = Number(process.env.SMTP_PORT || '587');
    const secure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465;
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: email,
      subject: 'MedVault ID — Your 6-Digit Verification Code',
      text: `Your MedVault OTP is ${code}. It expires in 5 minutes. Never share this code with anyone.`,
      html: `
        <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
          <h2 style="color: #0f172a; margin: 0 0 8px;">MedVault ID Verification</h2>
          <p style="color: #475569; font-size: 14px; line-height: 1.5;">Use the following 6-digit code to verify your email address. It expires in 5 minutes.</p>
          <div style="margin: 20px 0; padding: 14px 20px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; font-family: monospace; font-size: 28px; font-weight: 700; letter-spacing: 6px; color: #0d9488; text-align: center;">
            ${code}
          </div>
          <p style="color: #64748b; font-size: 12px;">If you did not request this verification code, you can safely ignore this message.</p>
        </div>
      `,
    });
    return 'smtp_email';
  }

  // 2. Resend HTTPS API (optional fallback)
  if (process.env.RESEND_API_KEY && process.env.RESEND_FROM_EMAIL) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: process.env.RESEND_FROM_EMAIL,
        to: [email],
        subject: 'MedVault ID — Your 6-Digit Verification Code',
        text: `Your MedVault OTP is ${code}. It expires in 5 minutes.`,
      }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Resend email delivery failed (${res.status}): ${errText || 'Check API key.'}`);
    }
    return 'resend_email';
  }

  throw new OtpConfigurationError(
    'Real Email OTP delivery is not configured on the server. Set SMTP_HOST, SMTP_USER, and SMTP_PASS in Settings > Secrets.'
  );
}

export async function issueOtpChallenge(
  target: string,
  purpose: string
): Promise<OtpIssueResponse> {
  const cleanTarget = target.trim();
  const code = String(crypto.randomInt(100000, 999999));
  const salt = crypto.randomBytes(16).toString('hex');
  const codeHash = hashOtp(code, salt);
  const id = generateRecordId('OTP');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + OTP_TTL_MS).toISOString();

  db.prepare(
    `INSERT INTO otp_challenges (id, channel, target, purpose, code_hash, salt, attempts, verified, expires_at, created_at)
     VALUES (?, 'email', ?, ?, ?, ?, 0, 0, ?, ?)`
  ).run(id, cleanTarget, purpose, codeHash, salt, expiresAt, now.toISOString());

  try {
    const deliveryMode = await sendRealEmailOtp(cleanTarget, code);
    return {
      challengeId: id,
      channel: 'email',
      target: cleanTarget,
      expiresAt,
      deliveryMode,
    };
  } catch (err) {
    db.prepare(`DELETE FROM otp_challenges WHERE id = ?`).run(id);
    throw err;
  }
}

export function verifyOtpChallenge(
  challengeId: string,
  submittedCode: string
): { valid: boolean; error?: string; channel?: string; target?: string } {
  const row = db
    .prepare(`SELECT * FROM otp_challenges WHERE id = ?`)
    .get(challengeId) as
    | {
        id: string;
        channel: string;
        target: string;
        code_hash: string;
        salt: string;
        attempts: number;
        verified: number;
        expires_at: string;
      }
    | undefined;

  if (!row) {
    return { valid: false, error: 'Verification challenge not found. Request a new code.' };
  }

  if (row.verified === 1) {
    return { valid: true, channel: row.channel, target: row.target };
  }

  if (new Date(row.expires_at).getTime() < Date.now()) {
    return { valid: false, error: 'Verification code expired. Please request a new code.' };
  }

  if (row.attempts >= MAX_ATTEMPTS) {
    return { valid: false, error: 'Maximum verification attempts exceeded. Request a new code.' };
  }

  const cleanCode = submittedCode.trim();
  const candidateHash = hashOtp(cleanCode, row.salt);

  if (
    candidateHash.length !== row.code_hash.length ||
    !crypto.timingSafeEqual(Buffer.from(candidateHash), Buffer.from(row.code_hash))
  ) {
    db.prepare(`UPDATE otp_challenges SET attempts = attempts + 1 WHERE id = ?`).run(challengeId);
    const remaining = MAX_ATTEMPTS - (row.attempts + 1);
    return {
      valid: false,
      error: `Invalid verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
    };
  }

  const graceExpiresAt = new Date(Date.now() + VERIFIED_GRACE_TTL_MS).toISOString();
  db.prepare(`UPDATE otp_challenges SET verified = 1, expires_at = ? WHERE id = ?`).run(
    graceExpiresAt,
    challengeId
  );
  return { valid: true, channel: row.channel, target: row.target };
}

export function assertChallengeVerified(
  challengeId: string,
  expectedTarget: string
): boolean {
  const row = db
    .prepare(`SELECT channel, target, verified, expires_at FROM otp_challenges WHERE id = ?`)
    .get(challengeId) as
    | { channel: string; target: string; verified: number; expires_at: string }
    | undefined;

  if (!row) return false;
  if (row.verified !== 1) return false;
  if (row.channel !== 'email') return false;
  if (new Date(row.expires_at).getTime() < Date.now()) return false;

  return row.target.toLowerCase() === expectedTarget.trim().toLowerCase();
}
