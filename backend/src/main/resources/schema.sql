CREATE TABLE IF NOT EXISTS broker_state (
    id smallint PRIMARY KEY CHECK (id = 1),
    records jsonb NOT NULL
);
INSERT INTO broker_state VALUES (1,'{"version":1,"counters":{},"loads":[],"trucks":[],"applications":[],"quotes":[],"trips":[],"requests":[],"documents":[],"events":[]}')
ON CONFLICT (id) DO NOTHING;
CREATE TABLE IF NOT EXISTS freight_attachment (id text PRIMARY KEY, content bytea NOT NULL);
CREATE TABLE IF NOT EXISTS broker_session (fingerprint text PRIMARY KEY, expires_at timestamptz NOT NULL);

CREATE TABLE IF NOT EXISTS trucker_profile (
  phone text PRIMARY KEY, name text NOT NULL DEFAULT '', base_city text NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS trucker_session (
  fingerprint text PRIMARY KEY, phone text NOT NULL REFERENCES trucker_profile, expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS otp_budget (
  bucket text PRIMARY KEY, uses integer NOT NULL, expires_at timestamptz NOT NULL
);

-- Add private agreement links to quotations created before online acceptance existed.
UPDATE broker_state b SET records=jsonb_set(records,'{quotes}',(
 SELECT jsonb_agg(CASE WHEN q->>'status' IN ('draft','sent') AND NOT q ? 'agreementToken'
   THEN q || jsonb_build_object('agreementToken', gen_random_uuid()::text) ELSE q END ORDER BY ord)
 FROM jsonb_array_elements(records->'quotes') WITH ORDINALITY AS parts(q,ord)))
WHERE EXISTS (SELECT 1 FROM jsonb_array_elements(records->'quotes') q
 WHERE q->>'status' IN ('draft','sent') AND NOT q ? 'agreementToken');
