CREATE TABLE `templates` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`server_updated_at` text,
	`deleted_at` text,
	`_dirty` integer DEFAULT 0 NOT NULL,
	`area_id` text NOT NULL,
	`title` text NOT NULL,
	`duration_min` integer NOT NULL,
	`default_start` text,
	`reminders` text DEFAULT '[]' NOT NULL,
	`travel_mode` text,
	`prep_minutes` integer,
	`film_defaults` text,
	`checklist_items` text DEFAULT '[]' NOT NULL,
	`habit_id` text
);
--> statement-breakpoint
CREATE INDEX `templates_dirty_idx` ON `templates` (`_dirty`);--> statement-breakpoint
ALTER TABLE `events` ADD `template_id` text;--> statement-breakpoint
ALTER TABLE `external_event_meta` ADD `template_id` text;--> statement-breakpoint
ALTER TABLE `lists` ADD `target_type` text;--> statement-breakpoint
ALTER TABLE `lists` ADD `target_ref` text;--> statement-breakpoint
CREATE INDEX `lists_target_idx` ON `lists` (`target_ref`);