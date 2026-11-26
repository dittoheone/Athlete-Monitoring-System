import { useEffect } from "react";
import { X, CheckCircle, AlertCircle, Info, AlertTriangle } from "lucide-react";

const toastStyles = {
  success: {
    container: "bg-green-50 dark:bg-green-900/30 border-green-200 text-green-800 dark:text-green-300",
    icon: CheckCircle,
    iconColor: "text-green-600 dark:text-green-400",
  },
  error: {
    container: "bg-red-50 dark:bg-red-900/30 border-red-200 text-red-800 dark:text-red-300",
    icon: AlertCircle,
    iconColor: "text-red-600 dark:text-red-400",
  },
  warning: {
    container: "bg-yellow-50 dark:bg-yellow-900/30 border-yellow-200 text-yellow-800 dark:text-yellow-300",
    icon: AlertTriangle,
    iconColor: "text-yellow-600 dark:text-yellow-400",
  },
  info: {
    container: "bg-blue-50 dark:bg-blue-900/30 border-blue-200 text-blue-800 dark:text-blue-300",
    icon: Info,
    iconColor: "text-blue-600 dark:text-blue-400",
  },
};

export function Toast({ message, type = "info", onClose, duration = 3000 }) {
  const style = toastStyles[type] || toastStyles.info;
  const Icon = style.icon;

  useEffect(() => {
    if (duration && onClose) {
      const timer = setTimeout(() => {
        onClose();
      }, duration);

      return () => clearTimeout(timer);
    }
  }, [duration, onClose]);

  return (
    <div
      className={`relative max-w-md w-full overflow-hidden border rounded-xl shadow-xl backdrop-blur-md bg-opacity-95 p-4 flex items-start space-x-3 transform transition-all duration-300 animate-in slide-in-from-right-8 fade-in zoom-in-95 ${style.container}`}
    >
      <Icon className={`w-5 h-5 flex-shrink-0 mt-0.5 animate-bounce ${style.iconColor}`} style={{ animationDuration: '2s' }} />
      <div className="flex-1">
        <p className="text-sm font-bold tracking-wide">{message}</p>
      </div>
      {onClose && (
        <button
          onClick={onClose}
          className="flex-shrink-0 transition hover:opacity-70 p-1"
        >
          <X className="w-4 h-4" />
        </button>
      )}
      
      {/* Timeout Progress Bar */}
      {duration && (
        <div 
          className="absolute bottom-0 left-0 h-1 bg-current opacity-20"
          style={{
            animation: `shrink ${duration}ms linear forwards`,
          }}
        />
      )}
      
      <style>{`
        @keyframes shrink {
          from { width: 100%; }
          to { width: 0%; }
        }
      `}</style>
    </div>
  );
}

// Toast container component for managing multiple toasts
export function ToastContainer({ toasts, removeToast }) {
  return (
    <div className="fixed z-50 space-y-2 top-4 right-4">
      {toasts.map((toast) => (
        <Toast
          key={toast.id}
          message={toast.message}
          type={toast.type}
          onClose={() => removeToast(toast.id)}
          duration={toast.duration}
        />
      ))}
    </div>
  );
}
