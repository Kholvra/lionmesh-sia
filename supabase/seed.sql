-- Bootstrap the FND-001 seed metadata table.
-- The dataset generator replays this file and the reference seeds in order.
-- The script writes the dataset version after all files succeed.

create table if not exists public._seed_meta (
  version text primary key
);

-- No policies means client roles cannot read this table.
alter table public._seed_meta enable row level security;
