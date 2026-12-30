CREATE TABLE IF NOT EXISTS pdc7_attachments (
  file_key uuid PRIMARY KEY,
  payload bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
