CREATE TABLE IF NOT EXISTS `coach_accepted_variants` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`exercise_id` integer NOT NULL,
	`variant` text NOT NULL,
	FOREIGN KEY (`exercise_id`) REFERENCES `coach_exercises`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `coach_accepted_variants_exercise_id_idx` ON `coach_accepted_variants` (`exercise_id`);
