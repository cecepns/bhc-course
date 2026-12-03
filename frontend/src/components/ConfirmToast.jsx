import toast from 'react-hot-toast';
import { AlertTriangle } from 'lucide-react';

export function confirmToast({
  title = 'Konfirmasi Hapus',
  message = 'Apakah Anda yakin ingin menghapus data ini?',
  confirmText = 'Ya, Hapus',
  cancelText = 'Batal',
  onConfirm,
}) {
  toast.custom(
    (t) => (
      <div
        className={`${
          t.visible ? 'animate-enter' : 'animate-leave'
        } max-w-sm w-full bg-white shadow-xl rounded-2xl pointer-events-auto border border-slate-200 p-4`}
      >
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
                  toast.dismiss(t.id);
                  await onConfirm?.();
                }}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors"
              >
                {confirmText}
              </button>
              <button
                type="button"
                onClick={() => toast.dismiss(t.id)}
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
              >
                {cancelText}
              </button>
            </div>
          </div>
        </div>
      </div>
    ),
    { duration: 8000, position: 'top-center' }
  );
}
