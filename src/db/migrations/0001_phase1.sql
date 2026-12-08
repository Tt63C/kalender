CREATE TABLE `inbox_items` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`server_updated_at` text,
	`deleted_at` text,
	`_dirty` integer DEFAULT 0 NOT NULL,
	`text` text NOT NULL,
	`source` text DEFAULT 'app' NOT NULL,
	`area_id` text,
	`processed_at` text
);
--> statement-breakpoint
CREATE INDEX `inbox_items_dirty_idx` ON `inbox_items` (`_dirty`);--> statement-breakpoint
CREATE TABLE `sync_state` (
	`table_name` text PRIMARY KEY NOT NULL,
	`cursor_server_updated_at` text,
	`cursor_id` text,
	`last_pulled_at` text
);
--> statement-breakpoint
CREATE TABLE `trash_external` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`server_updated_at` text,
	`deleted_at` text,
	`_dirty` integer DEFAULT 0 NOT NULL,
	`snapshot` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `trash_external_dirty_idx` ON `trash_external` (`_dirty`);--> statement-breakpoint
ALTER TABLE `events` ADD `travel_mode` text;--> statement-breakpoint
ALTER TABLE `external_event_meta` ADD `travel_mode` text;