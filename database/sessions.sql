CREATE TABLE sessions (
	id SERIAL PRIMARY KEY,
	user_id INT NOT NULL,
	session_token VARCHAR(255) NOT NULL,
	csrf_token VARCHAR(255) NOT NULL,
	expired_at TIMESTAMPTZ NOT NULL
);