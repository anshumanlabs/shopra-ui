import { X, AlertCircle, WifiOff } from "lucide-react";
import { useEffect, useRef } from "react";

import "./ErrorBanner.css";

interface ErrorBannerProps {
  isOpen: boolean;
  onClose: () => void;
  message: string;
  offline?: boolean;
}

function ErrorBanner({ isOpen, onClose, message, offline }: ErrorBannerProps) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const id = setTimeout(() => {
      onClose();
    }, 6000);

    timerRef.current = id;

    return () => {
      clearTimeout(id);
    };
  }, [isOpen, onClose]);

  const dismiss = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className={`error-snackbar ${offline ? "error-snackbar-offline" : ""}`}>
      <div className="error-snackbar-content">
        <span className="error-snackbar-icon">
          {offline ? <WifiOff size={18} /> : <AlertCircle size={18} />}
        </span>
        <span className="error-snackbar-message">{message}</span>
        <button className="error-snackbar-close" onClick={dismiss} aria-label="Dismiss">
          <X size={16} />
        </button>
      </div>
    </div>
  );
}

export default ErrorBanner;
