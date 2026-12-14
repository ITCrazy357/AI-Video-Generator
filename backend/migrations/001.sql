CREATE TABLE projects(
 id TEXT PRIMARY KEY, title TEXT NOT NULL CHECK(length(trim(title))>0),
 status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE','ARCHIVED','DELETED')),
 rev INTEGER NOT NULL DEFAULT 0 CHECK(rev>=0),
 created TEXT NOT NULL, updated TEXT NOT NULL
) STRICT;
CREATE INDEX by_status ON projects(status,updated);
CREATE TABLE scripts(
 project TEXT REFERENCES projects, rev INTEGER NOT NULL, doc TEXT NOT NULL CHECK(json_valid(doc)),
 created TEXT NOT NULL, PRIMARY KEY(project,rev)
) STRICT;
CREATE TABLE scenes(
 id TEXT PRIMARY KEY, project TEXT NOT NULL REFERENCES projects, position INTEGER NOT NULL CHECK(position BETWEEN 0 AND 29),
 UNIQUE(project,position), UNIQUE(project,id)
) STRICT;
CREATE TABLE assets(
 id TEXT PRIMARY KEY, project TEXT NOT NULL REFERENCES projects, path TEXT NOT NULL,
 UNIQUE(project,path), UNIQUE(project,id)
) STRICT;
CREATE TABLE scene_versions(
 id TEXT PRIMARY KEY, project TEXT NOT NULL, scene TEXT NOT NULL, doc TEXT NOT NULL CHECK(json_valid(doc)),
 created TEXT NOT NULL, asset TEXT, FOREIGN KEY(project,scene) REFERENCES scenes(project,id),
 FOREIGN KEY(project,asset) REFERENCES assets(project,id), UNIQUE(project,scene,id)
) STRICT;
CREATE TABLE generation_jobs(
 id TEXT PRIMARY KEY, project TEXT NOT NULL, scene TEXT NOT NULL, version TEXT NOT NULL,
 provider TEXT NOT NULL, model TEXT NOT NULL, external TEXT, request TEXT NOT NULL CHECK(json_valid(request)),
 status TEXT NOT NULL CHECK(status IN ('PENDING','SUBMITTING','RUNNING','COMPLETED','FAILED','CANCELLED','UNKNOWN')),
 retries INTEGER NOT NULL DEFAULT 0 CHECK(retries>=0), created TEXT NOT NULL, updated TEXT NOT NULL,
 error TEXT, output TEXT, cost REAL CHECK(cost>=0),
 FOREIGN KEY(project,scene,version) REFERENCES scene_versions(project,scene,id),
 FOREIGN KEY(project,output) REFERENCES assets(project,id)
) STRICT;
CREATE UNIQUE INDEX one_pending ON generation_jobs(project,scene) WHERE status IN ('PENDING','SUBMITTING','RUNNING','UNKNOWN');
CREATE INDEX job_status ON generation_jobs(status);
CREATE TABLE generation_attempts(
 id INTEGER PRIMARY KEY, job TEXT NOT NULL REFERENCES generation_jobs, kind TEXT NOT NULL CHECK(kind IN ('SUBMIT','POLL')),
 created TEXT NOT NULL, result TEXT NOT NULL
) STRICT;
CREATE INDEX by_job ON generation_attempts(job);
CREATE UNIQUE INDEX one_submit ON generation_attempts(job) WHERE kind='SUBMIT';
CREATE TABLE usage_logs(job TEXT PRIMARY KEY REFERENCES generation_jobs, cost REAL CHECK(cost>=0), created TEXT NOT NULL) STRICT;
CREATE TABLE project_snapshots(
 id TEXT PRIMARY KEY, project TEXT NOT NULL, rev INTEGER NOT NULL, created TEXT NOT NULL, checksum TEXT,
 FOREIGN KEY(project,rev) REFERENCES scripts(project,rev)
) STRICT;
CREATE INDEX by_project ON project_snapshots(project);
CREATE TABLE legacy_imports(hash TEXT PRIMARY KEY, ids TEXT NOT NULL CHECK(json_valid(ids)), created TEXT NOT NULL) STRICT;
