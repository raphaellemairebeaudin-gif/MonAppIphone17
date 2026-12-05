
create table if not exists public.agent_llm_daily_quota (
 user_id uuid not null references auth.users(id) on delete cascade,
 day date not null,
 calls integer not null default 0 check(calls between 0 and 100),
 primary key(user_id,day)
);
alter table public.agent_llm_daily_quota enable row level security;
revoke all on public.agent_llm_daily_quota from public,anon,authenticated;
grant select,insert,update,delete on public.agent_llm_daily_quota to service_role;
create or replace function public.agent_llm_take_quota(p_user uuid) returns boolean
language plpgsql security invoker set search_path='' as $$
declare n integer;
begin
 insert into public.agent_llm_daily_quota(user_id,day,calls) values (p_user,(now() at time zone 'UTC')::date,1)
 on conflict (user_id,day) do update set calls=public.agent_llm_daily_quota.calls+1 where public.agent_llm_daily_quota.calls<100
 returning calls into n;
 return n is not null;
end;
$$;
revoke all on function public.agent_llm_take_quota(uuid) from public,anon,authenticated;
grant execute on function public.agent_llm_take_quota(uuid) to service_role;
