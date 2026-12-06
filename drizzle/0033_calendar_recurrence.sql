ALTER TABLE calendar_event ADD COLUMN recurrence TEXT NOT NULL DEFAULT 'none' CHECK (recurrence IN ('none', 'weekly', 'biweekly', 'monthly', 'yearly'));
--> statement-breakpoint
ALTER TABLE calendar_event ADD COLUMN span_end_date TEXT;
--> statement-breakpoint
UPDATE calendar_event SET recurrence = 'weekly' WHERE weekdays IS NOT NULL;
