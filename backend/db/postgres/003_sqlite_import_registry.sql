CREATE TABLE kh_sqlite_imports (
 source_digest TEXT PRIMARY KEY CHECK (length(source_digest)=64),
 tables JSONB NOT NULL,
 imported_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
