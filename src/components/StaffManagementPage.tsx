import React, { useCallback, useEffect, useState } from 'react';
import { Copy, KeyRound, RefreshCw, UserPlus, UserRound, UserX } from 'lucide-react';
import { DairyFarmMembership, StaffPermission } from '../types/dairy';
import { createFarmStaff, fetchFarmStaff, updateFarmStaff } from '../lib/supabase';

const permissionOptions: { key: StaffPermission; title: string; detail: string }[] = [
  { key: 'milk_collection', title: 'Sell', detail: 'Daily milk collection entries' },
  { key: 'production', title: 'Production', detail: 'Cow-wise daily milk production and records' },
  { key: 'cattle', title: 'Cattle', detail: 'Cattle, calves, breeding, and health records' },
  { key: 'expenses', title: 'Expenses', detail: 'Farm expense records' },
  { key: 'reports', title: 'Reports', detail: 'Farm reports and records' },
  { key: 'inventory', title: 'Inventory', detail: 'Feed and supply inventory' },
];

const emptyPermissions: Partial<Record<StaffPermission, boolean>> = {};

export const StaffManagementPage: React.FC = () => {
  const [members, setMembers] = useState<DairyFarmMembership[]>([]);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [createdCredentials, setCreatedCredentials] = useState<{ username: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [permissions, setPermissions] = useState(emptyPermissions);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  const loadMembers = useCallback(async () => {
    setIsLoading(true);
    const result = await fetchFarmStaff();
    setMembers(result.members);
    if (result.error) {
      setIsError(true);
      setMessage(result.error);
    }
    setIsLoading(false);
  }, []);

  useEffect(() => { void loadMembers(); }, [loadMembers]);

  const setFeedback = (text: string, error = false) => {
    setIsError(error);
    setMessage(text);
  };

  const handleCreateStaff = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    setMessage('');
    const newCredentials = { username: username.trim().toLowerCase(), password };
    const result = await createFarmStaff(newCredentials.username, password, permissions);
    setIsSaving(false);
    if (result.error) {
      setFeedback(result.error, true);
      return;
    }
    setCreatedCredentials(newCredentials);
    setCopied(false);
    setUsername('');
    setPassword('');
    setPermissions(emptyPermissions);
    setFeedback('Staff account created. Share the login details manually; no email was sent.');
    await loadMembers();
  };

  const generatePassword = () => {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%';
    const random = crypto.getRandomValues(new Uint8Array(16));
    setPassword(Array.from(random, value => alphabet[value % alphabet.length]).join(''));
  };

  const copyCredentials = async () => {
    if (!createdCredentials) return;
    try {
      await navigator.clipboard.writeText(`Username: ${createdCredentials.username}\nPassword: ${createdCredentials.password}`);
      setCopied(true);
    } catch {
      setFeedback('Clipboard access is unavailable. Select and copy the login details shown below.', true);
    }
  };

  const handlePermissionChange = async (member: DairyFarmMembership, key: StaffPermission, enabled: boolean) => {
    const nextPermissions = { ...member.permissions, [key]: enabled };
    setMembers(current => current.map(item => item.user_id === member.user_id ? { ...item, permissions: nextPermissions } : item));
    const result = await updateFarmStaff(member.user_id, { permissions: nextPermissions });
    if (result.error) {
      setFeedback(result.error, true);
      await loadMembers();
    } else setFeedback(`Permissions updated for ${member.email}.`);
  };

  const handleDeactivate = async (member: DairyFarmMembership) => {
    const result = await updateFarmStaff(member.user_id, { is_active: false });
    if (result.error) setFeedback(result.error, true);
    else {
      setFeedback(`${member.email} has been deactivated.`);
      await loadMembers();
    }
  };

  const activeMembers = members.filter(member => member.is_active);
  const activeStaff = activeMembers.filter(member => member.role === 'staff');
  const remainingStaff = Math.max(0, 2 - activeStaff.length);

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <section className="rounded-2xl border border-ink-200 bg-white p-5 shadow-panel sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-ink-900">Farm team</h3>
            <p className="mt-1 text-sm text-ink-500">Create staff login details here and share them yourself. No invitation email is sent.</p>
          </div>
          <span className="rounded-full bg-pooja-50 px-3 py-1 text-xs font-semibold text-pooja-700">{activeMembers.length} / 3 active users</span>
        </div>
        {isLoading ? <p className="mt-5 text-sm text-ink-500">Loading team…</p> : (
          <div className="mt-5 divide-y divide-ink-100">
            {members.map(member => (
              <div key={member.user_id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${member.role === 'admin' ? 'bg-pooja-50 text-pooja-700' : 'bg-dairy-50 text-dairy-700'}`}>
                      <UserRound className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink-900">{member.email}</p>
                      <p className="text-xs capitalize text-ink-500">{member.role}{member.is_active ? '' : ' · Deactivated'}</p>
                    </div>
                  </div>
                  {member.role === 'staff' && member.is_active && (
                    <button type="button" onClick={() => void handleDeactivate(member)} className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50">
                      <UserX className="h-3.5 w-3.5" /> Deactivate
                    </button>
                  )}
                </div>
                {member.role === 'staff' && member.is_active && (
                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 pl-[52px]">
                    {permissionOptions.map(option => (
                      <label key={option.key} className="inline-flex items-center gap-1.5 text-xs text-ink-600">
                        <input type="checkbox" checked={member.permissions[option.key] === true} onChange={event => void handlePermissionChange(member, option.key, event.target.checked)} className="accent-pooja-600" />
                        {option.title}
                      </label>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {!members.length && <p className="py-3 text-sm text-ink-500">No farm team accounts were found.</p>}
          </div>
        )}
      </section>

      {remainingStaff > 0 && (
        <section className="rounded-2xl border border-ink-200 bg-white p-5 shadow-panel sm:p-6">
          <div className="flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-pooja-700" />
            <h3 className="text-base font-semibold text-ink-900">Create staff login</h3>
          </div>
          <p className="mt-1 text-sm text-ink-500">{remainingStaff} staff seat{remainingStaff === 1 ? '' : 's'} available. Set a password here, then copy the details to share.</p>
          <form onSubmit={handleCreateStaff} className="mt-5 space-y-5">
            <label className="block text-sm font-medium text-ink-700">
              Staff username
              <input type="text" autoComplete="off" required minLength={3} maxLength={32} pattern="[a-zA-Z0-9][a-zA-Z0-9._-]{2,31}" value={username} onChange={event => setUsername(event.target.value)} placeholder="e.g. raju" className="mt-1.5 w-full rounded-xl border border-ink-200 px-3 py-2.5 text-sm outline-none focus:border-pooja-500" />
              <span className="mt-1 block text-xs font-normal text-ink-500">Use 3–32 letters, numbers, dots, underscores, or hyphens. No email needed.</span>
            </label>
            <label className="block text-sm font-medium text-ink-700">
              Staff password
              <div className="mt-1.5 flex gap-2">
                <input type="text" autoComplete="new-password" required minLength={8} value={password} onChange={event => setPassword(event.target.value)} placeholder="Create or generate a password" className="min-w-0 flex-1 rounded-xl border border-ink-200 px-3 py-2.5 text-sm outline-none focus:border-pooja-500" />
                <button type="button" onClick={generatePassword} className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-ink-200 px-3 py-2 text-xs font-semibold text-ink-700 hover:bg-ink-50"><RefreshCw className="h-3.5 w-3.5" />Generate</button>
              </div>
              <span className="mt-1 block text-xs font-normal text-ink-500">At least 8 characters. Staff will log in with this username and password.</span>
            </label>
            <fieldset>
              <legend className="text-sm font-semibold text-ink-800">Permissions</legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {permissionOptions.map(option => (
                  <label key={option.key} className="flex cursor-pointer items-start gap-3 rounded-xl border border-ink-100 p-3 hover:bg-ink-50">
                    <input type="checkbox" checked={permissions[option.key] === true} onChange={event => setPermissions(current => ({ ...current, [option.key]: event.target.checked }))} className="mt-0.5 accent-pooja-600" />
                    <span><span className="block text-sm font-semibold text-ink-800">{option.title}</span><span className="mt-0.5 block text-xs text-ink-500">{option.detail}</span></span>
                  </label>
                ))}
              </div>
            </fieldset>
            <button type="submit" disabled={isSaving} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-pooja-700 px-4 py-2 text-sm font-semibold text-white hover:bg-pooja-800 disabled:opacity-60">
              <UserPlus className="h-4 w-4" /> {isSaving ? 'Creating account…' : 'Create staff account'}
            </button>
          </form>
        </section>
      )}
      {createdCredentials && (
        <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-emerald-950"><KeyRound className="h-4 w-4" />Staff login details</h3>
              <p className="mt-1 text-xs text-emerald-800">Copy and share these details privately. The password is only shown here after account creation.</p>
            </div>
            <button type="button" onClick={() => void copyCredentials()} className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"><Copy className="h-3.5 w-3.5" />{copied ? 'Copied' : 'Copy login details'}</button>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-emerald-200 bg-white px-3 py-2"><span className="block text-[11px] font-semibold uppercase tracking-wide text-ink-400">Username</span><span className="mt-1 block break-all text-sm font-semibold text-ink-900">{createdCredentials.username}</span></div>
            <div className="rounded-xl border border-emerald-200 bg-white px-3 py-2"><span className="block text-[11px] font-semibold uppercase tracking-wide text-ink-400">Password</span><span className="mt-1 block break-all font-mono text-sm font-semibold text-ink-900">{createdCredentials.password}</span></div>
          </div>
        </section>
      )}
      {message && <p className={`text-sm ${isError ? 'text-rose-700' : 'text-emerald-700'}`} role="status">{message}</p>}
    </div>
  );
};
