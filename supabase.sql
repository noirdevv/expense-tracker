-- Jalankan di Supabase: SQL Editor > New query
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('income','expense')),
  category text not null,
  title text not null,
  amount bigint not null check (amount > 0),          -- Rupiah bulat, tanpa pembulatan float
  paid_by text not null,
  created_by text not null,
  splits jsonb not null default '[]',                 -- [{"name":"A","amount":10500}]
  created_at timestamptz not null default now()       -- diisi oleh server, tidak pernah diubah client
);
-- Timestamp tidak dapat diubah setelah insert
create function public.lock_created_at() returns trigger language plpgsql as $$
begin new.created_at := old.created_at; return new; end $$;
create trigger lock_created_at before update on public.transactions
  for each row execute function public.lock_created_at();

alter table public.transactions enable row level security;
-- Tanpa login: siapa pun yang memiliki tautan dapat membaca/menulis.
-- Akses admin (edit/hapus) dibatasi di sisi aplikasi. Untuk keamanan penuh,
-- gunakan Supabase Auth dan sesuaikan policy di bawah.
create policy "public read"   on public.transactions for select using (true);
create policy "public insert" on public.transactions for insert with check (true);
create policy "public update" on public.transactions for update using (true);
create policy "public delete" on public.transactions for delete using (true);

alter publication supabase_realtime add table public.transactions;
