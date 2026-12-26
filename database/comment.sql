CREATE TABLE comments (
	id BIGSERIAL PRIMARY KEY NOT NULL,
	post_id INT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
	parent_id INT REFERENCES comments(id) ON DELETE CASCADE,
	user_id INT REFERENCES users(id) ON DELETE CASCADE, /*allow null for deletions*/
	created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
	body VARCHAR(500), /*allow null for deletions*/
	reply_count INT DEFAULT 0
);

INSERT INTO comments (
	post_id,
	user_id,
	body)
VALUES (1, 1, 'This is a comment!');
UPDATE posts SET comment_count = 1 WHERE id = 1;
UPDATE posts SET activity_at = now() WHERE id = 1;

INSERT INTO comments (
	post_id,
	user_id,
	body)
VALUES (1, 1, 'This is a newer comment!');
UPDATE posts SET comment_count = 2 WHERE id = 1;
UPDATE posts SET activity_at = now() WHERE id = 1;

INSERT INTO comments (
	post_id,
	user_id,
	body)
VALUES (1, 1, 'This is an older comment!');
UPDATE posts SET comment_count = 3 WHERE id = 1;
UPDATE posts SET activity_at = now() WHERE id = 1;

UPDATE comments SET reply_count = 1 WHERE id = 1;
INSERT INTO comments (
	post_id,
	parent_id,
	user_id,
	body)
VALUES (1, 1, 1, 'This is a REPLY!');
UPDATE posts SET comment_count = 4 WHERE id = 1;
UPDATE posts SET activity_at = now() WHERE id = 1;

UPDATE comments SET reply_count = 1 WHERE id = 4;
INSERT INTO comments (
	post_id,
	parent_id,
	user_id,
	body)
VALUES (1, 4, 1, 'This is another REPLY!');
UPDATE posts SET comment_count = 5 WHERE id = 1;
UPDATE posts SET activity_at = now() WHERE id = 1;

UPDATE comments SET reply_count = 2 WHERE id = 1;
INSERT INTO comments (
	post_id,
	parent_id,
	user_id,
	body)
VALUES (1, 1, 1, 'This is a REPLY!');
UPDATE posts SET comment_count = 6 WHERE id = 1;
UPDATE posts SET activity_at = now() WHERE id = 1;