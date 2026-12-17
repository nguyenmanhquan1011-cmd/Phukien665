-- Private tables for the application server. Browser and MCP clients do not
-- receive direct table grants. Write operations will use server-side workflows.
create schema if not exists pk665;
revoke all on schema pk665 from public, anon, authenticated;

create table if not exists pk665.admin_users (
    user_id uuid primary key references auth.users (id) on delete cascade,
    role text not null check (role in ('owner', 'editor', 'sales', 'shipping', 'support')),
    created_at timestamptz not null default now()
);

create table if not exists pk665.content_items (
    id text primary key check (length(id) between 1 and 160),
    kind text not null check (kind in ('product', 'article', 'page', 'banner', 'menu', 'seo', 'social', 'response')),
    created_at timestamptz not null default now()
);

create table if not exists pk665.content_revisions (
    item_id text not null references pk665.content_items (id) on delete restrict,
    version integer not null check (version > 0),
    payload jsonb not null check (jsonb_typeof(payload) = 'object'),
    author_id uuid references auth.users (id) on delete set null,
    source text not null check (source in ('web', 'mcp', 'import')),
    target text not null check (length(target) between 1 and 500),
    scheduled_at timestamptz,
    created_at timestamptz not null default now(),
    primary key (item_id, version)
);

create table if not exists pk665.content_approvals (
    item_id text not null,
    version integer not null,
    approved_by uuid not null references auth.users (id) on delete restrict,
    approved_at timestamptz not null default now(),
    primary key (item_id, version),
    foreign key (item_id, version) references pk665.content_revisions (item_id, version) on delete restrict
);

create table if not exists pk665.published_content (
    item_id text primary key,
    version integer not null,
    published_at timestamptz not null default now(),
    foreign key (item_id, version) references pk665.content_approvals (item_id, version) on delete restrict
);

alter table pk665.admin_users enable row level security;
alter table pk665.content_items enable row level security;
alter table pk665.content_revisions enable row level security;
alter table pk665.content_approvals enable row level security;
alter table pk665.published_content enable row level security;

revoke all on all tables in schema pk665 from public, anon, authenticated;
