-- Supervisor-managed screenplay metadata and route-scoped site copy.
-- New public-schema tables require explicit Data API grants on current Supabase projects.

create table if not exists public.screenplay_scenes (
  id text primary key,
  number text not null,
  label text not null,
  title text not null,
  pages integer not null default 1 check (pages > 0),
  kind text not null,
  category text not null check (category in ('opening', 'scene', 'ending', 'transition')),
  pdf_url text not null,
  display_order integer not null default 0,
  theme text not null default 'lavender' check (theme in ('lavender', 'ivory', 'purple', 'gold')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.screenplay_scenes enable row level security;
grant select on table public.screenplay_scenes to anon, authenticated;
grant insert, update, delete on table public.screenplay_scenes to authenticated;

drop policy if exists "Public can read screenplay scenes" on public.screenplay_scenes;
create policy "Public can read screenplay scenes"
  on public.screenplay_scenes for select to anon, authenticated
  using (true);

drop policy if exists "Supervisors add screenplay scenes" on public.screenplay_scenes;
create policy "Supervisors add screenplay scenes"
  on public.screenplay_scenes for insert to authenticated
  with check ((select public.is_supervisor()));

drop policy if exists "Supervisors edit screenplay scenes" on public.screenplay_scenes;
create policy "Supervisors edit screenplay scenes"
  on public.screenplay_scenes for update to authenticated
  using ((select public.is_supervisor()))
  with check ((select public.is_supervisor()));

drop policy if exists "Supervisors delete screenplay scenes" on public.screenplay_scenes;
create policy "Supervisors delete screenplay scenes"
  on public.screenplay_scenes for delete to authenticated
  using ((select public.is_supervisor()));

insert into public.screenplay_scenes
  (id, number, label, title, pages, kind, category, pdf_url, display_order, theme)
values
  ('opening', '00', 'OPENING SEQUENCE', 'الافتتاحية — الاستغماية', 9, 'افتتاحية', 'opening', '/screenplay-pdfs/00-opening-sequence.pdf', 0, 'lavender'),
  ('scene-01', '01', 'SCENE 01', 'المشهد الأول بعد التتر — الكوميدي', 9, 'المشهد الأول', 'scene', '/screenplay-pdfs/01-scene-01-comedy.pdf', 1, 'lavender'),
  ('scene-03', '03', 'SCENE 03', 'وصول عمر', 10, 'المشهد الثالث', 'scene', '/screenplay-pdfs/03-omar-arrival.pdf', 2, 'lavender'),
  ('scene-04', '04', 'SCENE 04', 'صندوق الذكريات', 6, 'المشهد الرابع', 'scene', '/screenplay-pdfs/04-memory-box.pdf', 3, 'lavender'),
  ('scene-05', '05', 'SCENE 05', 'الصراع الدرامي', 20, 'المشهد الخامس', 'scene', '/screenplay-pdfs/05-dramatic-conflict.pdf', 4, 'lavender'),
  ('scene-06', '06', 'SCENE 06', 'الدخول للوثائقي', 7, 'المشهد السادس', 'scene', '/screenplay-pdfs/06-documentary-entry.pdf', 5, 'lavender'),
  ('scene-07', '07', 'SCENE 07', 'صلاة الجمعة', 4, 'المشهد السابع', 'scene', '/screenplay-pdfs/07-friday-prayer.pdf', 6, 'lavender'),
  ('scene-08', '08', 'SCENE 08', 'التجمع العائلي — لمة الجمعة', 5, 'المشهد الثامن', 'scene', '/screenplay-pdfs/08-friday-family-gathering.pdf', 7, 'lavender'),
  ('ending', 'END', 'THE END', 'مشهد النهاية', 6, 'النهاية', 'ending', '/screenplay-pdfs/END-final-scene.pdf', 8, 'lavender'),
  ('transition-01', 'T1', 'TRANSITION 01', 'الضفيرة', 3, 'لقطة انتقالية', 'transition', '/screenplay-pdfs/T1-braid-transition.pdf', 9, 'lavender')
on conflict (id) do nothing;

create table if not exists public.site_text_overrides (
  route text not null check (route like '/%'),
  selector text not null,
  text_index integer not null check (text_index >= 0),
  content text not null,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (route, selector, text_index)
);

alter table public.site_text_overrides enable row level security;
grant select on table public.site_text_overrides to anon, authenticated;
grant insert, update, delete on table public.site_text_overrides to authenticated;

drop policy if exists "Public can read site text overrides" on public.site_text_overrides;
create policy "Public can read site text overrides"
  on public.site_text_overrides for select to anon, authenticated
  using (true);

drop policy if exists "Supervisors add site text overrides" on public.site_text_overrides;
create policy "Supervisors add site text overrides"
  on public.site_text_overrides for insert to authenticated
  with check ((select public.is_supervisor()));

drop policy if exists "Supervisors edit site text overrides" on public.site_text_overrides;
create policy "Supervisors edit site text overrides"
  on public.site_text_overrides for update to authenticated
  using ((select public.is_supervisor()))
  with check ((select public.is_supervisor()));

drop policy if exists "Supervisors delete site text overrides" on public.site_text_overrides;
create policy "Supervisors delete site text overrides"
  on public.site_text_overrides for delete to authenticated
  using ((select public.is_supervisor()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('screenplay-pdfs', 'screenplay-pdfs', true, 52428800, array['application/pdf'])
on conflict (id) do nothing;

drop policy if exists "Public can view screenplay PDF files" on storage.objects;
create policy "Public can view screenplay PDF files"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'screenplay-pdfs');

drop policy if exists "Supervisors upload screenplay PDF files" on storage.objects;
create policy "Supervisors upload screenplay PDF files"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'screenplay-pdfs' and (select public.is_supervisor()));

drop policy if exists "Supervisors replace screenplay PDF files" on storage.objects;
create policy "Supervisors replace screenplay PDF files"
  on storage.objects for update to authenticated
  using (bucket_id = 'screenplay-pdfs' and (select public.is_supervisor()))
  with check (bucket_id = 'screenplay-pdfs' and (select public.is_supervisor()));

drop policy if exists "Supervisors delete screenplay PDF files" on storage.objects;
create policy "Supervisors delete screenplay PDF files"
  on storage.objects for delete to authenticated
  using (bucket_id = 'screenplay-pdfs' and (select public.is_supervisor()));
