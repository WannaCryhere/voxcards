-- VoxCards: таблица попыток ответов.
-- Выполнить в Supabase → SQL Editor.

create table if not exists public.attempts (
  id             bigint generated always as identity primary key,
  question       text,
  score          int,
  transcription  text,
  feedback       text,
  better_version text,
  created_at     timestamptz not null default now()
);

create index if not exists attempts_created_at_idx
  on public.attempts (created_at desc);

-- Включаем RLS. Запись идёт только с сервера через service_role,
-- который обходит RLS, поэтому insert-политики для anon НЕ нужны.
alter table public.attempts enable row level security;

-- (опционально) разрешить чтение всем, если захочешь показывать историю на клиенте:
-- create policy "attempts are readable by everyone"
--   on public.attempts for select using (true);
