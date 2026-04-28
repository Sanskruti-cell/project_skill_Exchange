import { createContext, useContext, useState, useCallback } from 'react';
import { Check, X, AlertCircle, Info } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((message, type = 'success', duration = 3500) => {
    const id = Date.now() + Math.random();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), duration);
  }, []);

  const removeToast = (id) => setToasts(prev => prev.filter(t => t.id !== id));

  const toast = {
    success: (msg) => addToast(msg, 'success'),
    error: (msg) => addToast(msg, 'error'),
    info: (msg) => addToast(msg, 'info'),
    warning: (msg) => addToast(msg, 'warning'),
  };

  const configs = {
    success: { icon: <Check size={16} className="text-green-600" />, border: 'border-green-200 bg-green-50', text: 'text-green-800' },
    error:   { icon: <X size={16} className="text-red-500" />, border: 'border-red-200 bg-red-50', text: 'text-red-700' },
    info:    { icon: <Info size={16} className="text-blue-500" />, border: 'border-blue-200 bg-blue-50', text: 'text-blue-700' },
    warning: { icon: <AlertCircle size={16} className="text-amber-500" />, border: 'border-amber-200 bg-amber-50', text: 'text-amber-700' },
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="fixed bottom-6 right-6 z-[9999] flex flex-col gap-2 pointer-events-none">
        {toasts.map(t => {
          const cfg = configs[t.type] || configs.success;
          return (
            <div key={t.id}
              className={`pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-2xl border shadow-lg min-w-64 max-w-sm ${cfg.border}`}
              style={{ animation: 'slideUp 0.3s ease-out' }}>
              <div className="w-7 h-7 rounded-full bg-white flex items-center justify-center flex-shrink-0 shadow-sm">
                {cfg.icon}
              </div>
              <p className={`text-sm font-medium flex-1 ${cfg.text}`}>{t.message}</p>
              <button onClick={() => removeToast(t.id)} className="text-slate-400 hover:text-slate-600 flex-shrink-0">
                <X size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be inside ToastProvider');
  return ctx;
};
