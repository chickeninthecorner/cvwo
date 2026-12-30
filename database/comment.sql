CREATE TABLE comments (
	id SERIAL PRIMARY KEY NOT NULL,
	post_id INT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
	parent_id INT REFERENCES comments(id) ON DELETE CASCADE,
	user_id INT REFERENCES users(id) ON DELETE CASCADE, /*allow null for deletions*/
	created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
	body VARCHAR(500), /*allow null for deletions*/
	reply_count INT DEFAULT 0
);