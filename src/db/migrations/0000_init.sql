CREATE TABLE `areas` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`server_updated_at` text,
	`deleted_at` text,
	`_dirty` integer DEFAULT 0 NOT NULL,
	`name` text NOT NULL,
	`color` text NOT NULL,
	`icon` text NOT NULL,
	`scope` text NOT NULL,
	`film_enabled` integer DEFAULT false NOT NULL,
	`default_occasion` text DEFAULT 'casual' NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`archived` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE INDEX `areas_dirty_idx` ON `areas` (`_dirty`);--> statement-breakpoint
CREATE TABLE `attachments` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`server_updated_at` text,
	`deleted_at` text,
	`_dirty` integer DEFAULT 0 NOT NULL,
	`owner_type` text NOT NULL,
	`owner_ref` text NOT NULL,
	`storage_path` text NOT NULL,
	`file_name` text NOT NULL,
	`mime_type` text NOT NULL,
	`size_bytes` integer NOT NULL,
	`pinned_offline` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE INDEX `attachments_owner_idx` ON `attachments` (`owner_ref`);--> statement-breakpoint
CREATE INDEX `attachments_dirty_idx` ON `attachments` (`_dirty`);--> statement-breakpoint
CREATE TABLE `briefings` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`server_updated_at` text,
	`deleted_at` text,
	`_dirty` integer DEFAULT 0 NOT NULL,
	`day` text NOT NULL,
	`kind` text NOT NULL,
	`body_md` text NOT NULL,
	`ai_body_md` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `briefings_day_kind_idx` ON `briefings` (`user_id`,`day`,`kind`);--> statement-breakpoint
CREATE INDEX `briefings_dirty_idx` ON `briefings` (`_dirty`);--> statement-breakpoint
CREATE TABLE `calendar_mappings` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`server_updated_at` text,
	`deleted_at` text,
	`_dirty` integer DEFAULT 0 NOT NULL,
	`ical_calendar_id` text NOT NULL,
	`calendar_title` text NOT NULL,
	`area_id` text,
	`include` integer DEFAULT true NOT NULL,
	`is_write_target` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `calendar_mappings_calendar_idx` ON `calendar_mappings` (`user_id`,`ical_calendar_id`);--> statement-breakpoint
CREATE INDEX `calendar_mappings_dirty_idx` ON `calendar_mappings` (`_dirty`);--> statement-breakpoint
CREATE TABLE `checkins` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`server_updated_at` text,
	`deleted_at` text,
	`_dirty` integer DEFAULT 0 NOT NULL,
	`day` text NOT NULL,
	`rating` integer,
	`text` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `checkins_day_idx` ON `checkins` (`user_id`,`day`);--> statement-breakpoint
CREATE INDEX `checkins_dirty_idx` ON `checkins` (`_dirty`);--> statement-breakpoint
CREATE TABLE `event_people` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`server_updated_at` text,
	`deleted_at` text,
	`_dirty` integer DEFAULT 0 NOT NULL,
	`target_type` text NOT NULL,
	`target_ref` text NOT NULL,
	`person_id` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `event_people_target_idx` ON `event_people` (`target_ref`);--> statement-breakpoint
CREATE INDEX `event_people_person_idx` ON `event_people` (`person_id`);--> statement-breakpoint
CREATE INDEX `event_people_dirty_idx` ON `event_people` (`_dirty`);--> statement-breakpoint
CREATE TABLE `events` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`server_updated_at` text,
	`deleted_at` text,
	`_dirty` integer DEFAULT 0 NOT NULL,
	`area_id` text NOT NULL,
	`title` text NOT NULL,
	`start_at` text NOT NULL,
	`end_at` text NOT NULL,
	`all_day` integer DEFAULT false NOT NULL,
	`rrule` text,
	`exdates` text DEFAULT '[]' NOT NULL,
	`location_text` text,
	`notes` text,
	`travel_minutes` integer,
	`prep_minutes` integer,
	`smart_wake` integer DEFAULT true NOT NULL,
	`film_status` text,
	`call_at` text,
	`wrap_at` text,
	`shoot_day_no` integer,
	`shoot_day_total` integer,
	`pending_ical_export` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE INDEX `events_start_idx` ON `events` (`start_at`);--> statement-breakpoint
CREATE INDEX `events_dirty_idx` ON `events` (`_dirty`);--> statement-breakpoint
CREATE TABLE `external_event_meta` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`server_updated_at` text,
	`deleted_at` text,
	`_dirty` integer DEFAULT 0 NOT NULL,
	`external_key` text NOT NULL,
	`area_id` text,
	`travel_minutes` integer,
	`prep_minutes` integer,
	`smart_wake` integer DEFAULT true NOT NULL,
	`film_status` text,
	`call_at` text,
	`wrap_at` text,
	`shoot_day_no` integer,
	`shoot_day_total` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `external_event_meta_key_idx` ON `external_event_meta` (`user_id`,`external_key`);--> statement-breakpoint
CREATE INDEX `external_event_meta_dirty_idx` ON `external_event_meta` (`_dirty`);--> statement-breakpoint
CREATE TABLE `external_event_mirror` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`server_updated_at` text,
	`deleted_at` text,
	`_dirty` integer DEFAULT 0 NOT NULL,
	`external_key` text NOT NULL,
	`calendar_title` text NOT NULL,
	`title` text NOT NULL,
	`start_at` text NOT NULL,
	`end_at` text NOT NULL,
	`all_day` integer DEFAULT false NOT NULL,
	`location_text` text,
	`last_seen_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `external_event_mirror_key_idx` ON `external_event_mirror` (`user_id`,`external_key`);--> statement-breakpoint
CREATE INDEX `external_event_mirror_dirty_idx` ON `external_event_mirror` (`_dirty`);--> statement-breakpoint
CREATE TABLE `habit_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`server_updated_at` text,
	`deleted_at` text,
	`_dirty` integer DEFAULT 0 NOT NULL,
	`habit_id` text NOT NULL,
	`day` text NOT NULL,
	`status` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `habit_logs_habit_day_idx` ON `habit_logs` (`habit_id`,`day`);--> statement-breakpoint
CREATE INDEX `habit_logs_dirty_idx` ON `habit_logs` (`_dirty`);--> statement-breakpoint
CREATE TABLE `habits` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`server_updated_at` text,
	`deleted_at` text,
	`_dirty` integer DEFAULT 0 NOT NULL,
	`area_id` text,
	`title` text NOT NULL,
	`icon` text NOT NULL,
	`color` text NOT NULL,
	`schedule_type` text NOT NULL,
	`weekdays` text DEFAULT '[]' NOT NULL,
	`target_per_week` integer,
	`streak_mode` text NOT NULL,
	`freezes_per_week` integer DEFAULT 1 NOT NULL,
	`reminder_time` text,
	`active` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE INDEX `habits_dirty_idx` ON `habits` (`_dirty`);--> statement-breakpoint
CREATE TABLE `list_items` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`server_updated_at` text,
	`deleted_at` text,
	`_dirty` integer DEFAULT 0 NOT NULL,
	`list_id` text NOT NULL,
	`text` text NOT NULL,
	`done` integer DEFAULT false NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`due_date` text
);
--> statement-breakpoint
CREATE INDEX `list_items_list_idx` ON `list_items` (`list_id`);--> statement-breakpoint
CREATE INDEX `list_items_dirty_idx` ON `list_items` (`_dirty`);--> statement-breakpoint
CREATE TABLE `lists` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`server_updated_at` text,
	`deleted_at` text,
	`_dirty` integer DEFAULT 0 NOT NULL,
	`area_id` text NOT NULL,
	`title` text NOT NULL,
	`kind` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE INDEX `lists_dirty_idx` ON `lists` (`_dirty`);--> statement-breakpoint
CREATE TABLE `notes` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`server_updated_at` text,
	`deleted_at` text,
	`_dirty` integer DEFAULT 0 NOT NULL,
	`area_id` text,
	`title` text DEFAULT '' NOT NULL,
	`body_md` text DEFAULT '' NOT NULL,
	`target_type` text,
	`target_ref` text
);
--> statement-breakpoint
CREATE INDEX `notes_dirty_idx` ON `notes` (`_dirty`);--> statement-breakpoint
CREATE TABLE `outfit_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`server_updated_at` text,
	`deleted_at` text,
	`_dirty` integer DEFAULT 0 NOT NULL,
	`day` text NOT NULL,
	`item_ids` text DEFAULT '[]' NOT NULL,
	`source` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `outfit_logs_dirty_idx` ON `outfit_logs` (`_dirty`);--> statement-breakpoint
CREATE TABLE `people` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`server_updated_at` text,
	`deleted_at` text,
	`_dirty` integer DEFAULT 0 NOT NULL,
	`name` text NOT NULL,
	`emails` text DEFAULT '[]' NOT NULL,
	`phones` text DEFAULT '[]' NOT NULL,
	`role` text,
	`device_contact_id` text,
	`notes` text
);
--> statement-breakpoint
CREATE INDEX `people_dirty_idx` ON `people` (`_dirty`);--> statement-breakpoint
CREATE TABLE `reminders` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`server_updated_at` text,
	`deleted_at` text,
	`_dirty` integer DEFAULT 0 NOT NULL,
	`target_type` text NOT NULL,
	`target_ref` text NOT NULL,
	`offset_minutes` integer NOT NULL,
	`kind` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `reminders_target_idx` ON `reminders` (`target_ref`);--> statement-breakpoint
CREATE INDEX `reminders_dirty_idx` ON `reminders` (`_dirty`);--> statement-breakpoint
CREATE TABLE `settings` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`server_updated_at` text,
	`deleted_at` text,
	`_dirty` integer DEFAULT 0 NOT NULL,
	`key` text NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `settings_key_idx` ON `settings` (`user_id`,`key`);--> statement-breakpoint
CREATE INDEX `settings_dirty_idx` ON `settings` (`_dirty`);--> statement-breakpoint
CREATE TABLE `wardrobe_items` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`server_updated_at` text,
	`deleted_at` text,
	`_dirty` integer DEFAULT 0 NOT NULL,
	`name` text NOT NULL,
	`category` text NOT NULL,
	`colors` text DEFAULT '[]' NOT NULL,
	`warmth` integer NOT NULL,
	`rain_ok` integer DEFAULT false NOT NULL,
	`occasions` text DEFAULT '[]' NOT NULL,
	`photo_path` text,
	`last_worn_at` text
);
--> statement-breakpoint
CREATE INDEX `wardrobe_items_dirty_idx` ON `wardrobe_items` (`_dirty`);