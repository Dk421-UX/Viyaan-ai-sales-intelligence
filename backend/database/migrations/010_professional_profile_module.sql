alter table employees
add column if not exists professional_profile_completed boolean not null default false;

update roles
set permissions = array(select distinct unnest(permissions || array['professional-profile:read','professional-profile:write']::text[])),
    updated_at = now()
where code in ('owner', 'admin', 'manager', 'employee');

create table if not exists professional_profiles (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id),
  employee_id uuid not null references employees(id),
  total_sales_experience_years integer not null check (total_sales_experience_years >= 0 and total_sales_experience_years <= 50),
  lifetime_bookings integer not null check (lifetime_bookings >= 0),
  lifetime_sq_ft_sold integer not null check (lifetime_sq_ft_sold >= 0),
  lifetime_revenue numeric(14,2) check (lifetime_revenue is null or lifetime_revenue >= 0),
  highest_value_deal_closed numeric(14,2) check (highest_value_deal_closed is null or highest_value_deal_closed >= 0),
  property_expertise text[] not null check (
    cardinality(property_expertise) >= 1
    and property_expertise <@ array['Apartment','Villa','Plot','Commercial','Luxury','Industrial','Mixed']::text[]
  ),
  skill_ratings jsonb not null default '{}'::jsonb check (
    jsonb_typeof(skill_ratings) = 'object'
    and (skill_ratings ? 'negotiation')
    and (skill_ratings ? 'closing')
    and (skill_ratings ? 'customerHandling')
    and (skill_ratings ? 'documentation')
    and (skill_ratings ? 'presentation')
    and (skill_ratings ? 'communication')
    and (skill_ratings ? 'followUp')
    and (skill_ratings ? 'referralGeneration')
    and (skill_ratings->>'negotiation')::integer between 1 and 5
    and (skill_ratings->>'closing')::integer between 1 and 5
    and (skill_ratings->>'customerHandling')::integer between 1 and 5
    and (skill_ratings->>'documentation')::integer between 1 and 5
    and (skill_ratings->>'presentation')::integer between 1 and 5
    and (skill_ratings->>'communication')::integer between 1 and 5
    and (skill_ratings->>'followUp')::integer between 1 and 5
    and (skill_ratings->>'referralGeneration')::integer between 1 and 5
  ),
  languages_spoken text[] not null check (cardinality(languages_spoken) >= 1),
  preferred_property_type text[] not null default '{}'::text[] check (
    preferred_property_type <@ array['Apartment','Villa','Plot','Commercial','Luxury','Industrial','Mixed']::text[]
  ),
  preferred_sales_region text check (preferred_sales_region is null or char_length(preferred_sales_region) <= 120),
  preferred_customer_segment text check (
    preferred_customer_segment is null
    or preferred_customer_segment in ('Residential','Commercial','Luxury','Investment','Mixed')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz,
  unique (workspace_id, employee_id)
);

create index if not exists idx_professional_profiles_workspace_employee
on professional_profiles(workspace_id, employee_id)
where deleted_at is null;

create index if not exists idx_professional_profiles_completed
on employees(workspace_id, professional_profile_completed)
where deleted_at is null;

alter table professional_profiles enable row level security;

drop policy if exists professional_profile_workspace_select on professional_profiles;
create policy professional_profile_workspace_select on professional_profiles
for select using (workspace_id in (select current_workspace_ids()));
