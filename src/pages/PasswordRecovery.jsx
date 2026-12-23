import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Activity, ArrowRight, Lock } from "lucide-react";
import { useAuth } from "../context/useAuth";
import "./Login.css";

function AuthFrame({ eyebrow, title, description, children }) {
  return <div className="login-page">
    <div className="login-visual">
      <Link to="/" className="login-logo"><Activity size={32}/><span>Campus<span>Pulse</span></span></Link>
      <div className="login-visual-content"><span className="login-badge">CAMPUS LIFE, CONNECTED</span><h1>Secure your campus journey.</h1><p>Keep your CampusPulse account protected and accessible.</p><div className="login-visual-footer"><span>Discover</span><span>Participate</span><span>Achieve</span></div></div>
    </div>
    <div className="login-form-panel"><Link to="/login" className="back-home">← Back to login</Link><div className="login-form-container">
      <div className="login-heading"><span className="login-small-label">{eyebrow}</span><h2>{title}</h2><p>{description}</p></div>
      {children}
      <div className="login-bottom">Built for campus life. Made for students.</div>
    </div></div>
  </div>;
}

export function ForgotPassword() {
  return <AuthFrame eyebrow="ACCOUNT RECOVERY" title="Reset your password" description="CampusPulse uses email as your username and does not send account emails.">
    <div className="login-form">
      <p className="login-auth-success" role="status">Contact your campus administrator and provide your account email. They can reset your password and share a temporary password with you directly. After signing in, you will choose a new password.</p>
      <Link className="login-submit recovery-link-button" to="/login">Return to login <ArrowRight size={19}/></Link>
    </div>
  </AuthFrame>;
}

export function ChangePassword() {
  const { user, loading, changePassword, homeForRole } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    if (password.length < 8) { setError("Use a password with at least 8 characters."); return; }
    if (password !== confirmation) { setError("The passwords do not match."); return; }
    setSubmitting(true);
    const result = await changePassword(password);
    setSubmitting(false);
    if (!result.ok) { setError(result.message); return; }
    setMessage(result.message);
  };

  if (loading) return null;
  if (!user) return <AuthFrame eyebrow="PASSWORD UPDATE" title="Sign in first" description="Password updates are completed from an authenticated account."><p className="login-auth-success">If you cannot sign in, ask your campus administrator to reset your password. No email is sent.</p><Link className="login-submit recovery-link-button" to="/login">Go to login <ArrowRight size={19}/></Link></AuthFrame>;

  return <AuthFrame eyebrow="ACCOUNT SECURITY" title="Change your password" description={user.mustChangePassword ? "Set a new password before continuing to your portal." : "Choose a new password for your CampusPulse account."}>
    <form onSubmit={submit} className="login-form">
      <label htmlFor="new-password">New password</label>
      <div className="login-input-wrapper"><Lock size={19}/><input id="new-password" type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={8} placeholder="At least 8 characters" required/></div>
      <label htmlFor="confirm-new-password">Confirm new password</label>
      <div className="login-input-wrapper"><Lock size={19}/><input id="confirm-new-password" type="password" autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} minLength={8} placeholder="Enter it again" required/></div>
      {error && <p className="login-auth-error" role="alert">{error}</p>}
      {message && <p className="login-auth-success" role="status">{message}</p>}
      <button className="login-submit" type="submit" disabled={submitting}>{submitting ? "Updating password…" : "Update password"}{!submitting && <ArrowRight size={19}/>}</button>
      {message && <button className="recovery-return-button" type="button" onClick={() => navigate(homeForRole(user.role), { replace: true })}>Return to your portal</button>}
    </form>
  </AuthFrame>;
}
