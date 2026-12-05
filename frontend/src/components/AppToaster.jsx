import { useEffect, useState } from 'react';
import toast, { ToastBar, resolveValue, useToaster } from 'react-hot-toast';
import { X } from 'lucide-react';

const MAX_VISIBLE_TOASTS = 3;

export function AppToaster() {
  const [canHover, setCanHover] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      setCanHover(window.matchMedia('(hover: hover) and (pointer: fine)').matches);
    }
  }, []);

  const { toasts, handlers } = useToaster({
    duration: 2800,
    success: { duration: 2500 },
    error: { duration: 4000 },
  });

  // Cap visible toasts so alerts never stack indefinitely on mobile screens
  useEffect(() => {
    const visible = toasts.filter((t) => t.visible);
    if (visible.length > MAX_VISIBLE_TOASTS) {
      visible.slice(MAX_VISIBLE_TOASTS).forEach((t) => toast.remove(t.id));
    }
  }, [toasts]);

  // Safety guard: ensure any stuck pause state on touch devices is cleared
  useEffect(() => {
    if (!canHover) {
      handlers.endPause();
    }
  }, [canHover, toasts.length, handlers]);

  return (
    <div
      style={{
        position: 'fixed',
        zIndex: 9999,
        top: 16,
        left: 16,
        right: 16,
        bottom: 16,
        pointerEvents: 'none',
      }}
      onMouseEnter={canHover ? handlers.startPause : undefined}
      onMouseLeave={canHover ? handlers.endPause : undefined}
    >
      {toasts.map((t) => {
        const offset = handlers.calculateOffset(t, {
          reverseOrder: false,
          gutter: 8,
          defaultPosition: 'top-right',
        });

        return (
          <div
            key={t.id}
            ref={(el) => {
              if (el) {
                const height = el.getBoundingClientRect().height;
                if (height && t.height !== height) {
                  handlers.updateHeight(t.id, height);
                }
              }
            }}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              display: 'flex',
              justifyContent: 'flex-end',
              transform: `translateY(${offset}px)`,
              transition: 'all 220ms cubic-bezier(.21,1.02,.73,1)',
              pointerEvents: 'none',
              zIndex: t.visible ? 9999 : 0,
            }}
          >
            <div style={{ pointerEvents: t.visible ? 'auto' : 'none', maxWidth: '100%' }}>
              {t.type === 'custom' ? (
                resolveValue(t.message, t)
              ) : (
                <ToastBar
                  toast={t}
                  position="top-right"
                  style={{
                    borderRadius: '0.875rem',
                    fontSize: '0.875rem',
                    maxWidth: 'min(92vw, 380px)',
                    boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.14)',
                  }}
                >
                  {({ icon, message }) => (
                    <div className="flex items-center gap-2 w-full">
                      {icon}
                      <div className="flex-1 min-w-0 break-words text-xs sm:text-sm font-medium text-slate-800">
                        {message}
                      </div>
                      {t.type !== 'loading' && (
                        <button
                          type="button"
                          onClick={() => toast.remove(t.id)}
                          aria-label="Tutup notifikasi"
                          className="p-1 -mr-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </ToastBar>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
