/*
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

function createTemporaryPassword() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%_-";
  const bytes = crypto.getRandomValues(new Uint8Array(28));
  return `Cp!7${Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("")}`;
}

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
    return json({ error: "Coordinator account creation is not configured on the server." }, 500);
  }

  const callerClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user: caller }, error: callerError } = await callerClient.auth.getUser();
  if (callerError || !caller) return json({ error: "Sign in again before creating a coordinator account." }, 401);

  // Check the role in the protected role table. Never accept a role from request data or user metadata.
  const { data: roleRow, error: roleError } = await callerClient
    .from("user_roles")
    .select("role")
    .eq("id", caller.id)
    .maybeSingle();
  if (roleError) return json({ error: "Could not verify your administrator role." }, 403);
  if (roleRow?.role !== "admin") return json({ error: "Only an administrator can create coordinator accounts." }, 403);

  let body: Record<string, unknown>;
  try { body = await request.json(); }
  catch { return json({ error: "Invalid request body." }, 400); }

  const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const employeeId = typeof body.employeeId === "string" ? body.employeeId.trim() : "";
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  const department = typeof body.department === "string" ? body.department.trim() : "";
  const designation = typeof body.designation === "string" ? body.designation.trim() : "";
  if (!fullName || !employeeId || !department || !designation || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ error: "Provide a valid email, name, employee ID, department, and designation." }, 400);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const temporaryPassword = createTemporaryPassword();
  let existingUser = null;
  for (let page = 1; page <= 100; page += 1) {
    const { data, error } = await adminClient.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) return json({ error: "Unable to check whether this email already has an Auth account." }, 500);
    existingUser = data.users.find((item) => item.email?.toLowerCase() === email) || null;
    if (existingUser || data.users.length < 1000) break;
  }

  const coordinatorMetadata = {
    full_name: fullName,
    mobile_number: phone,
    department,
    institution: caller.user_metadata?.institution || "",
    employee_id: employeeId,
    designation,
    must_change_password: true,
  };

  if (existingUser) {
    const { data: existingRole, error: existingRoleError } = await adminClient
      .from("user_roles")
      .select("role")
      .eq("id", existingUser.id)
      .maybeSingle();
    if (existingRoleError) return json({ error: "Could not verify the existing account role." }, 500);
    if (existingRole?.role !== "coordinator") {
      return json({ error: `This email already belongs to an account with role “${existingRole?.role || "unset"}”. No password or role was changed.` }, 409);
    }

    // Retry safely if an earlier deployment created this coordinator but failed to return credentials.
    const { error: updateError } = await adminClient.auth.admin.updateUserById(existingUser.id, {
      password: temporaryPassword,
      user_metadata: { ...existingUser.user_metadata, ...coordinatorMetadata },
    });
    if (updateError) return json({ error: "Could not refresh the existing coordinator's temporary password." }, 400);
    return json({ userId: existingUser.id, temporaryPassword });
  }

  const { data: created, error: createError } = await adminClient.auth.admin.createUser({
    email,
    password: temporaryPassword,
    email_confirm: true,
    user_metadata: coordinatorMetadata,
  });
  if (createError || !created.user) {
    return json({ error: createError?.message || "Unable to create this account." }, 400);
  }

  // Promote a trigger-created student role, or insert the row if the Auth trigger did not
  // create one. The service key stays inside this function.
  const { data: assignedRole, error: assignmentError } = await adminClient
    .from("user_roles")
    .upsert({ id: created.user.id, role: "coordinator" }, { onConflict: "id" })
    .select("id")
    .maybeSingle();
  if (assignmentError || !assignedRole) {
    await adminClient.auth.admin.deleteUser(created.user.id);
    return json({ error: `Could not create or update the coordinator role row. Check that public.user_roles has a unique id column and accepts the coordinator role. Database detail: ${assignmentError?.message || "No role row was returned."}` }, 500);
  }

  return json({ userId: created.user.id, temporaryPassword });
});

*/
