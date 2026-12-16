CREATE TABLE ai_routing (
 project TEXT NOT NULL,
 scope TEXT NOT NULL CHECK(scope IN ('APP','GROUP','PROJECT','SHOT')),
 target TEXT NOT NULL,
 task TEXT NOT NULL,
 model TEXT NOT NULL,
 revision INTEGER NOT NULL CHECK(revision>0),
 updated TEXT NOT NULL,
 PRIMARY KEY(project,scope,target,task)
);

CREATE TABLE ai_budgets (
 project TEXT NOT NULL REFERENCES projects(id),
 scope TEXT NOT NULL CHECK(scope IN ('PROJECT','RUN','STAGE','SHOT','PROVIDER')),
 target TEXT NOT NULL,
 cap BIGINT NOT NULL CHECK(cap>=0),
 warn INTEGER NOT NULL CHECK(warn BETWEEN 0 AND 100),
 parallel INTEGER NOT NULL CHECK(parallel>=1),
 retries INTEGER NOT NULL CHECK(retries>=0),
 regenerations INTEGER NOT NULL CHECK(regenerations>=0),
 revision INTEGER NOT NULL CHECK(revision>0),
 updated TEXT NOT NULL,
 PRIMARY KEY(project,scope,target)
);

CREATE TABLE ai_ledger (
 id TEXT PRIMARY KEY NOT NULL,
 project TEXT NOT NULL REFERENCES projects(id),
 run_id TEXT,
 stage TEXT,
 shot TEXT,
 operation TEXT NOT NULL,
 task TEXT NOT NULL,
 provider TEXT NOT NULL,
 model TEXT NOT NULL,
 mode TEXT NOT NULL CHECK(mode IN ('MOCK','LOCAL','CLOUD')),
 fingerprint TEXT NOT NULL,
 reserved BIGINT NOT NULL CHECK(reserved>=0),
 actual BIGINT CHECK(actual>=0),
 refunded BIGINT NOT NULL DEFAULT 0 CHECK(refunded>=0),
 state TEXT NOT NULL CHECK(state IN ('RESERVED','SUBMITTING','PENDING','UNKNOWN','SETTLED','RELEASED')),
 snapshot TEXT NOT NULL,
 provider_job TEXT,
 error_code TEXT,
 evidence_code TEXT,
 created TEXT NOT NULL,
 updated TEXT NOT NULL
);
CREATE INDEX ai_ledger_project_activity ON ai_ledger(project,updated,id);
CREATE INDEX ai_ledger_operation ON ai_ledger(project,operation);
