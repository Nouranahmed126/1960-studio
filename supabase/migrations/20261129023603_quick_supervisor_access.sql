begin;

create table public.quick_supervisor_devices (
  device_digest text primary key check (device_digest ~ '^[0-9a-f]{64}$'),
  user_id uuid not null references auth.users(id) on delete cascade,
  pin_digest text not null check (pin_digest ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  failed_attempts integer not null default 0 check (failed_attempts between 0 and 5)
);

alter table public.quick_supervisor_devices enable row level security;
revoke all on public.quick_supervisor_devices from public, anon, authenticated;
grant select, insert, update on public.quick_supervisor_devices to service_role;

create function public.verify_quick_supervisor_pin(p_user_id uuid, p_device_digest text, p_pin_digest text)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  verified boolean;
begin
  update public.quick_supervisor_devices as device
  set failed_attempts = case when device.pin_digest = p_pin_digest then 0 else device.failed_attempts + 1 end
  where device.user_id = p_user_id
    and device.device_digest = p_device_digest
    and device.revoked_at is null
    and device.expires_at > now()
    and device.failed_attempts < 5
  returning device.pin_digest = p_pin_digest into verified;
  return coalesce(verified, false);
end;
$$;

revoke all on function public.verify_quick_supervisor_pin(uuid, text, text) from public, anon, authenticated;
grant execute on function public.verify_quick_supervisor_pin(uuid, text, text) to service_role;

commit;
