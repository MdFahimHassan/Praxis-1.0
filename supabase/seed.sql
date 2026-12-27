-- Praxis 1.0: Seed data (Phase 1)
-- Sources: GEMINI.md default schedule, src/data/landing.json, src/data/tasks.json

-- 1. Settings
insert into public.settings (key, value) values
  ('gsuite_domain', 'g.bracu.ac.bd'),
  ('reg_open', '2027-01-19T00:00:00+06:00'),
  ('reg_close', '2027-01-23T23:59:59+06:00'),
  ('teams_announced_at', '2027-01-24T22:00:00+06:00'),
  ('mentor_contact_name', 'BUCC R&D Mentors'),
  ('mentor_contact_email', '') -- Optional override; if empty, live portal falls back to landing.json contact
on conflict (key) do update
set value = excluded.value;

-- 2. Default 2027 schedule (Asia/Dhaka, UTC+6: 6.5-day work window + 12-hour review window)
insert into public.weeks (week, opens_at, closes_at, review_ends_at) values
  (1, '2027-01-26T00:00:00+06:00', '2027-02-01T12:00:00+06:00', '2027-02-02T00:00:00+06:00'),
  (2, '2027-02-02T00:00:00+06:00', '2027-02-08T12:00:00+06:00', '2027-02-09T00:00:00+06:00'),
  (3, '2027-02-09T00:00:00+06:00', '2027-02-15T12:00:00+06:00', '2027-02-16T00:00:00+06:00'),
  (4, '2027-02-16T00:00:00+06:00', '2027-02-22T12:00:00+06:00', '2027-02-23T00:00:00+06:00')
on conflict (week) do update
set
  opens_at = excluded.opens_at,
  closes_at = excluded.closes_at,
  review_ends_at = excluded.review_ends_at;

-- 3. Tasks metadata (39 tasks matching src/data/tasks.json)
insert into public.tasks (id, week, role, kind) values
  -- Week 1 (12)
  ('w1-team-1',  1, 'team', 'core'),
  ('w1-team-2',  1, 'team', 'core'),
  ('w1-team-3',  1, 'team', 'core'),
  ('w1-leaf-4',  1, 'leaf', 'core'),
  ('w1-leaf-5',  1, 'leaf', 'core'),
  ('w1-leaf-6',  1, 'leaf', 'stretch'),
  ('w1-root-7',  1, 'root', 'core'),
  ('w1-root-8',  1, 'root', 'core'),
  ('w1-root-9',  1, 'root', 'stretch'),
  ('w1-vine-10', 1, 'vine', 'core'),
  ('w1-vine-11', 1, 'vine', 'core'),
  ('w1-vine-12', 1, 'vine', 'stretch'),

  -- Week 2 (11)
  ('w2-team-1',  2, 'team', 'core'),
  ('w2-team-2',  2, 'team', 'core'),
  ('w2-leaf-3',  2, 'leaf', 'core'),
  ('w2-leaf-4',  2, 'leaf', 'core'),
  ('w2-leaf-5',  2, 'leaf', 'stretch'),
  ('w2-root-6',  2, 'root', 'core'),
  ('w2-root-7',  2, 'root', 'core'),
  ('w2-root-8',  2, 'root', 'stretch'),
  ('w2-vine-9',  2, 'vine', 'core'),
  ('w2-vine-10', 2, 'vine', 'core'),
  ('w2-vine-11', 2, 'vine', 'stretch'),

  -- Week 3 (8)
  ('w3-team-1',  3, 'team', 'core'),
  ('w3-team-2',  3, 'team', 'core'),
  ('w3-leaf-3',  3, 'leaf', 'core'),
  ('w3-leaf-4',  3, 'leaf', 'core'),
  ('w3-root-5',  3, 'root', 'core'),
  ('w3-root-6',  3, 'root', 'stretch'),
  ('w3-vine-7',  3, 'vine', 'core'),
  ('w3-vine-8',  3, 'vine', 'core'),

  -- Week 4 (8)
  ('w4-team-1',  4, 'team', 'core'),
  ('w4-team-2',  4, 'team', 'core'),
  ('w4-leaf-3',  4, 'leaf', 'core'),
  ('w4-leaf-4',  4, 'leaf', 'core'),
  ('w4-root-5',  4, 'root', 'core'),
  ('w4-root-6',  4, 'root', 'core'),
  ('w4-vine-7',  4, 'vine', 'core'),
  ('w4-vine-8',  4, 'vine', 'core')
on conflict (id) do update
set
  week = excluded.week,
  role = excluded.role,
  kind = excluded.kind;
