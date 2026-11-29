import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { requestPasswordReset } from '../api/auth';

export default function ForgotPassword() {
  const location = useLocation();
  const [email, setEmail] = useState(location.state?.email || '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      await requestPasswordReset(email);
      setSent(true);
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="w-full min-h-screen bg-surface font-dm text-on-surface flex items-center justify-center px-6 py-12">
      <section className="w-full max-w-md">
        <h1 className="font-space font-bold text-4xl tracking-[-0.03em]">
          Forgot password?
        </h1>
        <p className="mt-3 mb-8 text-on-surface-variant">
          Enter your account email and we&apos;ll send you a link to reset your password.
        </p>

        {error && (
          <div role="alert" className="mb-4 px-4 py-3 bg-error-container text-on-error-container text-sm rounded-2xl border-2 border-on-surface shadow-brutal-sm">
            {error}
          </div>
        )}

        {sent ? (
          <div role="status" className="px-4 py-3 bg-tertiary-fixed text-on-surface rounded-2xl border-2 border-on-surface shadow-brutal">
            If an account exists for that email, a password reset link will be sent.
          </div>
        ) : (
          <form className="flex flex-col gap-5" onSubmit={handleSubmit}>
            <div className="flex flex-col gap-2">
              <label htmlFor="email" className="font-dm font-bold text-sm text-on-surface">
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setError('');
                }}
                className="input-brutal"
              />
            </div>
            <button type="submit" disabled={loading} className="btn-primary">
              {loading ? 'Sending…' : 'Send reset link'}
            </button>
          </form>
        )}

        <p className="mt-6 text-sm text-on-surface-variant">
          Remembered your password?{' '}
          <Link to="/login" className="font-bold text-on-surface underline decoration-2 underline-offset-4">
            Back to login
          </Link>
        </p>
      </section>
    </main>
  );
}
