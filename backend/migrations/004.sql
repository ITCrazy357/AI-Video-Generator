CREATE TABLE storyboard_versions(
 project TEXT NOT NULL, seq INTEGER NOT NULL CHECK(seq>0), board TEXT NOT NULL,
 version INTEGER NOT NULL CHECK(version>0), script INTEGER NOT NULL,
 created TEXT NOT NULL, status TEXT NOT NULL, title TEXT NOT NULL,
 doc BLOB NOT NULL, PRIMARY KEY(project,seq), UNIQUE(project,board,version),
 FOREIGN KEY(project,script) REFERENCES scripts(project,rev)
) STRICT;
CREATE INDEX board_source ON storyboard_versions(project,script,board);
ALTER TABLE project_snapshots ADD COLUMN board_seq INTEGER NOT NULL DEFAULT 0;
