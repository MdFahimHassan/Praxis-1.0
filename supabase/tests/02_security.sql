-- Praxis 1.0: Phase 2 security pgTAP tests (RLS, privileges, private schema, auth hook)
begin;

do $$
begin
  if not exists (select 1 from pg_extension where extname = 'pgtap') then
    create extension pgtap;
  end if;
end $$;

select plan(89);

-- ============================================================================
-- Fixture setup (runs as postgres inside transaction, rolled back at the end)
-- ============================================================================
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000011', 's1@g.bracu.ac.bd'),
  ('00000000-0000-0000-0000-000000000012', 's2@g.bracu.ac.bd'),
  ('00000000-0000-0000-0000-000000000013', 's3@g.bracu.ac.bd'),
  ('00000000-0000-0000-0000-000000000014', 's4@g.bracu.ac.bd'),
  ('00000000-0000-0000-0000-000000000015', 's5@g.bracu.ac.bd'),
  ('00000000-0000-0000-0000-000000000016', 's6@g.bracu.ac.bd'),
  ('00000000-0000-0000-0000-000000000017', 's7@g.bracu.ac.bd'),
  ('00000000-0000-0000-0000-000000000019', 'mentor1@g.bracu.ac.bd');

insert into public.staff (email, name) values
  ('mentor1@g.bracu.ac.bd', 'Samia Karim'),
  ('mentor.ext@gmail.com', 'External Mentor');

insert into public.allowed_emails (email) values
  ('s1@g.bracu.ac.bd');

insert into public.profiles (user_id, email, name, student_id, department, batch, github, preferred_role, skill, status, disqualified_at) values
  ('00000000-0000-0000-0000-000000000011', 's1@g.bracu.ac.bd', 'Student One',   '24102001', 'CSE', 'Spring 2025', 'student-1', 'leaf', 2, 'approved', null),
  ('00000000-0000-0000-0000-000000000012', 's2@g.bracu.ac.bd', 'Student Two',   '24102002', 'CSE', 'Spring 2025', 'student-2', 'root', 3, 'approved', null),
  ('00000000-0000-0000-0000-000000000013', 's3@g.bracu.ac.bd', 'Student Three', '24102003', 'CSE', 'Spring 2025', 'student-3', 'leaf', 2, 'approved', null),
  ('00000000-0000-0000-0000-000000000014', 's4@g.bracu.ac.bd', 'Student Four',  '24102004', 'CSE', 'Spring 2025', 'student-4', 'vine', 2, 'approved', now()),
  ('00000000-0000-0000-0000-000000000015', 's5@g.bracu.ac.bd', 'Student Five',  '24102005', 'CSE', 'Spring 2025', 'student-5', 'leaf', 2, 'approved', null),
  ('00000000-0000-0000-0000-000000000016', 's6@g.bracu.ac.bd', 'Student Six',   '24102006', 'CSE', 'Spring 2025', 'student-6', 'root', 2, 'pending',  null),
  ('00000000-0000-0000-0000-000000000017', 's7@g.bracu.ac.bd', 'Student Seven', '24102007', 'CSE', 'Spring 2025', 'student-7', 'vine', 2, 'declined', null);

insert into public.teams (id, name, disqualified_at) values
  ('10000000-0000-0000-0000-000000000011', 'Team Alpha', null),
  ('10000000-0000-0000-0000-000000000012', 'Team Beta',  null),
  ('10000000-0000-0000-0000-000000000013', 'Team Gamma', now());

insert into public.team_members (team_id, user_id, role) values
  ('10000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-000000000011', 'leaf'),
  ('10000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-000000000012', 'root'),
  ('10000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-000000000014', 'vine'),
  ('10000000-0000-0000-0000-000000000012', '00000000-0000-0000-0000-000000000013', 'leaf'),
  ('10000000-0000-0000-0000-000000000012', '00000000-0000-0000-0000-000000000016', 'root'),
  ('10000000-0000-0000-0000-000000000012', '00000000-0000-0000-0000-000000000017', 'vine'),
  ('10000000-0000-0000-0000-000000000013', '00000000-0000-0000-0000-000000000015', 'leaf');

insert into public.task_ticks (user_id, task_id) values
  ('00000000-0000-0000-0000-000000000011', 'w1-team-1'),
  ('00000000-0000-0000-0000-000000000012', 'w1-team-1'),
  ('00000000-0000-0000-0000-000000000013', 'w1-team-1');

insert into public.gates (team_id, week, status, proofs) values
  ('10000000-0000-0000-0000-000000000011', 1, 'in-review', '{"live":"https://alpha.example.com"}'::jsonb),
  ('10000000-0000-0000-0000-000000000012', 1, 'in-review', '{"live":"https://beta.example.com"}'::jsonb),
  ('10000000-0000-0000-0000-000000000013', 1, 'in-review', '{"live":"https://gamma.example.com"}'::jsonb);

insert into public.week_overrides (team_id, week) values
  ('10000000-0000-0000-0000-000000000011', 2),
  ('10000000-0000-0000-0000-000000000012', 2),
  ('10000000-0000-0000-0000-000000000013', 2);

insert into public.deadline_extensions (team_id, week, extended_closes_at) values
  ('10000000-0000-0000-0000-000000000011', 1, now() + interval '2 days'),
  ('10000000-0000-0000-0000-000000000012', 1, now() + interval '2 days'),
  ('10000000-0000-0000-0000-000000000013', 1, now() + interval '2 days');

insert into public.review_log (team_id, team_name, week, action) values
  ('10000000-0000-0000-0000-000000000011', 'Team Alpha', 1, 'submitted'),
  ('10000000-0000-0000-0000-000000000012', 'Team Beta',  1, 'submitted');

-- Start deterministically BEFORE teams are announced
update public.settings
set value = (now() + interval '1 day')::text
where key = 'teams_announced_at';

-- ============================================================================
-- 1. RLS enabled, private helper isolation, and privilege matrix (12 checks)
-- ============================================================================
select is(
  (
    select count(*)::int
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind = 'r'
      and c.relname = any (array[
        'settings', 'allowed_emails', 'staff', 'profiles', 'teams',
        'team_members', 'weeks', 'week_overrides', 'deadline_extensions',
        'tasks', 'task_ticks', 'gates', 'review_log'
      ])
      and c.relrowsecurity = true
  ),
  13,
  'RLS is enabled on all 13 public tables'
);

select is(
  (
    select count(*)::int
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = any (array['is_mentor', 'my_team_id', 'my_visible_team_id', 'teams_are_announced'])
  ),
  0,
  'internal RLS helpers are not exposed in public schema'
);

select is(
  (
    select count(*)::int
    from unnest(array[
      'settings', 'allowed_emails', 'staff', 'profiles', 'teams',
      'team_members', 'weeks', 'week_overrides', 'deadline_extensions',
      'tasks', 'task_ticks', 'gates', 'review_log'
    ]) as tbl
    where has_table_privilege('anon', 'public.' || tbl, 'SELECT')
       or has_table_privilege('anon', 'public.' || tbl, 'INSERT')
       or has_table_privilege('anon', 'public.' || tbl, 'UPDATE')
       or has_table_privilege('anon', 'public.' || tbl, 'DELETE')
  ),
  0,
  'anon has zero SELECT/INSERT/UPDATE/DELETE privileges on all 13 tables'
);

select ok(
  not has_schema_privilege('anon', 'private', 'USAGE'),
  'anon has no USAGE privilege on private schema'
);

select is(
  (
    select count(*)::int
    from unnest(array[
      'settings', 'allowed_emails', 'staff', 'profiles', 'teams',
      'team_members', 'weeks', 'week_overrides', 'deadline_extensions',
      'tasks', 'task_ticks', 'gates', 'review_log'
    ]) as tbl
    where has_table_privilege('authenticated', 'public.' || tbl, 'INSERT')
       or has_table_privilege('authenticated', 'public.' || tbl, 'UPDATE')
       or has_table_privilege('authenticated', 'public.' || tbl, 'DELETE')
  ),
  0,
  'authenticated has zero direct INSERT/UPDATE/DELETE privileges on all 13 tables'
);

select ok(
  not has_sequence_privilege('authenticated', 'public.review_log_id_seq', 'USAGE'),
  'authenticated has no USAGE privilege on review_log_id_seq'
);

select ok(
  not has_function_privilege('authenticated', 'private.teams_are_announced()', 'EXECUTE'),
  'authenticated cannot execute private.teams_are_announced()'
);

select ok(
  not has_function_privilege('authenticated', 'public.hook_before_user_created(jsonb)', 'EXECUTE'),
  'authenticated cannot execute public.hook_before_user_created(jsonb)'
);

select ok(
  not has_function_privilege('anon', 'public.hook_before_user_created(jsonb)', 'EXECUTE'),
  'anon cannot execute public.hook_before_user_created(jsonb)'
);

select ok(
  has_schema_privilege('supabase_auth_admin', 'public', 'USAGE'),
  'supabase_auth_admin has USAGE privilege on public schema'
);

select ok(
  has_function_privilege('supabase_auth_admin', 'public.hook_before_user_created(jsonb)', 'EXECUTE'),
  'supabase_auth_admin can execute public.hook_before_user_created(jsonb)'
);

select ok(
  exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'hook_before_user_created'
      and p.prosecdef = true
      and p.proconfig is not null
      and exists (
        select 1
        from unnest(p.proconfig) cfg
        where cfg in ('search_path=""', 'search_path=')
      )
  ),
  'public.hook_before_user_created is SECURITY DEFINER with search_path locked'
);


select ok(
  not has_function_privilege('authenticated', 'public.set_updated_at()', 'EXECUTE'),
  'authenticated cannot execute public.set_updated_at()'
);

select is(
  (
    select count(*)::int
    from pg_policies
    where schemaname = 'public'
      and tablename = any (array[
        'settings', 'allowed_emails', 'staff', 'profiles', 'teams',
        'team_members', 'weeks', 'week_overrides', 'deadline_extensions',
        'tasks', 'task_ticks', 'gates', 'review_log'
      ])
      and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')
  ),
  0,
  'no INSERT/UPDATE/DELETE/ALL RLS policies exist on any of the 13 tables'
);

-- ============================================================================
-- 2. anon direct access refused at runtime (7 checks)
-- ============================================================================
set local role anon;

select throws_ok($$ select * from public.settings $$, '42501', null, 'anon cannot select settings');
select throws_ok($$ select * from public.profiles $$, '42501', null, 'anon cannot select profiles');
select throws_ok($$ select * from public.teams $$, '42501', null, 'anon cannot select teams');
select throws_ok($$ select * from public.weeks $$, '42501', null, 'anon cannot select weeks');
select throws_ok($$ select * from public.tasks $$, '42501', null, 'anon cannot select tasks');
select throws_ok(
  $$ insert into public.profiles (user_id, email, name, student_id, department, batch, github, preferred_role, skill)
     values ('00000000-0000-0000-0000-000000000011', 'x@g.bracu.ac.bd', 'X Y', '24109999', 'CSE', 'Spring 2025', 'xy', 'leaf', 1) $$,
  '42501', null, 'anon cannot insert into profiles'
);
select throws_ok(
  $$ select public.hook_before_user_created('{"user":{"email":"a@g.bracu.ac.bd"}}'::jsonb) $$,
  '42501', null, 'anon cannot call hook_before_user_created'
);

reset role;

-- ============================================================================
-- 3. Student (s1) direct writes refused (7 checks)
-- ============================================================================
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000011","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000011', true);
select set_config('request.jwt.claim.role', 'authenticated', true);

select throws_ok(
  $$ insert into public.profiles (user_id, email, name, student_id, department, batch, github, preferred_role, skill)
     values ('00000000-0000-0000-0000-000000000011', 's1@g.bracu.ac.bd', 'Student One', '24109998', 'CSE', 'Spring 2025', 'student-1', 'leaf', 2) $$,
  '42501', null, 'student cannot insert into profiles'
);
select throws_ok(
  $$ update public.profiles set status = 'approved' where user_id = '00000000-0000-0000-0000-000000000011' $$,
  '42501', null, 'student cannot update profiles'
);
select throws_ok(
  $$ delete from public.profiles where user_id = '00000000-0000-0000-0000-000000000011' $$,
  '42501', null, 'student cannot delete from profiles'
);
select throws_ok(
  $$ insert into public.task_ticks (user_id, task_id) values ('00000000-0000-0000-0000-000000000011', 'w1-team-2') $$,
  '42501', null, 'student cannot insert into task_ticks'
);
select throws_ok(
  $$ insert into public.gates (team_id, week, status) values ('10000000-0000-0000-0000-000000000011', 2, 'in-review') $$,
  '42501', null, 'student cannot insert into gates'
);
select throws_ok(
  $$ update public.teams set stack = 'bot' where id = '10000000-0000-0000-0000-000000000011' $$,
  '42501', null, 'student cannot update teams'
);
select throws_ok(
  $$ select public.hook_before_user_created('{"user":{"email":"a@g.bracu.ac.bd"}}'::jsonb) $$,
  '42501', null, 'student cannot call hook_before_user_created'
);

-- ============================================================================
-- 4. Student (s1) mentor-only tables hidden & catalog readable (6 checks)
-- ============================================================================
select is((select count(*)::int from public.settings), 0, 'student sees 0 rows in settings');
select is((select count(*)::int from public.allowed_emails), 0, 'student sees 0 rows in allowed_emails');
select is((select count(*)::int from public.staff), 0, 'student sees 0 rows in staff');
select is((select count(*)::int from public.review_log), 0, 'student sees 0 rows in review_log');
select is((select count(*)::int from public.weeks), 4, 'student sees all 4 weeks');
select is((select count(*)::int from public.tasks), 39, 'student sees all 39 tasks');

-- ============================================================================
-- 5. Student (s1) self-only isolation (2 checks)
-- ============================================================================
select is(
  (select array_agg(user_id) from public.profiles),
  array['00000000-0000-0000-0000-000000000011'::uuid],
  'student sees only own row in profiles (never teammates PII)'
);
select is(
  (select array_agg(user_id) from public.task_ticks),
  array['00000000-0000-0000-0000-000000000011'::uuid],
  'student sees only own rows in task_ticks'
);

-- ============================================================================
-- 6. Pre-announcement team isolation (6 checks)
-- ============================================================================
select is((select count(*)::int from public.teams), 0, 'student sees 0 teams before announcement');
select is((select count(*)::int from public.team_members), 0, 'student sees 0 team_members before announcement');
select is((select count(*)::int from public.gates), 0, 'student sees 0 gates before announcement');
select is((select count(*)::int from public.week_overrides), 0, 'student sees 0 week_overrides before announcement');
select is((select count(*)::int from public.deadline_extensions), 0, 'student sees 0 deadline_extensions before announcement');
select is(private.my_visible_team_id(), null::uuid, 'private.my_visible_team_id() returns null before announcement');

-- ============================================================================
-- 7. Malformed, empty, and missing teams_announced_at fail closed (3 checks)
-- ============================================================================
reset role;
update public.settings set value = 'not-a-date' where key = 'teams_announced_at';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000011","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000011', true);
select set_config('request.jwt.claim.role', 'authenticated', true);

select is((select count(*)::int from public.teams), 0, 'malformed teams_announced_at fails closed without error');

reset role;
update public.settings set value = '' where key = 'teams_announced_at';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000011","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000011', true);
select set_config('request.jwt.claim.role', 'authenticated', true);

select is((select count(*)::int from public.teams), 0, 'empty teams_announced_at fails closed without error');

reset role;
delete from public.settings where key = 'teams_announced_at';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000011","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000011', true);
select set_config('request.jwt.claim.role', 'authenticated', true);

select is((select count(*)::int from public.teams), 0, 'missing teams_announced_at row fails closed without error');

-- ============================================================================
-- 8. Post-announcement team isolation (5 checks)
-- ============================================================================
reset role;
insert into public.settings (key, value)
values ('teams_announced_at', (now() - interval '1 day')::text)
on conflict (key) do update set value = excluded.value;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000011","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000011', true);
select set_config('request.jwt.claim.role', 'authenticated', true);

select is(
  (select array_agg(id) from public.teams),
  array['10000000-0000-0000-0000-000000000011'::uuid],
  'student sees only own team after announcement'
);
select ok(
  (
    select count(*) = 3 and bool_and(team_id = '10000000-0000-0000-0000-000000000011'::uuid)
    from public.team_members
  ),
  'student sees only own team members after announcement'
);
select is(
  (select array_agg(team_id) from public.gates),
  array['10000000-0000-0000-0000-000000000011'::uuid],
  'student sees only own team gates after announcement'
);
select is(
  (select array_agg(team_id) from public.week_overrides),
  array['10000000-0000-0000-0000-000000000011'::uuid],
  'student sees only own team week_overrides after announcement'
);
select is(
  (select array_agg(team_id) from public.deadline_extensions),
  array['10000000-0000-0000-0000-000000000011'::uuid],
  'student sees only own team deadline_extensions after announcement'
);

-- ============================================================================
-- 9. Disqualified student, disqualified team, pending, and declined blocked (20 checks)
-- ============================================================================
-- s4: disqualified student on active Team Alpha
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000014","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000014', true);

select is((select count(*)::int from public.teams), 0, 'disqualified student sees 0 teams');
select is((select count(*)::int from public.team_members), 0, 'disqualified student sees 0 team_members');
select is((select count(*)::int from public.gates), 0, 'disqualified student sees 0 gates');
select is((select count(*)::int from public.week_overrides), 0, 'disqualified student sees 0 week_overrides');
select is((select count(*)::int from public.deadline_extensions), 0, 'disqualified student sees 0 deadline_extensions');

-- s5: active student on disqualified Team Gamma
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000015","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000015', true);

select is((select count(*)::int from public.teams), 0, 'member of disqualified team sees 0 teams');
select is((select count(*)::int from public.team_members), 0, 'member of disqualified team sees 0 team_members');
select is((select count(*)::int from public.gates), 0, 'member of disqualified team sees 0 gates');
select is((select count(*)::int from public.week_overrides), 0, 'member of disqualified team sees 0 week_overrides');
select is((select count(*)::int from public.deadline_extensions), 0, 'member of disqualified team sees 0 deadline_extensions');

-- s6: pending student on active Team Beta
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000016","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000016', true);

select is((select count(*)::int from public.teams), 0, 'pending student sees 0 teams');
select is((select count(*)::int from public.team_members), 0, 'pending student sees 0 team_members');
select is((select count(*)::int from public.gates), 0, 'pending student sees 0 gates');
select is((select count(*)::int from public.week_overrides), 0, 'pending student sees 0 week_overrides');
select is((select count(*)::int from public.deadline_extensions), 0, 'pending student sees 0 deadline_extensions');

-- s7: declined student on active Team Beta
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000017","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000017', true);

select is((select count(*)::int from public.teams), 0, 'declined student sees 0 teams');
select is((select count(*)::int from public.team_members), 0, 'declined student sees 0 team_members');
select is((select count(*)::int from public.gates), 0, 'declined student sees 0 gates');
select is((select count(*)::int from public.week_overrides), 0, 'declined student sees 0 week_overrides');
select is((select count(*)::int from public.deadline_extensions), 0, 'declined student sees 0 deadline_extensions');

-- ============================================================================
-- 10. Mentor (m1) read access (scoped to fixture IDs) & direct write refusal (9 checks)
-- ============================================================================
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000019","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000019', true);

select is(
  (
    select count(*)::int from public.settings
    where key = any (array[
      'gsuite_domain', 'reg_open', 'reg_close',
      'teams_announced_at', 'mentor_contact_name', 'mentor_contact_email'
    ])
  ),
  6,
  'mentor can read all 6 seeded settings'
);
select is(
  (select count(*)::int from public.allowed_emails where email = 's1@g.bracu.ac.bd'),
  1,
  'mentor can read fixture allowed_emails'
);
select is(
  (select count(*)::int from public.staff where email = any (array['mentor1@g.bracu.ac.bd', 'mentor.ext@gmail.com'])),
  2,
  'mentor can read fixture staff'
);
select is(
  (
    select count(*)::int from public.profiles
    where user_id = any (array[
      '00000000-0000-0000-0000-000000000011',
      '00000000-0000-0000-0000-000000000012',
      '00000000-0000-0000-0000-000000000013',
      '00000000-0000-0000-0000-000000000014',
      '00000000-0000-0000-0000-000000000015',
      '00000000-0000-0000-0000-000000000016',
      '00000000-0000-0000-0000-000000000017'
    ]::uuid[])
  ),
  7,
  'mentor can read all 7 fixture profiles'
);
select is(
  (
    select count(*)::int from public.teams
    where id = any (array[
      '10000000-0000-0000-0000-000000000011',
      '10000000-0000-0000-0000-000000000012',
      '10000000-0000-0000-0000-000000000013'
    ]::uuid[])
  ),
  3,
  'mentor can read all 3 fixture teams including disqualified'
);
select is(
  (
    select count(*)::int from public.gates
    where team_id = any (array[
      '10000000-0000-0000-0000-000000000011',
      '10000000-0000-0000-0000-000000000012',
      '10000000-0000-0000-0000-000000000013'
    ]::uuid[])
      and week = 1
  ),
  3,
  'mentor can read all 3 fixture gates'
);
select is(
  (
    select count(*)::int from public.review_log
    where team_id = any (array[
      '10000000-0000-0000-0000-000000000011',
      '10000000-0000-0000-0000-000000000012'
    ]::uuid[])
      and action = 'submitted'
  ),
  2,
  'mentor can read fixture review_log'
);
select throws_ok(
  $$ insert into public.teams (name) values ('Bypass Team') $$,
  '42501', null, 'mentor cannot directly insert into teams'
);
select throws_ok(
  $$ update public.gates set status = 'passed' where team_id = '10000000-0000-0000-0000-000000000011' and week = 1 $$,
  '42501', null, 'mentor cannot directly update gates'
);

reset role;

-- ============================================================================
-- 11. Before User Created hook logic (10 checks; run as postgres because
--     postgres is not a member of supabase_auth_admin — grants checked in §1,
--     GoTrue execution checked via live /auth/v1/signup smoke test)
-- ============================================================================


select is(
  public.hook_before_user_created('{"user":{"email":"Student@G.BRACU.AC.BD"}}'::jsonb),
  '{}'::jsonb,
  'hook allows university G Suite email ignoring case'
);
select is(
  public.hook_before_user_created('{"user":{"email":"  Student@g.bracu.ac.bd  "}}'::jsonb),
  '{}'::jsonb,
  'hook allows university G Suite email with leading and trailing whitespace'
);
select is(
  public.hook_before_user_created('{"user":{"email":"Mentor.Ext@Gmail.COM"}}'::jsonb),
  '{}'::jsonb,
  'hook allows non-G-Suite email present in public.staff ignoring case'
);
select is(
  (public.hook_before_user_created('{"user":{"email":"stranger@gmail.com"}}'::jsonb) -> 'error' ->> 'http_code')::int,
  403,
  'hook rejects non-G-Suite non-staff email with 403'
);
select is(
  (public.hook_before_user_created('{"user":{"email":""}}'::jsonb) -> 'error' ->> 'http_code')::int,
  403,
  'hook rejects empty email with 403'
);
select is(
  (public.hook_before_user_created('{"user":{}}'::jsonb) -> 'error' ->> 'http_code')::int,
  403,
  'hook rejects missing email key with 403'
);
select is(
  (public.hook_before_user_created('{"user":{"email":"not-an-email"}}'::jsonb) -> 'error' ->> 'http_code')::int,
  403,
  'hook rejects malformed email with 403'
);
select is(
  (public.hook_before_user_created('{"user":{"email":"evil@fake.g.bracu.ac.bd"}}'::jsonb) -> 'error' ->> 'http_code')::int,
  403,
  'hook rejects spoofed subdomain with 403'
);

delete from public.settings where key = 'gsuite_domain';

select is(
  (public.hook_before_user_created('{"user":{"email":"student@g.bracu.ac.bd"}}'::jsonb) -> 'error' ->> 'http_code')::int,
  403,
  'hook fails closed for non-staff G Suite email when gsuite_domain is missing'
);
select is(
  public.hook_before_user_created('{"user":{"email":"mentor.ext@gmail.com"}}'::jsonb),
  '{}'::jsonb,
  'hook still allows staff email when gsuite_domain is missing'
);


select * from finish();

rollback;
