package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"log/slog"
	"net/http"

	"github.com/jackc/pgx/v5/pgxpool"
)

var pool *pgxpool.Pool
var authError = errors.New("Unauthenticated")
var expiredError = errors.New("Session expired")

type Message struct {
	Message string `json:"message"`
}

type ID struct {
	ID int `json:"id"`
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
	mux.HandleFunc(
		"GET /api/users/{id}/posts",
		handleGetUsersIDPosts)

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
		"DELETE /api/posts/{id}",
		handleDeletePostsID)
	mux.HandleFunc(
		"GET /api/posts/{id}/ratings/current",
		handleGetPostsIDRatingsCurrent)
	mux.HandleFunc(
		"PUT /api/posts/{id}/ratings",
		handlePutPostsIDRatings)

	// === Topics
	mux.HandleFunc(
		"GET /api/topics",
		handleGetTopics)
	mux.HandleFunc(
		"GET /api/topics/{id}",
		handleGetTopicsID)
	mux.HandleFunc(
		"GET /api/topics/{id}/posts",
		handleGetTopicsIDPosts)

	// === Comments
	mux.HandleFunc(
		"POST /api/comments",
		handlePostComments)
	mux.HandleFunc(
		"GET /api/comments/{id}",
		handleGetCommentsID)
	mux.HandleFunc(
		"DELETE /api/comments/{id}",
		handleDeleteCommentsID)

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

func getMiniProfile(ctx context.Context, id *int) (MiniProfile, error) {
	var result MiniProfile

	if id == nil {
		return result, nil
	}

	err := pool.QueryRow(ctx, "SELECT id, username FROM users WHERE id = ($1)", id).
		Scan(&result.ID, &result.Username)
	if err != nil {
		return result, fmt.Errorf("getMiniProfile: %w", err)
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
