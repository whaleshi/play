CREATE TABLE IF NOT EXISTS users (
 id TEXT PRIMARY KEY,
 username TEXT NOT NULL UNIQUE,
 display_name TEXT NOT NULL,
 password_hash TEXT NOT NULL,
 password_salt TEXT NOT NULL,
 created_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
 token_hash TEXT PRIMARY KEY,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 expires_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
CREATE TABLE IF NOT EXISTS user_roles (
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 role TEXT NOT NULL,
 acquired_at BIGINT NOT NULL,
 PRIMARY KEY(user_id,role)
);
CREATE TABLE IF NOT EXISTS user_skills (
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 role TEXT NOT NULL,
 skill TEXT NOT NULL,
 acquired_at BIGINT NOT NULL,
 PRIMARY KEY(user_id,role,skill)
);
CREATE TABLE IF NOT EXISTS matches (
 id TEXT PRIMARY KEY,
 room_code TEXT NOT NULL,
 winner_id TEXT NOT NULL REFERENCES users(id),
 loser_id TEXT NOT NULL REFERENCES users(id),
 summary TEXT NOT NULL,
 created_at BIGINT NOT NULL
);
