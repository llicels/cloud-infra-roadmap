CREATE TABLE roadmap_oauth_states (
  id TEXT PRIMARY KEY NOT NULL,
  verifier TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX roadmap_oauth_expiry ON roadmap_oauth_states (expires_at);

CREATE TABLE roadmap_sessions (
  id TEXT PRIMARY KEY NOT NULL,
  github_id TEXT NOT NULL,
  login TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX roadmap_sessions_expiry ON roadmap_sessions (expires_at);

CREATE TABLE roadmap_progress (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  payload TEXT NOT NULL
);
