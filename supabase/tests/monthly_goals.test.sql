-- Meta de poupança por mês: validações e isolamento entre casas.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@teste.com'),
  ('00000000-0000-0000-0000-000000000000', 'bbbbbbbb-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b@teste.com');

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"aaaaaaaa-0000-0000-0000-000000000000","email":"a@teste.com","role":"authenticated"}', true);
select set_config('test.house_a', public.create_household('Casa A', 'A')::text, true);

select lives_ok($$
  insert into public.monthly_savings_goals (household_id, month, savings_goal_mode, savings_goal_value)
  values (current_setting('test.house_a')::uuid, '2026-12-01', 'amount', 500000)
$$, 'A define a meta de dezembro');

select is((select created_by from public.monthly_savings_goals),
  'aaaaaaaa-0000-0000-0000-000000000000'::uuid, 'registra quem definiu');

select throws_ok($$
  insert into public.monthly_savings_goals (household_id, month, savings_goal_mode, savings_goal_value)
  values (current_setting('test.house_a')::uuid, '2026-11-15', 'amount', 1)
$$, '23514', null, 'o mês precisa ser o dia 1º');

select throws_ok($$
  insert into public.monthly_savings_goals (household_id, month, savings_goal_mode, savings_goal_value)
  values (current_setting('test.house_a')::uuid, '2026-10-01', 'percent', 10001)
$$, '23514', null, 'percentual acima de 100% é rejeitado');

select set_config('request.jwt.claims',
  '{"sub":"bbbbbbbb-0000-0000-0000-000000000000","email":"b@teste.com","role":"authenticated"}', true);
select public.create_household('Casa B', 'B');

select is((select count(*)::int from public.monthly_savings_goals), 0, 'B não lê metas da Casa A');

select throws_ok($$
  insert into public.monthly_savings_goals (household_id, month, savings_goal_mode, savings_goal_value)
  values (current_setting('test.house_a')::uuid, '2027-01-01', 'amount', 1)
$$, '42501', null, 'B não define meta na Casa A');

select is_empty($$
  update public.monthly_savings_goals set savings_goal_value = 0
   where household_id = current_setting('test.house_a')::uuid returning 1
$$, 'B não altera meta da Casa A');

select * from finish();
rollback;
