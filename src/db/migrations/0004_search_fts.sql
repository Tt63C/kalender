-- Full-text search over notes, people, list items and inbox (PROMPT.md §13.7 Phase 2, iOS). Same pattern as
-- 0002_events_fts.sql: external-content FTS5 tables kept in step by triggers (all writes are upserts or
-- DELETEs), diacritics removed ("cafe" finds "Café"), prefix index for search-as-you-type.
-- Areas and attachment file names are few and short: plain LIKE, no index.
CREATE VIRTUAL TABLE `notes_fts` USING fts5(
  title, body_md,
  content='notes', content_rowid='rowid',
  tokenize='unicode61 remove_diacritics 2',
  prefix='2 3'
);
--> statement-breakpoint
CREATE TRIGGER `notes_fts_ai` AFTER INSERT ON `notes` BEGIN
  INSERT INTO `notes_fts`(rowid, title, body_md) VALUES (new.rowid, new.title, new.body_md);
END;
--> statement-breakpoint
CREATE TRIGGER `notes_fts_ad` AFTER DELETE ON `notes` BEGIN
  INSERT INTO `notes_fts`(`notes_fts`, rowid, title, body_md) VALUES ('delete', old.rowid, old.title, old.body_md);
END;
--> statement-breakpoint
CREATE TRIGGER `notes_fts_au` AFTER UPDATE OF title, body_md ON `notes` BEGIN
  INSERT INTO `notes_fts`(`notes_fts`, rowid, title, body_md) VALUES ('delete', old.rowid, old.title, old.body_md);
  INSERT INTO `notes_fts`(rowid, title, body_md) VALUES (new.rowid, new.title, new.body_md);
END;
--> statement-breakpoint
INSERT INTO `notes_fts`(`notes_fts`) VALUES ('rebuild');
--> statement-breakpoint
CREATE VIRTUAL TABLE `people_fts` USING fts5(
  name, role, notes,
  content='people', content_rowid='rowid',
  tokenize='unicode61 remove_diacritics 2',
  prefix='2 3'
);
--> statement-breakpoint
CREATE TRIGGER `people_fts_ai` AFTER INSERT ON `people` BEGIN
  INSERT INTO `people_fts`(rowid, name, role, notes) VALUES (new.rowid, new.name, new.role, new.notes);
END;
--> statement-breakpoint
CREATE TRIGGER `people_fts_ad` AFTER DELETE ON `people` BEGIN
  INSERT INTO `people_fts`(`people_fts`, rowid, name, role, notes) VALUES ('delete', old.rowid, old.name, old.role, old.notes);
END;
--> statement-breakpoint
CREATE TRIGGER `people_fts_au` AFTER UPDATE OF name, role, notes ON `people` BEGIN
  INSERT INTO `people_fts`(`people_fts`, rowid, name, role, notes) VALUES ('delete', old.rowid, old.name, old.role, old.notes);
  INSERT INTO `people_fts`(rowid, name, role, notes) VALUES (new.rowid, new.name, new.role, new.notes);
END;
--> statement-breakpoint
INSERT INTO `people_fts`(`people_fts`) VALUES ('rebuild');
--> statement-breakpoint
CREATE VIRTUAL TABLE `list_items_fts` USING fts5(
  text,
  content='list_items', content_rowid='rowid',
  tokenize='unicode61 remove_diacritics 2',
  prefix='2 3'
);
--> statement-breakpoint
CREATE TRIGGER `list_items_fts_ai` AFTER INSERT ON `list_items` BEGIN
  INSERT INTO `list_items_fts`(rowid, text) VALUES (new.rowid, new.text);
END;
--> statement-breakpoint
CREATE TRIGGER `list_items_fts_ad` AFTER DELETE ON `list_items` BEGIN
  INSERT INTO `list_items_fts`(`list_items_fts`, rowid, text) VALUES ('delete', old.rowid, old.text);
END;
--> statement-breakpoint
CREATE TRIGGER `list_items_fts_au` AFTER UPDATE OF text ON `list_items` BEGIN
  INSERT INTO `list_items_fts`(`list_items_fts`, rowid, text) VALUES ('delete', old.rowid, old.text);
  INSERT INTO `list_items_fts`(rowid, text) VALUES (new.rowid, new.text);
END;
--> statement-breakpoint
INSERT INTO `list_items_fts`(`list_items_fts`) VALUES ('rebuild');
--> statement-breakpoint
CREATE VIRTUAL TABLE `inbox_items_fts` USING fts5(
  text,
  content='inbox_items', content_rowid='rowid',
  tokenize='unicode61 remove_diacritics 2',
  prefix='2 3'
);
--> statement-breakpoint
CREATE TRIGGER `inbox_items_fts_ai` AFTER INSERT ON `inbox_items` BEGIN
  INSERT INTO `inbox_items_fts`(rowid, text) VALUES (new.rowid, new.text);
END;
--> statement-breakpoint
CREATE TRIGGER `inbox_items_fts_ad` AFTER DELETE ON `inbox_items` BEGIN
  INSERT INTO `inbox_items_fts`(`inbox_items_fts`, rowid, text) VALUES ('delete', old.rowid, old.text);
END;
--> statement-breakpoint
CREATE TRIGGER `inbox_items_fts_au` AFTER UPDATE OF text ON `inbox_items` BEGIN
  INSERT INTO `inbox_items_fts`(`inbox_items_fts`, rowid, text) VALUES ('delete', old.rowid, old.text);
  INSERT INTO `inbox_items_fts`(rowid, text) VALUES (new.rowid, new.text);
END;
--> statement-breakpoint
INSERT INTO `inbox_items_fts`(`inbox_items_fts`) VALUES ('rebuild');
