package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"log/slog"
	"net/http"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

type Login struct {
	HashedPassword string
	SessionToken   string
	CSRFToken      string
	ExpiredAt      time.Time
}

type Credentials struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

type Message struct {
	Message string `json:"message"`
}

type ID struct {
	ID int `json:"id"`
}

var pool *pgxpool.Pool
var authError = errors.New("Unauthorized")
var expiredError = errors.New("Session expired")

type Profile struct {
	ID        int       `json:"id"`
	Username  string    `json:"username"`
	Rating    int       `json:"rating"`
	CreatedAt time.Time `json:"createdAt"`
}

type Comment struct {
	ID         int       `json:"id"`
	PostID     int       `json:"postId"`
	ParentID   *int      `json:"parentId"`
	Profile    Profile   `json:"profile"`
	CreatedAt  time.Time `json:"createdAt"`
	Body       string    `json:"body"`
	ReplyCount int       `json:"replyCount"`
	Replies    []Comment `json:"replies"`
}

type Post struct {
	ID           int       `json:"id"`
	Profile      Profile   `json:"profile"`
	CreatedAt    time.Time `json:"createdAt"`
	ActivityAt   time.Time `json:"activityAt"`
	Title        string    `json:"title"`
	Body         string    `json:"body"`
	Rating       int       `json:"rating"`
	CommentCount int       `json:"commentCount"`
	Comments     []Comment `json:"comments"`
}

type PostRating struct {
	ID     *int `json:"id"`
	UserID int  `json:"userId"`
	PostID int  `json:"postId"`
	Rating int  `json:"rating"`
}

func main() {
	connStr := "postgresql://postgres:314314@localhost:5432/cvwo"
	var err error
	pool, err = pgxpool.New(context.Background(), connStr)
	if err != nil {
		slog.Error("Error connecting to database", "err", err)
		return
	}
	fmt.Println("Connected!")
	defer pool.Close()

	mux := http.NewServeMux()

	// === Options
	mux.HandleFunc(
		"OPTIONS /api/",
		handleOptions)

	// === Sessions
	mux.HandleFunc(
		"POST /api/sessions",
		handlePostSessions)
	mux.HandleFunc(
		"DELETE /api/sessions/current",
		handleDeleteSessionsCurrent)

	// === Users
	mux.HandleFunc(
		"POST /api/users",
		handlePostUsers)
	mux.HandleFunc(
		"GET /api/users/{id}",
		handleGetUsersID)
	mux.HandleFunc(
		"GET /api/users/current",
		handleGetUsersCurrent)

	// === Posts
	mux.HandleFunc(
		"GET /api/posts",
		handleGetPosts)
	mux.HandleFunc(
		"POST /api/posts",
		handlePostPosts)
	mux.HandleFunc(
		"GET /api/posts/{id}",
		handleGetPostsID)
	mux.HandleFunc(
		"GET /api/posts/{id}/ratings/current",
		handleGetPostsIDRatingsCurrent)
	mux.HandleFunc(
		"PUT /api/posts/{id}/ratings",
		handlePutPostsIDRatings)

	// === Comments
	mux.HandleFunc(
		"POST /api/comments",
		handlePostComments)
	mux.HandleFunc(
		"GET /api/comments/{id}",
		handleGetCommentsID)

	log.Fatal(http.ListenAndServe(":8080", mux))
}

func handleOptions(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "http://localhost:5173")
	w.Header().Set("Access-Control-Allow-Methods", "OPTIONS, POST, PUT, GET, DELETE")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type, X-CSRF-Token")
	w.Header().Set("Access-Control-Allow-Credentials", "true")
}

func setResponseHeaders(w http.ResponseWriter, r *http.Request) {
	handleOptions(w, r)
	w.Header().Set("Content-Type", "application/json")
}

func authenticate(r *http.Request) (int, error) {
	// === Get session token cookie
	reqSessionTokenCookie, err := r.Cookie("session_token")
	if err != nil {
		return 0, authError
	}

	// === Get CSRF token
	reqCSRFToken := r.Header.Get("X-CSRF-Token")

	// === Verify information and validity
	var dbCSRFToken string
	var userID int
	var expiredAt time.Time
	err = pool.QueryRow(r.Context(), "SELECT user_id, csrf_token, expired_at FROM sessions WHERE session_token = ($1);", reqSessionTokenCookie.Value).
		Scan(&userID, &dbCSRFToken, &expiredAt)

	if err != nil || reqCSRFToken == "" || reqCSRFToken != dbCSRFToken {
		return 0, authError
	}
	if expiredAt.Before(time.Now()) {
		return 0, expiredError
	}

	return userID, nil
}

func getProfile(ctx context.Context, id int) (Profile, error) {
	var result Profile

	err := pool.QueryRow(ctx, "SELECT id, username, rating, created_at FROM users WHERE id = ($1)", id).
		Scan(&result.ID, &result.Username, &result.Rating, &result.CreatedAt)
	if err != nil {
		return result, fmt.Errorf("getProfile: %w", err)
	}

	return result, nil
}

func getPostDetails(ctx context.Context, id int) (Post, error) {
	// Gets post information without comments, useful for preview in home page

	var result Post

	err := pool.QueryRow(ctx, `
		SELECT 	posts.id, users.id, users.username, users.rating,
				posts.created_at, posts.activity_at, posts.title, posts.body,
				posts.comment_count, posts.rating
		FROM users
		INNER JOIN posts ON users.id = posts.user_id
		WHERE posts.id = ($1);`, id).
		Scan(&result.ID, &result.Profile.ID, &result.Profile.Username, &result.Profile.Rating,
			&result.CreatedAt, &result.ActivityAt, &result.Title, &result.Body,
			&result.CommentCount, &result.Rating)
	if err != nil {
		return result, fmt.Errorf("getPostDetails: %w", err)
	}

	return result, nil
}

func writeMessage(w http.ResponseWriter, message string, statusCode int) error {
	w.WriteHeader(statusCode)

	resBody := Message{Message: message}
	marshalledResBody, _ := json.Marshal(resBody)

	_, err := w.Write(marshalledResBody)
	if err != nil {
		return fmt.Errorf("writeMessage: %w", err)
	}

	return nil
}
