import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { changePassword, deleteAccount, updateProfile } from '../api/auth';
import Modal from '../components/Modal';
import SuccessAlert from '../components/SuccessAlert';

function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('')
    .toUpperCase() || 'U';
}

function ProfileSection({ icon, title, badge, children }) {
  return (
    <section className="rounded-2xl border-2 border-on-surface bg-surface-container-lowest p-5 shadow-brutal transition-transform duration-200 hover:-translate-y-0.5 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b-2 border-on-surface pb-4">
        <h2 className="flex items-center gap-2 font-space text-lg font-bold text-on-surface sm:text-xl">
          <span className="material-symbols-outlined flex h-9 w-9 items-center justify-center rounded-xl bg-primary-container text-on-primary-container">
            {icon}
          </span>
          {title}
        </h2>
        {badge && (
          <span className="rounded-full border border-outline-variant bg-surface-container-low px-2.5 py-1 font-dm text-[10px] font-bold uppercase tracking-wide text-on-surface-variant">
            {badge}
          </span>
        )}
      </div>
      {children}
    </section>
  );
}

export default function Profile() {
  const { user, updateUser, clearSession } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: user?.name || '', email: user?.email || '' });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [noticeRevision, setNoticeRevision] = useState(0);
  const [saving, setSaving] = useState(false);
  const [passwordDialog, setPasswordDialog] = useState(false);
  const [deleteDialog, setDeleteDialog] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    password: '',
    confirmPassword: '',
  });
  const [deleteForm, setDeleteForm] = useState({ password: '', confirmation: '' });
  const [actionError, setActionError] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    setForm({ name: user?.name || '', email: user?.email || '' });
  }, [user?.name, user?.email]);

  const isDirty = form.name !== (user?.name || '') || form.email !== (user?.email || '');

  function showNotice(message) {
    setNotice(message);
    setNoticeRevision((revision) => revision + 1);
  }

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
    setError('');
    setNotice('');
  }

  async function saveProfile(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const updatedUser = await updateProfile(form);
      updateUser(updatedUser);
      showNotice('Your profile details have been saved.');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to save profile changes. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  function discardChanges() {
    setForm({ name: user?.name || '', email: user?.email || '' });
    setError('');
    setNotice('');
  }

  async function submitPasswordChange(event) {
    event.preventDefault();
    setActionError('');
    setNotice('');
    if (passwordForm.password === passwordForm.currentPassword) {
      setActionError("New password can't be the same as your current password.");
      return;
    }
    if (passwordForm.password !== passwordForm.confirmPassword) {
      setActionError('New passwords do not match.');
      return;
    }

    setActionLoading(true);
    try {
      await changePassword({
        currentPassword: passwordForm.currentPassword,
        password: passwordForm.password,
      });
      setPasswordDialog(false);
      setPasswordForm({ currentPassword: '', password: '', confirmPassword: '' });
      showNotice('Your password has been changed.');
    } catch (requestError) {
      setActionError(requestError.response?.data?.message || 'Unable to change your password. Please try again.');
    } finally {
      setActionLoading(false);
    }
  }

  async function submitAccountDeletion(event) {
    event.preventDefault();
    setActionError('');
    if (deleteForm.confirmation !== 'DELETE') {
      setActionError('Type DELETE to confirm account removal.');
      return;
    }

    setActionLoading(true);
    try {
      await deleteAccount({ password: deleteForm.password });
      clearSession();
      navigate('/login', { replace: true });
    } catch (requestError) {
      setActionError(requestError.response?.data?.message || 'Unable to delete your account. Please try again.');
      setActionLoading(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <div className="mb-7 flex flex-col justify-between gap-5 md:flex-row md:items-end">
        <div className="animate-fade-up">
          <span className="inline-flex rounded-full border-2 border-on-surface bg-primary-fixed px-3 py-1 font-dm text-[10px] font-bold uppercase tracking-[0.12em] text-on-primary-fixed-variant shadow-brutal-sm">
            Account & preferences
          </span>
          <h1 className="mt-3 font-space text-3xl font-bold tracking-tight text-on-surface sm:text-4xl">
            User Profile Settings
          </h1>
          <p className="mt-2 max-w-xl font-dm text-sm text-on-surface-variant sm:text-base">
            Manage your personal details and account security with care.
          </p>
        </div>
        <div className="flex gap-3 animate-fade-up">
          <button
            type="button"
            onClick={discardChanges}
            disabled={!isDirty || saving}
            className="rounded-xl border-2 border-on-surface bg-surface-container-lowest px-4 py-2.5 font-space text-sm font-bold text-on-surface shadow-brutal-sm transition-all hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Discard
          </button>
          <button
            type="submit"
            form="profile-form"
            disabled={!isDirty || saving}
            className="inline-flex items-center gap-2 rounded-xl border-2 border-on-surface bg-primary-container px-4 py-2.5 font-space text-sm font-bold text-on-primary shadow-brutal-sm transition-all hover:-translate-y-0.5 hover:shadow-brutal disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-base">check_circle</span>
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="mb-5 flex items-center gap-2 rounded-xl border-2 border-on-surface bg-error-container px-4 py-3 font-dm text-sm text-on-error-container shadow-brutal-sm animate-fade-in"
        >
          <span className="material-symbols-outlined">error</span>
          {error}
        </div>
      ) : (
        <SuccessAlert
          message={notice}
          resetKey={noticeRevision}
          onDismiss={() => setNotice('')}
          className="mb-5 animate-fade-in"
        />
      )}

      <div className="grid items-start gap-5 lg:grid-cols-12">
        <aside className="lg:col-span-4">
          <div className="overflow-hidden rounded-2xl border-2 border-on-surface bg-surface-container-lowest shadow-brutal animate-fade-up">
            <div className="flex items-center justify-between border-b-2 border-on-surface bg-primary-fixed px-4 py-3">
              <span className="font-dm text-[10px] font-bold uppercase tracking-[0.12em] text-on-primary-fixed-variant">
                Tracker profile
              </span>
              <span className="flex gap-1.5" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full border border-on-surface bg-tertiary-fixed-dim" />
                <span className="h-2.5 w-2.5 rounded-full border border-on-surface bg-secondary-fixed-dim" />
              </span>
            </div>
            <div className="flex flex-col items-center px-5 py-6 text-center">
              <div className="relative flex h-24 w-24 items-center justify-center rounded-full border-2 border-on-surface bg-tertiary-fixed font-space text-3xl font-bold text-on-surface shadow-brutal animate-avatar-float">
                {getInitials(user?.name)}
                <span className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border-2 border-on-surface bg-surface-container-lowest">
                  <span className="material-symbols-outlined text-base">person</span>
                </span>
              </div>
              <h2 className="mt-4 font-space text-xl font-bold text-on-surface">{user?.name}</h2>
              <p className="mt-1 max-w-full truncate font-dm text-sm text-on-surface-variant">{user?.email}</p>
              <span className="mt-4 inline-flex items-center gap-2 rounded-full border-2 border-on-surface bg-success-container px-3 py-1 font-dm text-[10px] font-bold uppercase tracking-wide text-on-success-container">
                <span className="h-2 w-2 rounded-full bg-green-600" />
                Active profile
              </span>
              <p className="mt-5 max-w-xs font-dm text-xs leading-relaxed text-on-surface-variant">
                This information is used to personalize your workspace and account.
              </p>
            </div>
          </div>
          <Link
            to="/dashboard"
            className="mt-4 inline-flex items-center gap-2 rounded-xl border-2 border-on-surface bg-surface-container-lowest px-4 py-2.5 font-space text-sm font-bold text-on-surface shadow-brutal-sm transition-all hover:-translate-y-0.5"
          >
            <span className="material-symbols-outlined text-lg">arrow_back</span>
            Back to dashboard
          </Link>
        </aside>

        <div className="space-y-5 lg:col-span-8">
          <ProfileSection icon="person" title="Personal Details">
            <form id="profile-form" onSubmit={saveProfile} className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <label htmlFor="name" className="font-dm text-xs font-bold text-on-surface">Full Name</label>
                <input
                  id="name"
                  name="name"
                  value={form.name}
                  onChange={updateField}
                  autoComplete="name"
                  minLength={2}
                  maxLength={100}
                  required
                  className="input-brutal py-3"
                />
              </div>
              <div className="flex flex-col gap-2">
                <label htmlFor="email" className="font-dm text-xs font-bold text-on-surface">Email Address</label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={updateField}
                  autoComplete="email"
                  maxLength={150}
                  required
                  className="input-brutal py-3"
                />
              </div>
            </form>
          </ProfileSection>

          <ProfileSection icon="lock" title="Security & Danger Zone">
            <div className="flex flex-col gap-4">
              <div className="flex flex-col justify-between gap-4 rounded-xl border-2 border-on-surface bg-surface-container-lowest p-4 sm:flex-row sm:items-center">
                <div>
                  <h3 className="font-space font-bold text-on-surface">Account Password</h3>
                  <p className="mt-1 font-dm text-xs text-on-surface-variant">
                    Change your password to keep your account secure.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActionError('');
                    setPasswordDialog(true);
                  }}
                  className="shrink-0 rounded-xl border-2 border-on-surface bg-surface-container-lowest px-4 py-2 font-space text-xs font-bold text-on-surface shadow-brutal-sm transition-all hover:-translate-y-0.5 hover:bg-primary-fixed"
                >
                  Change Password
                </button>
              </div>

              <div className="rounded-xl border-2 border-on-surface bg-error-container p-4">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div className="flex gap-3">
                    <span className="material-symbols-outlined mt-0.5 text-on-error-container">warning</span>
                    <div>
                      <h3 className="font-space font-bold text-on-error-container">Delete Account & Tracking Data</h3>
                      <p className="mt-1 max-w-xl font-dm text-xs leading-relaxed text-on-error-container">
                        Permanently delete your profile, applications, notes, and tracking history. This action cannot be undone.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActionError('');
                      setDeleteDialog(true);
                    }}
                    className="shrink-0 rounded-xl border-2 border-on-surface bg-surface-container-lowest px-4 py-2 font-space text-xs font-bold text-error shadow-brutal-sm transition-all hover:-translate-y-0.5 hover:bg-error hover:text-on-surface"
                  >
                    Delete Account
                  </button>
                </div>
              </div>
            </div>
          </ProfileSection>
        </div>
      </div>

      {passwordDialog && (
        <Modal title="Change password" icon="lock_reset" onClose={() => setPasswordDialog(false)}>
          <form onSubmit={submitPasswordChange} className="space-y-4">
            {actionError && <p role="alert" className="rounded-xl border-2 border-on-surface bg-error-container px-3 py-2 text-sm text-on-error-container">{actionError}</p>}
            <PasswordField
              id="currentPassword"
              label="Current password"
              value={passwordForm.currentPassword}
              onChange={(value) => setPasswordForm((formState) => ({ ...formState, currentPassword: value }))}
              autoComplete="current-password"
            />
            <PasswordField
              id="newPassword"
              label="New password"
              value={passwordForm.password}
              onChange={(value) => setPasswordForm((formState) => ({ ...formState, password: value }))}
              autoComplete="new-password"
              minLength={8}
            />
            <PasswordField
              id="confirmNewPassword"
              label="Confirm new password"
              value={passwordForm.confirmPassword}
              onChange={(value) => setPasswordForm((formState) => ({ ...formState, confirmPassword: value }))}
              autoComplete="new-password"
              minLength={8}
            />
            <button type="submit" disabled={actionLoading} className="btn-primary">
              {actionLoading ? 'Updating…' : 'Update password'}
            </button>
          </form>
        </Modal>
      )}

      {deleteDialog && (
        <Modal title="Permanently delete account?" icon="delete_forever" tone="danger" onClose={() => setDeleteDialog(false)}>
          <form onSubmit={submitAccountDeletion} className="space-y-4">
            <p className="font-dm text-sm leading-relaxed text-on-surface-variant">
              Your profile and all job-tracking data will be permanently removed. Enter your password and type <strong>DELETE</strong> to confirm.
            </p>
            {actionError && <p role="alert" className="rounded-xl border-2 border-on-surface bg-error-container px-3 py-2 text-sm text-on-error-container">{actionError}</p>}
            <PasswordField
              id="deletePassword"
              label="Current password"
              value={deleteForm.password}
              onChange={(value) => setDeleteForm((formState) => ({ ...formState, password: value }))}
              autoComplete="current-password"
            />
            <div className="flex flex-col gap-2">
              <label htmlFor="deleteConfirmation" className="font-dm text-xs font-bold text-on-surface">Type DELETE to confirm</label>
              <input
                id="deleteConfirmation"
                value={deleteForm.confirmation}
                onChange={(event) => setDeleteForm((formState) => ({ ...formState, confirmation: event.target.value }))}
                autoComplete="off"
                required
                className="input-brutal py-3"
              />
            </div>
            <button type="submit" disabled={actionLoading} className="w-full rounded-xl border-2 border-on-surface bg-error px-4 py-3 font-space text-sm font-bold text-white shadow-brutal-sm transition-all hover:-translate-y-0.5 disabled:opacity-60">
              {actionLoading ? 'Deleting account…' : 'Permanently delete account'}
            </button>
          </form>
        </Modal>
      )}
    </main>
  );
}

function PasswordField({ id, label, value, onChange, autoComplete, minLength }) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="font-dm text-xs font-bold text-on-surface">{label}</label>
      <input
        id={id}
        type="password"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete={autoComplete}
        minLength={minLength}
        required
        className="input-brutal py-3"
      />
    </div>
  );
}
