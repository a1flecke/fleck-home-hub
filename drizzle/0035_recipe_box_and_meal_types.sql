ALTER TABLE meal ADD COLUMN meal_type TEXT NOT NULL DEFAULT 'dinner' CHECK (meal_type IN ('breakfast', 'lunch', 'dinner', 'snack', 'prep'));
--> statement-breakpoint
CREATE TABLE recipe_box_item (
  id TEXT PRIMARY KEY NOT NULL,
  household_id TEXT NOT NULL REFERENCES household(id),
  title TEXT NOT NULL,
  meal_type TEXT NOT NULL DEFAULT 'dinner' CHECK (meal_type IN ('breakfast', 'lunch', 'dinner', 'snack', 'prep')),
  servings INTEGER,
  ingredients TEXT NOT NULL DEFAULT '',
  notes TEXT,
  source TEXT,
  recipe_url TEXT,
  tags TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL REFERENCES user(id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX recipe_box_household_title_idx ON recipe_box_item(household_id, title COLLATE NOCASE);
