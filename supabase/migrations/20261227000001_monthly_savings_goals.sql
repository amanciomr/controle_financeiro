-- Meta de poupança de um mês específico (ex.: dezembro com 13º).
-- Sem linha para o mês, vale a meta padrão da casa (households.savings_goal_*).

create table public.monthly_savings_goals (
  household_id uuid not null references public.households (id) on delete cascade,
  -- sempre o 1º dia do mês
  month date not null check (extract(day from month) = 1),
  savings_goal_mode public.savings_goal_mode not null,
  -- centavos (amount) ou pontos-base (percent: 1000 = 10%)
  savings_goal_value bigint not null check (
    savings_goal_value >= 0 and (savings_goal_mode <> 'percent' or savings_goal_value <= 10000)
  ),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null,
  primary key (household_id, month)
);
create trigger monthly_savings_goals_audit before insert or update on public.monthly_savings_goals
  for each row execute function public.set_audit_fields();

alter table public.monthly_savings_goals enable row level security;
create policy "membros leem" on public.monthly_savings_goals for select to authenticated
  using (household_id in (select public.my_household_ids()));
create policy "membros inserem" on public.monthly_savings_goals for insert to authenticated
  with check (household_id in (select public.my_household_ids()));
create policy "membros editam" on public.monthly_savings_goals for update to authenticated
  using (household_id in (select public.my_household_ids()))
  with check (household_id in (select public.my_household_ids()));
create policy "membros excluem" on public.monthly_savings_goals for delete to authenticated
  using (household_id in (select public.my_household_ids()));
revoke all on public.monthly_savings_goals from anon;
