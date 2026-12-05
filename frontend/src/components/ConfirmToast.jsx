import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { AlertTriangle, X } from 'lucide-react';

let activeListener = null;

export function confirmToast({
  title = 'Konfirmasi Hapus',
  message = 'Apakah Anda yakin ingin menghapus data ini?',
  confirmText = 'Ya, Hapus',
  cancelText = 'Batal',
  onConfirm,
}) {
  if (activeListener) {
    activeListener({ title, message, confirmText, cancelText, onConfirm });
    return;
  }

  // Fallback if ConfirmDialogHost is not mounted
  toast.custom(
    (t) => (
      <div className="max-w-sm w-full bg-white shadow-xl rounded-2xl pointer-events-auto border border-slate-200 p-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-slate-900">{title}</p>
            <p className="text-xs text-slate-500 mt-1">{message}</p>
            <div className="flex items-center gap-2 mt-3">
              <button
                type="button"
                onClick={async () => {
                  toast.remove(t.id);
                  await onConfirm?.();
                }}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors"
              >
                {confirmText}
              </button>
              <button
                type="button"
                onClick={() => toast.remove(t.id)}
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
              >
                {cancelText}
              </button>
            </div>
          </div>
        </div>
      </div>
    ),
    { id: 'confirm-dialog', duration: Infinity, position: 'top-center' }
  );
}

export function ConfirmDialogHost() {
  const [dialog, setDialog] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    activeListener = (payload) => {
      setBusy(false);
      setDialog(payload);
    };
    return () => {
      activeListener = null;
    };
  }, []);

  if (!dialog) return null;

  const handleClose = () => {
    if (busy) return;
    setDialog(null);
  };

  const handleConfirm = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await dialog.onConfirm?.();
    } finally {
      setBusy(false);
      setDialog(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-200 p-5 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm font-bold text-slate-900">{dialog.title}</p>
              <button
                type="button"
                onClick={handleClose}
                disabled={busy}
                className="p-1 -mt-1 -mr-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">{dialog.message}</p>
            <div className="flex items-center justify-end gap-2 mt-4">
              <button
                type="button"
                onClick={handleClose}
                disabled={busy}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors disabled:opacity-60"
              >
                {dialog.cancelText}
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={busy}
                className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors disabled:opacity-60"
              >
                {busy ? 'Memproses...' : dialog.confirmText}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
