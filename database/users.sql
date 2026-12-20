CREATE TABLE users (
	id SERIAL PRIMARY KEY,
	username VARCHAR(30) NOT NULL,
	password_hash VARCHAR(255) NOT NULL,
	rating INT DEFAULT 0,
	created_at TIMESTAMPTZ DEFAULT now()
);