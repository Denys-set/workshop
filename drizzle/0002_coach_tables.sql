CREATE TABLE `coach_accepted_variants` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`exercise_id` integer NOT NULL,
	`variant` text NOT NULL,
	FOREIGN KEY (`exercise_id`) REFERENCES `coach_exercises`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `coach_accepted_variants_exercise_id_idx` ON `coach_accepted_variants` (`exercise_id`);--> statement-breakpoint
CREATE TABLE `coach_exercises` (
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
CREATE UNIQUE INDEX `coach_exercises_tense_order_idx` ON `coach_exercises` (`tense`,`order`);--> statement-breakpoint
CREATE INDEX `coach_exercises_verb_id_idx` ON `coach_exercises` (`verb_id`);--> statement-breakpoint
CREATE TABLE `coach_wrong_variants` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`exercise_id` integer NOT NULL,
	`variant` text NOT NULL,
	`category` text NOT NULL,
	FOREIGN KEY (`exercise_id`) REFERENCES `coach_exercises`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `coach_wrong_variants_exercise_id_idx` ON `coach_wrong_variants` (`exercise_id`);