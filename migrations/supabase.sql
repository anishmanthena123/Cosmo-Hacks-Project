-- Run once in the Supabase SQL Editor as project administrator.
-- Use a dedicated login created separately so its password never enters this file.
BEGIN;
CREATE SCHEMA IF NOT EXISTS cosmo;
REVOKE ALL ON SCHEMA cosmo FROM PUBLIC;
SET LOCAL search_path TO cosmo;
CREATE TABLE IF NOT EXISTS users (
  id text PRIMARY KEY, email text UNIQUE NOT NULL, password text NOT NULL,
  profile text NOT NULL CHECK (jsonb_typeof(profile::jsonb)='object')
);
CREATE TABLE IF NOT EXISTS sessions (
  token text PRIMARY KEY, owner text NOT NULL REFERENCES users ON DELETE CASCADE,
  expires bigint NOT NULL
);
CREATE TABLE IF NOT EXISTS videos (
  id text PRIMARY KEY, owner text NOT NULL REFERENCES users ON DELETE CASCADE,
  name text, team text, game text, own integer CHECK(own IN (0,1)), hash text,
  status text, progress integer, duration double precision, fps double precision,
  width integer, height integer, UNIQUE(owner,hash), UNIQUE(owner,id)
);
CREATE TABLE IF NOT EXISTS items (
  id text PRIMARY KEY, owner text NOT NULL REFERENCES users ON DELETE CASCADE,
  video text, kind text CHECK(kind IN ('event','note','player','card','chat','evaluation')),
  body text CHECK(jsonb_typeof(body::jsonb)='object'),
  rowid bigint GENERATED ALWAYS AS IDENTITY,
  FOREIGN KEY(owner,video) REFERENCES videos(owner,id) ON DELETE CASCADE,
  UNIQUE(owner,id)
);
ALTER TABLE videos ADD COLUMN IF NOT EXISTS rowid bigint GENERATED ALWAYS AS IDENTITY;
CREATE INDEX IF NOT EXISTS library ON items(owner,kind,video);
CREATE TABLE IF NOT EXISTS attempts (
  owner text NOT NULL,item text NOT NULL, mode text, correct integer CHECK(correct IN (0,1)),
  rating text, time bigint, FOREIGN KEY(owner,item) REFERENCES items(owner,id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS history ON attempts(owner,item,time);
CREATE TABLE IF NOT EXISTS email_challenges (
  email text NOT NULL,purpose text NOT NULL CHECK(purpose IN ('register','reset')),
  digest text NOT NULL,expires bigint NOT NULL,remaining integer NOT NULL CHECK(remaining BETWEEN 0 AND 5),
  PRIMARY KEY(email,purpose)
);
CREATE INDEX IF NOT EXISTS challenge_expiry ON email_challenges(expires);
REVOKE ALL ON ALL TABLES IN SCHEMA cosmo FROM PUBLIC;
GRANT USAGE ON SCHEMA cosmo TO cosmo_app;
GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA cosmo TO cosmo_app;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA cosmo TO cosmo_app;
COMMIT;

ALTER TABLE cosmo.videos ADD COLUMN IF NOT EXISTS provider text;
ALTER TABLE cosmo.videos ADD COLUMN IF NOT EXISTS uploaded bigint;
