import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  DairyExpense,
  DairyExpenseInput,
  MilkEntry,
  MilkEntryInput,
  RateSettings,
  CalfRecord,
  CalfRecordInput,
  CowBreedingRecord,
  CowBreedingInput,
  CowBreedingAttempt,
  CowBreedingAttemptInput,
  CowHealthRecord,
  CowHealthRecordInput,
  DairyFarmMembership,
  StaffPermission,
} from '../types/dairy';
import { calculateSNF, calculateMilkRate, calculateAmount, DEFAULT_RATE_SETTINGS } from './calculations';
import { DEFAULT_DEWORMING_INTERVAL_DAYS } from './calfData';
import {
  DEFAULT_COW_RATE_CHART,
  DEFAULT_BUFFALO_RATE_CHART,
  getStoredCowChart,
  getStoredBuffaloChart,
  saveStoredCowChart,
  saveStoredBuffaloChart
} from './rateChartData';

const STORAGE_KEY_ENTRIES = 'dairyflow_milk_entries';
const STORAGE_KEY_PENDING_ENTRIES = 'dairyflow_pending_milk_entries';
const STORAGE_KEY_SETTINGS = 'dairyflow_rate_settings';
const STORAGE_KEY_CONFIG = 'dairyflow_supabase_config';
const STORAGE_KEY_EXPENSES = 'dairyflow_expenses';
const STORAGE_KEY_CALVES = 'dairyflow_calves';
const STORAGE_KEY_BREEDING = 'dairyflow_cow_breeding';
const STORAGE_KEY_FARM_MEMBERSHIP = 'dairyflow_farm_membership';
const STORAGE_KEY_ACTIVE_FARM = 'dairyflow_active_farm_id';
const LEGACY_FARM_ID = '00000000-0000-4000-8000-000000000001';

function farmStorageKey(key: string): string {
  const farmId = localStorage.getItem(STORAGE_KEY_ACTIVE_FARM);
  return farmId ? `${key}:${farmId}` : key;
}

function activateFarmStorage(farmId: string): void {
  localStorage.setItem(STORAGE_KEY_ACTIVE_FARM, farmId);
  if (farmId !== LEGACY_FARM_ID) return;
  for (const key of [STORAGE_KEY_ENTRIES, STORAGE_KEY_PENDING_ENTRIES, STORAGE_KEY_SETTINGS, STORAGE_KEY_EXPENSES, STORAGE_KEY_CALVES, STORAGE_KEY_BREEDING, STORAGE_KEY_HERD_COWS, 'dairyflow_chart_cow', 'dairyflow_chart_buffalo']) {
    const farmKey = `${key}:${farmId}`;
    const legacyValue = localStorage.getItem(key);
    if (legacyValue && !localStorage.getItem(farmKey)) localStorage.setItem(farmKey, legacyValue);
  }
}

export async function fetchMyFarmMembership(): Promise<{ membership: DairyFarmMembership | null; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { membership: null };
  const { data: { user }, error: userError } = await client.auth.getUser();
  if (userError || !user) return { membership: null, error: userError?.message };
  const { data, error } = await client
    .from('dairy_farm_memberships')
    .select('farm_id,user_id,email,role,permissions,is_active,dairy_farms!inner(name)')
    .eq('user_id', user.id)
    .maybeSingle();
  if (error) return { membership: null, error: error.message };
  if (!data) return { membership: null };
  const farm = data.dairy_farms as unknown as { name: string };
  const membership: DairyFarmMembership = {
    farm_id: String(data.farm_id),
    farm_name: farm.name,
    user_id: String(data.user_id),
    email: String(data.email),
    role: data.role as DairyFarmMembership['role'],
    permissions: (data.permissions ?? {}) as Partial<Record<StaffPermission, boolean>>,
    is_active: Boolean(data.is_active),
  };
  activateFarmStorage(membership.farm_id);
  localStorage.setItem(STORAGE_KEY_FARM_MEMBERSHIP, JSON.stringify(membership));
  return { membership };
}

export async function createMyDairyFarm(name: string, location = '', phone = ''): Promise<{ error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { error: 'Connect Supabase before creating a dairy farm.' };
  const { error } = await client.rpc('create_my_dairy_farm', {
    farm_name: name.trim(),
    farm_location: location.trim(),
    farm_phone: phone.trim(),
  });
  return error ? { error: error.message } : {};
}

export interface DairyFarmDetails {
  id: string;
  name: string;
  location: string;
  phone: string;
}

export async function fetchMyDairyFarmDetails(farmId: string): Promise<{ data: DairyFarmDetails | null; error?: string }> {
  const client = getSupabaseClient();
  if (!client || !farmId) return { data: null };
  const { data, error } = await client
    .from('dairy_farms')
    .select('id,name,location,phone')
    .eq('id', farmId)
    .maybeSingle();
  if (error) return { data: null, error: error.message };
  if (!data) return { data: null };
  return {
    data: {
      id: String(data.id),
      name: String(data.name ?? ''),
      location: String(data.location ?? ''),
      phone: String(data.phone ?? ''),
    },
  };
}

export async function updateMyDairyFarmDetails(
  farmId: string,
  updates: { name: string; location: string; phone: string }
): Promise<{ success: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'Supabase is not configured.' };
  const { error } = await client
    .from('dairy_farms')
    .update({
      name: updates.name.trim(),
      location: updates.location.trim(),
      phone: updates.phone.trim(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', farmId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function savePreferredLanguageToAuth(lang: 'en' | 'hi'): Promise<{ success: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { success: false };
  try {
    const { data: { session } } = await client.auth.getSession();
    if (!session) return { success: false };
    const { error } = await client.auth.updateUser({ data: { preferred_language: lang } });
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function updateMyProfile(fullName: string): Promise<{ success: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'Supabase is not configured.' };
  const { error } = await client.auth.updateUser({ data: { full_name: fullName.trim() } });
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function updateMyPassword(newPassword: string): Promise<{ success: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'Supabase is not configured.' };
  const { error } = await client.auth.updateUser({ password: newPassword });
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function fetchFarmStaff(): Promise<{ members: DairyFarmMembership[]; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { members: [], error: 'Connect Supabase to manage staff.' };
  const { data: { user } } = await client.auth.getUser();
  if (!user) return { members: [], error: 'Sign in to manage staff.' };
  const { data: own, error: ownError } = await client
    .from('dairy_farm_memberships')
    .select('farm_id')
    .eq('user_id', user.id)
    .eq('is_active', true)
    .maybeSingle();
  if (ownError || !own) return { members: [], error: ownError?.message ?? 'No active dairy farm found.' };
  const { data, error } = await client
    .from('dairy_farm_memberships')
    .select('farm_id,user_id,email,role,permissions,is_active,dairy_farms!inner(name)')
    .eq('farm_id', own.farm_id)
    .order('created_at');
  if (error) return { members: [], error: error.message };
  return {
    members: (data ?? []).map(row => ({
      farm_id: String(row.farm_id),
      farm_name: (row.dairy_farms as unknown as { name: string }).name,
      user_id: String(row.user_id),
      email: String(row.email),
      role: row.role as DairyFarmMembership['role'],
      permissions: (row.permissions ?? {}) as Partial<Record<StaffPermission, boolean>>,
      is_active: Boolean(row.is_active),
    })),
  };
}

export async function createFarmStaff(username: string, password: string, permissions: Partial<Record<StaffPermission, boolean>>) {
  const client = getSupabaseClient();
  if (!client) return { error: 'Connect Supabase to create staff accounts.' };
  const { data, error } = await client.functions.invoke('invite-farm-staff', { body: { username: username.trim().toLowerCase(), password, permissions } });
  if (error) {
    const context = error.context;
    if (context instanceof Response) {
      const detail = await context.clone().json().catch(() => null) as { error?: string } | null;
      if (detail?.error) return { error: detail.error };
    }
    return { error: error.message };
  }
  return data as { error?: string; username?: string; password?: string };
}

export async function updateFarmStaff(
  userId: string,
  updates: { permissions?: Partial<Record<StaffPermission, boolean>>; is_active?: boolean }
): Promise<{ error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { error: 'Connect Supabase to manage staff.' };
  const { error } = await client.from('dairy_farm_memberships').update(updates).eq('user_id', userId).eq('role', 'staff');
  return error ? { error: error.message } : {};
}

const normalizeCowName = (value: string): string => {
  const normalized = value.trim().toUpperCase();
  return /^SHEET-G(?:1|2|3|4|6|7|8)$/.test(normalized) ? normalized.slice('SHEET-'.length) : normalized;
};

async function getCowNameById(client: SupabaseClient): Promise<Map<string, string>> {
  const { data, error } = await client.from('cows').select('id, name');
  if (error) throw new Error(error.message);
  return new Map((data ?? []).map(cow => [String(cow.id), normalizeCowName(String(cow.name))]));
}

export type MilkRateCharts = {
  cow: Record<number, Record<string, number>>;
  buffalo: Record<number, Record<string, number>>;
};

export interface CowProfileRecord {
  id: string;
  name: string;
}

export interface CowMilkRecord {
  id: string;
  cow_id: string;
  date: string;
  session: 'morning' | 'evening';
  quantity: number;
}

export async function fetchExpenses(): Promise<{ data: DairyExpense[]; isLocal: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { data: getLocalExpenses(), isLocal: true };

  try {
    const { data, error } = await client.from('expenses').select('*').order('date', { ascending: false });
    if (error) return { data: getLocalExpenses(), isLocal: true, error: error.message };
    return {
      data: (data ?? []).map(row => ({
        ...row,
        id: String(row.id),
        amount: Number(row.amount),
      })) as DairyExpense[],
      isLocal: false,
    };
  } catch (err) {
    return {
      data: getLocalExpenses(),
      isLocal: true,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function saveExpense(
  input: DairyExpenseInput
): Promise<{ success: boolean; data?: DairyExpense; error?: string }> {
  const now = new Date().toISOString();
  const existing = input.id ? getLocalExpenses().find(expense => expense.id === input.id) : undefined;
  const expense: DairyExpense = {
    ...input,
    id: input.id || `expense-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    payment_mode: input.payment_mode || 'cash',
    created_at: existing?.created_at || now,
    updated_at: now,
  };

  const client = getSupabaseClient();
  if (!client) {
    saveLocalExpense(expense);
    return { success: true, data: expense };
  }

  try {
    const { data, error } = await client.from('expenses').upsert(expense).select('*').single();
    if (error) return { success: false, error: error.message };
    return { success: true, data: { ...data, amount: Number(data.amount) } as DairyExpense };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function deleteExpense(id: string): Promise<{ success: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) {
    saveLocalExpenses(getLocalExpenses().filter(expense => expense.id !== id));
    return { success: true };
  }

  try {
    const { error } = await client.from('expenses').delete().eq('id', id);
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

function getLocalExpenses(): DairyExpense[] {
  try {
    const stored = localStorage.getItem(farmStorageKey(STORAGE_KEY_EXPENSES));
    return stored ? JSON.parse(stored) as DairyExpense[] : [];
  } catch {
    return [];
  }
}

function saveLocalExpenses(expenses: DairyExpense[]): void {
  localStorage.setItem(farmStorageKey(STORAGE_KEY_EXPENSES), JSON.stringify(expenses));
}

function saveLocalExpense(expense: DairyExpense): void {
  const expenses = getLocalExpenses();
  const existingIndex = expenses.findIndex(item => item.id === expense.id);
  if (existingIndex >= 0) expenses[existingIndex] = expense;
  else expenses.unshift(expense);
  saveLocalExpenses(expenses);
}

// -----------------------------------------------------------------------------
// Calf records are stored in Supabase. Existing local records are migrated once.
// -----------------------------------------------------------------------------

async function migrateLocalCalves(client: SupabaseClient): Promise<string | undefined> {
  let stored: string | null;
  try {
    stored = localStorage.getItem(farmStorageKey(STORAGE_KEY_CALVES));
  } catch {
    return 'Could not read existing calf records from this browser.';
  }
  if (!stored) return undefined;

  let localCalves: CalfRecord[];
  try {
    localCalves = JSON.parse(stored) as CalfRecord[];
    if (!Array.isArray(localCalves)) throw new Error('Invalid calf data format.');
  } catch {
    return 'Existing calf records could not be parsed. The local copy was kept.';
  }

  const demoIds = new Set(['calf-g1-01', 'calf-g2-01', 'calf-g4-01', 'calf-g6-01', 'calf-g1-old']);
  const userCalves = localCalves.filter(calf => !demoIds.has(calf.id));
  const { data: remoteCalves, error: fetchError } = await client
    .from('calves').select('id, tag_number');
  if (fetchError) return fetchError.message;

  const remoteIds = new Set((remoteCalves ?? []).map(calf => String(calf.id)));
  const remoteTags = new Set((remoteCalves ?? []).map(calf => String(calf.tag_number).trim().toLowerCase()));

  for (const localCalf of userCalves) {
    if (remoteIds.has(localCalf.id) || remoteTags.has(localCalf.tag_number.trim().toLowerCase())) continue;

    const legacy = localCalf as CalfRecord & { deworming_date?: string; deworming_dates?: string[] };
    const currentCalf = { ...legacy };
    delete currentCalf.deworming_date;
    delete currentCalf.deworming_dates;
    const oldDewormingDates = legacy.deworming_dates?.length
      ? legacy.deworming_dates
      : legacy.deworming_date ? [legacy.deworming_date] : [];
    const calfToInsert = {
      ...currentCalf,
      dewormings: localCalf.dewormings?.length
        ? localCalf.dewormings
        : oldDewormingDates.map(date => ({ date })),
      deworming_interval_days: localCalf.deworming_interval_days ?? DEFAULT_DEWORMING_INTERVAL_DAYS,
    };
    const { error } = await client.from('calves').insert(calfToInsert);
    if (error) return `Could not migrate calf ${localCalf.tag_number}: ${error.message}`;
    remoteIds.add(localCalf.id);
    remoteTags.add(localCalf.tag_number.trim().toLowerCase());
  }

  try {
    localStorage.removeItem(farmStorageKey(STORAGE_KEY_CALVES));
  } catch {
    return 'Calves were copied to Supabase, but the old browser copy could not be removed.';
  }
  return undefined;
}

export async function fetchCalves(): Promise<{ data: CalfRecord[]; isLocal: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { data: [], isLocal: false, error: 'Supabase is not configured.' };

  try {
    const migrationError = await migrateLocalCalves(client);
    const [calvesResult, cowNames] = await Promise.all([
      client.from('calves').select('*').order('dob', { ascending: false }),
      getCowNameById(client),
    ]);
    const { data, error } = calvesResult;
    if (error) return { data: [], isLocal: false, error: error.message };
    return {
      data: (data ?? []).map(row => ({
        ...row,
        mother_id: cowNames.get(String(row.mother_id)) ?? normalizeCowName(String(row.mother_id)),
        birth_weight: row.birth_weight == null ? undefined : Number(row.birth_weight),
        current_weight: row.current_weight == null ? undefined : Number(row.current_weight),
        milk_intake_liters: row.milk_intake_liters == null ? undefined : Number(row.milk_intake_liters),
        deworming_interval_days: row.deworming_interval_days == null ? undefined : Number(row.deworming_interval_days),
        dewormings: row.dewormings ?? [],
      })) as CalfRecord[],
      isLocal: false,
      error: migrationError,
    };
  } catch (err) {
    return { data: [], isLocal: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function saveCalf(
  input: CalfRecordInput
): Promise<{ success: boolean; data?: CalfRecord; error?: string }> {
  const now = new Date().toISOString();
  const calf: CalfRecord = {
    id: input.id || `calf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    tag_number: input.tag_number.trim(),
    name: input.name?.trim() || input.tag_number.trim(),
    mother_id: input.mother_id,
    gender: input.gender,
    breed: input.breed,
    dob: input.dob,
    birth_weight: input.birth_weight,
    current_weight: input.current_weight,
    sire_details: input.sire_details,
    stage: input.stage || 'milk_fed',
    health_status: input.health_status || 'healthy',
    milk_intake_liters: input.milk_intake_liters,
    feed_type: input.feed_type || 'milk_and_starter',
    colostrum_fed: input.colostrum_fed !== false,
    dewormings: input.dewormings ?? [],
    next_deworming_date: input.next_deworming_date,
    deworming_interval_days: input.deworming_interval_days ?? DEFAULT_DEWORMING_INTERVAL_DAYS,
    vaccines_given: input.vaccines_given,
    notes: input.notes,
    updated_at: now,
  };

  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'Supabase is not configured. Calf records were not saved.' };

  try {
    const { data, error } = input.id
      ? await client.from('calves').update(calf).eq('id', calf.id).select('*').single()
      : await client.from('calves').insert({ ...calf, created_at: now }).select('*').single();
    if (error) return { success: false, error: error.message };
    return { success: true, data: {
      ...data,
      birth_weight: data.birth_weight == null ? undefined : Number(data.birth_weight),
      current_weight: data.current_weight == null ? undefined : Number(data.current_weight),
      milk_intake_liters: data.milk_intake_liters == null ? undefined : Number(data.milk_intake_liters),
      deworming_interval_days: data.deworming_interval_days == null ? undefined : Number(data.deworming_interval_days),
      dewormings: data.dewormings ?? [],
    } as CalfRecord };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function deleteCalf(id: string): Promise<{ success: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'Supabase is not configured. Calf records were not deleted.' };

  try {
    const { error } = await client.from('calves').delete().eq('id', id);
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

// -----------------------------------------------------------------------------
// Cow breeding records are stored in Supabase; existing browser data is migrated once.
// -----------------------------------------------------------------------------

async function migrateLocalBreedingRecords(client: SupabaseClient): Promise<string | undefined> {
  let stored: string | null;
  try {
    stored = localStorage.getItem(farmStorageKey(STORAGE_KEY_BREEDING));
  } catch {
    return 'Could not read existing mother/breeding records from this browser.';
  }
  if (!stored) return undefined;

  let localRecords: CowBreedingRecord[];
  try {
    localRecords = JSON.parse(stored) as CowBreedingRecord[];
    if (!Array.isArray(localRecords)) throw new Error('Invalid breeding data format.');
  } catch {
    return 'Existing mother/breeding records could not be parsed. The local copy was kept.';
  }

  const { data: remoteRecords, error: fetchError } = await client.from('cow_breeding').select('id, cow_id');
  if (fetchError) return fetchError.message;

  const remoteIds = new Set((remoteRecords ?? []).map(record => String(record.id)));
  const remoteCowIds = new Set((remoteRecords ?? []).map(record => String(record.cow_id)));
  for (const record of localRecords) {
    if (remoteIds.has(record.id) || remoteCowIds.has(record.cow_id)) continue;
    const { error } = await client.from('cow_breeding').insert(record);
    if (error) return `Could not migrate mother record ${record.cow_id}: ${error.message}`;
    remoteIds.add(record.id);
    remoteCowIds.add(record.cow_id);
  }

  try {
    localStorage.removeItem(farmStorageKey(STORAGE_KEY_BREEDING));
  } catch {
    return 'Mother/breeding records were copied to Supabase, but the old browser copy could not be removed.';
  }
  return undefined;
}

export async function fetchBreedingRecords(): Promise<{ data: CowBreedingRecord[]; isLocal: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { data: [], isLocal: false, error: 'Supabase is not configured.' };

  try {
    const migrationError = await migrateLocalBreedingRecords(client);
    const [breedingResult, cowNames] = await Promise.all([
      client.from('cow_breeding').select('*').order('last_calving_date', { ascending: false }),
      getCowNameById(client),
    ]);
    const { data, error } = breedingResult;
    if (error) return { data: [], isLocal: false, error: error.message };
    return {
      data: (data ?? []).map(row => ({
        ...row,
        cow_id: cowNames.get(String(row.cow_id)) ?? normalizeCowName(String(row.cow_id)),
      })) as CowBreedingRecord[],
      isLocal: false,
      error: migrationError,
    };
  } catch (err) {
    return { data: [], isLocal: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function saveBreedingRecord(
  input: CowBreedingInput
): Promise<{ success: boolean; data?: CowBreedingRecord; error?: string }> {
  const now = new Date().toISOString();
  const record: CowBreedingRecord = {
    id: input.id || `breed-${input.cow_id}-${Date.now()}`,
    cow_id: input.cow_id,
    last_calving_date: input.last_calving_date,
    status: input.status,
    last_heat_date: input.last_heat_date,
    ai_date: input.ai_date,
    ai_sire_code: input.ai_sire_code,
    ai_technician: input.ai_technician,
    pd_date: input.pd_date,
    is_pregnant: input.is_pregnant ?? (input.status === 'confirmed_pregnant'),
    expected_calving_date: input.expected_calving_date,
    expected_dry_date: input.expected_dry_date,
    next_heat_expected_date: input.next_heat_expected_date,
    notes: input.notes,
    updated_at: now,
  };

  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'Supabase is not configured. Mother/breeding data was not saved.' };

  try {
    // Look the row up by id first, then by cow_id. Use limit(1) instead of
    // maybeSingle so legacy duplicate rows cannot break the update.
    const runLookup = (column: 'id' | 'cow_id', value: string) =>
      client.from('cow_breeding').select('id, cow_id').eq(column, value)
        .order('updated_at', { ascending: false })
        .limit(1);

    // Look the row up by id first, then by cow_id. Use limit(1) instead of
    // maybeSingle so legacy duplicate rows cannot break the update.
    let matches: { id: string; cow_id: string }[] | null = null;
    if (input.id) {
      const byId = await runLookup('id', input.id);
      if (byId.error) return { success: false, error: byId.error.message };
      matches = byId.data;
      // If the id did not match (stale/duplicate data), fall back to cow_id.
      if (!matches?.length) {
        const byCow = await runLookup('cow_id', record.cow_id);
        if (byCow.error) return { success: false, error: byCow.error.message };
        matches = byCow.data;
      }
    } else {
      const byCow = await runLookup('cow_id', record.cow_id);
      if (byCow.error) return { success: false, error: byCow.error.message };
      matches = byCow.data;
    }
    const existing = matches?.[0];

    const result = existing
      ? await client.from('cow_breeding')
          .update({ ...record, id: existing.id, cow_id: existing.cow_id })
          .eq('id', existing.id)
          .select('*')
          .single()
      : await client.from('cow_breeding').insert({ ...record, created_at: now }).select('*').single();
    if (result.error) return { success: false, error: result.error.message };
    return { success: true, data: result.data as CowBreedingRecord };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function fetchBreedingAttempts(): Promise<{ data: CowBreedingAttempt[]; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { data: [], error: 'Supabase is not configured.' };

  try {
    const [attemptsResult, cowNames] = await Promise.all([
      client.from('cow_breeding_attempts').select('*').order('created_at', { ascending: false }),
      getCowNameById(client),
    ]);
    const { data, error } = attemptsResult;
    if (error) return { data: [], error: error.message };
    return {
      data: (data ?? []).map(row => ({
        ...row,
        cow_id: cowNames.get(String(row.cow_id)) ?? normalizeCowName(String(row.cow_id)),
      })) as CowBreedingAttempt[],
    };
  } catch (err) {
    return { data: [], error: err instanceof Error ? err.message : String(err) };
  }
}

export async function saveBreedingAttempt(
  input: CowBreedingAttemptInput
): Promise<{ success: boolean; data?: CowBreedingAttempt; error?: string }> {
  const now = new Date().toISOString();
  const record: CowBreedingAttempt = {
    id: input.id || `attempt-${input.cow_id}-${Date.now()}`,
    cow_id: input.cow_id,
    heat_date: input.heat_date,
    ai_date: input.ai_date,
    sire_code: input.sire_code,
    technician: input.technician,
    result: input.result,
    notes: input.notes,
    updated_at: now,
  };

  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'Supabase is not configured. Breeding attempt was not saved.' };

  try {
    const result = input.id
      ? await client.from('cow_breeding_attempts').update(record).eq('id', input.id).select('*').single()
      : await client.from('cow_breeding_attempts').insert({ ...record, created_at: now }).select('*').single();
    if (result.error) return { success: false, error: result.error.message };
    return { success: true, data: result.data as CowBreedingAttempt };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function deleteBreedingAttempt(id: string): Promise<{ success: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'Supabase is not configured. Breeding attempt was not deleted.' };

  try {
    const { error } = await client.from('cow_breeding_attempts').delete().eq('id', id);
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function deleteBreedingRecord(id: string): Promise<{ success: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'Supabase is not configured. Mother/breeding data was not deleted.' };

  try {
    const { error } = await client.from('cow_breeding').delete().eq('id', id);
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function fetchCowHealthRecords(): Promise<{ data: CowHealthRecord[]; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { data: [], error: 'Supabase is not configured.' };

  try {
    const [recordsResult, cowNames] = await Promise.all([
      client.from('cow_health_records').select('*').order('event_date', { ascending: false }),
      getCowNameById(client),
    ]);
    if (recordsResult.error) return { data: [], error: recordsResult.error.message };
    return {
      data: (recordsResult.data ?? []).map(row => ({
        ...row,
        cow_id: cowNames.get(String(row.cow_id)) ?? normalizeCowName(String(row.cow_id)),
      })) as CowHealthRecord[],
    };
  } catch (err) {
    return { data: [], error: err instanceof Error ? err.message : String(err) };
  }
}

export async function saveCowHealthRecord(
  input: CowHealthRecordInput
): Promise<{ success: boolean; data?: CowHealthRecord; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'Supabase is not configured.' };

  const now = new Date().toISOString();
  const record: CowHealthRecord = {
    id: input.id || `health-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    cow_id: input.cow_id,
    event_date: input.event_date,
    record_type: input.record_type,
    condition: input.condition,
    vaccine_name: input.vaccine_name,
    medicine: input.medicine,
    dosage: input.dosage,
    provider: input.provider,
    notes: input.notes,
    updated_at: now,
  };

  try {
    const result = input.id
      ? await client.from('cow_health_records').update(record).eq('id', input.id).select('*').single()
      : await client.from('cow_health_records').insert({ ...record, created_at: now }).select('*').single();
    if (result.error) return { success: false, error: result.error.message };
    return { success: true, data: result.data as CowHealthRecord };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function deleteCowHealthRecord(id: string): Promise<{ success: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'Supabase is not configured.' };

  try {
    const { error } = await client.from('cow_health_records').delete().eq('id', id);
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

const STORAGE_KEY_HERD_COWS = 'dairyflow_herd_cows';

// Explicitly added mother cows are stored in the shared cows table.
export async function fetchHerdCows(): Promise<{ data: string[]; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { data: [], error: 'Supabase is not configured.' };

  let localCows: string[] = [];
  try {
    const stored = localStorage.getItem(farmStorageKey(STORAGE_KEY_HERD_COWS));
    if (stored) {
      const parsed = JSON.parse(stored);
      if (!Array.isArray(parsed)) throw new Error('Invalid cow data format.');
      localCows = parsed.map(String).map(id => id.trim()).filter(Boolean);
    }
  } catch {
    return { data: [], error: 'Existing mother records could not be read. The local copy was kept.' };
  }

  try {
    const { data: rows, error } = await client.from('cows').select('id, name').order('name');
    if (error) return { data: [], error: error.message };

    const ids = new Set((rows ?? []).map(row => normalizeCowName(String(row.id))));
    const names = new Set((rows ?? []).map(row => normalizeCowName(String(row.name))));
    const normalizedNames = new Set(Array.from(names, name => name.toLowerCase()));
    for (const id of localCows) {
      const normalizedId = normalizeCowName(id);
      if (ids.has(normalizedId) || normalizedNames.has(normalizedId.toLowerCase())) continue;
      const { error: insertError } = await client.from('cows').insert({ id: normalizedId, name: normalizedId });
      if (insertError) return { data: Array.from(names), error: `Could not migrate mother ${id}: ${insertError.message}` };
      ids.add(normalizedId);
      names.add(normalizedId);
      normalizedNames.add(normalizedId.toLowerCase());
    }

    try {
      if (localStorage.getItem(farmStorageKey(STORAGE_KEY_HERD_COWS))) localStorage.removeItem(farmStorageKey(STORAGE_KEY_HERD_COWS));
    } catch {
      return { data: Array.from(names), error: 'Mother records were copied to Supabase, but the old browser copy could not be removed.' };
    }
    return { data: Array.from(names) };
  } catch (err) {
    return { data: [], error: err instanceof Error ? err.message : String(err) };
  }
}

// Adds a cow to the shared herd registry (ignores an existing ID).
export async function addHerdCow(cowId: string): Promise<{ success: boolean; id?: string; error?: string }> {
  const id = normalizeCowName(cowId);
  if (!id) return { success: false, error: 'Enter a cow name or tag.' };
  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'Supabase is not configured.' };

  try {
    const { data: rows, error: lookupError } = await client.from('cows').select('id, name');
    if (lookupError) return { success: false, error: lookupError.message };
    const existing = (rows ?? []).find(cow =>
      normalizeCowName(String(cow.id)).toLowerCase() === id.toLowerCase() ||
      normalizeCowName(String(cow.name)).toLowerCase() === id.toLowerCase()
    );
    if (existing) return { success: true, id: normalizeCowName(String(existing.name)) };

    const { data, error } = await client.from('cows').insert({ id, name: id }).select('id').single();
    if (error) return { success: false, error: error.message };
    return { success: true, id: String(data.id) };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function fetchCowCollection(): Promise<{ cows: CowProfileRecord[]; records: CowMilkRecord[]; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { cows: [], records: [], error: 'Supabase connection is required for cow data.' };

  try {
    const [cowsResult, recordsResult] = await Promise.all([
      client.from('cows').select('id, name').order('name'),
      client.from('cow_milk_records').select('id, cow_id, date, session, quantity').order('date', { ascending: false }),
    ]);
    if (cowsResult.error) return { cows: [], records: [], error: cowsResult.error.message };
    if (recordsResult.error) return { cows: [], records: [], error: recordsResult.error.message };

    return {
      cows: (cowsResult.data ?? []).map(row => ({ id: String(row.id), name: String(row.name) })),
      records: (recordsResult.data ?? []).map(row => ({
        id: String(row.id),
        cow_id: String(row.cow_id),
        date: String(row.date),
        session: row.session as 'morning' | 'evening',
        quantity: Number(row.quantity),
      })),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { cows: [], records: [], error: message };
  }
}

export async function createCowProfile(name: string): Promise<{ cow?: CowProfileRecord; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { error: 'Supabase connection is required to add a cow.' };
  try {
    const normalizedName = normalizeCowName(name);
    const { data: cows, error: lookupError } = await client.from('cows').select('id, name');
    if (lookupError) return { error: lookupError.message };
    const existing = (cows ?? []).find(cow =>
      normalizeCowName(String(cow.name)).toLowerCase() === normalizedName.toLowerCase() ||
      normalizeCowName(String(cow.id)).toLowerCase() === normalizedName.toLowerCase()
    );
    if (existing) return { cow: { id: String(existing.id), name: normalizedName } };

    // Cow IDs share the normalized name so the Cow Sheet and Calf Tracker use one ID.
    const id = normalizedName;
    const { data, error } = await client.from('cows')
      .insert({ id, name: normalizedName })
      .select('id, name')
      .single();
    if (error) return { error: error.message };
    return { cow: { id: String(data.id), name: String(data.name) } };
  } catch (err) {
    return { error: err instanceof Error ? err.message : String(err) };
  }
}

export async function deleteCowProfile(cowId: string): Promise<{ success: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'Supabase connection is required to delete a cow.' };
  try {
    const { error } = await client.from('cows').delete().eq('id', cowId);
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function saveCowMilkRecord(record: Omit<CowMilkRecord, 'id'>): Promise<{ record?: CowMilkRecord; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { error: 'Supabase connection is required to save cow milk.' };
  try {
    const id = typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `milk-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const { data, error } = await client.from('cow_milk_records')
      .upsert({ id, ...record }, { onConflict: 'farm_id,cow_id,date,session' })
      .select('id, cow_id, date, session, quantity')
      .single();
    if (error) return { error: error.message };
    return { record: {
      id: String(data.id), cow_id: String(data.cow_id), date: String(data.date),
      session: data.session as 'morning' | 'evening', quantity: Number(data.quantity),
    } };
  } catch (err) {
    return { error: err instanceof Error ? err.message : String(err) };
  }
}

export async function fetchRateCharts(): Promise<{ charts: MilkRateCharts; hasChart: boolean; error?: string }> {
  const client = getSupabaseClient();
  const localCharts = { cow: getStoredCowChart(), buffalo: getStoredBuffaloChart() };
  const localHasChart = Object.values(localCharts).some(chart => Object.values(chart).some(row => Object.keys(row).length > 0));
  const cloneChart = (chart: Record<number, Record<string, number>>) =>
    Object.fromEntries(Object.entries(chart).map(([clr, rates]) => [clr, { ...rates }]));
  const defaultCharts = { cow: cloneChart(DEFAULT_COW_RATE_CHART), buffalo: cloneChart(DEFAULT_BUFFALO_RATE_CHART) };
  if (!client) {
    if (!localHasChart) {
      saveStoredCowChart(defaultCharts.cow);
      saveStoredBuffaloChart(defaultCharts.buffalo);
    }
    return { charts: localHasChart ? localCharts : defaultCharts, hasChart: localHasChart };
  }

  const farmId = localStorage.getItem(STORAGE_KEY_ACTIVE_FARM);
  if (!farmId) return { charts: defaultCharts, hasChart: false };
  const { data: farm, error: farmError } = await client.from('dairy_farms').select('rate_chart_enabled').eq('id', farmId).maybeSingle();
  if (farmError) return { charts: localHasChart ? localCharts : defaultCharts, hasChart: localHasChart, error: farmError.message };
  if (!farm?.rate_chart_enabled) {
    saveStoredCowChart(defaultCharts.cow);
    saveStoredBuffaloChart(defaultCharts.buffalo);
    return { charts: defaultCharts, hasChart: false };
  }

  const { data, error } = await client.from('rate_charts').select('milk_type, clr, fat, rate');
  if (error) return { charts: localHasChart ? localCharts : defaultCharts, hasChart: localHasChart, error: error.message };

  const charts: MilkRateCharts = {
    cow: cloneChart(DEFAULT_COW_RATE_CHART),
    buffalo: cloneChart(DEFAULT_BUFFALO_RATE_CHART),
  };
  if (!data?.length) {
    saveStoredCowChart(charts.cow);
    saveStoredBuffaloChart(charts.buffalo);
    return { charts, hasChart: false };
  }
  for (const row of data || []) {
    const milkType = row.milk_type as 'cow' | 'buffalo';
    charts[milkType][Number(row.clr)] ||= {};
    charts[milkType][Number(row.clr)][Number(row.fat).toFixed(1)] = Number(row.rate);
  }
  // Daily entry reads from local storage; keep it aligned with the shared chart.
  saveStoredCowChart(charts.cow);
  saveStoredBuffaloChart(charts.buffalo);
  return { charts, hasChart: true };
}

export async function saveRateCharts(charts: MilkRateCharts): Promise<{ success: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'Supabase is not connected. Connect Supabase to save the shared rate chart.' };

  const rows = (['cow', 'buffalo'] as const).flatMap(milk_type =>
    Object.entries(charts[milk_type]).flatMap(([clr, fats]) =>
      Object.entries(fats).filter(([, rate]) => Number(rate) > 0).map(([fat, rate]) => ({ milk_type, clr: Number(clr), fat: Number(fat), rate }))
    )
  );
  if (!rows.length) return { success: false, error: 'Enter or import at least one rate before saving.' };
  const farmId = localStorage.getItem(STORAGE_KEY_ACTIVE_FARM);
  if (!farmId) return { success: false, error: 'The current farm could not be identified.' };
  const { error: deleteError } = await client.from('rate_charts').delete().eq('farm_id', farmId);
  if (deleteError) return { success: false, error: deleteError.message };
  const { error } = await client.from('rate_charts').upsert(rows, { onConflict: 'farm_id,milk_type,clr,fat' });
  if (error) return { success: false, error: error.message };
  const { error: enableError } = await client.from('dairy_farms').update({ rate_chart_enabled: true }).eq('id', farmId);
  if (enableError) return { success: false, error: enableError.message };
  return { success: true };
}

interface SupabaseConfig {
  url: string;
  anonKey: string;
}

// Retrieve configured credentials from environment or localStorage
export function getStoredSupabaseConfig(): SupabaseConfig {
  const localConfig = localStorage.getItem(STORAGE_KEY_CONFIG);
  if (localConfig) {
    try {
      const parsed = JSON.parse(localConfig);
      if (parsed.url && parsed.anonKey) {
        return parsed;
      }
    } catch {
      // ignore JSON parse error
    }
  }

  const envUrl = import.meta.env.VITE_SUPABASE_URL || '';
  const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

  return {
    url: envUrl,
    anonKey: envKey,
  };
}

export function saveStoredSupabaseConfig(url: string, anonKey: string): void {
  localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify({ url: url.trim(), anonKey: anonKey.trim() }));
}

export function clearStoredSupabaseConfig(): void {
  localStorage.removeItem(STORAGE_KEY_CONFIG);
}

let supabaseInstance: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  const config = getStoredSupabaseConfig();
  if (!config.url || !config.anonKey || config.url.includes('your-project-id')) {
    supabaseInstance = null;
    return null;
  }

  if (!supabaseInstance) {
    try {
      supabaseInstance = createClient(config.url, config.anonKey);
    } catch (err) {
      console.warn('Could not initialize Supabase client:', err);
      supabaseInstance = null;
    }
  }
  return supabaseInstance;
}

export function isSupabaseConfigured(): boolean {
  const config = getStoredSupabaseConfig();
  return Boolean(
    config.url &&
    config.anonKey &&
    !config.url.includes('your-project-id') &&
    config.url.startsWith('https://')
  );
}

// Test Supabase connection
export async function testSupabaseConnection(url: string, anonKey: string): Promise<{ success: boolean; message: string }> {
  try {
    const testClient = createClient(url, anonKey);
    const { error } = await testClient.from('milk_entries').select('id').limit(1);
    if (error) {
      // If table does not exist or permission denied
      if (error.code === '42P01') {
        return {
          success: true,
          message: 'Connected to Supabase! (Notice: Table "milk_entries" not yet created. Run schema.sql in Supabase SQL editor)',
        };
      }
      if (error.code === '42501') {
        return { success: true, message: 'Connected to Supabase. Farm data access will be checked after login.' };
      }
      return { success: false, message: error.message };
    }
    return { success: true, message: 'Successfully connected to Supabase database!' };
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : String(err);
    return { success: false, message: `Connection failed: ${errMsg}` };
  }
}

// -----------------------------------------------------------------------------
// CRUD Operations (Supabase with LocalStorage seamless fallback)
// -----------------------------------------------------------------------------

export async function fetchMilkEntries(): Promise<{ data: MilkEntry[]; isLocal: boolean; error?: string }> {
  const client = getSupabaseClient();

  if (client) {
    try {
      const { data, error } = await client
        .from('milk_entries')
        .select('*')
        .order('entry_date', { ascending: false });

      if (error) {
        console.warn('Supabase fetch failed, falling back to local storage:', error.message);
        return { data: getLocalEntries(), isLocal: true, error: error.message };
      }

      const pending = getPendingEntries();
      const pendingIds = new Set(pending.map(entry => entry.id));
      return { data: [...pending, ...((data as MilkEntry[]) || []).filter(entry => !pendingIds.has(entry.id))], isLocal: pending.length > 0 };
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err);
      console.warn('Supabase error, using local fallback:', errMsg);
      return { data: getLocalEntries(), isLocal: true, error: errMsg };
    }
  }

  return { data: getLocalEntries(), isLocal: true };
}

export async function saveMilkEntry(
  input: MilkEntryInput,
  rateSettings: RateSettings
): Promise<{ success: boolean; entry?: MilkEntry; error?: string; isLocal: boolean }> {
  const snf = calculateSNF(input.fat, input.clr);
  // Strictly prioritize exact Rate from rate chart (e.g. 4.0 Fat & 26 CLR = 37.98)
  const rate_per_liter = (input.rate_per_liter !== undefined && input.rate_per_liter > 0)
    ? input.rate_per_liter
    : calculateMilkRate(input.fat, input.clr, rateSettings, input.milk_type);
  const amount = calculateAmount(input.quantity, rate_per_liter);

  const entryPayload: Omit<MilkEntry, 'id'> & { id?: string } = {
    id: input.id || createMilkEntryId(),
    entry_date: input.entry_date,
    session: input.session,
    fat: input.fat,
    clr: input.clr,
    snf,
    quantity: input.quantity,
    rate_per_liter,
    amount,
    milk_type: input.milk_type === 'buffalo' ? 'buffalo' : 'cow',
    notes: input.notes || '',
    batch_label: input.batch_label || '',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const client = getSupabaseClient();

  if (client) {
    try {
      if (input.id) {
        // Update specific existing batch
        const { data, error } = await client
          .from('milk_entries')
          .update(entryPayload)
          .eq('id', input.id)
          .select()
          .single();

        if (!error && data) {
          removePendingEntry(String(data.id));
          return { success: true, entry: data as MilkEntry, isLocal: false };
        }
      } else {
        // A stable id makes retrying an interrupted request safe.
        const { data, error } = await client
          .from('milk_entries')
          .upsert([entryPayload], { onConflict: 'id' })
          .select()
          .single();

        // If insert failed due to column missing or legacy unique constraint, try local or fallback
        if (!error && data) {
          removePendingEntry(String(data.id));
          return { success: true, entry: data as MilkEntry, isLocal: false };
        }

        if (error) {
          console.warn('Supabase insert failed, saving locally:', error.message);
          const local = saveLocalEntry(entryPayload);
          markPendingEntry(local);
          return { success: true, entry: local, isLocal: true, error: error.message };
        }
      }
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err);
      console.warn('Supabase exception, saving locally:', errMsg);
      const local = saveLocalEntry(entryPayload);
      markPendingEntry(local);
      return { success: true, entry: local, isLocal: true, error: errMsg };
    }
  }

  const local = saveLocalEntry(entryPayload);
  markPendingEntry(local);
  return { success: true, entry: local, isLocal: true };
}

export async function deleteMilkEntry(id: string): Promise<{ success: boolean; error?: string }> {
  const client = getSupabaseClient();

  if (client) {
    try {
      const { error } = await client.from('milk_entries').delete().eq('id', id);
      if (error) {
        console.warn('Supabase delete failed, deleting locally:', error.message);
        deleteLocalEntry(id);
        return { success: true, error: error.message };
      }
      return { success: true };
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err);
      deleteLocalEntry(id);
      return { success: true, error: errMsg };
    }
  }

  deleteLocalEntry(id);
  return { success: true };
}

export async function fetchRateSettings(): Promise<RateSettings> {
  const client = getSupabaseClient();

  if (client) {
    try {
      const { data, error } = await client
        .from('rate_settings')
        .select('*')
        .limit(1)
        .maybeSingle();

      if (!error && data) {
        return {
          ...DEFAULT_RATE_SETTINGS,
          ...(data as RateSettings),
          formula_mode: (data as RateSettings).formula_mode || 'chart',
        };
      }
    } catch {
      // fallback to local
    }
  }

  return getLocalRateSettings();
}

export async function saveRateSettings(settings: RateSettings): Promise<{ success: boolean }> {
  const client = getSupabaseClient();
  if (client) {
    try {
      const payload = { ...settings, updated_at: new Date().toISOString() };
      const result = settings.id
        ? await client.from('rate_settings').update(payload).eq('id', settings.id)
        : await client.from('rate_settings').insert(payload);

      if (result.error) {
        console.warn('Could not persist settings to Supabase:', result.error.message);
        return { success: false };
      }
    } catch (err) {
      console.warn('Could not persist settings to Supabase:', err);
      return { success: false };
    }
  }

  saveLocalRateSettings(settings);
  return { success: true };
}

// -----------------------------------------------------------------------------
// Local Storage Helper Methods
// -----------------------------------------------------------------------------

function getLocalEntries(): MilkEntry[] {
  const stored = localStorage.getItem(farmStorageKey(STORAGE_KEY_ENTRIES));
  if (!stored) return [];
  try {
    return JSON.parse(stored);
  } catch {
    return [];
  }
}

function saveLocalEntry(entry: Omit<MilkEntry, 'id'> & { id?: string }): MilkEntry {
  const entries = getLocalEntries();
  if (entry.id) {
    const existingIdx = entries.findIndex(e => e.id === entry.id);
    if (existingIdx >= 0) {
      const updated: MilkEntry = {
        ...entries[existingIdx],
        ...entry,
        id: entry.id,
        updated_at: new Date().toISOString(),
      };
      entries[existingIdx] = updated;
      localStorage.setItem(farmStorageKey(STORAGE_KEY_ENTRIES), JSON.stringify(entries));
      return updated;
    }
  }

  const newEntry: MilkEntry = {
    ...entry,
    id: entry.id || createMilkEntryId(),
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  entries.unshift(newEntry);
  localStorage.setItem(farmStorageKey(STORAGE_KEY_ENTRIES), JSON.stringify(entries));
  return newEntry;
}

function createMilkEntryId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, char => {
    const random = Math.random() * 16 | 0;
    return (char === 'x' ? random : (random & 0x3 | 0x8)).toString(16);
  });
}

function deleteLocalEntry(id: string): void {
  const entries = getLocalEntries();
  const filtered = entries.filter(e => e.id !== id);
  localStorage.setItem(farmStorageKey(STORAGE_KEY_ENTRIES), JSON.stringify(filtered));
}

function getLocalRateSettings(): RateSettings {
  const stored = localStorage.getItem(farmStorageKey(STORAGE_KEY_SETTINGS));
  if (!stored) {
    localStorage.setItem(farmStorageKey(STORAGE_KEY_SETTINGS), JSON.stringify(DEFAULT_RATE_SETTINGS));
    return DEFAULT_RATE_SETTINGS;
  }
  try {
    const parsed = JSON.parse(stored);
    return { ...DEFAULT_RATE_SETTINGS, ...parsed, formula_mode: parsed.formula_mode || 'chart' };
  } catch {
    return DEFAULT_RATE_SETTINGS;
  }
}

function saveLocalRateSettings(settings: RateSettings): void {
  localStorage.setItem(farmStorageKey(STORAGE_KEY_SETTINGS), JSON.stringify(settings));
}

// Bulk sync local records to Supabase when user connects
export async function syncLocalToSupabase(): Promise<{ syncedCount: number; error?: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { syncedCount: 0, error: 'Supabase client is not connected' };
  }

  const localEntries = getPendingEntries();
  if (localEntries.length === 0) {
    return { syncedCount: 0 };
  }

  try {
    // Format records for insertion
    const payloads = localEntries.map(e => ({
      id: e.id,
      entry_date: e.entry_date,
      session: e.session,
      fat: e.fat,
      clr: e.clr,
      snf: e.snf,
      quantity: e.quantity,
      rate_per_liter: e.rate_per_liter,
      amount: e.amount,
      notes: e.notes || '',
      batch_label: e.batch_label || '',
      milk_type: e.milk_type || 'cow',
      created_at: e.created_at,
      updated_at: e.updated_at
    }));

    const { error } = await client
      .from('milk_entries')
      .upsert(payloads, { onConflict: 'id' });

    if (error) {
      return { syncedCount: 0, error: error.message };
    }

    const syncedIds = new Set(localEntries.map(entry => entry.id));
    savePendingEntries(getPendingEntries().filter(entry => !syncedIds.has(entry.id)));
    return { syncedCount: payloads.length };
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : String(err);
    return { syncedCount: 0, error: errMsg };
  }
}

function getPendingEntries(): MilkEntry[] {
  try {
    const stored = localStorage.getItem(farmStorageKey(STORAGE_KEY_PENDING_ENTRIES));
    return stored ? JSON.parse(stored) as MilkEntry[] : [];
  } catch {
    return [];
  }
}

function savePendingEntries(entries: MilkEntry[]): void {
  localStorage.setItem(farmStorageKey(STORAGE_KEY_PENDING_ENTRIES), JSON.stringify(entries));
}

function markPendingEntry(entry: MilkEntry): void {
  const pending = getPendingEntries();
  const index = pending.findIndex(item => item.id === entry.id);
  if (index >= 0) pending[index] = entry;
  else pending.push(entry);
  savePendingEntries(pending);
}

function removePendingEntry(id: string): void {
  savePendingEntries(getPendingEntries().filter(entry => entry.id !== id));
}
