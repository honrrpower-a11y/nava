-- Per-user Google Search Console OAuth connections.
-- Tokens are AES-GCM encrypted by the Worker before storage; this table never stores plaintext tokens.
CREATE TABLE IF NOT EXISTS gsc_connections (
  owner_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  token_ciphertext TEXT NOT NULL,
  token_iv TEXT NOT NULL,
  scopes TEXT NOT NULL,
  property_url TEXT,
  connected_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  last_synced_at TEXT
);

CREATE TABLE IF NOT EXISTS gsc_oauth_states (
  state_hash TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_gsc_oauth_states_expires
  ON gsc_oauth_states(expires_at);
