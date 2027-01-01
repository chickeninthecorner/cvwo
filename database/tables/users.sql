CREATE TABLE users (
	id SERIAL PRIMARY KEY,
	username VARCHAR(30) UNIQUE NOT NULL,
	password_hash VARCHAR(255) NOT NULL,
	access_level VARCHAR(30) DEFAULT 'normal' NOT NULL,
	contribution INT DEFAULT 0,
	created_at TIMESTAMPTZ DEFAULT now()
);

/*
access levels: normal, admin
*/