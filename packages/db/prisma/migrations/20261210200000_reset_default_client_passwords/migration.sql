-- Clients created without a password used to share a fixed default one. Clients cannot sign in (there is no
-- client portal), but replace those hashes anyway with the hash of a random value nobody knows, in case a
-- portal is added later. pgcrypto's bcrypt ($2a$) is compatible with bcryptjs. Data-only: no schema change.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

UPDATE "users"
SET "password_hash" = crypt(encode(gen_random_bytes(32), 'base64'), gen_salt('bf', 10))
WHERE "role" = 'CLIENT';
