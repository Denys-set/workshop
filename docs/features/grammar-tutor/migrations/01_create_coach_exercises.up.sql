CREATE TABLE IF NOT EXISTS `coach_exercises` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`tense` text NOT NULL,
	`verb_id` integer NOT NULL,
	`person` text NOT NULL,
	`type` text NOT NULL,
	`prompt` text NOT NULL,
	`order` integer NOT NULL,
	FOREIGN KEY (`verb_id`) REFERENCES `verbs`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `coach_exercises_tense_order_idx` ON `coach_exercises` (`tense`,`order`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `coach_exercises_verb_id_idx` ON `coach_exercises` (`verb_id`);
