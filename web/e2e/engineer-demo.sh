#!/usr/bin/env bash
# Demo people for the engineer's work record (Linear BRA-150), on a local stack only. Never against a
# real project: it refuses any URL that isn't localhost. Run after local-supabase.sh up, with the same
# E2E_STACK and E2E_GATEWAY_PORT. Everyone's password is the local test password (forge-test-pass-1).
#   Ava Chen     student, mechanical (ava@stateu.example.edu): one claim signed by her professor
#   Sam Rivera   aerospace test engineer (sam@rivera.example): two signed claims, open to work, employer
#                northwind-aero.example (so Northwind can't find him)
#   Priya Shah   Sam's lead, signs from priya@northwind-aero.example (no account needed)
#   Lee Park     hiring at Acme Robotics, a verified company (lee@acme-robotics.example)
#   Nora Kim     hiring at Northwind Aero, a verified company (nora@northwind-aero.example): can't see Sam
set -euo pipefail
cd "$(dirname "$0")/.."
STACK="${E2E_STACK:-forge-e2e}"; GW="${E2E_GATEWAY_PORT:-54321}"
URL="http://localhost:$GW"
ANON=$(cat e2e/.anon-key)
PASS=forge-test-pass-1
psql_() { docker exec -i "$STACK-db" psql -U postgres -h localhost -d postgres -v ON_ERROR_STOP=1 -q "$@"; }

for u in "ava@stateu.example.edu:Ava:Chen:student" "sam@rivera.example:Sam:Rivera:professional" "lee@acme-robotics.example:Lee:Park:professional" "nora@northwind-aero.example:Nora:Kim:professional"; do
  IFS=: read -r e f l t <<< "$u"
  curl -sf -X POST "$URL/auth/v1/signup" -H "apikey: $ANON" -H "Content-Type: application/json" \
    -d "{\"email\":\"$e\",\"password\":\"$PASS\",\"data\":{\"accountType\":\"$t\",\"firstName\":\"$f\",\"lastName\":\"$l\",\"birthday\":\"1996-05-01\"}}" >/dev/null || true
done

psql_ <<'SQL'
-- Who's who.
update public.profiles p set stage = 'student', headline = 'Mechanical engineering, State U · rocketry club', open_to_work = true, stealth = false
  from auth.users u where u.id = p.id and u.email = 'ava@stateu.example.edu';
update public.profiles p set stage = 'engineer', headline = 'Test engineer · flight hardware', open_to_work = true, stealth = false, current_employer_domain = 'northwind-aero.example'
  from auth.users u where u.id = p.id and u.email = 'sam@rivera.example';
update public.profiles p set stage = 'hiring' from auth.users u where u.id = p.id and u.email in ('lee@acme-robotics.example', 'nora@northwind-aero.example');
insert into public.organizations (id, type, name, domain, verification_status) values
  ('org-demo-acme', 'company', 'Acme Robotics', 'acme-robotics.example', 'verified'),
  ('org-demo-northwind', 'company', 'Northwind Aero', 'northwind-aero.example', 'verified') on conflict (id) do nothing;
insert into public.organization_admins (org_id, uid) select 'org-demo-acme', id from auth.users where email = 'lee@acme-robotics.example' on conflict do nothing;
insert into public.organization_admins (org_id, uid) select 'org-demo-northwind', id from auth.users where email = 'nora@northwind-aero.example' on conflict do nothing;

-- Signed history, made the way the app makes it: log, ask, the server arms, the signer signs.
create or replace function pg_temp.signed(who text, title text, claim text, skills text[], metrics jsonb, signer text, rel text, sname text, stitle text, days int)
returns void language plpgsql as $$
declare mid text; ask bigint; h text := encode(sha256(convert_to(gen_random_uuid()::text, 'UTF8')), 'hex');
begin
  perform set_config('request.jwt.claim.sub', (select id::text from auth.users where email = who), true);
  set local role authenticated;
  mid := public.log_week(title, claim, skills, metrics, '', current_date - days);
  ask := public.ask_claim_signature(mid, signer, rel, repeat('0', 64));
  reset role;
  perform public.arm_class_ask('vouch', ask, h);
  perform set_config('request.jwt.claim.sub', '', true);
  perform public.sign_claim(h, sname, stitle, true, null);
end $$;

select pg_temp.signed('sam@rivera.example', 'TVAC campaign, star tracker unit',
  'Ran a 6-cycle thermal-vac qualification campaign on a flight star-tracker unit; zero anomalies and two weeks ahead of schedule.',
  array['Thermal testing', 'Qualification testing', 'Test automation'], '[{"label": "Schedule", "change": "-2 weeks"}]', 'priya@northwind-aero.example', 'manager', 'Priya Shah', 'Test Engineering Lead', 40)
where not exists (select 1 from public.milestones m join auth.users u on u.id = m.owner_id where u.email = 'sam@rivera.example');
select pg_temp.signed('sam@rivera.example', 'Vibe fixture redesign',
  'Redesigned a vibration test fixture so it no longer resonates in band; test setup time down 35%.',
  array['FEA', 'Vibration testing', 'SolidWorks'], '[{"label": "Setup time", "change": "-35%"}]', 'priya@northwind-aero.example', 'manager', 'Priya Shah', 'Test Engineering Lead', 12)
where (select count(*) from public.milestones m join auth.users u on u.id = m.owner_id where u.email = 'sam@rivera.example') = 1;
select pg_temp.signed('ava@stateu.example.edu', 'Avionics power stage',
  'Designed the power stage and logging firmware for a student rocket''s avionics board; it logged a full 42-second flight at 500 Hz.',
  array['PCB design', 'KiCad', 'Firmware', 'Embedded'], '[{"label": "Logging rate", "change": "500 Hz"}]', 'prof.ruiz@stateu.example.edu', 'professor', 'Dr. Elena Ruiz', 'Assistant Professor', 20)
where not exists (select 1 from public.milestones m join auth.users u on u.id = m.owner_id where u.email = 'ava@stateu.example.edu');
SQL
echo "engineer demo ready: sam@rivera.example, ava@stateu.example.edu, lee@acme-robotics.example, nora@northwind-aero.example"
