CREATE TABLE game_versions (
    digest text PRIMARY KEY,
    details jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE catalog_entries (
    digest text NOT NULL REFERENCES game_versions(digest),
    kind text NOT NULL,
    id text NOT NULL,
    details jsonb NOT NULL,
    PRIMARY KEY (digest, kind, id)
);
CREATE INDEX catalog_entries_lookup ON catalog_entries USING gin (details jsonb_path_ops);

CREATE TABLE market_snapshots (
    id text PRIMARY KEY,
    digest text NOT NULL REFERENCES game_versions(digest),
    created_at timestamptz NOT NULL DEFAULT now(),
    details jsonb NOT NULL
);
CREATE INDEX market_by_time ON market_snapshots (digest, created_at);

CREATE TABLE planning_results (
    id uuid PRIMARY KEY,
    digest text NOT NULL REFERENCES game_versions(digest),
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL,
    request jsonb NOT NULL,
    result jsonb NOT NULL
);
CREATE INDEX plan_expiry ON planning_results (expires_at);

CREATE TABLE recipes (
    id text PRIMARY KEY,
    plan_id uuid NOT NULL REFERENCES planning_results(id) ON DELETE CASCADE
);
CREATE INDEX recipe_by_plan ON recipes(plan_id);
