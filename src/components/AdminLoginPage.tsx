import React, { useEffect, useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { ArrowLeft, Eye, EyeOff, KeyRound, Lock, ShieldCheck, Users } from 'lucide-react';
import { auth, BOOTSTRAPPED_ADMIN_EMAILS, googleProvider } from '../firebase';
import {
  AdminSessionInfo,
  normalizeAdminUsername,
  validateTwoAdminSetup,
} from '../utils/adminAuth';
import { OfflineIndicator, PWAInstallButton } from './AdminPWAStatus';

interface AdminLoginPageProps {
  onAuthenticated: (
    session: AdminSessionInfo,
    options?: { openAccountsTab?: boolean }
  ) => void;
  onBackToStorefront: () => void;
}

interface AuthStatusResponse {
  passwordConfigured?: boolean;
  configuredCount?: number;
  admin1Configured?: boolean;
  admin2Configured?: boolean;
  admin1IsDefaultUsername?: boolean;
  admin1FromEnv?: boolean;
}

export const AdminLoginPage: React.FC<AdminLoginPageProps> = ({
  onAuthenticated,
  onBackToStorefront,
}) => {
  const [statusLoading, setStatusLoading] = useState(true);
  const [configuredCount, setConfiguredCount] = useState<number>(1);
  const [admin1Configured, setAdmin1Configured] = useState(false);
  const [admin2Configured, setAdmin2Configured] = useState(false);
  const [admin1IsDefaultUsername, setAdmin1IsDefaultUsername] = useState(false);
  const [admin1FromEnv, setAdmin1FromEnv] = useState(false);

  // Sign-in state (when at least 1 admin exists)
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // First-time 2-admin setup state
  const [admin1Username, setAdmin1Username] = useState('');
  const [admin1Password, setAdmin1Password] = useState('');
  const [admin1Confirm, setAdmin1Confirm] = useState('');
  const [admin2Username, setAdmin2Username] = useState('');
  const [admin2Password, setAdmin2Password] = useState('');
  const [admin2Confirm, setAdmin2Confirm] = useState('');
  const [showSetupPasswords, setShowSetupPasswords] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const loadStatus = async (isMountedCheck?: () => boolean) => {
    try {
      const res = await fetch('/api/admin/auth-status');
      if (res.ok && (!isMountedCheck || isMountedCheck())) {
        const data = (await res.json()) as AuthStatusResponse;
        const count =
          typeof data.configuredCount === 'number'
            ? data.configuredCount
            : data.passwordConfigured
            ? 1
            : 0;
        setConfiguredCount(count);
        setAdmin1Configured(Boolean(data.admin1Configured));
        setAdmin2Configured(Boolean(data.admin2Configured));
        setAdmin1IsDefaultUsername(Boolean(data.admin1IsDefaultUsername));
        setAdmin1FromEnv(Boolean(data.admin1FromEnv));
        if (data.admin1IsDefaultUsername && !data.admin2Configured) {
          setUsername((prev) => prev || 'admin1');
        }
      }
    } catch {
      if (!isMountedCheck || isMountedCheck()) {
        setErrorMsg('Unable to reach server authentication endpoint.');
      }
    } finally {
      if (!isMountedCheck || isMountedCheck()) {
        setStatusLoading(false);
      }
    }
  };

  useEffect(() => {
    let active = true;
    loadStatus(() => active);
    return () => {
      active = false;
    };
  }, []);

  const isFirstRunSetup = configuredCount === 0;

  const handleSetupTwoAdmins = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const normalized1 = normalizeAdminUsername(admin1Username);
    const normalized2 = normalizeAdminUsername(admin2Username);

    const validationErr = validateTwoAdminSetup({
      admin1Username: normalized1,
      admin1Password,
      admin2Username: normalized2,
      admin2Password,
    });
    if (validationErr) {
      setErrorMsg(validationErr);
      return;
    }
    if (admin1Password !== admin1Confirm) {
      setErrorMsg('Admin 1: Passwords do not match.');
      return;
    }
    if (admin2Password !== admin2Confirm) {
      setErrorMsg('Admin 2: Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/setup-accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          admin1Username: normalized1,
          admin1Password,
          admin2Username: normalized2,
          admin2Password,
        }),
      });
      const data = (await res.json()) as {
        token?: string;
        admin?: { slot: 'admin1' | 'admin2'; username: string };
        error?: string;
      };
      if (!res.ok || !data.token || !data.admin) {
        setErrorMsg(data.error || 'Unable to configure admin accounts.');
        if (res.status === 409) {
          await loadStatus();
        }
        return;
      }

      setAdmin1Password('');
      setAdmin1Confirm('');
      setAdmin2Password('');
      setAdmin2Confirm('');
      onAuthenticated({
        token: data.token,
        slot: data.admin.slot,
        username: data.admin.username,
      });
    } catch {
      setErrorMsg('Network error while saving admin logins.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const normalizedUser = normalizeAdminUsername(username);
    if (!normalizedUser || !password) {
      setErrorMsg('Please enter your admin username/email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: normalizedUser, password }),
      });
      const data = (await res.json()) as {
        token?: string;
        admin?: { slot: 'admin1' | 'admin2'; username: string };
        error?: string;
      };
      if (!res.ok || !data.token || !data.admin) {
        setErrorMsg(data.error || 'Authentication failed.');
        return;
      }

      setPassword('');
      onAuthenticated({
        token: data.token,
        slot: data.admin.slot,
        username: data.admin.username,
      });
    } catch {
      setErrorMsg('Network error while verifying admin credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOwnerGoogleUnlock = async () => {
    setErrorMsg('');
    setSubmitting(true);
    try {
      let activeUser = auth.currentUser;
      const isAlreadyOwner = Boolean(
        activeUser?.emailVerified &&
          activeUser.email &&
          BOOTSTRAPPED_ADMIN_EMAILS.includes(activeUser.email.toLowerCase())
      );
      if (!activeUser || !isAlreadyOwner) {
        const cred = await signInWithPopup(auth, googleProvider);
        activeUser = cred.user;
      }
      const idToken = await activeUser.getIdToken(true);
      const res = await fetch('/api/admin/owner-google-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      });
      const data = (await res.json()) as {
        token?: string;
        admin?: { slot: 'admin1' | 'admin2'; username: string };
        error?: string;
      };
      if (!res.ok || !data.token || !data.admin) {
        setErrorMsg(
          data.error ||
            'Could not verify owner Google account. Sign in with an authorized store owner Google account.'
        );
        return;
      }
      onAuthenticated(
        {
          token: data.token,
          slot: data.admin.slot,
          username: data.admin.username,
        },
        { openAccountsTab: true }
      );
    } catch {
      setErrorMsg('Google sign-in was cancelled or blocked by the browser.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center px-4 py-10">
      <div className={`w-full ${isFirstRunSetup ? 'max-w-2xl' : 'max-w-md'} space-y-5`}>
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToStorefront}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Storefront
          </button>

          <div className="flex items-center gap-2.5">
            <PWAInstallButton variant="dark" />
            <span className="text-lg font-extrabold tracking-tight text-white">
              Ghar<span className="text-orange-500">Se</span>
              <span className="ml-1.5 text-xs font-semibold text-slate-400">Admin App</span>
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl shadow-xl p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div className="w-11 h-11 rounded-xl bg-slate-900 text-white flex items-center justify-center">
                {isFirstRunSetup ? (
                  <Users className="w-5 h-5 text-emerald-400" />
                ) : (
                  <Lock className="w-5 h-5 text-orange-400" />
                )}
              </div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Admin-Only Access
              </span>
            </div>
            <h1 className="text-xl font-extrabold text-slate-900">
              {statusLoading
                ? 'Checking Admin Access...'
                : isFirstRunSetup
                ? 'Set Up 2 Admin Logins'
                : 'Dhiresh Admin Console'}
            </h1>
            <p className="text-xs text-slate-500 leading-relaxed">
              {statusLoading
                ? 'Verifying server configuration...'
                : isFirstRunSetup
                ? 'Create credentials for Admin 1 and Admin 2 (minimum 8-character passwords). Both admins sign in here to manage orders, India–Russia shipments, customer inquiries, and website content.'
                : `Restricted operations app for Admin 1${admin2Configured ? ' & Admin 2' : ''} (${[
                    admin1Configured ? 'Admin 1 active' : null,
                    admin2Configured ? 'Admin 2 active' : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}) — view orders, shipments, and customer inquiries.`}
            </p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-800"
            >
              {errorMsg}
            </div>
          )}

          {!statusLoading && isFirstRunSetup && (
            <form onSubmit={handleSetupTwoAdmins} className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Admin 1 Card */}
                <div className="border border-slate-200 rounded-xl p-4 space-y-3 bg-slate-50/70">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                    <KeyRound className="w-4 h-4 text-orange-600" />
                    Admin 1 Credentials
                  </div>
                  <div>
                    <label
                      htmlFor="setup-admin1-username"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Admin 1 Username or Email
                    </label>
                    <input
                      id="setup-admin1-username"
                      type="text"
                      autoComplete="username"
                      value={admin1Username}
                      onChange={(e) => setAdmin1Username(e.target.value)}
                      placeholder="e.g. admin1 or name@dhiresh.ru"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-2 focus:outline-orange-600"
                      required
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="setup-admin1-password"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Admin 1 Password
                    </label>
                    <input
                      id="setup-admin1-password"
                      type={showSetupPasswords ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={admin1Password}
                      onChange={(e) => setAdmin1Password(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-2 focus:outline-orange-600"
                      required
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="setup-admin1-confirm"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Confirm Admin 1 Password
                    </label>
                    <input
                      id="setup-admin1-confirm"
                      type={showSetupPasswords ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={admin1Confirm}
                      onChange={(e) => setAdmin1Confirm(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-2 focus:outline-orange-600"
                      required
                    />
                  </div>
                </div>

                {/* Admin 2 Card */}
                <div className="border border-slate-200 rounded-xl p-4 space-y-3 bg-slate-50/70">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                    <KeyRound className="w-4 h-4 text-emerald-700" />
                    Admin 2 Credentials
                  </div>
                  <div>
                    <label
                      htmlFor="setup-admin2-username"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Admin 2 Username or Email
                    </label>
                    <input
                      id="setup-admin2-username"
                      type="text"
                      autoComplete="off"
                      value={admin2Username}
                      onChange={(e) => setAdmin2Username(e.target.value)}
                      placeholder="e.g. admin2 or partner@dhiresh.ru"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-2 focus:outline-orange-600"
                      required
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="setup-admin2-password"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Admin 2 Password
                    </label>
                    <input
                      id="setup-admin2-password"
                      type={showSetupPasswords ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={admin2Password}
                      onChange={(e) => setAdmin2Password(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-2 focus:outline-orange-600"
                      required
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="setup-admin2-confirm"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Confirm Admin 2 Password
                    </label>
                    <input
                      id="setup-admin2-confirm"
                      type={showSetupPasswords ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={admin2Confirm}
                      onChange={(e) => setAdmin2Confirm(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-2 focus:outline-orange-600"
                      required
                    />
                  </div>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showSetupPasswords}
                  onChange={(e) => setShowSetupPasswords(e.target.checked)}
                />
                Show passwords while typing
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 min-h-[44px]"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                {submitting ? 'Saving Admin Logins...' : 'Create 2 Admin Logins & Enter Editor'}
              </button>
            </form>
          )}

          {!statusLoading && !isFirstRunSetup && (
            <form onSubmit={handleSignIn} className="space-y-4">
              {admin1Configured && !admin2Configured && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
                  Admin 1 is active{admin1FromEnv ? ' via server secrets' : ''}
                  {admin1IsDefaultUsername ? (
                    <>
                      {' '}with username <span className="font-mono font-bold">admin1</span>
                    </>
                  ) : null}
                  . Sign in to edit the site and open <strong>Admin Logins (2)</strong> to add Admin 2.
                </div>
              )}

              <div>
                <label
                  htmlFor="admin-username-input"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Admin Username or Email
                </label>
                <input
                  id="admin-username-input"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter Admin 1 or Admin 2 username/email"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-2 focus:outline-orange-600"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="admin-password-input"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Admin Password
                </label>
                <div className="relative">
                  <input
                    id="admin-password-input"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full pr-10 pl-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-2 focus:outline-orange-600"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 min-h-[44px]"
              >
                <ShieldCheck className="w-4 h-4 text-orange-400" />
                {submitting ? 'Verifying...' : 'Unlock Admin Dashboard'}
              </button>

              <div className="pt-4 border-t border-slate-200 space-y-2.5">
                <p className="text-xs text-slate-500 text-center">
                  Want to change your Admin 1 or Admin 2 username &amp; password?
                </p>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleOwnerGoogleUnlock}
                  className="w-full py-2.5 px-4 bg-white hover:bg-slate-50 disabled:opacity-60 text-slate-800 border border-slate-300 text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 min-h-[44px]"
                >
                  <KeyRound className="w-4 h-4 text-emerald-700" />
                  Sign in with Owner Google Account to Change Logins
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
      <OfflineIndicator />
    </div>
  );
};
