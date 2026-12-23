CREATE TABLE IF NOT EXISTS wish_trees (
  owner_key text PRIMARY KEY,
  id uuid NOT NULL UNIQUE,
  title varchar(34) NOT NULL,
  note varchar(240) NOT NULL,
  style smallint NOT NULL CHECK (style BETWEEN 0 AND 3),
  shared boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS forest_order ON wish_trees (updated_at DESC) WHERE shared;

CREATE TABLE IF NOT EXISTS winter_letters (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  sender_key text NOT NULL,
  body varchar(800) NOT NULL CHECK (length(body) BETWEEN 1 AND 800),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS winter_members (
  id uuid PRIMARY KEY,
  alias text UNIQUE NOT NULL,
  salt bytea NOT NULL,
  password_hash bytea NOT NULL,
  session_hash bytea UNIQUE,
  expires_at timestamptz
);
ALTER TABLE wish_trees ADD COLUMN IF NOT EXISTS member_id uuid UNIQUE
  REFERENCES winter_members(id) ON DELETE CASCADE;
ALTER TABLE wish_trees ADD COLUMN IF NOT EXISTS decoration smallint NOT NULL DEFAULT 0
  CHECK (decoration BETWEEN 0 AND 3);

CREATE TABLE IF NOT EXISTS wish_gifts (
  tree_id uuid NOT NULL REFERENCES wish_trees(id) ON DELETE CASCADE,
  sender_key text NOT NULL,
  kind smallint NOT NULL CHECK (kind BETWEEN 0 AND 11),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tree_id,sender_key)
);
ALTER TABLE wish_trees ADD COLUMN IF NOT EXISTS design jsonb;
ALTER TABLE wish_trees ADD COLUMN IF NOT EXISTS share_key text UNIQUE;
ALTER TABLE wish_gifts ADD COLUMN IF NOT EXISTS gift_id uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE;
ALTER TABLE wish_gifts ADD COLUMN IF NOT EXISTS note varchar(180);
ALTER TABLE wish_gifts ADD COLUMN IF NOT EXISTS opened_at timestamptz;
ALTER TABLE wish_gifts ADD COLUMN IF NOT EXISTS sender_name varchar(30);
ALTER TABLE wish_gifts ADD COLUMN IF NOT EXISTS branch smallint CHECK (branch BETWEEN 0 AND 17);
CREATE UNIQUE INDEX IF NOT EXISTS wish_gift_branch ON wish_gifts(tree_id,branch) WHERE branch IS NOT NULL;
ALTER TABLE wish_gifts DROP CONSTRAINT IF EXISTS wish_gifts_kind_check,
  ADD CONSTRAINT wish_gifts_kind_check CHECK (kind BETWEEN 0 AND 11);
CREATE TABLE IF NOT EXISTS winter_letter_reads (
  guest_key text PRIMARY KEY,
  next_read timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS winter_next_read ON winter_letter_reads(next_read);
