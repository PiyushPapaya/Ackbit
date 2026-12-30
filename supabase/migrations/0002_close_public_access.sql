-- The app no longer stores extractions. Close the tables that 0001 left readable.
-- With row level security on and no policy, only the service role has access.
drop policy if exists "public read extractions" on extractions;
alter table datasheets enable row level security;
