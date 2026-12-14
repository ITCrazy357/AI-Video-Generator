CREATE TABLE generation_batches(
 id TEXT PRIMARY KEY, project TEXT NOT NULL REFERENCES projects(id), board TEXT NOT NULL,
 version INTEGER NOT NULL, created TEXT NOT NULL,
 state TEXT NOT NULL CHECK(state IN ('RUNNING','PAUSED','STOPPED','ARCHIVED')),
 token TEXT NOT NULL, fingerprint TEXT NOT NULL, snapshot BLOB NOT NULL,
 UNIQUE(project,token), FOREIGN KEY(project,board,version) REFERENCES storyboard_versions(project,board,version)
) STRICT;
CREATE INDEX batches_project ON generation_batches(project,created DESC);

ALTER TABLE usage_logs RENAME TO usage_pre5;
ALTER TABLE generation_attempts RENAME TO attempts_pre5;
ALTER TABLE generation_jobs RENAME TO jobs_pre5;
CREATE TABLE generation_jobs(
 id TEXT PRIMARY KEY, project TEXT NOT NULL, scene TEXT, version TEXT,
 provider TEXT NOT NULL, model TEXT NOT NULL, external TEXT, request TEXT NOT NULL CHECK(json_valid(request)),
 status TEXT NOT NULL CHECK(status IN ('PENDING','SUBMITTING','RUNNING','COMPLETED','FAILED','CANCELLED','UNKNOWN','WAITING_DEPENDENCY','READY','VALIDATING','DOWNLOADING','VERIFYING','PROCESSING','CANCEL_REQUESTED')),
 retries INTEGER NOT NULL DEFAULT 0 CHECK(retries>=0), created TEXT NOT NULL, updated TEXT NOT NULL,
 error TEXT, output TEXT, cost REAL CHECK(cost>=0),
 batch TEXT REFERENCES generation_batches(id), shot TEXT, priority INTEGER NOT NULL DEFAULT 1,
 fingerprint TEXT, lease TEXT, stage TEXT, progress REAL, dependency_take TEXT,
 CHECK((batch IS NULL AND scene IS NOT NULL AND version IS NOT NULL AND shot IS NULL)
    OR (batch IS NOT NULL AND shot IS NOT NULL AND scene IS NULL AND version IS NULL)),
 FOREIGN KEY(project,scene,version) REFERENCES scene_versions(project,scene,id),
 FOREIGN KEY(project,output) REFERENCES assets(project,id)
) STRICT;

CREATE TABLE generation_attempts(
 id INTEGER PRIMARY KEY, job TEXT NOT NULL REFERENCES generation_jobs, kind TEXT NOT NULL CHECK(kind IN ('SUBMIT','POLL','DOWNLOAD','VALIDATE','PROCESS','RECOVER','REUSE')),
 created TEXT NOT NULL, result TEXT NOT NULL
) STRICT;

CREATE TABLE usage_logs(
 id TEXT PRIMARY KEY, job TEXT UNIQUE REFERENCES generation_jobs, project TEXT NOT NULL REFERENCES projects,
 rev INTEGER, operation TEXT NOT NULL, step TEXT NOT NULL, provider TEXT NOT NULL, model TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('GENERATING','DONE','FAILED','UNKNOWN')),
 input_tokens INTEGER, output_tokens INTEGER, total_tokens INTEGER,
 cost REAL CHECK(cost>=0), estimate REAL CHECK(estimate>=0), elapsed_ms INTEGER, created TEXT NOT NULL,
 meta TEXT CHECK(json_valid(meta)), FOREIGN KEY(project,rev) REFERENCES scripts(project,rev)
) STRICT;

INSERT INTO generation_jobs(id,project,scene,version,provider,model,external,request,status,retries,created,updated,error,output,cost) SELECT id,project,scene,version,provider,model,external,request,status,retries,created,updated,error,output,cost FROM jobs_pre5;
INSERT INTO generation_attempts SELECT * FROM attempts_pre5;
INSERT INTO usage_logs SELECT * FROM usage_pre5;
DROP TABLE usage_pre5;
DROP TABLE attempts_pre5;
DROP TABLE jobs_pre5;
CREATE UNIQUE INDEX one_pending ON generation_jobs(project,scene)
 WHERE batch IS NULL AND status IN ('PENDING','SUBMITTING','RUNNING','UNKNOWN');
CREATE INDEX job_status ON generation_jobs(status);
CREATE INDEX production_schedule ON generation_jobs(priority DESC,created,id) WHERE batch IS NOT NULL;
CREATE UNIQUE INDEX batch_shot ON generation_jobs(batch,shot);
CREATE INDEX by_job ON generation_attempts(job);
CREATE UNIQUE INDEX one_submit ON generation_attempts(job) WHERE kind='SUBMIT';
CREATE INDEX by_usage_project ON usage_logs(project,operation);
CREATE UNIQUE INDEX single_text ON usage_logs(project) WHERE status='GENERATING' AND job IS NULL;

CREATE TABLE production_preferences(
 project TEXT PRIMARY KEY REFERENCES projects(id), doc TEXT NOT NULL CHECK(json_valid(doc))
) STRICT;
CREATE TABLE video_imports(
 id TEXT PRIMARY KEY, project TEXT NOT NULL REFERENCES projects(id), created TEXT NOT NULL,
 name TEXT NOT NULL, file TEXT NOT NULL, meta TEXT NOT NULL CHECK(json_valid(meta))
) STRICT;
CREATE INDEX import_project ON video_imports(project,created);
CREATE TABLE video_versions(
 id TEXT PRIMARY KEY, project TEXT NOT NULL, batch TEXT NOT NULL REFERENCES generation_batches(id),
 board TEXT NOT NULL, version INTEGER NOT NULL, shot TEXT NOT NULL,
 job TEXT NOT NULL UNIQUE REFERENCES generation_jobs(id), fingerprint TEXT NOT NULL,
 created TEXT NOT NULL, selected INTEGER NOT NULL DEFAULT 0 CHECK(selected IN (0,1)),
 approved INTEGER NOT NULL DEFAULT 0 CHECK(approved IN (0,1)),
 favorite INTEGER NOT NULL DEFAULT 0 CHECK(favorite IN (0,1)),
 archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1)),
 notes TEXT NOT NULL DEFAULT '', doc TEXT NOT NULL CHECK(json_valid(doc)),
 FOREIGN KEY(project,board,version) REFERENCES storyboard_versions(project,board,version)
) STRICT;
CREATE INDEX video_cache ON video_versions(project,fingerprint) WHERE archived=0;
CREATE INDEX shot_takes ON video_versions(project,board,version,shot,created);
CREATE UNIQUE INDEX selected_take ON video_versions(project,board,version,shot) WHERE selected=1;
