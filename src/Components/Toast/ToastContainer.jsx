import { useEffect, useRef, useState } from "react";
import {
  CheckCircle,
  XCircle,
  AlertTriangle,
  Info,
  Mail,
  MailCheck,
  AlertCircle,
  UserX,
  LogOut,
  Trash2,
  X,
} from "lucide-react";
import "./Toast.css";

// Icon map using Lucide icons — no SVG files needed
const ICON_MAP = {
  mailsent:     <Mail size={22} />,
  success:      <CheckCircle size={22} />,
  error:        <XCircle size={22} />,
  warning:      <AlertTriangle size={22} />,
  invalid:      <AlertCircle size={22} />,
  alreadyexists:<UserX size={22} />,
  notfound:     <Info size={22} />,
  logout:       <LogOut size={22} />,
  delete:       <Trash2 size={22} />,
};

// Fallback icons based on toast type
const iconFor = (type) => {
  if (type === "success") return <CheckCircle size={22} />;
  if (type === "error")   return <XCircle size={22} />;
  if (type === "warning") return <AlertTriangle size={22} />;
  return <Info size={22} />;
};

const ToastContainer = () => {
  const [toasts, setToasts] = useState([]);
  const timers = useRef({});

  useEffect(() => {
    const handleToastEvent = (event) => {
      const toast = event.detail;
      setToasts((previous) => [...previous, toast]);
      timers.current[toast.id] = setTimeout(() => {
        dismissToast(toast.id);
      }, toast.duration);
    };

    window.addEventListener("app:toast", handleToastEvent);

    return () => {
      window.removeEventListener("app:toast", handleToastEvent);
      Object.values(timers.current).forEach(clearTimeout);
    };
  }, []);

  const dismissToast = (id) => {
    clearTimeout(timers.current[id]);
    delete timers.current[id];
    setToasts((previous) => previous.filter((toast) => toast.id !== id));
  };

  if (toasts.length === 0) return null;

  return (
    <div className="toast-stack" role="status" aria-live="polite">
      {toasts.map((toast) => {
        const icon = toast.icon && ICON_MAP[toast.icon]
          ? ICON_MAP[toast.icon]
          : iconFor(toast.type);

        return (
          <div key={toast.id} className={`toast-item toast-${toast.type}`}>
            <span className="toast-icon">{icon}</span>
            <span className="toast-message">{toast.message}</span>
            <button
              type="button"
              className="toast-close"
              aria-label="Dismiss notification"
              onClick={() => dismissToast(toast.id)}
            >
              <X size={16} />
            </button>
          </div>
        );
      })}
    </div>
  );
};

export default ToastContainer;