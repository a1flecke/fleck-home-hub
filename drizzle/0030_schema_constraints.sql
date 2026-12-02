CREATE UNIQUE INDEX IF NOT EXISTS `expense_pause_one_open` ON `expense_pause`(`expense_id`) WHERE `end_date` IS NULL;
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS `expense_pause_dates_insert` BEFORE INSERT ON `expense_pause`
WHEN NEW.`end_date` IS NOT NULL AND NEW.`end_date` < NEW.`start_date`
BEGIN SELECT RAISE(ABORT, 'Pause end date cannot precede start date'); END;
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS `expense_pause_dates_update` BEFORE UPDATE OF `start_date`, `end_date` ON `expense_pause`
WHEN NEW.`end_date` IS NOT NULL AND NEW.`end_date` < NEW.`start_date`
BEGIN SELECT RAISE(ABORT, 'Pause end date cannot precede start date'); END;
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS `membership_keep_active_parent_update` BEFORE UPDATE OF `role`, `household_id` ON `membership`
WHEN OLD.`disabled_at` IS NULL AND OLD.`role` = 'parent'
  AND (NEW.`role` <> 'parent' OR NEW.`household_id` <> OLD.`household_id`)
  AND NOT EXISTS (SELECT 1 FROM `membership` WHERE `household_id` = OLD.`household_id` AND `role` = 'parent' AND `disabled_at` IS NULL AND `user_id` <> OLD.`user_id`)
BEGIN SELECT RAISE(ABORT, 'A household must keep an active parent'); END;
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS `membership_keep_active_parent_delete` BEFORE DELETE ON `membership`
WHEN OLD.`disabled_at` IS NULL AND OLD.`role` = 'parent'
  AND EXISTS (SELECT 1 FROM `household` WHERE `id` = OLD.`household_id`)
  AND NOT EXISTS (SELECT 1 FROM `membership` WHERE `household_id` = OLD.`household_id` AND `role` = 'parent' AND `disabled_at` IS NULL AND `user_id` <> OLD.`user_id`)
BEGIN SELECT RAISE(ABORT, 'A household must keep an active parent'); END;
