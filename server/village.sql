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
