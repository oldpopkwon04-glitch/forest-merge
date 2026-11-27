-- 숲속 동물 합치기 — 순위표 테이블
-- Supabase 대시보드 > SQL Editor 에 붙여넣고 Run

create table if not exists public.forest_scores (
  id bigint generated always as identity primary key,
  nickname text not null check (char_length(nickname) between 1 and 12),
  score int not null check (score between 0 and 10000000),
  top_animal text check (top_animal is null or char_length(top_animal) <= 20),
  created_at timestamptz not null default now()
);

create index if not exists forest_scores_created_at_idx on public.forest_scores (created_at);
create index if not exists forest_scores_score_idx on public.forest_scores (score desc);

alter table public.forest_scores enable row level security;

drop policy if exists "anyone can read forest scores" on public.forest_scores;
create policy "anyone can read forest scores" on public.forest_scores for select to anon using (true);

drop policy if exists "anyone can add a forest score" on public.forest_scores;
create policy "anyone can add a forest score" on public.forest_scores for insert to anon with check (true);
