CREATE TABLE places (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  region TEXT NOT NULL DEFAULT '',
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'Asia/Shanghai',
  note TEXT NOT NULL DEFAULT '',
  visited_at TEXT,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
DROP TABLE entry_details;
--> statement-breakpoint
DROP TABLE entries;
