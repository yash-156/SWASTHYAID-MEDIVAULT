import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import type {
  HospitalTreatmentRecord,
  PatientProfile,
  PrescriptionRecord,
  UploadedMedicalRecord,
} from '../types/health';
import { formatDisplayDate, formatDisplayDateTime } from './imageUtils';

function formatPdfInr(amount: number): string {
  return `INR ${amount.toFixed(2)}`;
}

function getImageFormat(dataUrl: string): 'PNG' | 'JPEG' | 'WEBP' {
  if (dataUrl.startsWith('data:image/png')) return 'PNG';
  if (dataUrl.startsWith('data:image/webp')) return 'WEBP';
  return 'JPEG';
}

export async function downloadHealthIdPdf(patient: PatientProfile): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const verifyUrl = `${window.location.origin}/?verify=${encodeURIComponent(patient.healthId)}`;
  const qrUrl = await QRCode.toDataURL(verifyUrl, { width: 220, margin: 1 });

  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(14, 16, 182, 110, 4, 4, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(13, 148, 136);
  doc.text('MEDVAULT ID  |  VERIFIED DIGITAL HEALTH CARD', 20, 26);

  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text(patient.fullName, 20, 35);

  doc.setFont('courier', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(13, 148, 136);
  doc.text(patient.healthId, 20, 42);

  doc.addImage(qrUrl, 'PNG', 162, 22, 28, 28);

  if (patient.selfieData.startsWith('data:image/')) {
    try {
      doc.addImage(patient.selfieData, getImageFormat(patient.selfieData), 20, 50, 28, 28);
    } catch {
      // Skip image if unsupported encoding
    }
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text('Age / Gender:', 54, 55);
  doc.text('Blood Group:', 118, 55);
  doc.text('Verified Phone:', 54, 66);
  doc.text('Aadhaar Status:', 118, 66);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(`${patient.age} yrs · ${patient.gender}`, 54, 60);
  doc.setTextColor(185, 28, 28);
  doc.text(patient.bloodGroup, 118, 60);

  doc.setTextColor(15, 23, 42);
  doc.text(patient.phone, 54, 71);
  doc.text(
    patient.aadhaarLinked && patient.aadhaarMasked
      ? `Linked (${patient.aadhaarMasked})`
      : 'Not Linked',
    118,
    71
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text('Known Allergies:', 20, 88);
  doc.setTextColor(185, 28, 28);
  doc.text(
    patient.allergies.length > 0 ? patient.allergies.join(', ') : 'None reported',
    52,
    88,
    { maxWidth: 138 }
  );

  doc.setTextColor(71, 85, 105);
  doc.text('Chronic Conditions:', 20, 97);
  doc.setTextColor(15, 23, 42);
  doc.text(
    patient.chronicConditions.length > 0 ? patient.chronicConditions.join(', ') : 'None reported',
    56,
    97,
    { maxWidth: 134 }
  );

  doc.setDrawColor(226, 232, 240);
  doc.line(20, 112, 190, 112);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Email OTP Verified · Human Photo Verified', 20, 119);
  doc.text(`Issued ${formatDisplayDate(patient.createdAt)}`, 152, 119);

  doc.save(`Health-ID-${patient.healthId}.pdf`);
}

export async function downloadPrescriptionPdf(
  rx: PrescriptionRecord,
  patientMeta?: { name?: string; age?: number; gender?: string; bloodGroup?: string }
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const qrUrl = await QRCode.toDataURL(`${rx.id}|${rx.doctorId}|${rx.patientHealthId}`, {
    width: 180,
    margin: 1,
  });

  let y = 18;
  let headerLeftX = 16;

  if (rx.clinicLogoData && rx.clinicLogoData.startsWith('data:image/')) {
    try {
      doc.addImage(rx.clinicLogoData, getImageFormat(rx.clinicLogoData), 16, y - 2, 18, 18);
      headerLeftX = 38;
    } catch {
      // Ignore invalid logo
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text(rx.clinicName, headerLeftX, y + 4);

  doc.setFontSize(10.5);
  doc.setTextColor(13, 148, 136);
  doc.text(
    `${rx.doctorName}${rx.qualifications ? ` · ${rx.qualifications}` : ''}`,
    headerLeftX,
    y + 10
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Doctor ID: ${rx.doctorId}  ·  Reg No: ${rx.doctorRegNo}`, headerLeftX, y + 15);
  if (rx.clinicAddress) {
    doc.text(rx.clinicAddress, headerLeftX, y + 20);
  }
  if (rx.clinicTimings) {
    doc.text(`Hours: ${rx.clinicTimings}`, headerLeftX, y + 24.5);
  }

  doc.setFont('courier', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(`Rx ID: ${rx.id}`, 194, y + 4, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(formatDisplayDateTime(rx.createdAt), 194, y + 9.5, { align: 'right' });

  y += 30;
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.6);
  doc.line(16, y, 194, y);
  y += 6;

  // Patient Banner
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(16, y, 178, 12, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  const patientLabel = `Patient: ${patientMeta?.name || rx.patientHealthId} (${rx.patientHealthId})`;
  doc.text(patientLabel, 20, y + 7.5);
  if (patientMeta?.age !== undefined || patientMeta?.bloodGroup) {
    const rightMeta = [
      patientMeta?.age !== undefined ? `${patientMeta.age} yrs` : '',
      patientMeta?.gender || '',
      patientMeta?.bloodGroup ? `Blood ${patientMeta.bloodGroup}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
    doc.setFont('helvetica', 'normal');
    doc.text(rightMeta, 190, y + 7.5, { align: 'right' });
  }
  y += 18;

  // Diagnosis & Symptoms
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('DIAGNOSIS', 16, y);
  doc.text('REPORTED SYMPTOMS', 108, y);
  y += 5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  const diagLines = doc.splitTextToSize(rx.diagnosis, 86);
  doc.text(diagLines, 16, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const symText = rx.symptoms.length > 0 ? rx.symptoms.join(', ') : 'Evaluated in clinic';
  const symLines = doc.splitTextToSize(symText, 86);
  doc.text(symLines, 108, y);

  y += Math.max(diagLines.length, symLines.length) * 5 + 6;

  // Medications Table Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('PRESCRIBED MEDICATIONS (RX)', 16, y);
  y += 3;

  doc.setFillColor(248, 250, 252);
  doc.rect(16, y, 178, 8, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.line(16, y, 194, y);
  doc.line(16, y + 8, 194, y + 8);

  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('#', 19, y + 5.5);
  doc.text('Medicine', 28, y + 5.5);
  doc.text('Dosage', 108, y + 5.5);
  doc.text('Timing', 136, y + 5.5);
  doc.text('Duration', 168, y + 5.5);
  y += 12;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  for (let i = 0; i < rx.medicines.length; i++) {
    const med = rx.medicines[i];
    if (y > 250) {
      doc.addPage();
      y = 20;
    }
    doc.setTextColor(100, 116, 139);
    doc.text(String(i + 1), 19, y);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    const nameLines = doc.splitTextToSize(med.name, 74);
    doc.text(nameLines, 28, y);

    doc.setFont('courier', 'normal');
    doc.text(med.dosage, 108, y);
    doc.setFont('helvetica', 'normal');
    doc.text(med.timing, 136, y);
    doc.text(med.duration, 168, y);

    let step = nameLines.length * 4.8;
    if (med.instructions) {
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(med.instructions, 28, y + step);
      doc.setFontSize(9.5);
      step += 4.5;
    }
    y += Math.max(step, 6) + 2;
    doc.setDrawColor(241, 245, 249);
    doc.line(16, y - 1, 194, y - 1);
  }

  y += 6;
  if (rx.labTests.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text('SUGGESTED LAB TESTS', 16, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    const labLines = doc.splitTextToSize(rx.labTests.join(' · '), 178);
    doc.text(labLines, 16, y);
    y += labLines.length * 4.8 + 5;
  }

  if (rx.clinicalNotes) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text('CLINICAL ADVICE & NOTES', 16, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    const noteLines = doc.splitTextToSize(rx.clinicalNotes, 178);
    doc.text(noteLines, 16, y);
    y += noteLines.length * 4.8 + 5;
  }

  if (rx.followUpDate) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(13, 148, 136);
    doc.text(`Next Follow-Up: ${formatDisplayDate(rx.followUpDate)}`, 16, y);
    y += 8;
  }

  // Footer with QR & Signature
  const footerY = Math.max(y + 8, 248);
  doc.setDrawColor(226, 232, 240);
  doc.line(16, footerY - 4, 194, footerY - 4);
  doc.addImage(qrUrl, 'PNG', 16, footerY, 20, 20);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('Digitally signed & synced via MedVault ID', 40, footerY + 7);
  doc.text(rx.doctorId, 40, footerY + 12);

  if (rx.signatureData && rx.signatureData.startsWith('data:image/')) {
    try {
      doc.addImage(rx.signatureData, getImageFormat(rx.signatureData), 148, footerY - 1, 42, 12);
    } catch {
      // Ignore signature encoding failure
    }
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(rx.doctorName, 194, footerY + 15, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Reg: ${rx.doctorRegNo}`, 194, footerY + 20, { align: 'right' });

  doc.save(`Prescription-${rx.id}.pdf`);
}

export async function downloadHospitalBillPdf(
  tx: HospitalTreatmentRecord,
  patientName?: string
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let y = 18;
  let leftX = 16;

  if (tx.hospitalLogoData && tx.hospitalLogoData.startsWith('data:image/')) {
    try {
      doc.addImage(tx.hospitalLogoData, getImageFormat(tx.hospitalLogoData), 16, y - 2, 16, 16);
      leftX = 36;
    } catch {
      // Ignore logo
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text(tx.hospitalName, leftX, y + 4);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Hospital ID: ${tx.hospitalId}  ·  License: ${tx.hospitalLicenseNo}`, leftX, y + 10);
  doc.setTextColor(13, 148, 136);
  doc.text('Treatment Summary & Transparent Itemized Invoice', leftX, y + 15);

  doc.setFont('courier', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(`Bill ID: ${tx.id}`, 194, y + 4, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`Issued: ${formatDisplayDate(tx.createdAt)}`, 194, y + 9.5, { align: 'right' });
  doc.setTextColor(tx.paymentStatus === 'Paid' ? 13 : 180, tx.paymentStatus === 'Paid' ? 148 : 83, tx.paymentStatus === 'Paid' ? 136 : 9);
  doc.text(`Status: ${tx.paymentStatus}`, 194, y + 14.5, { align: 'right' });

  y += 22;
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.6);
  doc.line(16, y, 194, y);
  y += 6;

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(16, y, 178, 18, 2, 2, 'FD');

  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `Patient: ${patientName || tx.patientHealthId} (${tx.patientHealthId})`,
    20,
    y + 6.5
  );
  doc.text(`Treatment: ${tx.treatmentType}`, 115, y + 6.5);
  doc.text(`Attending: ${tx.attendingDoctorName} (${tx.attendingDoctorId})`, 20, y + 13);
  doc.text(
    `Dates: ${formatDisplayDate(tx.admissionDate)}${
      tx.dischargeDate ? ` to ${formatDisplayDate(tx.dischargeDate)}` : ''
    }`,
    115,
    y + 13
  );
  y += 25;

  if (tx.clinicalSummary) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text('CLINICAL SUMMARY', 16, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    const lines = doc.splitTextToSize(tx.clinicalSummary, 178);
    doc.text(lines, 16, y);
    y += lines.length * 4.8 + 6;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('TRANSPARENT ITEMIZED BREAKDOWN', 16, y);
  y += 3;

  doc.setFillColor(248, 250, 252);
  doc.rect(16, y, 178, 8, 'F');
  doc.line(16, y, 194, y);
  doc.line(16, y + 8, 194, y + 8);
  doc.setTextColor(71, 85, 105);
  doc.text('Category & Service', 19, y + 5.5);
  doc.text('Qty', 112, y + 5.5, { align: 'right' });
  doc.text('Rate', 138, y + 5.5, { align: 'right' });
  doc.text('GST', 164, y + 5.5, { align: 'right' });
  doc.text('Total', 191, y + 5.5, { align: 'right' });
  y += 12;

  for (const item of tx.billItems) {
    if (y > 250) {
      doc.addPage();
      y = 20;
    }
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(item.category, 19, y);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(item.serviceName, 19, y + 4.5);

    doc.setFont('courier', 'normal');
    doc.setFontSize(8.5);
    doc.text(String(item.quantity), 112, y + 4.5, { align: 'right' });
    doc.text(formatPdfInr(item.unitPrice), 138, y + 4.5, { align: 'right' });
    doc.text(`${item.gstPercent}%`, 164, y + 4.5, { align: 'right' });
    doc.setFont('courier', 'bold');
    doc.text(formatPdfInr(item.lineTotal), 191, y + 4.5, { align: 'right' });

    let step = 8.5;
    if (item.plainDescription) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      const descLines = doc.splitTextToSize(item.plainDescription, 82);
      doc.text(descLines, 19, y + 8.5);
      step += descLines.length * 4;
    }
    y += step + 2;
    doc.setDrawColor(241, 245, 249);
    doc.line(16, y - 1, 194, y - 1);
  }

  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Subtotal:', 136, y);
  doc.setFont('courier', 'normal');
  doc.text(formatPdfInr(tx.subtotal), 191, y, { align: 'right' });
  y += 5.5;

  doc.setFont('helvetica', 'normal');
  doc.text('Total GST:', 136, y);
  doc.setFont('courier', 'normal');
  doc.text(formatPdfInr(tx.totalGst), 191, y, { align: 'right' });
  y += 3;

  doc.setDrawColor(148, 163, 184);
  doc.line(136, y, 194, y);
  y += 6;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Grand Total:', 136, y);
  doc.setFont('courier', 'bold');
  doc.text(formatPdfInr(tx.grandTotal), 191, y, { align: 'right' });

  doc.save(`Hospital-Bill-${tx.id}.pdf`);
}

export async function downloadUploadedRecordPdf(rec: UploadedMedicalRecord): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let y = 18;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(13, 148, 136);
  doc.text(`${rec.recordType.toUpperCase()}  |  ${rec.id}`, 16, y);
  y += 7;

  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text(rec.conditionName, 16, y);
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(`${rec.doctorOrHospital} · ${formatDisplayDate(rec.recordDate)}`, 16, y);
  y += 10;

  if (rec.medications.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.text('Medications:', 16, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    const lines = doc.splitTextToSize(rec.medications.join(', '), 178);
    doc.text(lines, 16, y);
    y += lines.length * 5 + 4;
  }

  if (rec.notes) {
    doc.setFont('helvetica', 'bold');
    doc.text('Notes:', 16, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    const lines = doc.splitTextToSize(rec.notes, 178);
    doc.text(lines, 16, y);
    y += lines.length * 5 + 6;
  }

  if (rec.imageData.startsWith('data:image/')) {
    try {
      doc.addImage(rec.imageData, getImageFormat(rec.imageData), 16, y, 178, 120);
    } catch {
      // Skip unsupported format
    }
  }

  doc.save(`Medical-Record-${rec.id}.pdf`);
}
