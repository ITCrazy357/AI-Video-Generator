CREATE TABLE quality_runs(
 id TEXT PRIMARY KEY, project TEXT NOT NULL REFERENCES projects(id),
 board TEXT, version INTEGER, batch TEXT, scope TEXT NOT NULL,
 token TEXT NOT NULL, request_hash TEXT NOT NULL, preset TEXT NOT NULL CHECK(json_valid(preset)),
 state TEXT NOT NULL CHECK(state IN ('RUNNING','PAUSED','CANCELLED','ARCHIVED')),
 priority INTEGER NOT NULL CHECK(priority BETWEEN 0 AND 2),
 created TEXT NOT NULL, UNIQUE(project,token), UNIQUE(project,id),
 FOREIGN KEY(project,board,version) REFERENCES storyboard_versions(project,board,version)
) STRICT;
CREATE INDEX quality_history ON quality_runs(project,created DESC);
CREATE TABLE quality_items(
 id TEXT PRIMARY KEY, project TEXT NOT NULL, run TEXT NOT NULL, position INTEGER NOT NULL,
 target TEXT NOT NULL CHECK(json_valid(target)), fingerprint TEXT,
 state TEXT NOT NULL CHECK(state IN ('PENDING','RUNNING','COMPLETED','FAILED','CANCEL_REQUESTED','CANCELLED')),
 lease TEXT, expires TEXT, updated TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0,
 progress REAL, report TEXT CHECK(json_valid(report)), error TEXT, duration_ms INTEGER,
 approval TEXT NOT NULL DEFAULT 'NOT_CHECKED' CHECK(approval IN ('NOT_CHECKED','NEEDS_REVIEW','CHANGES_REQUESTED','APPROVED','APPROVED_WITH_EXCEPTIONS','REJECTED')),
 review TEXT NOT NULL DEFAULT '' CHECK(length(review)<=3000),
 FOREIGN KEY(project,run) REFERENCES quality_runs(project,id), UNIQUE(run,position)
) STRICT;
CREATE INDEX quality_claim ON quality_items(state,expires,run);
CREATE INDEX quality_cache ON quality_items(project,fingerprint) WHERE state='COMPLETED';
CREATE INDEX quality_take ON quality_items(project,json_extract(target,'$.take'),updated DESC);
CREATE TABLE quality_issues(
 id TEXT PRIMARY KEY, item TEXT NOT NULL REFERENCES quality_items(id), issue TEXT NOT NULL CHECK(json_valid(issue)),
 status TEXT NOT NULL DEFAULT 'OPEN' CHECK(status IN ('OPEN','IN_REVIEW','CONFIRMED','ACCEPTED','IGNORED','FIXED','REOPENED','OUTDATED')),
 notes TEXT NOT NULL DEFAULT '', intent TEXT, updated TEXT NOT NULL, evidence TEXT
) STRICT;
CREATE INDEX quality_findings ON quality_issues(item);
CREATE TABLE quality_presets(
 project TEXT NOT NULL REFERENCES projects(id), name TEXT NOT NULL, settings TEXT NOT NULL CHECK(json_valid(settings)),
 active INTEGER NOT NULL CHECK(active IN (0,1)), PRIMARY KEY(project,name)
) STRICT;
CREATE UNIQUE INDEX quality_active_preset ON quality_presets(project) WHERE active=1;

ALTER TABLE project_snapshots ADD COLUMN quality_state TEXT CHECK(json_valid(quality_state));
