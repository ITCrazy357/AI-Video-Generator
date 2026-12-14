CREATE TABLE timeline_sequences(
 id TEXT PRIMARY KEY, project TEXT NOT NULL REFERENCES projects(id), board TEXT, board_version INTEGER,
 created TEXT NOT NULL, updated TEXT NOT NULL, revision INTEGER NOT NULL CHECK(revision>0),
 UNIQUE(project,id), FOREIGN KEY(project,board,board_version) REFERENCES storyboard_versions(project,board,version)
) STRICT;
CREATE INDEX timelines_project ON timeline_sequences(project,updated DESC);
CREATE TABLE timeline_versions(
 project TEXT NOT NULL, sequence TEXT NOT NULL, revision INTEGER NOT NULL CHECK(revision>0),
 created TEXT NOT NULL, title TEXT NOT NULL, doc BLOB NOT NULL, PRIMARY KEY(project,sequence,revision),
 FOREIGN KEY(project,sequence) REFERENCES timeline_sequences(project,id)
) STRICT;
CREATE TABLE timeline_media(
 id TEXT PRIMARY KEY, project TEXT NOT NULL REFERENCES projects(id),
 kind TEXT NOT NULL CHECK(kind IN ('audio','image')), name TEXT NOT NULL, file TEXT NOT NULL,
 doc TEXT NOT NULL CHECK(json_valid(doc)), created TEXT NOT NULL, UNIQUE(project,file)
) STRICT;
CREATE TABLE timeline_renders(
 id TEXT PRIMARY KEY, project TEXT NOT NULL, sequence TEXT NOT NULL, revision INTEGER NOT NULL,
 token TEXT NOT NULL, request_hash TEXT NOT NULL, request TEXT NOT NULL CHECK(json_valid(request)),
 state TEXT NOT NULL CHECK(state IN ('PENDING','RUNNING','CANCEL_REQUESTED','CANCELLED','COMPLETED','FAILED')),
 lease TEXT, expires TEXT, progress REAL NOT NULL DEFAULT 0, attempts INTEGER NOT NULL DEFAULT 0,
 created TEXT NOT NULL, updated TEXT NOT NULL, file TEXT, result TEXT CHECK(json_valid(result)), error TEXT,
 FOREIGN KEY(project,sequence,revision) REFERENCES timeline_versions(project,sequence,revision), UNIQUE(project,token)
) STRICT;
CREATE INDEX timeline_render_queue ON timeline_renders(state,created);
CREATE INDEX timeline_render_history ON timeline_renders(project,sequence,created DESC);
ALTER TABLE project_snapshots ADD COLUMN timeline_state TEXT CHECK(json_valid(timeline_state));
