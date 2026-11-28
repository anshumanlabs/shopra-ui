import { X, AlertCircle, WifiOff } from "lucide-react";

import "./ErrorBanner.css";

interface ErrorBannerProps {
  message: string;
  onDismiss: () => void;
  offline?: boolean;
}

function ErrorBanner({ message, onDismiss, offline }: ErrorBannerProps) {
  return (
    <div className={`error-banner ${offline ? "error-banner-offline" : ""}`}>
      <div className="error-banner-content">
        <span className="error-banner-icon">
          {offline ? <WifiOff size={18} /> : <AlertCircle size={18} />}
        </span>
        <span className="error-banner-message">{message}</span>
        <button className="error-banner-close" onClick={onDismiss} aria-label="Dismiss">
          <X size={16} />
        </button>
      </div>
    </div>
  );
}

export default ErrorBanner;
