-- Lotes de importação: vínculo com os lançamentos, desfazer e isolamento entre casas.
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
  insert into public.import_batches (household_id, file_name, row_count)
  values (current_setting('test.house_a')::uuid, 'historico.csv', 2)
$$, 'A cria um lote de importação');
select set_config('test.batch', (select id::text from public.import_batches), true);

select lives_ok($$
  insert into public.transactions (household_id, date, cash_date, description, amount, type, category_id, import_batch_id)
  select current_setting('test.house_a')::uuid, ('2026-01-0' || n)::date, ('2026-01-0' || n)::date, 'Importado ' || n, 1000, 'expense', c.id,
         current_setting('test.batch')::uuid
    from public.categories c, generate_series(1, 2) n
   where c.name = 'Outros'
$$, 'lançamentos apontam para o lote');

select results_eq($$
  delete from public.import_batches where id = current_setting('test.batch')::uuid returning 1
$$, $$ values (1) $$, 'apagar o lote...');
select is((select count(*)::int from public.transactions where description like 'Importado%'), 0,
  '... apaga os lançamentos importados junto');

select lives_ok($$
  insert into public.import_batches (household_id, file_name) values (current_setting('test.house_a')::uuid, 'outro.csv')
$$, 'A cria outro lote');
select set_config('test.batch2', (select id::text from public.import_batches), true);

-- B, de outra casa
select set_config('request.jwt.claims',
  '{"sub":"bbbbbbbb-0000-0000-0000-000000000000","email":"b@teste.com","role":"authenticated"}', true);
select set_config('test.house_b', public.create_household('Casa B', 'B')::text, true);

select is((select count(*)::int from public.import_batches), 0, 'B não lê lotes da Casa A');

select throws_ok($$
  insert into public.transactions (household_id, date, cash_date, description, amount, type, category_id, import_batch_id)
  select current_setting('test.house_b')::uuid, '2026-01-01', '2026-01-01', 'X', 1, 'expense', c.id,
         current_setting('test.batch2')::uuid
    from public.categories c where c.name = 'Outros'
$$, '23503', null, 'B não pendura lançamento no lote da Casa A');

select * from finish();
rollback;
