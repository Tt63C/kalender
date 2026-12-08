-- Full-text search over events (PROMPT.md §13.7, iOS). External-content FTS5 table: the text stays in
-- `events`, the index follows it through triggers. All writes are upserts (UPDATE) or DELETEs, never
-- INSERT OR REPLACE, so the triggers see every change. expo-sqlite builds with FTS5 (enableFTS: true).
-- remove_diacritics: "cafe" finds "Café"; prefix index for search-as-you-type.
CREATE VIRTUAL TABLE `events_fts` USING fts5(
  title, location_text, notes,
  content='events', content_rowid='rowid',
  tokenize='unicode61 remove_diacritics 2',
  prefix='2 3'
);
--> statement-breakpoint
CREATE TRIGGER `events_fts_ai` AFTER INSERT ON `events` BEGIN
  INSERT INTO `events_fts`(rowid, title, location_text, notes)
  VALUES (new.rowid, new.title, new.location_text, new.notes);
END;
--> statement-breakpoint
CREATE TRIGGER `events_fts_ad` AFTER DELETE ON `events` BEGIN
  INSERT INTO `events_fts`(`events_fts`, rowid, title, location_text, notes)
  VALUES ('delete', old.rowid, old.title, old.location_text, old.notes);
END;
--> statement-breakpoint
CREATE TRIGGER `events_fts_au` AFTER UPDATE OF title, location_text, notes ON `events` BEGIN
  INSERT INTO `events_fts`(`events_fts`, rowid, title, location_text, notes)
  VALUES ('delete', old.rowid, old.title, old.location_text, old.notes);
  INSERT INTO `events_fts`(rowid, title, location_text, notes)
  VALUES (new.rowid, new.title, new.location_text, new.notes);
END;
--> statement-breakpoint
INSERT INTO `events_fts`(`events_fts`) VALUES ('rebuild');
