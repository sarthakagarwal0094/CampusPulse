-- Create the administrator in Supabase Auth first, then run this in the
-- Supabase SQL Editor. The auth trigger must already have created its profile
-- and default user_roles row. This promotes only a confirmed account.
-- If admin@campuspulse.demo is not an inbox you control, replace it with the
-- real administrator email used when creating the Auth account.
do $$
declare
  admin_user_id uuid;
begin
  select id
    into admin_user_id
    from auth.users
   where lower(email) = lower('admin@campuspulse.demo')
     and email_confirmed_at is not null;

  if admin_user_id is null then
    raise exception 'Create and confirm the administrator Auth account before running this script.';
  end if;

  update public.user_roles
     set role = 'admin'
   where id = admin_user_id;

  if not found then
    raise exception 'No user_roles row exists for the verified administrator. Check the Auth trigger and table schema.';
  end if;
end;
$$;
