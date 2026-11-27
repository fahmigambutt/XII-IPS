CREATE TABLE IF NOT EXISTS asset_objects (
  name TEXT PRIMARY KEY,
  mime TEXT NOT NULL,
  bytes INTEGER NOT NULL,
  etag TEXT NOT NULL,
  uploaded_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS asset_chunks (
  name TEXT NOT NULL REFERENCES asset_objects(name) ON DELETE CASCADE,
  chunk_index INTEGER NOT NULL,
  data BLOB NOT NULL,
  PRIMARY KEY (name, chunk_index)
);
