DROP TABLE comments CASCADE;
DROP TABLE post_ratings CASCADE;
DROP TABLE posts CASCADE;
DROP TABLE sessions CASCADE;
DROP TABLE topics CASCADE;
DROP TABLE users CASCADE;

CREATE TABLE users (
	id SERIAL PRIMARY KEY,
	username VARCHAR(30) UNIQUE NOT NULL,
	password_hash VARCHAR(255) NOT NULL,
	access_level VARCHAR(30) DEFAULT 'normal' NOT NULL,
	contribution INT DEFAULT 0,
	created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE topics (
	id SERIAL PRIMARY KEY,
	name VARCHAR(50) NOT NULL,
	description VARCHAR(300) NOT NULL,
	post_count INT DEFAULT 0 NOT NULL
);

INSERT INTO topics (
	name,
	description)
VALUES ('Forum Rules', 'View the forum rules!');

INSERT INTO topics (
	name,
	description)
VALUES ('Student life', 'Ask questions about student life here!');

CREATE TABLE posts (
	id SERIAL PRIMARY KEY NOT NULL,
	user_id INT REFERENCES users(id) ON DELETE CASCADE NOT NULL,
	topic_id INT REFERENCES topics(id) ON DELETE CASCADE,
	title VARCHAR(100) NOT NULL,
	body VARCHAR(1000) NOT NULL,
	rating INT DEFAULT 0 NOT NULL,
	comment_count INT DEFAULT 0 NOT NULL,
	deleted BOOL DEFAULT FALSE NOT NULL,
	created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
	activity_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE post_ratings (
	id SERIAL PRIMARY KEY NOT NULL,
	user_id INT REFERENCES users(id) ON DELETE CASCADE,
	post_id INT REFERENCES posts(id) ON DELETE CASCADE,
	rating INT NOT NULL
);

CREATE TABLE comments (
	id SERIAL PRIMARY KEY NOT NULL,
	post_id INT REFERENCES posts(id) ON DELETE CASCADE NOT NULL,
	parent_id INT REFERENCES comments(id) ON DELETE CASCADE,
	user_id INT REFERENCES users(id) ON DELETE CASCADE NOT NULL,
	body VARCHAR(500) NOT NULL,
	reply_count INT DEFAULT 0 NOT NULL,
	deleted BOOLEAN DEFAULT FALSE NOT NULL,
	created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE sessions (
	id SERIAL PRIMARY KEY,
	user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	session_token VARCHAR(255) NOT NULL,
	csrf_token VARCHAR(255) NOT NULL,
	expired_at TIMESTAMPTZ NOT NULL
);