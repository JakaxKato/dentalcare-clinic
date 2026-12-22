import Transition from '../components/common/Transition';
import { createContext, useContext, useState, useCallback, useMemo } from 'react';

const ToastContext = createContext(null);

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((arr) => arr.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (message, type = 'info', duration = 3500) => {
      const id = Date.now() + Math.random();
      setToasts((arr) => [...arr, { id, message, type }]);
      setTimeout(() => dismiss(id), duration);
    },
    [dismiss]
  );

  const toast = useMemo(
    () => ({
      success: (message) => push(message, 'success'),
      error: (message) => push(message, 'error', 5000),
      info: (message) => push(message, 'info'),
      warning: (message) => push(message, 'warning'),
    }),
    [push]
  );

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="fixed top-4 right-4 pointer-events-none z-[100] space-y-2 w-[calc(100%-2rem)] max-w-sm">
        {toasts.map((t) => (
          <Transition role={t.type === 'error' ? 'alert' : 'status'}
            key={t.id}
            className={`px-4 py-3 rounded-lg shadow-lg text-sm font-medium ${
              t.type === 'success'
                ? 'bg-emerald-800 text-white'
                : t.type === 'error'
                ? 'bg-rose-700 text-white'
                : t.type === 'warning'
                ? 'bg-amber-400 text-stone-950 dark:!text-black'
                : 'bg-stone-800 text-white'
            }`}
          >
            {t.message}
          </Transition>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
};
