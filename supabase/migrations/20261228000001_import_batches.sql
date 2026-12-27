-- Importações de histórico: cada arquivo importado vira um lote, para poder
-- desfazer a importação inteira. Os lançamentos apontam para o lote em
-- transactions.import_batch_id (coluna criada na Fase 1).

create table public.import_batches (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  file_name text not null check (length(file_name) between 1 and 200),
  row_count int not null default 0 check (row_count >= 0),
  -- categorias criadas por esta importação (somem ao desfazer, se não estiverem em uso)
  created_category_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  undone_at timestamptz,
  undone_by uuid references auth.users (id) on delete set null,
  unique (household_id, id)
);
create index import_batches_household_idx on public.import_batches (household_id, created_at desc);

-- Lançamentos importados somem junto com o lote.
alter table public.transactions
  add constraint transactions_import_batch_fkey
  foreign key (household_id, import_batch_id)
  references public.import_batches (household_id, id) on delete cascade;
create index if not exists transactions_import_batch_idx on public.transactions (import_batch_id)
  where import_batch_id is not null;

alter table public.import_batches enable row level security;
create policy "membros leem" on public.import_batches for select to authenticated
  using (household_id in (select public.my_household_ids()));
create policy "membros inserem" on public.import_batches for insert to authenticated
  with check (household_id in (select public.my_household_ids()) and created_by = (select auth.uid()));
create policy "membros editam" on public.import_batches for update to authenticated
  using (household_id in (select public.my_household_ids()))
  with check (household_id in (select public.my_household_ids()));
create policy "membros excluem" on public.import_batches for delete to authenticated
  using (household_id in (select public.my_household_ids()));
revoke all on public.import_batches from anon;
