import { useState } from 'react';
import { Download, Printer, X } from 'lucide-react';

interface PrintModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  onDownloadPdf?: () => Promise<void> | void;
  downloadLabel?: string;
  children: React.ReactNode;
}

export function PrintModal({
  open,
  title,
  onClose,
  onDownloadPdf,
  downloadLabel = 'Download PDF',
  children,
}: PrintModalProps) {
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  if (!open) return null;

  const handleDownload = async () => {
    if (!onDownloadPdf) return;
    setDownloading(true);
    setDownloadError(null);
    try {
      await onDownloadPdf();
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'Unable to generate PDF file.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-6 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <h3 className="text-base font-semibold text-slate-900 truncate">{title}</h3>
          <div className="flex items-center gap-2 shrink-0">
            {onDownloadPdf && (
              <button
                type="button"
                onClick={() => void handleDownload()}
                disabled={downloading}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                {downloading ? 'Generating PDF...' : downloadLabel}
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                onDownloadPdf
                  ? 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                  : 'bg-teal-600 text-white hover:bg-teal-700'
              }`}
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              Print
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={`Close ${title}`}
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
        {downloadError && (
          <div className="no-print border-b border-red-200 bg-red-50 px-5 py-2 text-xs font-medium text-red-700">
            {downloadError}
          </div>
        )}
        <div className="print-only-sheet overflow-y-auto p-5 sm:p-8">{children}</div>
      </div>
    </div>
  );
}
