import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

const ToastContext = createContext(null);
let nextId = 1;
const DURATION = 4500;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts(current => current.filter(t => t.id !== id));
  }, []);

  const push = useCallback((type, message, options = {}) => {
    const id = nextId++;
    setToasts(current => [...current, {
      id, type, message,
      duration: options.duration ?? DURATION,
      actions: options.actions,   // [{ label, style, onClick }]
    }]);
    return id;
  }, []);

  // Promise-based confirm dialog using toasts
  const confirm = useCallback((message, options = {}) => {
    return new Promise(resolve => {
      const id = nextId++;
      const finish = (value) => {
        setToasts(current => current.filter(t => t.id !== id));
        resolve(value);
      };
      setToasts(current => [...current, {
        id,
        type: 'confirm',
        message,
        duration: 0,
        actions: [
          {
            label: options.confirmLabel || 'Confirm',
            style: options.danger ? 'danger' : 'primary',
            onClick: () => finish(true)
          },
          {
            label: options.cancelLabel || 'Cancel',
            style: 'secondary',
            onClick: () => finish(false)
          }
        ]
      }]);
    });
  }, []);

  const toast = {
    success: (msg, opts) => push('success', msg, opts),
    error: (msg, opts) => push('error', msg, opts),
    info: (msg, opts) => push('info', msg, opts),
    warning: (msg, opts) => push('warning', msg, opts),
    dismiss,
    confirm
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}

const STYLES = {
  success: 'bg-green-50 border-green-500 text-green-900',
  error: 'bg-red-50 border-red-500 text-red-900',
  warning: 'bg-amber-50 border-amber-500 text-amber-900',
  info: 'bg-blue-50 border-blue-500 text-blue-900',
  confirm: 'bg-white border-cdrd-navy text-cdrd-navy'
};

const ICONS = {
  success: '✓',
  error: '✕',
  warning: '!',
  info: 'i',
  confirm: '?'
};

function ToastViewport({ toasts, onDismiss }) {
  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="fixed top-4 right-4 z-[1000] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-3 pointer-events-none"
    >
      {toasts.map(toast => (
        <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
}

function ToastItem({ toast, onDismiss }) {
  const timerRef = useRef(null);

  useEffect(() => {
    if (!toast.duration) return;
    timerRef.current = setTimeout(() => onDismiss(toast.id), toast.duration);
    return () => clearTimeout(timerRef.current);
  }, [toast, onDismiss]);

  return (
    <div
      role={toast.type === 'error' ? 'alert' : 'status'}
      className={`pointer-events-auto flex items-start gap-3 rounded-lg border-l-4 p-4 shadow-lg backdrop-blur-sm animate-[toastIn_200ms_ease-out] ${STYLES[toast.type]}`}
    >
      <span
        aria-hidden="true"
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/70 text-sm font-bold"
      >
        {ICONS[toast.type]}
      </span>

      <div className="flex-1">
        <p className="break-words text-sm font-medium">{toast.message}</p>

        {toast.actions?.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {toast.actions.map((action, i) => (
              <button
                key={i}
                type="button"
                onClick={action.onClick}
                className={
                  action.style === 'primary'
                    ? 'rounded-md bg-cdrd-navy px-3 py-1.5 text-xs font-semibold text-white hover:brightness-110'
                    : action.style === 'danger'
                      ? 'rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:brightness-110'
                      : 'rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-cdrd-navy hover:bg-slate-50'
                }
              >
                {action.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Dismiss notification"
        className="-m-1 shrink-0 rounded p-1 text-current/60 hover:text-current"
      >
        ✕
      </button>
    </div>
  );
}