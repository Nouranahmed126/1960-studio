-- Keep the supervisor's internal user id private while exposing the edited copy.
revoke select on table public.site_text_overrides from anon, authenticated;
grant select (route, selector, text_index, content, updated_at)
  on table public.site_text_overrides to anon, authenticated;
