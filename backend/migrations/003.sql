CREATE TABLE library_versions(
 project TEXT NOT NULL REFERENCES projects, seq INTEGER NOT NULL CHECK(seq>0),
 created TEXT NOT NULL, changed TEXT NOT NULL,
 doc TEXT NOT NULL CHECK(json_valid(doc)), PRIMARY KEY(project,seq)
) STRICT;
CREATE INDEX library_history ON library_versions(project,changed,seq);
CREATE TABLE reference_images(
 project TEXT NOT NULL, image TEXT NOT NULL, asset TEXT NOT NULL UNIQUE,
 seq INTEGER NOT NULL, mime TEXT NOT NULL CHECK(mime IN ('image/png','image/jpeg','image/webp')),
 width INTEGER NOT NULL, height INTEGER NOT NULL, bytes INTEGER NOT NULL,
 sha TEXT NOT NULL CHECK(length(sha)=64), PRIMARY KEY(project,image),
 FOREIGN KEY(project,asset) REFERENCES assets(project,id),
 FOREIGN KEY(project,seq) REFERENCES library_versions(project,seq)
) STRICT;
CREATE INDEX image_history ON reference_images(project,seq);
ALTER TABLE project_snapshots ADD COLUMN library_seq INTEGER NOT NULL DEFAULT 0;
