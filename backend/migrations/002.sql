ALTER TABLE usage_logs RENAME TO video_usage_v1;
CREATE TABLE usage_logs(
 id TEXT PRIMARY KEY, job TEXT UNIQUE REFERENCES generation_jobs, project TEXT NOT NULL REFERENCES projects,
 rev INTEGER, operation TEXT NOT NULL, step TEXT NOT NULL, provider TEXT NOT NULL, model TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('GENERATING','DONE','FAILED','UNKNOWN')),
 input_tokens INTEGER, output_tokens INTEGER, total_tokens INTEGER,
 cost REAL CHECK(cost>=0), estimate REAL CHECK(estimate>=0), elapsed_ms INTEGER, created TEXT NOT NULL,
 meta TEXT CHECK(json_valid(meta)), FOREIGN KEY(project,rev) REFERENCES scripts(project,rev)
) STRICT;
INSERT INTO usage_logs(id,job,project,operation,step,provider,model,status,cost,created)
 SELECT j.id,j.id,j.project,j.id,'video',j.provider,j.model,'DONE',u.cost,u.created
 FROM video_usage_v1 u JOIN generation_jobs j ON j.id=u.job;
DROP TABLE video_usage_v1;
CREATE INDEX by_usage_project ON usage_logs(project,operation);
CREATE UNIQUE INDEX single_text ON usage_logs(project) WHERE status='GENERATING' AND job IS NULL;
