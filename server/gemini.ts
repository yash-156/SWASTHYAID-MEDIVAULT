import { GoogleGenAI, Type } from '@google/genai';
import type { OcrExtractionResult } from '../src/types/health';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function extractMedicalRecordFromImage(dataUrl: string): Promise<OcrExtractionResult> {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) {
    throw new Error('Invalid image format. Upload a PNG, JPEG, or WebP medical document image.');
  }

  const mimeType = match[1];
  const base64Data = match[2];

  const ai = getGeminiClient();

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType,
            data: base64Data,
          },
        },
        {
          text:
            'Analyze this medical document (prescription, lab report, discharge summary, or imaging report). ' +
            'Extract the primary condition or diagnosis, the document date in YYYY-MM-DD format (if visible, else empty string), ' +
            'the doctor or hospital name, the record category, any prescribed medications with dosage if listed, any lab tests mentioned, ' +
            'and concise clinical notes. Only extract text that is visibly present or clearly implied by the document.',
        },
      ],
    },
    config: {
      systemInstruction:
        'You are a clinical medical record digitization assistant. Extract structured medical fields accurately from uploaded paper prescriptions and lab reports without inventing facts.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          conditionName: {
            type: Type.STRING,
            description: 'Primary condition, symptom, or diagnosis written on the document.',
          },
          recordDate: {
            type: Type.STRING,
            description: 'Date on the document in YYYY-MM-DD format if visible, otherwise empty string.',
          },
          doctorOrHospital: {
            type: Type.STRING,
            description: 'Name of the prescribing doctor, clinic, or hospital.',
          },
          recordType: {
            type: Type.STRING,
            description:
              'One of: Past Prescription, Lab Report, Discharge Summary, Imaging Report',
          },
          medications: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'List of medications and dosages found on the document.',
          },
          labTests: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'List of laboratory tests or diagnostics found on the document.',
          },
          notes: {
            type: Type.STRING,
            description: 'Additional clinical instructions, test values, or observations.',
          },
        },
        required: [
          'conditionName',
          'recordDate',
          'doctorOrHospital',
          'recordType',
          'medications',
          'labTests',
          'notes',
        ],
      },
    },
  });

  const text = (response.text ?? '').trim();
  if (!text) {
    throw new Error('The AI document reader returned an empty response.');
  }

  const parsed = JSON.parse(text) as Partial<OcrExtractionResult>;
  const allowedTypes = [
    'Past Prescription',
    'Lab Report',
    'Discharge Summary',
    'Imaging Report',
  ] as const;

  const validType = allowedTypes.includes(parsed.recordType as (typeof allowedTypes)[number])
    ? (parsed.recordType as OcrExtractionResult['recordType'])
    : 'Past Prescription';

  return {
    conditionName: (parsed.conditionName || '').trim(),
    recordDate: (parsed.recordDate || '').trim(),
    doctorOrHospital: (parsed.doctorOrHospital || '').trim(),
    recordType: validType,
    medications: Array.isArray(parsed.medications) ? parsed.medications.filter(Boolean) : [],
    labTests: Array.isArray(parsed.labTests) ? parsed.labTests.filter(Boolean) : [],
    notes: (parsed.notes || '').trim(),
  };
}
