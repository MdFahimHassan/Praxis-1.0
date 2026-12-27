-- Praxis 1.0: Phase 1 schema, seed, trigger, transition, cascade, and constraint pgTAP tests
begin;

do $$
begin
  if not exists (select 1 from pg_extension where extname = 'pgtap') then
    create extension pgtap;
  end if;
end $$;

select plan(61);

-- 1. All 13 tables exist
select has_table('public', 'settings', 'settings table exists');
select has_table('public', 'allowed_emails', 'allowed_emails table exists');
select has_table('public', 'staff', 'staff table exists');
select has_table('public', 'profiles', 'profiles table exists');
select has_table('public', 'teams', 'teams table exists');
select has_table('public', 'team_members', 'team_members table exists');
select has_table('public', 'weeks', 'weeks table exists');
select has_table('public', 'week_overrides', 'week_overrides table exists');
select has_table('public', 'deadline_extensions', 'deadline_extensions table exists');
select has_table('public', 'tasks', 'tasks table exists');
select has_table('public', 'task_ticks', 'task_ticks table exists');
select has_table('public', 'gates', 'gates table exists');
select has_table('public', 'review_log', 'review_log table exists');

-- 2. Seed data checks
select is(
  (select value from public.settings where key = 'gsuite_domain'),
  'g.bracu.ac.bd',
  'settings seeds gsuite_domain'
);

select is(
  (select count(*)::int from public.weeks),
  4,
  'weeks seeds 4 rows'
);

select is(
  (
    select count(*)::int
    from public.weeks
    where closes_at - opens_at = interval '6 days 12 hours'
      and review_ends_at - closes_at = interval '12 hours'
  ),
  4,
  'all 4 weeks have 6.5-day work window and 12-hour review window'
);

select is(
  (select count(*)::int from public.tasks),
  39,
  'tasks seeds all 39 tasks from tasks.json'
);

-- Fixture users in auth.users (rolled back at end of test)
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000001', 's1@g.bracu.ac.bd'),
  ('00000000-0000-0000-0000-000000000002', 's2@g.bracu.ac.bd'),
  ('00000000-0000-0000-0000-000000000003', 's3@g.bracu.ac.bd');

-- 3. Email and staff constraints
select throws_matching(
  $$ insert into public.allowed_emails (email) values ('Upper@g.bracu.ac.bd') $$,
  '"allowed_emails_email_check"',
  'allowed_emails refuses uppercase email'
);

select throws_matching(
  $$ insert into public.staff (email, name, role) values ('a@g.bracu.ac.bd', 'Admin User', 'admin') $$,
  '"staff_role_check"',
  'staff refuses role other than mentor'
);

select lives_ok(
  $$ insert into public.staff (email, name) values ('mentor1@g.bracu.ac.bd', 'Samia Karim') $$,
  'staff accepts valid mentor'
);

select throws_matching(
  $$ insert into public.staff (email, name) values ('mentor2@g.bracu.ac.bd', 'samia karim') $$,
  '"staff_name_lower_idx"',
  'staff refuses duplicate name ignoring case'
);

-- 4. Profile constraints
select lives_ok(
  $$
    insert into public.profiles (user_id, email, name, student_id, department, batch, github, preferred_role, skill)
    values ('00000000-0000-0000-0000-000000000001', 's1@g.bracu.ac.bd', 'Student One', '24101001', 'CSE', 'Spring 2025', 'student-one', 'leaf', 2)
  $$,
  'profiles accepts 8-digit student_id'
);

select lives_ok(
  $$
    insert into public.profiles (user_id, email, name, student_id, department, batch, github, preferred_role, skill)
    values ('00000000-0000-0000-0000-000000000002', 's2@g.bracu.ac.bd', 'Student Two', '2410100002', 'CSE', 'Spring 2025', 'student-two', 'any', 3)
  $$,
  'profiles accepts 10-digit student_id'
);

select throws_matching(
  $$
    insert into public.profiles (user_id, email, name, student_id, department, batch, github, preferred_role, skill)
    values ('00000000-0000-0000-0000-000000000003', 's3@g.bracu.ac.bd', 'Student Three', '241010003', 'CSE', 'Spring 2025', 'student-three', 'root', 2)
  $$,
  '"profiles_student_id_check"',
  'profiles refuses 9-digit student_id'
);

select throws_matching(
  $$
    insert into public.profiles (user_id, email, name, student_id, department, batch, github, preferred_role, skill)
    values ('00000000-0000-0000-0000-000000000003', 's3@g.bracu.ac.bd', 'Student Three', 'TEST0001', 'CSE', 'Spring 2025', 'student-three', 'root', 2)
  $$,
  '"profiles_student_id_check"',
  'profiles refuses non-numeric student_id'
);

select throws_matching(
  $$
    insert into public.profiles (user_id, email, name, student_id, department, batch, github, preferred_role, skill)
    values ('00000000-0000-0000-0000-000000000003', 's3@g.bracu.ac.bd', 'Student Three', '24101001', 'CSE', 'Spring 2025', 'student-three', 'root', 2)
  $$,
  '"profiles_student_id_key"',
  'profiles refuses duplicate student_id'
);

select throws_matching(
  $$
    insert into public.profiles (user_id, email, name, student_id, department, batch, github, preferred_role, skill)
    values ('00000000-0000-0000-0000-000000000003', 's3@g.bracu.ac.bd', 'Student Three', '24101003', 'CSE', 'Spring 2025', 'student-three', 'root', 5)
  $$,
  '"profiles_skill_check"',
  'profiles refuses skill outside 1..4'
);

select throws_matching(
  $$
    insert into public.profiles (user_id, email, name, student_id, department, batch, github, preferred_role, skill)
    values ('00000000-0000-0000-0000-000000000003', 's3@g.bracu.ac.bd', 'Student Three', '24101003', 'CSE', 'Spring 2025', '-bad--handle', 'root', 2)
  $$,
  '"profiles_github_check"',
  'profiles refuses invalid github username'
);

select throws_matching(
  $$
    insert into public.profiles (user_id, email, name, student_id, department, batch, github, preferred_role, skill)
    values ('00000000-0000-0000-0000-000000000003', 's3@g.bracu.ac.bd', 'Student Three', '24101003', 'CSE', 'Spring 2025', 'student-three', 'team', 2)
  $$,
  '"profiles_preferred_role_check"',
  'profiles refuses invalid preferred_role'
);

select throws_matching(
  $$
    insert into public.profiles (user_id, email, name, student_id, department, batch, github, preferred_role, skill, status)
    values ('00000000-0000-0000-0000-000000000003', 's3@g.bracu.ac.bd', 'Student Three', '24101003', 'CSE', 'Spring 2025', 'student-three', 'root', 2, 'unknown')
  $$,
  '"profiles_status_check"',
  'profiles refuses invalid status'
);

-- 5. Teams and team_members constraints
select lives_ok(
  $$
    insert into public.teams (id, name)
    values ('10000000-0000-0000-0000-000000000001', 'Team Shimul')
  $$,
  'teams accepts valid team name'
);

select throws_matching(
  $$ insert into public.teams (name) values ('team shimul') $$,
  '"teams_name_lower_idx"',
  'teams refuses duplicate name ignoring case'
);

select lives_ok(
  $$
    insert into public.team_members (team_id, user_id, role)
    values ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'leaf')
  $$,
  'team_members accepts valid member role assignment'
);

select throws_matching(
  $$
    insert into public.team_members (team_id, user_id, role)
    values ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002', 'leaf')
  $$,
  '"team_members_team_id_role_key"',
  'team_members refuses duplicate role within the same team'
);

insert into public.teams (id, name, updated_at)
values ('10000000-0000-0000-0000-000000000002', 'Team Palash', now() - interval '1 hour');

select throws_matching(
  $$
    insert into public.team_members (team_id, user_id, role)
    values ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'root')
  $$,
  '"team_members_user_id_key"',
  'team_members refuses assigning one user to two teams'
);

-- 6. All four set_updated_at triggers
insert into public.profiles (user_id, email, name, student_id, department, batch, github, preferred_role, skill, updated_at)
values ('00000000-0000-0000-0000-000000000003', 's3@g.bracu.ac.bd', 'Student Three', '24101003', 'CSE', 'Spring 2025', 'student-three', 'root', 2, now() - interval '1 hour');

update public.profiles
set department = 'CS'
where user_id = '00000000-0000-0000-0000-000000000003';

select is(
  (select updated_at from public.profiles where user_id = '00000000-0000-0000-0000-000000000003'),
  now(),
  'profiles_set_updated_at trigger refreshes profiles.updated_at on update'
);

insert into public.settings (key, value, updated_at)
values ('_test_trigger', 'v1', now() - interval '1 hour');

update public.settings
set value = 'v2'
where key = '_test_trigger';

select is(
  (select updated_at from public.settings where key = '_test_trigger'),
  now(),
  'settings_set_updated_at trigger refreshes settings.updated_at on update'
);

update public.teams
set stack = 'crud'
where id = '10000000-0000-0000-0000-000000000002';

select is(
  (select updated_at from public.teams where id = '10000000-0000-0000-0000-000000000002'),
  now(),
  'teams_set_updated_at trigger refreshes teams.updated_at on update'
);

insert into public.deadline_extensions (team_id, week, extended_closes_at, updated_at)
values ('10000000-0000-0000-0000-000000000001', 1, '2027-02-02T12:00:00+06:00', now() - interval '1 hour');

update public.deadline_extensions
set reason = 'Server outage'
where team_id = '10000000-0000-0000-0000-000000000001' and week = 1;

select is(
  (select updated_at from public.deadline_extensions where team_id = '10000000-0000-0000-0000-000000000001' and week = 1),
  now(),
  'deadline_extensions_set_updated_at trigger refreshes deadline_extensions.updated_at on update'
);

-- 7. Gates state machine, UPDATE transitions, and staff FK behavior
select lives_ok(
  $$
    insert into public.gates (team_id, week, status, proofs)
    values ('10000000-0000-0000-0000-000000000001', 1, 'in-review', '{"live":"https://example.com"}'::jsonb)
  $$,
  'gates accepts valid in-review row'
);

select throws_matching(
  $$
    insert into public.gates (team_id, week, status, reviewer_email, reviewer_name, note, reviewed_at)
    values ('10000000-0000-0000-0000-000000000001', 2, 'in-review', 'mentor1@g.bracu.ac.bd', 'Samia Karim', 'Leftover note', now())
  $$,
  '"gates_check"',
  'gates refuses in-review with leftover review fields'
);

select throws_matching(
  $$
    insert into public.gates (team_id, week, status)
    values ('10000000-0000-0000-0000-000000000001', 2, 'passed')
  $$,
  '"gates_check"',
  'gates refuses passed without reviewed_at and reviewer_name'
);

select throws_matching(
  $$
    insert into public.gates (team_id, week, status, reviewer_email, reviewer_name, note, reviewed_at)
    values ('10000000-0000-0000-0000-000000000001', 2, 'needs-fixes', 'mentor1@g.bracu.ac.bd', 'Samia Karim', null, now())
  $$,
  '"gates_check"',
  'gates refuses needs-fixes without a note'
);

select throws_matching(
  $$
    insert into public.gates (team_id, week, status, reviewer_email, reviewer_name, note, reviewed_at)
    values ('10000000-0000-0000-0000-000000000001', 2, 'needs-fixes', 'mentor1@g.bracu.ac.bd', 'Samia Karim', '   ', now())
  $$,
  '"gates_check"',
  'gates refuses needs-fixes with whitespace-only note'
);

select throws_matching(
  $$
    insert into public.gates (team_id, week, status, reviewer_email, reviewer_name, note, reviewed_at)
    values ('10000000-0000-0000-0000-000000000001', 2, 'needs-fixes', 'mentor1@g.bracu.ac.bd', 'Samia Karim', repeat('a', 281), now())
  $$,
  '"gates_note_check"',
  'gates refuses note longer than 280 characters'
);

select lives_ok(
  $$
    insert into public.gates (team_id, week, status, reviewer_email, reviewer_name, reviewed_at)
    values ('10000000-0000-0000-0000-000000000001', 2, 'passed', 'mentor1@g.bracu.ac.bd', 'Samia Karim', now())
  $$,
  'gates accepts valid passed row'
);

select lives_ok(
  $$
    insert into public.gates (team_id, week, status, reviewer_email, reviewer_name, note, reviewed_at)
    values ('10000000-0000-0000-0000-000000000001', 3, 'needs-fixes', 'mentor1@g.bracu.ac.bd', 'Samia Karim', 'Fix /health endpoint.', now())
  $$,
  'gates accepts valid needs-fixes row'
);

select throws_matching(
  $$
    update public.gates
    set status = 'in-review', sent_at = now()
    where team_id = '10000000-0000-0000-0000-000000000001' and week = 3
  $$,
  '"gates_check"',
  'gates refuses UPDATE from needs-fixes to in-review without clearing review fields'
);

select lives_ok(
  $$
    update public.gates
    set status = 'in-review', sent_at = now(), reviewer_email = null, reviewer_name = null, note = null, reviewed_at = null
    where team_id = '10000000-0000-0000-0000-000000000001' and week = 3
  $$,
  'gates allows UPDATE from needs-fixes to in-review when review fields are cleared'
);

update public.staff
set email = 'mentor1.updated@g.bracu.ac.bd'
where email = 'mentor1@g.bracu.ac.bd';

select is(
  (select reviewer_email from public.gates where team_id = '10000000-0000-0000-0000-000000000001' and week = 2),
  'mentor1.updated@g.bracu.ac.bd',
  'updating staff.email cascades to gates.reviewer_email'
);

delete from public.staff where email = 'mentor1.updated@g.bracu.ac.bd';

select ok(
  exists (
    select 1 from public.gates
    where team_id = '10000000-0000-0000-0000-000000000001'
      and week = 2
      and reviewer_email is null
      and reviewer_name = 'Samia Karim'
  ),
  'deleting staff sets gates.reviewer_email to null while preserving reviewer_name'
);

-- 8. deadline_extensions, week_overrides, task_ticks, and review_log constraints
select throws_matching(
  $$
    insert into public.deadline_extensions (team_id, week, extended_closes_at, extended_review_ends_at)
    values ('10000000-0000-0000-0000-000000000001', 2, '2027-02-09T12:00:00+06:00', '2027-02-09T12:00:00+06:00')
  $$,
  '"deadline_extensions_check"',
  'deadline_extensions refuses extended_review_ends_at <= extended_closes_at'
);

select lives_ok(
  $$
    insert into public.week_overrides (team_id, week)
    values ('10000000-0000-0000-0000-000000000001', 2)
  $$,
  'week_overrides accepts valid override'
);

select throws_matching(
  $$
    insert into public.week_overrides (team_id, week)
    values ('10000000-0000-0000-0000-000000000001', 5)
  $$,
  '"week_overrides_week_fkey"',
  'week_overrides refuses week outside 1..4'
);

select lives_ok(
  $$
    insert into public.task_ticks (user_id, task_id)
    values ('00000000-0000-0000-0000-000000000001', 'w1-team-1')
  $$,
  'task_ticks accepts valid tick'
);

select throws_matching(
  $$
    insert into public.task_ticks (user_id, task_id)
    values ('00000000-0000-0000-0000-000000000001', 'w9-fake-1')
  $$,
  '"task_ticks_task_id_fkey"',
  'task_ticks refuses unknown task_id'
);

select throws_matching(
  $$
    insert into public.review_log (team_id, team_name, week, action)
    values ('10000000-0000-0000-0000-000000000001', 'Team Shimul', 1, 'deleted')
  $$,
  '"review_log_action_check"',
  'review_log refuses invalid action'
);

select throws_matching(
  $$
    insert into public.review_log (team_id, team_name, week, action, note)
    values ('10000000-0000-0000-0000-000000000001', 'Team Shimul', 1, 'needs-fixes', repeat('x', 281))
  $$,
  '"review_log_note_check"',
  'review_log refuses note longer than 280 characters'
);

select lives_ok(
  $$
    insert into public.review_log (team_id, team_name, week, action, note)
    values ('10000000-0000-0000-0000-000000000001', 'Team Shimul', 1, 'disbanded', 'Audit snapshot before disband')
  $$,
  'review_log accepts valid audit entry'
);

-- 9. Cascade on team delete vs. audit log survival
delete from public.teams where id = '10000000-0000-0000-0000-000000000001';

select is(
  (select count(*)::int from public.team_members where team_id = '10000000-0000-0000-0000-000000000001')
  + (select count(*)::int from public.gates where team_id = '10000000-0000-0000-0000-000000000001')
  + (select count(*)::int from public.week_overrides where team_id = '10000000-0000-0000-0000-000000000001')
  + (select count(*)::int from public.deadline_extensions where team_id = '10000000-0000-0000-0000-000000000001'),
  0,
  'deleting a team cascades team_members, gates, week_overrides, and deadline_extensions'
);

select is(
  (select count(*)::int from public.review_log where team_id = '10000000-0000-0000-0000-000000000001'),
  1,
  'deleting a team leaves review_log audit rows intact'
);

select * from finish();

rollback;
