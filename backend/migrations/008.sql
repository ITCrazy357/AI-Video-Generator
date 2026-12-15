CREATE TABLE pipeline_runs(
 id TEXT PRIMARY KEY, project TEXT NOT NULL REFERENCES projects(id), token TEXT NOT NULL UNIQUE,
 fingerprint TEXT NOT NULL, mode TEXT NOT NULL, state TEXT NOT NULL, revision INTEGER NOT NULL,
 doc TEXT NOT NULL CHECK(json_valid(doc)), created TEXT NOT NULL, updated TEXT NOT NULL,
 UNIQUE(project,id)
) STRICT;
CREATE INDEX pipeline_runs_project ON pipeline_runs(project,updated DESC);
CREATE TABLE pipeline_stages(
 id TEXT PRIMARY KEY, run_id TEXT NOT NULL REFERENCES pipeline_runs(id), stage TEXT NOT NULL, position INTEGER NOT NULL,
 state TEXT NOT NULL, attempt INTEGER NOT NULL DEFAULT 0, progress REAL NOT NULL DEFAULT 0,
 lease TEXT, expires TEXT, next_at TEXT, started TEXT, finished TEXT,
 doc TEXT NOT NULL CHECK(json_valid(doc)), UNIQUE(run_id,stage)
) STRICT;
CREATE INDEX pipeline_claim ON pipeline_stages(state,next_at,position);
CREATE TABLE pipeline_events(
 id TEXT PRIMARY KEY, run_id TEXT NOT NULL REFERENCES pipeline_runs(id), stage TEXT,
 state TEXT NOT NULL, message TEXT NOT NULL, created TEXT NOT NULL
) STRICT;
CREATE INDEX pipeline_events_run ON pipeline_events(run_id,created DESC);
CREATE TABLE pipeline_templates(
 id TEXT PRIMARY KEY, name TEXT NOT NULL, doc TEXT NOT NULL CHECK(json_valid(doc)), updated TEXT NOT NULL
) STRICT;
