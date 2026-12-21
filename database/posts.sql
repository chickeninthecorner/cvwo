CREATE TABLE posts (
	id BIGSERIAL PRIMARY KEY NOT NULL,
	user_id INT,  /*allow null for deletions*/
	created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
	activity_at TIMESTAMPTZ DEFAULT now() NOT NULL,
	title VARCHAR(50) NOT NULL,
	body VARCHAR(500) /*allow null for deletions*/
);

INSERT INTO posts (
	user_id,
	title,
	body)
VALUES (1, 'Hello!', 'This is a post!');