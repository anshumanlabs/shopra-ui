import { useState } from "react";
import { Link } from "react-router-dom";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";

import { authService } from "../services/authService";
import "./Auth.css";

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [resetComplete, setResetComplete] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }

    if (newPassword.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (newPassword.length > 12) {
      setError("Password must be at most 12 characters.");
      return;
    }

    if (!/[A-Z]/.test(newPassword)) {
      setError("Password must contain at least one uppercase letter.");
      return;
    }

    if (!/[a-z]/.test(newPassword)) {
      setError("Password must contain at least one lowercase letter.");
      return;
    }

    if (!/\d/.test(newPassword)) {
      setError("Password must contain at least one number.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      await authService.resetPassword(email.trim(), newPassword);
      setResetComplete(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to reset password. Try again.");
    } finally {
      setLoading(false);
    }
  };

  if (resetComplete) {
    return (
      <main className="auth-page">
        <div className="auth-card">
          <div className="auth-heading">
            <Link to="/" className="auth-brand">
              <img src="/shopra.svg" alt="Shopora" />
            </Link>
            <h1>
              Password <span>reset.</span>
            </h1>
            <p>
              Your password has been reset successfully. You can now sign in with your new password.
            </p>
          </div>

          <p className="auth-switch">
            <Link to="/login" className="auth-link">
              Sign In
            </Link>
          </p>

          <Link to="/" className="auth-back">
            Back to shopping
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="auth-page">
      <div className="auth-card">
        <div className="auth-heading">
          <Link to="/" className="auth-brand">
            <img src="/shopra.svg" alt="Shopora" />
          </Link>
          <h1>
            Reset <span>password.</span>
          </h1>
          <p>Enter your email and new password below.</p>
        </div>

        {error && <p className="auth-error">{error}</p>}

        <form className="auth-form" onSubmit={handleSubmit}>
          <label htmlFor="email">Email address</label>

          <div className="auth-input">
            <Mail size={19} />
            <input
              id="email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
              disabled={loading}
            />
          </div>

          <label htmlFor="new-password">New password</label>

          <div className="auth-input">
            <Lock size={19} />
            <input
              id="new-password"
              type={showNewPassword ? "text" : "password"}
              placeholder="Create a password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              autoComplete="new-password"
              minLength={8}
              required
              disabled={loading}
            />

            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowNewPassword(!showNewPassword)}
              aria-label="Toggle password visibility"
            >
              {showNewPassword ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          </div>

          <div className="password-requirements">
            <div
              className={`requirement ${newPassword.length >= 8 && newPassword.length <= 12 ? "met" : ""}`}
            >
              <span className="checkmark">
                {newPassword.length >= 8 && newPassword.length <= 12 ? "✓" : "○"}
              </span>
              <span>8-12 characters</span>
            </div>
            <div className={`requirement ${/[A-Z]/.test(newPassword) ? "met" : ""}`}>
              <span className="checkmark">{/[A-Z]/.test(newPassword) ? "✓" : "○"}</span>
              <span>One uppercase letter</span>
            </div>
            <div className={`requirement ${/[a-z]/.test(newPassword) ? "met" : ""}`}>
              <span className="checkmark">{/[a-z]/.test(newPassword) ? "✓" : "○"}</span>
              <span>One lowercase letter</span>
            </div>
            <div className={`requirement ${/\d/.test(newPassword) ? "met" : ""}`}>
              <span className="checkmark">{/\d/.test(newPassword) ? "✓" : "○"}</span>
              <span>One number</span>
            </div>
          </div>

          <label htmlFor="confirm-password">Confirm password</label>

          <div className="auth-input">
            <Lock size={19} />
            <input
              id="confirm-password"
              type={showConfirmPassword ? "text" : "password"}
              placeholder="Confirm your password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              autoComplete="new-password"
              required
              disabled={loading}
            />

            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              aria-label="Toggle confirm password visibility"
            >
              {showConfirmPassword ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          </div>

          {error && <p className="auth-error">{error}</p>}

          <button type="submit" className="auth-submit" disabled={loading}>
            {loading ? "Resetting..." : "Reset Password"}
            {!loading && <Lock size={18} />}
          </button>
        </form>

        <div className="auth-divider">
          <span>BACK TO LOGIN</span>
        </div>

        <p className="auth-switch">
          Remember your password?{" "}
          <Link to="/login" className="auth-link">
            Sign in
          </Link>
        </p>

        <Link to="/" className="auth-back">
          Back to shopping
        </Link>
      </div>
    </main>
  );
}

export default ForgotPassword;
