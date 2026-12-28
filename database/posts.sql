CREATE TABLE posts (
	id SERIAL PRIMARY KEY NOT NULL,
	user_id INT REFERENCES users(id) ON DELETE CASCADE,  /*allow null for deletions*/
	topic_id INT REFERENCES topics(id) ON DELETE CASCADE,
	title VARCHAR(100) NOT NULL,
	body VARCHAR(1000), /*allow null for deletions*/
	rating INT DEFAULT 0 NOT NULL,
	comment_count INT DEFAULT 0 NOT NULL,
	deleted BOOL DEFAULT FALSE NOT NULL,
	created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
	activity_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

INSERT INTO posts (
	user_id,
	title,
	body,
	topic_id)
VALUES (1, 'Hello!', 'This is a post!', 1);
UPDATE topics 
SET post_count = post_count + 1
WHERE id = 1;

INSERT INTO posts (
	user_id,
	title,
	body,
	topic_id)
VALUES 	(1, 'Hello!', 'VERY LONG POST!!! VERY LONG POST!!! VERY LONG POST!!! VERY LONG POST!!! VERY LONG POST!!!
		VERY LONG POST!!! VERY LONG POST!!! VERY LONG POST!!! VERY LONG POST!!! VERY LONG POST!!! VERY LONG POST!!!', 1);
UPDATE topics 
SET post_count = post_count + 1
WHERE id = 1;