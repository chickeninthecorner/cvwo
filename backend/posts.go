package main

import (
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"strconv"
	"strings"
)

func handleGetPosts(w http.ResponseWriter, r *http.Request) {
	setResponseHeaders(w, r)

	// === Get params
	params := r.URL.Query()
	searchList := params["search"]

	var search string
	if len(searchList) != 1 {
		search = ""
	} else {
		search = searchList[0]
	}

	// === Get posts
	resBody := []Post{}

	rows, err := pool.Query(r.Context(), `
		SELECT 	posts.id, users.id, users.username, users.rating,
				posts.created_at, posts.activity_at, posts.title, posts.body,
				posts.comment_count
		FROM users
		INNER JOIN posts
		ON posts.user_id = users.id
		WHERE posts.title LIKE CONCAT('%', ($1)::text ,'%')
		ORDER BY posts.activity_at DESC;`, search)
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

		post.Body = truncateBody(post.Body, 50, 5)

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

func handlePostPosts(w http.ResponseWriter, r *http.Request) {
	setResponseHeaders(w, r)

	// === Authenticate and get user userID
	userID, err := authenticate(r)
	if err != nil {
		writeMessage(w, "Error authenticating", http.StatusUnauthorized)
		return
	}

	// === Read JSON response
	byteData, _ := io.ReadAll(r.Body)

	var reqBody Post
	json.Unmarshal(byteData, &reqBody)

	// === Remove excessive newlines
	reqBody.Title = strings.ReplaceAll(reqBody.Title, "\n", "")

	// === Validate
	if len([]rune(reqBody.Title)) < 10 {
		writeMessage(w, "Title must have at least 10 characters!", http.StatusBadRequest)
		return
	}
	if len([]rune(reqBody.Body)) < 10 {
		writeMessage(w, "Body must have at least 10 characters!", http.StatusBadRequest)
		return
	}

	// === Insert post to database and get postID
	var postID int
	err = pool.QueryRow(r.Context(), `
		INSERT INTO posts (user_id, title, body)
		VALUES ($1, $2, $3)
		RETURNING id;`, userID, reqBody.Title, reqBody.Body).
		Scan(&postID)
	if err != nil {
		slog.Error("handlePostPosts: Scan", "err", err)
		writeMessage(w, "Error submitting post", http.StatusInternalServerError)
		return
	}

	// === Prepare response
	resBody := ID{ID: postID}

	// === Encode in JSON
	marshalledResBody, err := json.Marshal(resBody)
	if err != nil {
		slog.Error("handlePostPosts: Marshal", "err", err)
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
