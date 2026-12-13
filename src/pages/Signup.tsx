import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { UserRound, Mail, LockKeyhole, Eye, EyeOff, ArrowRight } from "lucide-react";

import { useAuth } from "../context/useAuth";
import "./Auth.css";

function Signup() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const { signup } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");

    if (password.length < 8 || password.length > 12) {
      setError("Password must be 8-12 characters.");
      return;
    }

    if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
      setError("Password must include uppercase, lowercase, and a number.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);

    try {
      await signup({
        name: name.trim(),
        email: email.trim(),
        password,
      });

      const redirect = searchParams.get("redirect");
      navigate(redirect && redirect.startsWith("/") ? redirect : "/profile", { replace: true });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to create your account. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-page">
      <div className="auth-card">
        <Link to="/" className="auth-brand">
          <img src="/shopra.svg" alt="Shopora" />
        </Link>

        <div className="auth-heading">
          <span className="auth-tag">JOIN SHOPORA</span>
          <h1>
            Create your <span>account.</span>
          </h1>
          <p>Sign up and discover a better way to shop.</p>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label htmlFor="signup-name">Full name</label>

          <div className="auth-input">
            <UserRound size={19} />
            <input
              id="signup-name"
              type="text"
              placeholder="Enter your full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              required
            />
          </div>

          <label htmlFor="signup-email">Email address</label>

          <div className="auth-input">
            <Mail size={19} />
            <input
              id="signup-email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </div>

          <label htmlFor="signup-password">Password</label>

          <div className="auth-input">
            <LockKeyhole size={19} />
            <input
              id="signup-password"
              type={showPassword ? "text" : "password"}
              placeholder="Create a password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              minLength={8}
              maxLength={12}
              required
            />

            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword(!showPassword)}
              aria-label="Toggle password visibility"
            >
              {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          </div>

          <div className="password-requirements">
            <div className={`requirement ${password.length >= 8 ? "met" : ""}`}>
              <span className="checkmark">{password.length >= 8 ? "✓" : "○"}</span>
              <span>At least 8 characters</span>
            </div>
            <div className={`requirement ${password.length <= 12 ? "met" : ""}`}>
              <span className="checkmark">{password.length <= 12 ? "✓" : "○"}</span>
              <span>At most 12 characters</span>
            </div>
            <div className={`requirement ${/[A-Z]/.test(password) ? "met" : ""}`}>
              <span className="checkmark">{/[A-Z]/.test(password) ? "✓" : "○"}</span>
              <span>One uppercase letter</span>
            </div>
            <div className={`requirement ${/[a-z]/.test(password) ? "met" : ""}`}>
              <span className="checkmark">{/[a-z]/.test(password) ? "✓" : "○"}</span>
              <span>One lowercase letter</span>
            </div>
            <div className={`requirement ${/[0-9]/.test(password) ? "met" : ""}`}>
              <span className="checkmark">{/[0-9]/.test(password) ? "✓" : "○"}</span>
              <span>One number</span>
            </div>
          </div>

          <label htmlFor="confirm-password">Confirm password</label>

          <div className="auth-input">
            <LockKeyhole size={19} />
            <input
              id="confirm-password"
              type={showConfirmPassword ? "text" : "password"}
              placeholder="Confirm your password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              required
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

          <label className="auth-checkbox">
            <input type="checkbox" required />
            <span>I agree to the Terms & Conditions</span>
          </label>

          <button type="submit" className="auth-submit" disabled={submitting}>
            {submitting ? "Creating account..." : "Create Account"}
            {!submitting && <ArrowRight size={18} />}
          </button>
        </form>

        <div className="auth-divider">
          <span>ALREADY A MEMBER?</span>
        </div>

        <p className="auth-switch">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>

        <Link to="/" className="auth-back">
          Back to shopping
        </Link>
      </div>
    </main>
  );
}

export default Signup;
