import { useState } from 'react';

import {
  Link,
  useNavigate
} from 'react-router-dom';

import { useAuth } from '../context/AuthContext';

function Register() {

  const { register } = useAuth();

  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [loading, setLoading] = useState(false);

  const handleRegister = async (e) => {

    e.preventDefault();

    setError('');
    setMessage('');

    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      setError('Please enter a valid email address');
      return;
    }

    if (password.length < 8) {
      setError('Password must contain at least 8 characters');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    try {

      setLoading(true);

      const { data, error } =
        await register(trimmedEmail, password);

      if (error) {
        throw error;
      }

      if (data.session) {

        navigate('/dashboard', { replace: true });

      } else {

        setMessage(
          'Registration successful! Please check your email to confirm your account.'
        );

      }

    } catch (err) {

      setError(err.message || 'Registration failed');

    } finally {

      setLoading(false);

    }

  };

  return (

    <div className="auth-container">

      <div className="auth-card">

        <h1>Create Account</h1>

        <p className="subtitle">
          Register to start using our OCR application
        </p>

        <form onSubmit={handleRegister}>

          <label>Email Address</label>

          <input
            type="email"
            placeholder="Enter your email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <label>Password</label>

          <input
            type="password"
            placeholder="Create a password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={8}
            required
          />

          <label>Confirm Password</label>

          <input
            type="password"
            placeholder="Confirm your password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
          />

          {error && (
            <p className="error-message">
              {error}
            </p>
          )}

          {message && (
            <p className="success-message">
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
          >
            {loading ? 'Creating Account...' : 'Register'}
          </button>

        </form>

        <p className="auth-footer">
          Already have an account?

          <Link to="/login">
            Login
          </Link>
        </p>

      </div>

    </div>

  );

}

export default Register;