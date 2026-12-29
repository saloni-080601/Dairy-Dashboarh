import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const allowedPermissions = new Set(['milk_collection', 'production', 'cattle', 'expenses', 'reports', 'inventory']);

Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);

  const authorization = request.headers.get('Authorization');
  if (!authorization) return json({ error: 'Sign in before creating staff accounts.' }, 401);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !anonKey || !serviceRoleKey) return json({ error: 'Staff account creation is not configured on this project.' }, 500);

  const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authorization } } });
  const adminClient = createClient(supabaseUrl, serviceRoleKey);
  const { data: authData, error: authError } = await userClient.auth.getUser();
  if (authError || !authData.user) return json({ error: 'Your session has expired. Sign in again.' }, 401);

  const { data: adminMembership, error: adminLookupError } = await adminClient
    .from('dairy_farm_memberships')
    .select('farm_id,role,is_active')
    .eq('user_id', authData.user.id)
    .maybeSingle();
  if (adminLookupError || !adminMembership || !adminMembership.is_active || adminMembership.role !== 'admin') {
    return json({ error: 'Only the active farm admin can create staff accounts.' }, 403);
  }

  let body: { username?: string; password?: string; permissions?: Record<string, boolean> };
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid staff account details.' }, 400);
  }
  const username = body.username?.trim().toLowerCase() ?? '';
  const email = `${username}@staff.dairyflow.invalid`;
  const usernameValid = /^[a-z0-9][a-z0-9._-]{2,31}$/.test(username);
  const password = body.password ?? '';
  if (!usernameValid) return json({ error: 'Username must be 3–32 characters and use letters, numbers, dots, underscores, or hyphens.' }, 400);
  if (password.length < 8) return json({ error: 'Staff passwords must be at least 8 characters.' }, 400);
  if (email === authData.user.email?.toLowerCase()) return json({ error: 'Use a different email for the staff account.' }, 400);

  const permissions: Record<string, boolean> = {};
  for (const [key, enabled] of Object.entries(body.permissions ?? {})) {
    if (allowedPermissions.has(key)) permissions[key] = enabled === true;
  }

  let existingUser: Awaited<ReturnType<typeof adminClient.auth.admin.getUserById>>['data']['user'] | undefined;
  for (let page = 1; !existingUser; page += 1) {
    const { data: usersData, error: usersError } = await adminClient.auth.admin.listUsers({ page, perPage: 1000 });
    if (usersError) return json({ error: usersError.message }, 500);
    existingUser = usersData.users.find(user => user.email?.toLowerCase() === email);
    if (existingUser || usersData.users.length < 1000) break;
  }

  const { data: existingMembership, error: membershipLookupError } = existingUser
    ? await adminClient.from('dairy_farm_memberships').select('farm_id,role,is_active').eq('user_id', existingUser.id).maybeSingle()
    : { data: null, error: null };
  if (membershipLookupError) return json({ error: membershipLookupError.message }, 500);
  if (existingMembership && existingMembership.farm_id !== adminMembership.farm_id) {
    return json({ error: 'This login already belongs to another dairy farm.' }, 409);
  }
  if (existingMembership?.role === 'admin') return json({ error: 'This username is already used by the farm admin.' }, 409);

  if (!existingMembership?.is_active) {
    const { count, error: countError } = await adminClient
      .from('dairy_farm_memberships')
      .select('id', { count: 'exact', head: true })
      .eq('farm_id', adminMembership.farm_id)
      .eq('is_active', true);
    if (countError) return json({ error: countError.message }, 500);
    if ((count ?? 0) >= 3) return json({ error: 'This farm already has an admin and two active staff members.' }, 409);
  }

  if (existingUser) {
    const { error: passwordError } = await adminClient.auth.admin.updateUserById(existingUser.id, { password, email_confirm: true });
    if (passwordError) return json({ error: passwordError.message }, 400);
    const membershipWrite = existingMembership
      ? await adminClient.from('dairy_farm_memberships').update({ email: username, role: 'staff', permissions, is_active: true }).eq('user_id', existingUser.id)
      : await adminClient.from('dairy_farm_memberships').insert({ farm_id: adminMembership.farm_id, user_id: existingUser.id, email: username, role: 'staff', permissions, is_active: true });
    if (membershipWrite.error) return json({ error: membershipWrite.error.message }, 409);
  } else {
    const { data: created, error: createError } = await adminClient.auth.admin.createUser({ email, password, email_confirm: true });
    if (createError || !created.user) return json({ error: createError?.message ?? 'Could not create the staff account.' }, 409);
    const { error: membershipError } = await adminClient.from('dairy_farm_memberships').insert({
      farm_id: adminMembership.farm_id,
      user_id: created.user.id,
      email: username,
      role: 'staff',
      permissions,
      is_active: true,
    });
    if (membershipError) {
      await adminClient.auth.admin.deleteUser(created.user.id);
      return json({ error: membershipError.message }, 409);
    }
  }

  return json({ success: true, username });
});

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-api-version, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Max-Age': '86400',
};

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}
