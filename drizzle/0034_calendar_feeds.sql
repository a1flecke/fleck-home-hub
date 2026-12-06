CREATE TABLE calendar_feed_token (
  id TEXT PRIMARY KEY NOT NULL,
  household_id TEXT NOT NULL REFERENCES household(id),
  label TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  created_by TEXT NOT NULL REFERENCES user(id),
  created_at TEXT NOT NULL,
  revoked_at TEXT,
  last_accessed_at TEXT
);
--> statement-breakpoint
CREATE INDEX calendar_feed_token_household_idx ON calendar_feed_token(household_id, revoked_at);
--> statement-breakpoint
CREATE TABLE calendar_external_feed (
  id TEXT PRIMARY KEY NOT NULL,
  household_id TEXT NOT NULL REFERENCES household(id),
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  created_by TEXT NOT NULL REFERENCES user(id),
  created_at TEXT NOT NULL,
  last_synced_at TEXT,
  last_error TEXT
);
--> statement-breakpoint
CREATE INDEX calendar_external_feed_household_idx ON calendar_external_feed(household_id);
