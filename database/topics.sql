CREATE TABLE topics (
	id SERIAL PRIMARY KEY,
	name VARCHAR(50) NOT NULL,
	description VARCHAR(300) NOT NULL,
	post_count INT DEFAULT 0 NOT NULL,
	activity_at TIMESTAMPTZ DEFAULT now()
);

INSERT INTO topics (
	name,
	description)
VALUES ('Beginner Questions', 'Ask your beginner questions here!');

INSERT INTO topics (
	name,
	description)
VALUES ('Advanced Questions', 'Ask your advanced questions here!');

INSERT INTO topics (
	name,
	description)
VALUES ('Intermediate Questions', 'Ask your intermediate questions here!');