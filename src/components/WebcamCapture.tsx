import { useEffect, useRef, useState } from 'react';
import { Camera, RefreshCw, Upload, CheckCircle2, AlertCircle } from 'lucide-react';
import { readFileAsDataUrl } from '../lib/imageUtils';

interface WebcamCaptureProps {
  value: string;
  onChange: (dataUrl: string) => void;
  title?: string;
  facingMode?: 'user' | 'environment';
  inputId?: string;
}

export function WebcamCapture({
  value,
  onChange,
  title = 'Live Human Photo Capture',
  facingMode = 'user',
  inputId = 'camera-fallback-upload',
}: WebcamCaptureProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera API is unavailable in this browser. Upload a clear live photo instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode, width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Camera permission denied. Upload a clear portrait photo directly.';
      setCameraError(`Unable to access webcam (${message}). You can upload a photo directly below.`);
      setCameraActive(false);
    }
  };

  const captureFrame = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    onChange(dataUrl);
    stopCamera();
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setCameraError(null);
      const dataUrl = await readFileAsDataUrl(file, 960);
      onChange(dataUrl);
      stopCamera();
    } catch (err) {
      setCameraError(err instanceof Error ? err.message : 'Could not read photo file.');
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <span className="text-sm font-semibold text-slate-900">{title}</span>
        {value && (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Photo Captured
          </span>
        )}
      </div>

      {cameraActive ? (
        <div className="space-y-3">
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-900">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full max-h-64 object-cover"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={captureFrame}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700 transition-colors whitespace-nowrap"
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              Capture Photo
            </button>
            <button
              type="button"
              onClick={stopCamera}
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              Cancel Camera
            </button>
          </div>
        </div>
      ) : value ? (
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <img
            src={value}
            alt="Captured verification selfie"
            className="h-24 w-24 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
            referrerPolicy="no-referrer"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={startCamera}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retake with Camera
            </button>
            <label
              htmlFor={inputId}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              Replace Photo
            </label>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={startCamera}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            Open Webcam
          </button>
          <label
            htmlFor={inputId}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            Upload Photo File
          </label>
        </div>
      )}

      <input
        id={inputId}
        type="file"
        accept="image/*"
        capture={facingMode}
        onChange={handleFileUpload}
        className="sr-only"
      />

      {cameraError && (
        <p className="mt-2.5 flex items-start gap-1.5 text-xs text-amber-800">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{cameraError}</span>
        </p>
      )}
    </div>
  );
}
