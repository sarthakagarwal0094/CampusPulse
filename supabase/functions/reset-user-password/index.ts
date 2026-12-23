import { createClient } from "npm:@supabase/supabase-js@2";
import { createTemporaryPassword } from "../_shared/temporaryPassword.ts";
import { corsHeaders } from "../_shared/cors.ts";

const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return Response.json({ ok: true }, { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const authorization = request.headers.get("Authorization");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!authorization || !supabaseUrl || !anonKey || !serviceRoleKey) {
    return json({ error: "Password reset is not configured on the server." }, 500);
  }

  const callerClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user: caller }, error: callerError } = await callerClient.auth.getUser();
  if (callerError || !caller) return json({ error: "Sign in again before resetting a password." }, 401);

  const { data: roleRow, error: roleError } = await callerClient
    .from("user_roles")
    .select("role")
    .eq("id", caller.id)
    .maybeSingle();
  if (roleError) return json({ error: "Could not verify your administrator role." }, 403);
  if (roleRow?.role !== "admin") return json({ error: "Only an administrator can reset passwords." }, 403);

  let body: Record<string, unknown>;
  try { body = await request.json(); }
  catch { return json({ error: "Invalid request body." }, 400); }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "Enter a valid account email." }, 400);
  if (email === caller.email?.toLowerCase()) {
    return json({ error: "For your own admin account, change the password while signed in or ask the project owner to reset it in Supabase Dashboard." }, 400);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  let target = null;
  for (let page = 1; page <= 100; page += 1) {
    const { data, error } = await adminClient.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) return json({ error: "Unable to find the requested account." }, 500);
    target = data.users.find((user) => user.email?.toLowerCase() === email) || null;
    if (target || data.users.length < 1000) break;
  }
  if (!target) return json({ error: "No account was found for that email." }, 404);

  const temporaryPassword = createTemporaryPassword();
  const { error: updateError } = await adminClient.auth.admin.updateUserById(target.id, {
    password: temporaryPassword,
    user_metadata: { ...target.user_metadata, must_change_password: true },
  });
  if (updateError) return json({ error: "Unable to reset this account's password." }, 500);
  return json({ email, temporaryPassword });
});
