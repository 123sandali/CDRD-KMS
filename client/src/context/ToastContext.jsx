import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

const ToastContext = createContext(null);

let nextId = 1;

const ICONS = {
    success: (
        <svg viewBox="0 0 20 20" fill="currentColor" className="cdrd-toast__icon size-5" aria-hidden="true">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z" clipRule="evenodd" />
        </svg>
    ),
    error: (
        <svg viewBox="0 0 20 20" fill="currentColor" className="cdrd-toast__icon size-5" aria-hidden="true">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-5a.75.75 0 01.75.75v4.5a.75.75 0 01-1.5 0v-4.5A.75.75 0 0110 5zm0 10a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
        </svg>
    ),
    warning: (
        <svg viewBox="0 0 20 20" fill="currentColor" className="cdrd-toast__icon size-5" aria-hidden="true">
            <path fillRule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 5a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 5zm0 9a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
        </svg>
    ),
    info: (
        <svg viewBox="0 0 20 20" fill="currentColor" className="cdrd-toast__icon size-5" aria-hidden="true">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a.75.75 0 000 1.5h.253a.25.25 0 01.244.304l-.459 2.066A1.75 1.75 0 0010.747 15H11a.75.75 0 000-1.5h-.253a.25.25 0 01-.244-.304l.459-2.066A1.75 1.75 0 009.253 9H9z" clipRule="evenodd" />
        </svg>
    ),
};

const ICON_COLORS = {
    success: 'text-green-600',
    error: 'text-red-600',
    warning: 'text-amber-600',
    info: 'text-blue-600',
};

export function ToastProvider({ children }) {
    const [toasts, setToasts] = useState([]);
    const [confirm, setConfirm] = useState(null);
    const timers = useRef(new Map());

    const dismiss = useCallback(id => {
        setToasts(current => current.filter(toast => toast.id !== id));
        const timer = timers.current.get(id);
        if (timer) {
            clearTimeout(timer);
            timers.current.delete(id);
        }
    }, []);

    const showToast = useCallback((message, type = 'info', options = {}) => {
        if (!message) return null;
        const id = nextId++;
        const duration = options.duration ?? (type === 'error' ? 7000 : 4500);
        setToasts(current => [...current, { id, message, type }]);
        if (duration > 0) {
            timers.current.set(id, setTimeout(() => dismiss(id), duration));
        }
        return id;
    }, [dismiss]);

    const confirmAction = useCallback(options => {
        return new Promise(resolve => {
            setConfirm({
                message: typeof options === 'string' ? options : options.message,
                confirmLabel: options.confirmLabel ?? 'Confirm',
                cancelLabel: options.cancelLabel ?? 'Cancel',
                danger: options.danger ?? false,
                resolve
            });
        });
    }, []);

    useEffect(() => () => {
        timers.current.forEach(clearTimeout);
        timers.current.clear();
    }, []);

    function settleConfirm(value) {
        confirm?.resolve(value);
        setConfirm(null);
    }

    return (
        <ToastContext.Provider value={{ showToast, confirmAction }}>
            {children}

            {/* Top-centered alert stack */}
            <div
                aria-live="polite"
                aria-atomic="false"
                className="pointer-events-none fixed inset-x-0 top-0 z-[100] flex flex-col items-center gap-2 px-4 pt-4"
            >
                {toasts.map(toast => (
                    <div
                        key={toast.id}
                        role={toast.type === 'error' ? 'alert' : 'status'}
                        className={`cdrd-toast cdrd-toast--${toast.type} pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-lg border px-4 py-3 shadow-lg`}
                    >
                        <span className={ICON_COLORS[toast.type] || ICON_COLORS.info}>
                            {ICONS[toast.type] || ICONS.info}
                        </span>
                        <p className="cdrd-toast__message">{toast.message}</p>
                        <button
                            type="button"
                            onClick={() => dismiss(toast.id)}
                            aria-label="Dismiss notification"
                            className="cdrd-toast__close"
                        >
                            ×
                        </button>
                    </div>
                ))}
            </div>

            {/* Confirm dialog */}
            {confirm && (
                <div
                    className="fixed inset-0 z-[110] flex items-center justify-center bg-black/40 p-4"
                    role="presentation"
                    onMouseDown={event => {
                        if (event.target === event.currentTarget) settleConfirm(false);
                    }}
                >
                    <div
                        role="alertdialog"
                        aria-modal="true"
                        aria-labelledby="confirm-title"
                        className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"
                        onKeyDown={event => {
                            if (event.key === 'Escape') settleConfirm(false);
                        }}
                    >
                        <div className="flex items-start gap-3">
                            <span className={confirm.danger ? 'text-red-600' : 'text-blue-600'}>
                                {confirm.danger ? ICONS.warning : ICONS.info}
                            </span>
                            <div className="flex-1">
                                <h2 id="confirm-title" className="text-lg font-semibold text-cdrd-navy">
                                    Please confirm
                                </h2>
                                <p className="mt-2 text-sm text-cdrd-secondary-text">{confirm.message}</p>
                            </div>
                        </div>
                        <div className="mt-6 flex justify-end gap-3">
                            <button
                                type="button"
                                autoFocus
                                onClick={() => settleConfirm(false)}
                                className="cdrd-button cdrd-button--secondary"
                            >
                                {confirm.cancelLabel}
                            </button>
                            <button
                                type="button"
                                onClick={() => settleConfirm(true)}
                                className={`cdrd-button ${confirm.danger ? 'bg-red-600 text-white' : 'cdrd-button--accent'}`}
                            >
                                {confirm.confirmLabel}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </ToastContext.Provider>
    );
}

export function useToast() {
    const context = useContext(ToastContext);
    if (!context) throw new Error('useToast must be used within a ToastProvider');
    return context;
}