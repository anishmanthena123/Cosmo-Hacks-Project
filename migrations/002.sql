-- Existing users keep their JSON profile and password digest.
-- A missing field now defaults to an empty string in the shared profile schema.
CREATE TABLE IF NOT EXISTS email_challenges (
  email TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK(purpose IN ('register','reset')),
  digest TEXT NOT NULL,
  expires INTEGER NOT NULL,
  remaining INTEGER NOT NULL CHECK(remaining BETWEEN 0 AND 5),
  PRIMARY KEY(email,purpose)
);
CREATE INDEX IF NOT EXISTS challenge_expiry ON email_challenges(expires);
