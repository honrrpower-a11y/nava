-- Per-owner multi-site management workspaces and isolated read-only audit history.
CREATE TABLE IF NOT EXISTS navi_managed_sites (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  site_url TEXT NOT NULL,
  host TEXT NOT NULL,
  verification_token_hash TEXT NOT NULL,
  verified_at TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(owner_id, site_url)
);

CREATE TABLE IF NOT EXISTS navi_managed_site_audits (
  id TEXT PRIMARY KEY,
  site_id TEXT NOT NULL REFERENCES navi_managed_sites(id) ON DELETE CASCADE,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  checked_at TEXT NOT NULL,
  pages_count INTEGER NOT NULL DEFAULT 0,
  findings_count INTEGER NOT NULL DEFAULT 0,
  audit_json TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_navi_managed_sites_owner
  ON navi_managed_sites(owner_id, updated_at);

CREATE INDEX IF NOT EXISTS idx_navi_managed_site_audits_site
  ON navi_managed_site_audits(owner_id, site_id, checked_at);
