import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { resetPassword } from '../api/auth';

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [reset, setReset] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await resetPassword({ token, password });
      setReset(true);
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
          Reset your password
        </h1>
        <p className="mt-3 mb-8 text-on-surface-variant">
          Choose a new password for your account.
        </p>

        {error && (
          <div role="alert" className="mb-4 px-4 py-3 bg-error-container text-on-error-container text-sm rounded-2xl border-2 border-on-surface shadow-brutal-sm">
            {error}
          </div>
        )}

        {reset ? (
          <div role="status" className="px-4 py-3 bg-tertiary-fixed text-on-surface rounded-2xl border-2 border-on-surface shadow-brutal">
            Your password has been reset. You can now{' '}
            <Link to="/login" className="font-bold underline">log in</Link>.
          </div>
        ) : !token ? (
          <p role="alert" className="px-4 py-3 bg-error-container text-on-error-container rounded-2xl border-2 border-on-surface">
            This password reset link is missing its token. Request a new link to continue.
          </p>
        ) : (
          <form className="flex flex-col gap-5" onSubmit={handleSubmit}>
            <div className="flex flex-col gap-2">
              <label htmlFor="password" className="font-dm font-bold text-sm text-on-surface">
                New password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="input-brutal"
              />
              <p className="text-xs text-on-surface-variant">Use at least 8 characters.</p>
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="confirmPassword" className="font-dm font-bold text-sm text-on-surface">
                Confirm new password
              </label>
              <input
                id="confirmPassword"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                className="input-brutal"
              />
            </div>
            <button type="submit" disabled={loading} className="btn-primary">
              {loading ? 'Resetting…' : 'Set new password'}
            </button>
          </form>
        )}

        <p className="mt-6 text-sm text-on-surface-variant">
          <Link to="/forgot-password" className="font-bold text-on-surface underline decoration-2 underline-offset-4">
            Request another reset link
          </Link>
        </p>
      </section>
    </main>
  );
}
