
import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import {
  Activity,
  Eye,
  EyeOff,
  ArrowRight,
  Mail,
  Lock,
} from 'lucide-react';
import './Login.css';

function Login() {
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { user, loading, authError, login, homeForRole } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    const form = new FormData(e.currentTarget);
    const result = await login(form.get('email'), form.get('password'));
    setSubmitting(false);
    if (!result.ok) { setError(result.message); return; }
    const destination = location.state?.from?.pathname;
    navigate(result.user.mustChangePassword ? '/account/password' : destination?.startsWith(homeForRole('admin')) || destination?.startsWith(homeForRole('coordinator')) || destination?.startsWith(homeForRole('student'))
      ? destination : homeForRole(result.user.role), { replace: true });
  };

  if (loading) return null;
  if (user) return <Navigate to={user.mustChangePassword ? '/account/password' : homeForRole(user.role)} replace />;

  return (
    <div className="login-page">

      {/* LEFT PANEL */}
      <div className="login-visual">
        <Link to="/" className="login-logo">
          <Activity size={32} />
          <span>Campus<span>Pulse</span></span>
        </Link>

        <div className="login-visual-content">
          <span className="login-badge">CAMPUS LIFE, CONNECTED</span>

          <h1>
            Your campus journey
            <br />
            starts <span>here.</span>
          </h1>

          <p>
            Discover events, connect with your campus community,
            and turn every experience into an achievement.
          </p>

          <div className="login-visual-footer">
            <span>Discover</span>
            <span>Participate</span>
            <span>Achieve</span>
          </div>
        </div>
      </div>

      {/* RIGHT PANEL */}
      <div className="login-form-panel">
        <Link to="/" className="back-home">
          ← Back to home
        </Link>

        <div className="login-form-container">
          <div className="login-heading">
            <span className="login-small-label">WELCOME BACK</span>
            <h2>Login to CampusPulse</h2>
            <p>Continue your campus journey.</p>
          </div>

          <form onSubmit={handleSubmit} className="login-form">

            <label htmlFor="email">Email address</label>
            <div className="login-input-wrapper">
              <Mail size={19} />
              <input
                id="email"
                name="email"
                type="email"
                placeholder="you@college.edu"
                required
              />
            </div>

            <div className="password-label-row">
              <label htmlFor="password">Password</label>
              <Link to="/forgot-password">Forgot password?</Link>
            </div>

            <div className="login-input-wrapper">
              <Lock size={19} />
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter your password"
                required
              />

              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>

            <label className="remember-me">
              <input type="checkbox" />
              <span>Remember me</span>
            </label>

            {(error || authError) && <p className="login-auth-error" role="alert">{error || authError}</p>}

            <button type="submit" className="login-submit" disabled={submitting}>
              {submitting ? 'Signing in…' : 'Login to your account'}
              {!submitting && <ArrowRight size={19} />}
            </button>

          </form>

          <div className="login-register">
            Don't have an account?
            <Link to="/register"> Create account</Link>
          </div>

          <div className="login-bottom">
            Built for campus life. Made for students.
          </div>
        </div>
      </div>

    </div>
  );
}

export default Login;
