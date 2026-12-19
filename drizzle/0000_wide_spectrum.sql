CREATE TABLE `achievements` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL,
	`key` text NOT NULL,
	`unlocked_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ach_user_key_idx` ON `achievements` (`user_id`,`key`);--> statement-breakpoint
CREATE TABLE `conjugations` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`verb_id` integer NOT NULL,
	`mood` text NOT NULL,
	`tense` text NOT NULL,
	`person` text NOT NULL,
	`form` text NOT NULL,
	FOREIGN KEY (`verb_id`) REFERENCES `verbs`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `game_levels` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`order` integer NOT NULL,
	`title` text NOT NULL,
	`mood` text NOT NULL,
	`tense` text NOT NULL,
	`verb_group` text NOT NULL,
	`mode` text NOT NULL,
	`required_xp` integer DEFAULT 0 NOT NULL,
	`description` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `game_levels_order_unique` ON `game_levels` (`order`);--> statement-breakpoint
CREATE TABLE `level_results` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL,
	`level_id` integer NOT NULL,
	`score` integer NOT NULL,
	`accuracy` real NOT NULL,
	`max_combo` integer NOT NULL,
	`stars` integer NOT NULL,
	`finished_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`level_id`) REFERENCES `game_levels`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `user_progress` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL,
	`verb_id` integer NOT NULL,
	`tense` text NOT NULL,
	`person` text NOT NULL,
	`mastery` integer DEFAULT 0 NOT NULL,
	`ease` real DEFAULT 2.5 NOT NULL,
	`interval_days` real DEFAULT 0 NOT NULL,
	`next_review_at` text,
	`correct_count` integer DEFAULT 0 NOT NULL,
	`wrong_count` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`verb_id`) REFERENCES `verbs`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `progress_item_idx` ON `user_progress` (`user_id`,`verb_id`,`tense`,`person`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`username` text NOT NULL,
	`password_hash` text NOT NULL,
	`xp` integer DEFAULT 0 NOT NULL,
	`level` integer DEFAULT 1 NOT NULL,
	`hearts` integer DEFAULT 5 NOT NULL,
	`streak_count` integer DEFAULT 0 NOT NULL,
	`last_played_at` text,
	`settings` text DEFAULT '{}' NOT NULL,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_username_unique` ON `users` (`username`);--> statement-breakpoint
CREATE TABLE `verbs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`infinitive` text NOT NULL,
	`english` text NOT NULL,
	`group` text NOT NULL,
	`is_irregular` integer DEFAULT false NOT NULL,
	`is_reflexive` integer DEFAULT false NOT NULL,
	`isc` integer DEFAULT false NOT NULL,
	`aux` text DEFAULT 'avere' NOT NULL,
	`frequency_rank` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `verbs_infinitive_unique` ON `verbs` (`infinitive`);