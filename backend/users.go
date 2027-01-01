package main

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"strconv"
	"time"
)

type Profile struct {
	ID           int       `json:"id"`
	Username     string    `json:"username"`
	Contribution int       `json:"contribution"`
	CreatedAt    time.Time `json:"createdAt"`
	AccessLevel  *string   `json:"accessLevel"` // null if not own profile
}

type MiniProfile struct {
	ID       int    `json:"id"`
	Username string `json:"username"`
}

func authenticate(r *http.Request) (int, string, error) {
	reqSessionTokenCookie, err := r.Cookie("session_token")
	if err != nil {
		return 0, "", authError
	}

	reqCSRFToken := r.Header.Get("X-CSRF-Token")

	var dbCSRFToken string
	var userID int
	var accessLevel string
	var expiredAt time.Time
	err = pool.QueryRow(r.Context(), `
		SELECT users.id, users.access_level, sessions.csrf_token, sessions.expired_at
		FROM sessions
		INNER JOIN users
		ON users.id = sessions.user_id
		WHERE session_token = ($1);`, reqSessionTokenCookie.Value).Scan(&userID, &accessLevel, &dbCSRFToken, &expiredAt)

	if err != nil || reqCSRFToken == "" || reqCSRFToken != dbCSRFToken {
		return 0, accessLevel, authError
	}
	if expiredAt.Before(time.Now()) {
		return 0, accessLevel, expiredError
	}

	return userID, accessLevel, nil
}

func getProfile(ctx context.Context, id *int) (Profile, error) {
	var result Profile

	if id == nil {
		return result, nil
	}

	err := pool.QueryRow(ctx, "SELECT id, username, contribution, created_at FROM users WHERE id = ($1)", id).
		Scan(&result.ID, &result.Username, &result.Contribution, &result.CreatedAt)
	if err != nil {
		return result, fmt.Errorf("getProfile: %w", err)
	}

	return result, nil
}

func getProfileWithAccessLevel(ctx context.Context, id *int) (Profile, error) {
	var result Profile

	if id == nil {
		return result, nil
	}

	err := pool.QueryRow(ctx, "SELECT id, username, contribution, created_at, access_level FROM users WHERE id = ($1)", id).
		Scan(&result.ID, &result.Username, &result.Contribution, &result.CreatedAt, &result.AccessLevel)
	if err != nil {
		return result, fmt.Errorf("getProfile: %w", err)
	}

	return result, nil
}

func handlePostUsers(w http.ResponseWriter, r *http.Request) {
	setResponseHeaders(w, r)

	// === Read JSON response
	byteData, _ := io.ReadAll(r.Body)

	var reqBody Credentials
	json.Unmarshal(byteData, &reqBody)

	// === Check if username exists
	var count int
	err := pool.QueryRow(r.Context(), "SELECT COUNT(*) FROM users WHERE username = ($1)", reqBody.Username).Scan(&count)
	if err != nil {
		slog.Error("handlePostUsers: Scan", "err", err)
		writeMessage(w, "Error registering", http.StatusInternalServerError)
		return
	}
	if count != 0 {
		writeMessage(w, "Username in use", http.StatusBadRequest)
		return
	}

	// === Write to database
	hashedPassword, err := hashPassword(reqBody.Password)
	if err != nil {
		slog.Error("handlePostUsers: hashPassword", "err", err)
		writeMessage(w, "Error registering", http.StatusInternalServerError)
		return
	}
	_, err = pool.Exec(r.Context(), "INSERT INTO users (username, password_hash) VALUES ($1, $2);", reqBody.Username, hashedPassword)
	if err != nil {
		slog.Error("handlePostUsers: Exec", "err", err)
		writeMessage(w, "Error registering", http.StatusInternalServerError)
		return
	}

	writeMessage(w, "Account registered", http.StatusOK)
}

func handleGetUsersID(w http.ResponseWriter, r *http.Request) {
	setResponseHeaders(w, r)

	// === Get user id
	id, err := strconv.Atoi(r.PathValue("id"))
	if err != nil {
		slog.Error("handlePostUsers: Atoi", "err", err)
		writeMessage(w, "Error parsing path value", http.StatusInternalServerError)
		return
	}

	// === Get profile
	resBody, err := getProfile(r.Context(), &id)
	if err != nil {
		slog.Error("handlePostUsers: getProfile", "err", err)
		writeMessage(w, "Error getting profile", http.StatusInternalServerError)
		return
	}

	// === Encode in JSON
	marshalledResBody, err := json.Marshal(resBody)
	if err != nil {
		slog.Error("handlePostUsers: Marshal", "err", err)
		writeMessage(w, "Error encoding response", http.StatusInternalServerError)
		return
	}

	// === Respond
	w.Write(marshalledResBody)
}

func handleGetUsersCurrent(w http.ResponseWriter, r *http.Request) {
	setResponseHeaders(w, r)

	userID, accessLevel, err := authenticate(r)
	if err != nil {
		writeMessage(w, "Error authenticating", http.StatusUnauthorized)
		return
	}

	resBody, err := getProfile(r.Context(), &userID)
	if err != nil {
		slog.Error("handleGetUsersCurrent: getProfile", "err", err)
		writeMessage(w, "Error getting profile", http.StatusInternalServerError)
		return
	}

	resBody.AccessLevel = &accessLevel

	marshalledResBody, err := json.Marshal(resBody)
	if err != nil {
		slog.Error("handleGetUsersCurrent: Marshal", "err", err)
		writeMessage(w, "Error encoding response", http.StatusInternalServerError)
		return
	}

	w.Write(marshalledResBody)
}

func handleGetUsersIDPosts(w http.ResponseWriter, r *http.Request) {
	setResponseHeaders(w, r)

	userID, err := strconv.Atoi(r.PathValue("id"))
	if err != nil {
		slog.Error("handleGetUsersIDPosts: Atoi", "err", err)
		writeMessage(w, "Error parsing path value", http.StatusInternalServerError)
		return
	}

	resBody := []Post{}

	rows, err := pool.Query(r.Context(), `
		SELECT 	posts.id, users.id, users.username, users.contribution,
				posts.created_at, posts.activity_at, posts.title, posts.body,
				posts.comment_count, posts.rating, posts.deleted, posts.topic_id
		FROM users
		INNER JOIN posts
		ON posts.user_id = users.id
		WHERE users.id = ($1) AND NOT deleted
		ORDER BY posts.activity_at DESC;`, userID)
	if err != nil {
		slog.Error("handleGetUsersIDPosts: Query", "err", err)
		writeMessage(w, "Error getting posts", http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	for rows.Next() {
		post := Post{Profile: &Profile{}}
		deleted := false
		err := rows.Scan(&post.ID, &post.Profile.ID, &post.Profile.Username, &post.Profile.Contribution,
			&post.CreatedAt, &post.ActivityAt, &post.Title, &post.Body,
			&post.CommentCount, &post.Rating, &deleted, &post.TopicID)
		if err != nil {
			slog.Error("handleGetPosts: Scan", "err", err)
			writeMessage(w, "Error getting posts", http.StatusInternalServerError)
			return
		}

		if deleted {
			post.Body = nil
			post.Profile = nil
		} else {
			*post.Body = truncateBody(*post.Body, 300, 5)
		}

		resBody = append(resBody, post)
	}

	if err := rows.Err(); err != nil {
		slog.Error("handleGetPosts: Err", "err", err)
		writeMessage(w, "Error getting posts", http.StatusInternalServerError)
		return
	}
	rows.Close()

	marshalledResBody, err := json.Marshal(resBody)
	if err != nil {
		slog.Error("handleGetPosts: Marshal", "err", err)
		writeMessage(w, "Error encoding response", http.StatusInternalServerError)
		return
	}

	w.Write(marshalledResBody)
}
