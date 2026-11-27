import { QrCodeDisplay } from './QrCodeDisplay';
import { formatDisplayDate, formatDisplayDateTime, formatInr } from '../lib/imageUtils';
import type {
  HospitalTreatmentRecord,
  PatientProfile,
  PrescriptionRecord,
  UploadedMedicalRecord,
} from '../types/health';

export function PrintableHealthIdCard({ patient }: { patient: PatientProfile }) {
  const verifyUrl = `${window.location.origin}/?verify=${encodeURIComponent(patient.healthId)}`;

  return (
    <div className="rounded-2xl border border-slate-300 bg-white p-6 text-slate-900">
      <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            MedVault ID · Verified Digital Health Card
          </p>
          <h2 className="mt-1 text-2xl font-bold text-slate-900">{patient.fullName}</h2>
          <p className="mt-1 font-mono text-sm font-semibold text-teal-700 tabular-nums">
            {patient.healthId}
          </p>
        </div>
        <QrCodeDisplay value={verifyUrl} size={96} label={`QR for ${patient.healthId}`} />
      </div>

      <div className="mt-5 flex flex-col sm:flex-row gap-5">
        <img
          src={patient.selfieData}
          alt={patient.fullName}
          className="h-28 w-28 rounded-xl object-cover border border-slate-200 shrink-0"
          referrerPolicy="no-referrer"
        />
        <div className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm flex-1">
          <div>
            <span className="block text-xs text-slate-500">Age / Gender</span>
            <span className="font-semibold text-slate-900 tabular-nums">
              {patient.age} yrs · {patient.gender}
            </span>
          </div>
          <div>
            <span className="block text-xs text-slate-500">Blood Group</span>
            <span className="font-semibold text-red-700">{patient.bloodGroup}</span>
          </div>
          <div>
            <span className="block text-xs text-slate-500">Verified Phone</span>
            <span className="font-mono text-xs text-slate-900 tabular-nums">{patient.phone}</span>
          </div>
          <div>
            <span className="block text-xs text-slate-500">Aadhaar Status</span>
            <span className="font-mono text-xs text-slate-900">
              {patient.aadhaarLinked && patient.aadhaarMasked
                ? `Linked (${patient.aadhaarMasked})`
                : 'Not Linked'}
            </span>
          </div>
          <div className="col-span-2">
            <span className="block text-xs text-slate-500">Known Allergies</span>
            <span className="font-medium text-red-700">
              {patient.allergies.length > 0 ? patient.allergies.join(', ') : 'None reported'}
            </span>
          </div>
          <div className="col-span-2">
            <span className="block text-xs text-slate-500">Chronic Conditions</span>
            <span className="font-medium text-slate-800">
              {patient.chronicConditions.length > 0
                ? patient.chronicConditions.join(', ')
                : 'None reported'}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-5 border-t border-slate-200 pt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>Email OTP Verified · Human Photo Verified</span>
        <span className="font-mono tabular-nums">Issued {formatDisplayDate(patient.createdAt)}</span>
      </div>
    </div>
  );
}

export function PrintablePrescriptionSheet({
  rx,
  patientName,
  patientAge,
  patientGender,
  patientBloodGroup,
}: {
  rx: PrescriptionRecord;
  patientName?: string;
  patientAge?: number;
  patientGender?: string;
  patientBloodGroup?: string;
}) {
  return (
    <div className="space-y-6 text-slate-900">
      {/* Letterhead */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b-2 border-slate-900 pb-4">
        <div className="flex items-start gap-4">
          {rx.clinicLogoData && (
            <img
              src={rx.clinicLogoData}
              alt={`${rx.clinicName} logo`}
              className="h-16 w-16 rounded-lg object-contain border border-slate-200 p-1 shrink-0"
              referrerPolicy="no-referrer"
            />
          )}
          <div>
            <h2 className="text-xl font-bold text-slate-900">{rx.clinicName}</h2>
            <p className="text-sm font-semibold text-teal-700">
              {rx.doctorName} {rx.qualifications ? `· ${rx.qualifications}` : ''}
            </p>
            <p className="text-xs text-slate-600 mt-0.5">
              Doctor ID: <span className="font-mono">{rx.doctorId}</span> · Reg No:{' '}
              <span className="font-mono">{rx.doctorRegNo}</span>
            </p>
            {rx.clinicAddress && <p className="text-xs text-slate-500 mt-0.5">{rx.clinicAddress}</p>}
            {rx.clinicTimings && <p className="text-xs text-slate-500">Hours: {rx.clinicTimings}</p>}
          </div>
        </div>
        <div className="text-left sm:text-right text-xs text-slate-600 shrink-0">
          <p className="font-mono font-semibold text-slate-900">Rx ID: {rx.id}</p>
          <p className="tabular-nums mt-0.5">{formatDisplayDateTime(rx.createdAt)}</p>
        </div>
      </div>

      {/* Patient Meta */}
      <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div>
          <span className="text-slate-500">Patient Health ID: </span>
          <strong className="font-mono text-slate-900">{rx.patientHealthId}</strong>
          {patientName && <span className="ml-2 font-semibold text-slate-900">{patientName}</span>}
        </div>
        {(patientAge !== undefined || patientBloodGroup) && (
          <div className="text-slate-700 tabular-nums">
            {patientAge !== undefined ? `${patientAge} yrs` : ''}
            {patientGender ? ` · ${patientGender}` : ''}
            {patientBloodGroup ? ` · Blood Group ${patientBloodGroup}` : ''}
          </div>
        )}
      </div>

      {/* Symptoms & Diagnosis */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Diagnosis
          </h4>
          <p className="mt-1 font-semibold text-slate-900">{rx.diagnosis}</p>
        </div>
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Reported Symptoms
          </h4>
          <p className="mt-1 text-slate-800">
            {rx.symptoms.length > 0 ? rx.symptoms.join(', ') : 'Evaluated in clinic'}
          </p>
        </div>
      </div>

      {/* Medicines Table */}
      <div>
        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
          Prescribed Medications (Rx)
        </h4>
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-3.5 py-2.5 font-semibold">#</th>
                <th className="px-3.5 py-2.5 font-semibold">Medicine</th>
                <th className="px-3.5 py-2.5 font-semibold">Dosage</th>
                <th className="px-3.5 py-2.5 font-semibold">Timing</th>
                <th className="px-3.5 py-2.5 font-semibold">Duration</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rx.medicines.map((med, idx) => (
                <tr key={`${med.name}-${idx}`}>
                  <td className="px-3.5 py-2.5 font-mono text-xs text-slate-500 tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="px-3.5 py-2.5 font-medium text-slate-900">
                    {med.name}
                    {med.instructions && (
                      <span className="block text-xs font-normal text-slate-500">
                        {med.instructions}
                      </span>
                    )}
                  </td>
                  <td className="px-3.5 py-2.5 font-mono text-xs text-slate-800 tabular-nums">
                    {med.dosage}
                  </td>
                  <td className="px-3.5 py-2.5 text-xs text-slate-700">{med.timing}</td>
                  <td className="px-3.5 py-2.5 text-xs text-slate-700 tabular-nums">
                    {med.duration}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Labs & Clinical Notes */}
      {(rx.labTests.length > 0 || rx.clinicalNotes || rx.followUpDate) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm border-t border-slate-200 pt-4">
          {rx.labTests.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Suggested Lab Tests
              </h4>
              <ul className="mt-1 list-disc list-inside text-slate-800 space-y-0.5">
                {rx.labTests.map((lab) => (
                  <li key={lab}>{lab}</li>
                ))}
              </ul>
            </div>
          )}
          <div className="space-y-2">
            {rx.clinicalNotes && (
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Clinical Advice &amp; Notes
                </h4>
                <p className="mt-1 text-slate-800 whitespace-pre-line">{rx.clinicalNotes}</p>
              </div>
            )}
            {rx.followUpDate && (
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Next Follow-Up
                </h4>
                <p className="mt-0.5 font-semibold text-teal-700 tabular-nums">
                  {formatDisplayDate(rx.followUpDate)}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Signature Footer */}
      <div className="flex items-end justify-between border-t border-slate-200 pt-5">
        <div className="flex items-center gap-3">
          <QrCodeDisplay value={`${rx.id}|${rx.doctorId}|${rx.patientHealthId}`} size={64} />
          <p className="text-xs text-slate-500">
            Digitally signed &amp; synced via MedVault ID
            <br />
            <span className="font-mono">{rx.doctorId}</span>
          </p>
        </div>
        <div className="text-right">
          {rx.signatureData && (
            <img
              src={rx.signatureData}
              alt="Doctor signature"
              className="h-12 ml-auto mb-1 object-contain"
              referrerPolicy="no-referrer"
            />
          )}
          <p className="text-sm font-semibold text-slate-900">{rx.doctorName}</p>
          <p className="text-xs text-slate-500">Reg: {rx.doctorRegNo}</p>
        </div>
      </div>
    </div>
  );
}

export function PrintableHospitalBillSheet({
  tx,
  patientName,
}: {
  tx: HospitalTreatmentRecord;
  patientName?: string;
}) {
  return (
    <div className="space-y-6 text-slate-900">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b-2 border-slate-900 pb-4">
        <div className="flex items-start gap-4">
          {tx.hospitalLogoData && (
            <img
              src={tx.hospitalLogoData}
              alt={`${tx.hospitalName} logo`}
              className="h-16 w-16 rounded-lg object-contain border border-slate-200 p-1 shrink-0"
              referrerPolicy="no-referrer"
            />
          )}
          <div>
            <h2 className="text-xl font-bold text-slate-900">{tx.hospitalName}</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Hospital ID: <span className="font-mono">{tx.hospitalId}</span> · License:{' '}
              <span className="font-mono">{tx.hospitalLicenseNo}</span>
            </p>
            <p className="text-xs font-medium text-teal-700 mt-1">
              Treatment Summary &amp; Transparent Itemized Invoice
            </p>
          </div>
        </div>
        <div className="text-left sm:text-right text-xs text-slate-600 shrink-0">
          <p className="font-mono font-semibold text-slate-900">Bill ID: {tx.id}</p>
          <p className="mt-0.5 tabular-nums">Issued: {formatDisplayDate(tx.createdAt)}</p>
          <p
            className={`mt-1 font-semibold ${
              tx.paymentStatus === 'Paid' ? 'text-teal-700' : 'text-amber-700'
            }`}
          >
            Payment Status: {tx.paymentStatus}
          </p>
        </div>
      </div>

      {/* Patient & Treatment Metadata */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs">
        <div>
          <span className="text-slate-500">Patient Health ID:</span>{' '}
          <strong className="font-mono text-slate-900">{tx.patientHealthId}</strong>
          {patientName && <span className="ml-2 font-semibold text-slate-900">{patientName}</span>}
        </div>
        <div>
          <span className="text-slate-500">Treatment Type:</span>{' '}
          <strong className="text-slate-900">{tx.treatmentType}</strong>
        </div>
        <div>
          <span className="text-slate-500">Attending Physician:</span>{' '}
          <strong className="text-slate-900">{tx.attendingDoctorName}</strong>{' '}
          <span className="font-mono text-slate-500">({tx.attendingDoctorId})</span>
        </div>
        <div className="tabular-nums">
          <span className="text-slate-500">Stay / Visit Dates:</span>{' '}
          <strong className="text-slate-900">
            {formatDisplayDate(tx.admissionDate)}
            {tx.dischargeDate ? ` to ${formatDisplayDate(tx.dischargeDate)}` : ''}
          </strong>
        </div>
      </div>

      {tx.clinicalSummary && (
        <div className="text-sm">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Clinical Summary
          </h4>
          <p className="mt-1 text-slate-800 whitespace-pre-line">{tx.clinicalSummary}</p>
        </div>
      )}

      {/* Itemized Bill Table */}
      <div>
        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
          Transparent Itemized Breakdown
        </h4>
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Category &amp; Service</th>
                <th className="px-3 py-2.5 font-semibold text-right">Qty</th>
                <th className="px-3 py-2.5 font-semibold text-right">Rate</th>
                <th className="px-3 py-2.5 font-semibold text-right">GST</th>
                <th className="px-3 py-2.5 font-semibold text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tx.billItems.map((item) => (
                <tr key={item.id}>
                  <td className="px-3 py-2.5">
                    <span className="text-xs text-slate-500 block">{item.category}</span>
                    <span className="font-medium text-slate-900">{item.serviceName}</span>
                    {item.plainDescription && (
                      <span className="block text-xs text-slate-600 mt-0.5">
                        {item.plainDescription}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-xs tabular-nums">
                    {item.quantity}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-xs tabular-nums">
                    {formatInr(item.unitPrice)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-xs tabular-nums text-slate-600">
                    {item.gstPercent}% ({formatInr(item.lineGst)})
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-xs font-semibold tabular-nums text-slate-900">
                    {formatInr(item.lineTotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 ml-auto max-w-xs space-y-1.5 text-sm">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span className="font-mono tabular-nums">{formatInr(tx.subtotal)}</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>Total GST</span>
            <span className="font-mono tabular-nums">{formatInr(tx.totalGst)}</span>
          </div>
          <div className="flex justify-between border-t border-slate-300 pt-2 text-base font-bold text-slate-900">
            <span>Grand Total</span>
            <span className="font-mono tabular-nums">{formatInr(tx.grandTotal)}</span>
          </div>
        </div>
      </div>

      {tx.dischargeMedicines.length > 0 && (
        <div className="border-t border-slate-200 pt-4">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
            Discharge Medications
          </h4>
          <ul className="space-y-1 text-sm text-slate-800">
            {tx.dischargeMedicines.map((m, i) => (
              <li key={`${m.name}-${i}`}>
                <strong>{m.name}</strong> — {m.dosage} · {m.timing} · {m.duration}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function PrintableUploadedRecordSheet({ rec }: { rec: UploadedMedicalRecord }) {
  return (
    <div className="space-y-5 text-slate-900">
      <div className="border-b border-slate-200 pb-4 flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            {rec.recordType} {rec.ocrExtracted ? '· AI Digitized' : ''}
          </p>
          <h2 className="mt-1 text-xl font-bold text-slate-900">{rec.conditionName}</h2>
          <p className="mt-1 text-sm text-slate-600">
            {rec.doctorOrHospital} · {formatDisplayDate(rec.recordDate)}
          </p>
        </div>
        <span className="font-mono text-xs text-slate-500">{rec.id}</span>
      </div>

      {rec.medications.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Medications Extracted
          </h4>
          <ul className="mt-1 list-disc list-inside text-sm text-slate-800 space-y-0.5">
            {rec.medications.map((m, idx) => (
              <li key={idx}>{m}</li>
            ))}
          </ul>
        </div>
      )}

      {rec.labTests.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Lab Tests Mentioned
          </h4>
          <ul className="mt-1 list-disc list-inside text-sm text-slate-800 space-y-0.5">
            {rec.labTests.map((t, idx) => (
              <li key={idx}>{t}</li>
            ))}
          </ul>
        </div>
      )}

      {rec.notes && (
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Clinical Notes
          </h4>
          <p className="mt-1 text-sm text-slate-800 whitespace-pre-line">{rec.notes}</p>
        </div>
      )}

      <div>
        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
          Original Uploaded Document
        </h4>
        <img
          src={rec.imageData}
          alt={rec.conditionName}
          className="max-h-[460px] w-full rounded-xl border border-slate-200 object-contain bg-slate-50"
          referrerPolicy="no-referrer"
        />
      </div>
    </div>
  );
}
