CREATE TABLE notification_preference (
  user_id TEXT NOT NULL REFERENCES user(id),
  household_id TEXT NOT NULL REFERENCES household(id),
  chore_reviews INTEGER NOT NULL DEFAULT 1 CHECK (chore_reviews IN (0, 1)),
  bills_due INTEGER NOT NULL DEFAULT 1 CHECK (bills_due IN (0, 1)),
  bills_lead_days INTEGER NOT NULL DEFAULT 7 CHECK (bills_lead_days >= 0 AND bills_lead_days <= 30),
  payday INTEGER NOT NULL DEFAULT 1 CHECK (payday IN (0, 1)),
  events_today INTEGER NOT NULL DEFAULT 1 CHECK (events_today IN (0, 1)),
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, household_id)
);
--> statement-breakpoint
CREATE TABLE notification_dismissal (
  user_id TEXT NOT NULL REFERENCES user(id),
  household_id TEXT NOT NULL REFERENCES household(id),
  reminder_key TEXT NOT NULL,
  dismissed_at TEXT NOT NULL,
  PRIMARY KEY (user_id, household_id, reminder_key)
);
