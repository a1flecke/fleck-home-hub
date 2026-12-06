CREATE TABLE household_pin (
  id TEXT PRIMARY KEY NOT NULL,
  household_id TEXT NOT NULL REFERENCES household(id),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general' CHECK (category IN ('general', 'emergency', 'wifi', 'school', 'medical', 'home')),
  visibility TEXT NOT NULL DEFAULT 'family' CHECK (visibility IN ('family', 'parents')),
  pinned INTEGER NOT NULL DEFAULT 0 CHECK (pinned IN (0, 1)),
  created_by TEXT NOT NULL REFERENCES user(id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX household_pin_household_idx ON household_pin(household_id, pinned DESC, updated_at DESC);
