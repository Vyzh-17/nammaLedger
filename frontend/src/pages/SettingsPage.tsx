import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  MonitorSmartphone,
  UserPlus,
  Trash2,
  Copy,
  Key,
} from 'lucide-react';
import { ApiError, setCsrfToken } from '../api/client';
import { authApi, invitationsApi } from '../api/endpoints';
import { Button, Card, ConfirmDialog } from '../components/ui/Primitives';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDate } from '../utils/format';
import type { CurrencyCode, ThemePreference } from '../types';

export function SettingsPage() {
  const { user, refreshUser, applyTheme, logout } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  // Profile state
  const [name, setName] = useState(user?.name ?? '');
  const [currency, setCurrency] = useState<CurrencyCode>(user?.currencyPreference ?? 'INR');
  const [theme, setTheme] = useState<ThemePreference>(user?.themePreference ?? 'light');

  // Password change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  // 2FA state
  const [totpSetup, setTotpSetup] = useState<{ qrCodeDataUrl: string; manualSecret: string } | null>(
    null
  );
  const [totpCode, setTotpCode] = useState('');
  const [backupCodes, setBackupCodes] = useState<string[] | null>(null);
  const [disablePassword, setDisablePassword] = useState('');
  const [disableCode, setDisableCode] = useState('');

  // Invitations (admin only)
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'member' | 'admin'>('member');
  const [lastInviteUrl, setLastInviteUrl] = useState('');

  // Delete account
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');

  const sessionsQuery = useQuery({
    queryKey: ['sessions'],
    queryFn: authApi.sessions,
  });

  const invitationsQuery = useQuery({
    queryKey: ['invitations'],
    queryFn: invitationsApi.list,
    enabled: user?.role === 'admin',
  });

  const profileMutation = useMutation({
    mutationFn: () =>
      authApi.updateProfile({
        name: name.trim(),
        currencyPreference: currency,
        themePreference: theme,
      }),
    onSuccess: async () => {
      applyTheme(theme);
      await refreshUser();
      showToast('Profile settings saved');
    },
    onError: (err) =>
      showToast(err instanceof ApiError ? err.message : 'Failed to update profile', 'error'),
  });

  const passwordMutation = useMutation({
    mutationFn: () => authApi.changePassword({ currentPassword, newPassword }),
    onSuccess: (res) => {
      setCsrfToken(res.csrfToken);
      setCurrentPassword('');
      setNewPassword('');
      void queryClient.invalidateQueries({ queryKey: ['sessions'] });
      showToast('Password updated and other sessions signed out');
    },
    onError: (err) =>
      showToast(err instanceof ApiError ? err.message : 'Failed to change password', 'error'),
  });

  const setup2faMutation = useMutation({
    mutationFn: authApi.setup2fa,
    onSuccess: (data) => setTotpSetup(data),
    onError: () => showToast('Could not initiate 2FA setup', 'error'),
  });

  const enable2faMutation = useMutation({
    mutationFn: () => authApi.enable2fa(totpCode),
    onSuccess: async (data) => {
      setBackupCodes(data.backupCodes);
      setTotpSetup(null);
      setTotpCode('');
      await refreshUser();
      showToast('Two-factor authentication enabled');
    },
    onError: (err) =>
      showToast(err instanceof ApiError ? err.message : 'Invalid 2FA code', 'error'),
  });

  const disable2faMutation = useMutation({
    mutationFn: () => authApi.disable2fa({ password: disablePassword, code: disableCode }),
    onSuccess: async () => {
      setDisablePassword('');
      setDisableCode('');
      await refreshUser();
      showToast('Two-factor authentication disabled');
    },
    onError: (err) =>
      showToast(err instanceof ApiError ? err.message : 'Could not disable 2FA', 'error'),
  });

  const revokeSessionMutation = useMutation({
    mutationFn: (id: string) => authApi.revokeSession(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['sessions'] });
      showToast('Session revoked');
    },
  });

  const revokeOthersMutation = useMutation({
    mutationFn: authApi.revokeOtherSessions,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['sessions'] });
      showToast('Signed out from all other devices');
    },
  });

  const createInviteMutation = useMutation({
    mutationFn: () => invitationsApi.create({ email: inviteEmail, role: inviteRole }),
    onSuccess: (res) => {
      setInviteEmail('');
      setLastInviteUrl(res.inviteUrl);
      void queryClient.invalidateQueries({ queryKey: ['invitations'] });
      showToast('Invitation created');
    },
    onError: (err) =>
      showToast(err instanceof ApiError ? err.message : 'Could not create invitation', 'error'),
  });

  const deleteInviteMutation = useMutation({
    mutationFn: (id: string) => invitationsApi.delete(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['invitations'] });
      showToast('Invitation revoked');
    },
  });

  const deleteAccountMutation = useMutation({
    mutationFn: () => authApi.deleteAccount(deletePassword),
    onSuccess: async () => {
      await logout();
      navigate('/login');
    },
    onError: (err) =>
      showToast(err instanceof ApiError ? err.message : 'Could not delete account', 'error'),
  });

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
          Profile & Settings
        </h1>
        <p className="text-sm text-stone-500 dark:text-stone-400">
          Manage your account preferences, security, active devices, and invitations.
        </p>
      </div>

      {/* Profile & Preferences */}
      <Card className="p-6 space-y-4">
        <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
          Account & Preferences
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
              Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
              Email
            </label>
            <input
              type="email"
              disabled
              value={user?.email ?? ''}
              className="w-full rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900/50 px-3.5 py-2 text-sm text-stone-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
              Currency
            </label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-sm"
            >
              <option value="INR">Indian Rupee (₹ INR)</option>
              <option value="USD">US Dollar ($ USD)</option>
              <option value="EUR">Euro (€ EUR)</option>
              <option value="GBP">British Pound (£ GBP)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
              Theme
            </label>
            <select
              value={theme}
              onChange={(e) => setTheme(e.target.value as ThemePreference)}
              className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-sm"
            >
              <option value="light">Light</option>
              <option value="dark">Dark</option>
              <option value="system">System Default</option>
            </select>
          </div>
        </div>
        <div className="flex justify-end">
          <Button
            onClick={() => profileMutation.mutate()}
            disabled={profileMutation.isPending}
          >
            {profileMutation.isPending ? 'Saving...' : 'Save Preferences'}
          </Button>
        </div>
      </Card>

      {/* Change Password */}
      <Card className="p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Key className="h-4 w-4 text-[#8B1E3F]" />
          <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
            Change Password
          </h2>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            passwordMutation.mutate();
          }}
          className="grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          <input
            type="password"
            required
            placeholder="Current password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3.5 py-2 text-sm"
          />
          <input
            type="password"
            required
            minLength={10}
            placeholder="New password (min 10 chars)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3.5 py-2 text-sm"
          />
          <div className="sm:col-span-2 flex justify-end">
            <Button type="submit" disabled={passwordMutation.isPending}>
              {passwordMutation.isPending ? 'Updating...' : 'Update Password'}
            </Button>
          </div>
        </form>
      </Card>

      {/* Two-Factor Authentication */}
      <Card className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#8B1E3F]" />
            <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
              Two-Factor Authentication (TOTP)
            </h2>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
              user?.totpEnabled
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                : 'bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-400'
            }`}
          >
            {user?.totpEnabled ? 'Enabled' : 'Disabled'}
          </span>
        </div>

        {!user?.totpEnabled && !totpSetup && (
          <Button
            variant="secondary"
            onClick={() => setup2faMutation.mutate()}
            disabled={setup2faMutation.isPending}
          >
            Set up Authenticator App
          </Button>
        )}

        {totpSetup && (
          <div className="space-y-4 rounded-xl border border-stone-200 dark:border-stone-800 p-4">
            <p className="text-sm text-stone-600 dark:text-stone-300">
              Scan this QR code with Google Authenticator, Authy, or 1Password, then enter the 6-digit code below.
            </p>
            <img
              src={totpSetup.qrCodeDataUrl}
              alt="2FA QR Code"
              className="h-40 w-40 rounded-xl border border-stone-200 bg-white p-2"
            />
            <p className="text-xs text-stone-500">
              Manual key: <code className="font-mono">{totpSetup.manualSecret}</code>
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="123456"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
                className="rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3.5 py-2 text-sm"
              />
              <Button
                onClick={() => enable2faMutation.mutate()}
                disabled={enable2faMutation.isPending}
              >
                Verify & Enable
              </Button>
            </div>
          </div>
        )}

        {backupCodes && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-900/60 p-4 space-y-2">
            <p className="text-xs font-semibold text-amber-900 dark:text-amber-200">
              Save these backup codes in a safe place (shown only once):
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs">
              {backupCodes.map((c) => (
                <span key={c} className="rounded bg-white/80 dark:bg-stone-900 px-2 py-1 text-center">
                  {c}
                </span>
              ))}
            </div>
          </div>
        )}

        {user?.totpEnabled && (
          <div className="flex flex-wrap gap-2 items-center">
            <input
              type="password"
              placeholder="Current password"
              value={disablePassword}
              onChange={(e) => setDisablePassword(e.target.value)}
              className="rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="6-digit 2FA code"
              value={disableCode}
              onChange={(e) => setDisableCode(e.target.value)}
              className="rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-sm"
            />
            <Button
              variant="danger"
              size="sm"
              onClick={() => disable2faMutation.mutate()}
              disabled={disable2faMutation.isPending}
            >
              Disable 2FA
            </Button>
          </div>
        )}
      </Card>

      {/* Active Sessions */}
      <Card className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MonitorSmartphone className="h-4 w-4 text-[#8B1E3F]" />
            <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
              Active Sessions
            </h2>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => revokeOthersMutation.mutate()}
            disabled={revokeOthersMutation.isPending}
          >
            Log out other devices
          </Button>
        </div>

        <div className="divide-y divide-stone-100 dark:divide-stone-800">
          {(sessionsQuery.data?.sessions ?? []).map((s) => (
            <div key={s.id} className="flex items-center justify-between py-3 gap-4 text-sm">
              <div className="min-w-0">
                <p className="truncate font-medium text-stone-800 dark:text-stone-200">
                  {s.userAgent}
                  {s.isCurrent && (
                    <span className="ml-2 rounded-full bg-[#F8EAEE] dark:bg-[#8B1E3F]/25 px-2 py-0.5 text-[10px] font-semibold text-[#8B1E3F] dark:text-rose-200">
                      This device
                    </span>
                  )}
                </p>
                <p className="text-xs text-stone-500">
                  IP: {s.ipAddress} • Last active: {formatDate(s.lastActiveAt)}
                </p>
              </div>
              {!s.isCurrent && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => revokeSessionMutation.mutate(s.id)}
                >
                  Revoke
                </Button>
              )}
            </div>
          ))}
        </div>
      </Card>

      {/* Admin Invitations */}
      {user?.role === 'admin' && (
        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-[#8B1E3F]" />
            <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
              Household Invitations (Admin)
            </h2>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              createInviteMutation.mutate();
            }}
            className="flex flex-wrap gap-2"
          >
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="Invite family member email"
              className="flex-1 min-w-[200px] rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3.5 py-2 text-sm"
            />
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as 'member' | 'admin')}
              className="rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-sm"
            >
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
            <Button type="submit" disabled={createInviteMutation.isPending}>
              Send Invite
            </Button>
          </form>

          {lastInviteUrl && (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 px-3 py-2 text-xs">
              <span className="truncate font-mono">{lastInviteUrl}</span>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(lastInviteUrl);
                  showToast('Invite link copied');
                }}
                className="inline-flex items-center gap-1 font-medium text-[#8B1E3F] shrink-0"
              >
                <Copy className="h-3.5 w-3.5" /> Copy
              </button>
            </div>
          )}

          <div className="divide-y divide-stone-100 dark:divide-stone-800">
            {(invitationsQuery.data?.invitations ?? []).map((inv) => (
              <div key={inv.id} className="flex items-center justify-between py-2.5 text-sm">
                <div>
                  <p className="font-medium text-stone-800 dark:text-stone-200">
                    {inv.email}{' '}
                    <span className="text-xs text-stone-400">({inv.role})</span>
                  </p>
                  <p className="text-xs text-stone-500">
                    {inv.usedAt
                      ? `Accepted ${formatDate(inv.usedAt)}`
                      : `Expires ${formatDate(inv.expiresAt)}`}
                  </p>
                </div>
                {!inv.usedAt && (
                  <button
                    type="button"
                    onClick={() => deleteInviteMutation.mutate(inv.id)}
                    className="rounded-lg p-1.5 text-stone-400 hover:text-red-600"
                    aria-label="Revoke invitation"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Danger Zone: Account Deletion */}
      <Card className="p-6 border-red-200 dark:border-red-900/50 space-y-3">
        <h2 className="text-base font-semibold text-red-700 dark:text-red-400">
          Delete Account
        </h2>
        <p className="text-xs text-stone-600 dark:text-stone-400">
          Permanently deletes your account, private transactions, budgets, and savings goals. This cannot be undone.
        </p>
        <div className="flex flex-wrap gap-2 items-center">
          <input
            type="password"
            placeholder="Confirm with your password"
            value={deletePassword}
            onChange={(e) => setDeletePassword(e.target.value)}
            className="rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3.5 py-2 text-sm"
          />
          <Button
            variant="danger"
            disabled={!deletePassword}
            onClick={() => setDeleteDialogOpen(true)}
          >
            Delete My Account
          </Button>
        </div>
      </Card>

      <ConfirmDialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        onConfirm={() => deleteAccountMutation.mutate()}
        title="Permanently Delete Account"
        description="All of your private financial records will be permanently erased. Are you absolutely sure?"
        confirmLabel="Yes, Delete Forever"
        loading={deleteAccountMutation.isPending}
      />
    </div>
  );
}
