CREATE TABLE guest_visits (
  visit_key text PRIMARY KEY,
  expires_at timestamptz NOT NULL,
  revision integer NOT NULL DEFAULT 1,
  data text NOT NULL,
  photos jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX guest_visits_expiry ON guest_visits (expires_at);
