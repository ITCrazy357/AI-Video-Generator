-- Reserved identities for Phase 09.2. This migration creates no user and assigns no owner.
CREATE TABLE app_users (
 id UUID PRIMARY KEY,
 created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE projects ADD COLUMN owner_user_id UUID REFERENCES app_users(id);
CREATE INDEX projects_owner_updated ON projects(owner_user_id,updated DESC) WHERE owner_user_id IS NOT NULL;
