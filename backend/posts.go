package main

import (
	"encoding/json"
	"log/slog"
	"net/http"
	"strconv"
)

func handleGetPosts(w http.ResponseWriter, r *http.Request) {
	setResponseHeaders(w, r)

	// === Get posts
	var resBody []Post

	rows, err := pool.Query(r.Context(), `
		SELECT 	posts.id, users.id, users.username, users.rating,
				posts.created_at, posts.activity_at, posts.title, posts.body,
				posts.comment_count
		FROM users
		INNER JOIN posts
		ON posts.user_id = users.id
		ORDER BY posts.activity_at DESC;`)
	if err != nil {
		slog.Error("handleGetPosts: Query", "err", err)
		writeMessage(w, "Error getting posts", http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	for rows.Next() {
		var post Post
		err := rows.Scan(&post.ID, &post.Profile.ID, &post.Profile.Username, &post.Profile.Rating,
			&post.CreatedAt, &post.ActivityAt, &post.Title, &post.Body,
			&post.CommentCount)
		if err != nil {
			slog.Error("handleGetPosts: Scan", "err", err)
			writeMessage(w, "Error getting posts", http.StatusInternalServerError)
			return
		}

		post.Body = truncateRunes(post.Body, 50)

		resBody = append(resBody, post)
	}

	if err := rows.Err(); err != nil {
		slog.Error("handleGetPosts: Err", "err", err)
		writeMessage(w, "Error getting posts", http.StatusInternalServerError)
		return
	}
	rows.Close()

	// === Encode in JSON
	marshalledResBody, err := json.Marshal(resBody)
	if err != nil {
		slog.Error("handleGetPosts: Marshal", "err", err)
		writeMessage(w, "Error encoding response", http.StatusInternalServerError)
		return
	}

	// === Respond
	w.Write(marshalledResBody)
}

func handleGetPostsID(w http.ResponseWriter, r *http.Request) {
	setResponseHeaders(w, r)

	// === Get post id
	id, err := strconv.Atoi(r.PathValue("id"))
	if err != nil {
		slog.Error("handleGetPostsID: Atoi", "err", err)
		writeMessage(w, "Error parsing path value", http.StatusInternalServerError)
		return
	}

	// === Get post details
	resBody, err := getPostDetails(r.Context(), id)
	if err != nil {
		slog.Error("handleGetPostsID: getPostDetails", "err", err)
		writeMessage(w, "Error getting post details", http.StatusInternalServerError)
		return
	}

	// === Get comments
	resBody.Comments = []Comment{}

	rows, err := pool.Query(r.Context(), `
			SELECT 	comments.id, users.id, comments.created_at, body,
					reply_count, comments.parent_id
			FROM comments 
			INNER JOIN users
			ON comments.user_id = users.id
			WHERE post_id = ($1) AND parent_id IS NULL 
			ORDER BY comments.created_at DESC;`, id)
	if err != nil {
		slog.Error("handlePost: Query", "err", err)
		writeMessage(w, "Error getting comments", http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	for rows.Next() {
		var userID int
		var comment Comment
		err := rows.Scan(&comment.ID, &userID, &comment.CreatedAt, &comment.Body,
			&comment.ReplyCount, &comment.ParentID)
		if err != nil {
			slog.Error("handleGetPostsID: Scan", "err", err)
			writeMessage(w, "Error getting comments", http.StatusInternalServerError)
			return
		}
		comment.Profile, err = getProfile(r.Context(), userID)
		if err != nil {
			slog.Error("handleGetPostsID: getProfile", "err", err)
			writeMessage(w, "Error getting comments", http.StatusInternalServerError)
			return
		}
		// temp
		comment.Replies = []Comment{}

		resBody.Comments = append(resBody.Comments, comment)
	}

	if err := rows.Err(); err != nil {
		slog.Error("handleGetPostsID: Err", "err", err)
		return
	}
	rows.Close()

	// === Encode in JSON
	marshalledResBody, err := json.Marshal(resBody)
	if err != nil {
		slog.Error("handleGetPostsID: Marshal", "err", err)
		writeMessage(w, "Error encoding response", http.StatusInternalServerError)
		return
	}

	// === Respond
	w.Write(marshalledResBody)
}
