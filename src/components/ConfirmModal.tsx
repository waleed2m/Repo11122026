import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, X } from 'lucide-react';
import type { PendingConfirmation } from '../types.ts';

interface ConfirmModalProps {
  confirmation: PendingConfirmation | null;
  onCancel: () => void;
}

export function ConfirmModal({ confirmation, onCancel }: ConfirmModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    setIsSubmitting(false);
  }, [confirmation]);

  useEffect(() => {
    if (!confirmation) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmation, isSubmitting, onCancel]);

  if (!confirmation) return null;

  const handleConfirm = async () => {
    setIsSubmitting(true);
    setError(null);
    try {
      await confirmation.onConfirm();
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Failed to complete Google Sheets action.';
      setError(msg);
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-lg w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            {confirmation.destructive ? (
              <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            )}
            <div>
              <h2
                id="confirm-modal-title"
                className="font-display text-base font-semibold text-slate-900"
              >
                {confirmation.title}
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">
                {confirmation.description}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            aria-label="Close confirmation dialog"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md transition-colors disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-5 overflow-y-auto space-y-5">
          {confirmation.details.length > 0 && (
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm border-b border-slate-200 pb-4">
              {confirmation.details.map((item) => (
                <div key={item.label}>
                  <dt className="text-xs text-slate-500">{item.label}</dt>
                  <dd className="font-medium text-slate-900 truncate mt-0.5">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
          )}

          {confirmation.previewRows && confirmation.previewRows.rows.length > 0 && (
            <div>
              <p className="text-xs font-medium text-slate-600 mb-2">
                Exact row data ({confirmation.previewRows.rows.length}{' '}
                {confirmation.previewRows.rows.length === 1 ? 'row' : 'rows'})
              </p>
              <div className="overflow-x-auto border border-slate-200 rounded-md">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      {confirmation.previewRows.headers.map((header) => (
                        <th
                          key={header}
                          className="py-2 px-3 font-medium whitespace-nowrap"
                        >
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-slate-800">
                    {confirmation.previewRows.rows.map((row, idx) => (
                      <tr key={idx}>
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className="py-2 px-3 whitespace-nowrap max-w-[200px] truncate tabular-nums"
                            title={cell}
                          >
                            {cell || <span className="text-slate-300">—</span>}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-md px-3.5 py-2.5"
            >
              {error}
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isSubmitting}
            className={`px-4 py-2 text-sm font-medium text-white rounded-md transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-2 disabled:opacity-60 ${
              confirmation.destructive
                ? 'bg-red-700 hover:bg-red-800'
                : 'bg-emerald-800 hover:bg-emerald-900'
            }`}
          >
            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{isSubmitting ? 'Updating Sheet...' : confirmation.confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
