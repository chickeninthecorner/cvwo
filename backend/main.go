package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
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

type ErrorResponseBody struct {
	Message string `json:"message"`
}

var pool *pgxpool.Pool
var authError = errors.New("Unauthorized")
var expiredError = errors.New("Session expired")

type Comment struct {
	ID         int       `json:"id"`
	UserID     int       `json:"userId"`
	Username   string    `json:"username"`
	CreatedAt  time.Time `json:"createdAt"`
	Body       string    `json:"body"`
	ReplyCount int       `json:"replyCount"`
	Replies    []Comment `json:"replies"`
}

type Post struct {
	UserID     int       `json:"userId"`
	Username   string    `json:"username"`
	CreatedAt  time.Time `json:"createdAt"`
	ActivityAt time.Time `json:"activityAt"`
	Title      string    `json:"title"`
	Body       string    `json:"body"`
	Comments   []Comment `json:"comments"`
}

type User struct {
	ID        int       `json:"id"`
	Username  string    `json:"username"`
	Rating    int       `json:"rating"`
	CreatedAt time.Time `json:"createdAt"`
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

	mux.HandleFunc("/api/register", handleRegister)
	mux.HandleFunc("/api/login", handleLogin)
	mux.HandleFunc("/api/protected", handleProtected)
	mux.HandleFunc("/api/posts/{postID}", handlePosts)
	mux.HandleFunc("/api/comments/{commentID}/replies", handleCommentReplies)
	mux.HandleFunc("/api/users/{userID}", handleUsers)

	log.Fatal(http.ListenAndServe(":8080", mux))
}

func authorize(r *http.Request) (int, error) {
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

func writeMessage(w http.ResponseWriter, message string, statusCode int) {
	w.WriteHeader(statusCode)

	resBody := ErrorResponseBody{Message: message}
	marshalledResBody, _ := json.Marshal(resBody)

	w.Header().Set("Content-Type", "application/json")
	w.Write(marshalledResBody)
}

func handleRegister(w http.ResponseWriter, r *http.Request) {
	// === Read JSON response
	byteData, _ := io.ReadAll(r.Body)

	var reqBody Credentials
	json.Unmarshal(byteData, &reqBody)

	// === Check if username exists
	var count int
	err := pool.QueryRow(r.Context(), "SELECT COUNT(*) FROM users WHERE username = ($1)", reqBody.Username).Scan(&count)
	if err != nil {
		slog.Error("Error querying database", "err", err)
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
		slog.Error("Error hashing password", "err", err)
		writeMessage(w, "Error registering", http.StatusInternalServerError)
		return
	}
	_, err = pool.Exec(r.Context(), "INSERT INTO users (username, password_hash) VALUES ($1, $2);", reqBody.Username, hashedPassword)
	if err != nil {
		slog.Error("Error inserting password to database", "err", err)
		writeMessage(w, "Error registering", http.StatusInternalServerError)
		return
	}

	writeMessage(w, "Account registered", http.StatusOK)
}

func handleLogin(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "http://localhost:5173") // cannot be * if we allow credentials
	w.Header().Set("Access-Control-Allow-Methods", "POST, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
	w.Header().Set("Access-Control-Allow-Credentials", "true")

	if r.Method != http.MethodPost {
		return
	}

	// === Read JSON response
	byteData, _ := io.ReadAll(r.Body)

	var reqBody Credentials
	json.Unmarshal(byteData, &reqBody)

	// === Validate credentials and get users id
	var dbHashedPassword string
	var userID int

	err := pool.QueryRow(r.Context(), "SELECT id, password_hash FROM users WHERE username = ($1);", reqBody.Username).
		Scan(&userID, &dbHashedPassword)
	if err != nil || !isPasswordHash(reqBody.Password, dbHashedPassword) {
		writeMessage(w, "Invalid username/password", http.StatusUnauthorized)
		return
	}

	// === Generate tokens
	sessionToken, _ := generateToken(32)
	csrfToken, _ := generateToken(32)

	// === Set browser cookies
	http.SetCookie(w, &http.Cookie{
		Name:     "session_token",
		Value:    sessionToken,
		Expires:  time.Now().Add(24 * time.Hour),
		HttpOnly: true,
	})

	http.SetCookie(w, &http.Cookie{
		Name:     "csrf_token",
		Value:    csrfToken,
		Expires:  time.Now().Add(24 * time.Hour),
		HttpOnly: false,
	})

	// === Store session information
	_, err = pool.Exec(r.Context(), "INSERT INTO sessions (user_id, session_token, csrf_token, expired_at) VALUES ($1, $2, $3, $4);",
		userID, sessionToken, csrfToken, time.Now().Add(24*time.Hour))
	if err != nil {
		writeMessage(w, "Error logging in", http.StatusInternalServerError)
		slog.Error("Error inserting session to database", "err", err)
		return
	}

	writeMessage(w, fmt.Sprintf("User ID %d authenticated", userID), http.StatusOK)
}

func handleProtected(w http.ResponseWriter, r *http.Request) {
	userID, err := authorize(r)
	if err != nil {
		writeMessage(w, err.Error(), http.StatusUnauthorized)
		return
	}

	writeMessage(w, fmt.Sprintf("User ID %d authorized", userID), http.StatusOK)
}

func handlePosts(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "GET, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")

	if r.Method != http.MethodGet {
		return
	}

	postID := r.PathValue("postID")

	// === Get post author user id
	var authorID int
	err := pool.QueryRow(r.Context(), "SELECT user_id FROM posts WHERE id = ($1)", postID).Scan(
		&authorID)
	if err != nil {
		slog.Error("Error querying database", "err", err)
		writeMessage(w, "Error querying database", http.StatusInternalServerError)
		return
	}

	var resBody Post

	// === Get post author username
	err = pool.QueryRow(r.Context(), "SELECT id, username FROM users WHERE id = ($1)", authorID).Scan(
		&resBody.UserID, &resBody.Username)
	if err != nil {
		slog.Error("Error querying database", "err", err)
		writeMessage(w, "Error querying database", http.StatusInternalServerError)
		return
	}

	// === Get post details
	err = pool.QueryRow(r.Context(),
		"SELECT created_at, activity_at, title, body FROM posts WHERE id = ($1)", postID).Scan(
		&resBody.CreatedAt, &resBody.ActivityAt, &resBody.Title, &resBody.Body)
	if err != nil {
		slog.Error("Error querying database", "err", err)
		writeMessage(w, "Error querying database", http.StatusInternalServerError)
		return
	}

	// === Get comments
	rows, err := pool.Query(r.Context(),
		"SELECT comments.id, users.id, username, comments.created_at, body, replies FROM comments INNER JOIN users ON comments.user_id = users.id WHERE post_id = ($1) AND parent_id IS NULL ORDER BY comments.created_at DESC", postID)
	if err != nil {
		slog.Error("Error querying database", "err", err)
		writeMessage(w, "Error querying database", http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	for rows.Next() {
		var comment Comment
		if err := rows.Scan(&comment.ID, &comment.UserID, &comment.Username, &comment.CreatedAt, &comment.Body, &comment.ReplyCount); err != nil {
			slog.Error("Error scanning row", "err", err)
			writeMessage(w, "Error querying database", http.StatusInternalServerError)
			return
		}
		// temp
		comment.Replies = []Comment{}

		resBody.Comments = append(resBody.Comments, comment)
	}

	if err := rows.Err(); err != nil {
		slog.Error("error reading rows", "err", err)
		return
	}
	rows.Close()

	// === Encode in JSON
	marshalledResBody, err := json.Marshal(resBody)
	if err != nil {
		slog.Error("Error marshalling response body", "err", err)
		writeMessage(w, "Error marshalling response body", http.StatusInternalServerError)
		return
	}

	// === Respond
	w.Header().Set("Content-Type", "application/json")
	_, err = w.Write(marshalledResBody)
	if err != nil {
		slog.Warn("Error writing response", "err", err)
		return
	}
}

func handleCommentReplies(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "GET, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")

	if r.Method != http.MethodGet {
		return
	}

	commentID := r.PathValue("commentID")

	// === Get replies
	var resBody []Comment
	rows, err := pool.Query(r.Context(),
		"SELECT comments.id, users.id, username, comments.created_at, body, replies FROM comments INNER JOIN users ON comments.user_id = users.id WHERE parent_id = ($1) ORDER BY comments.created_at DESC", commentID)
	if err != nil {
		slog.Error("error querying database", "err", err)
		writeMessage(w, "error querying database", http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	for rows.Next() {
		var comment Comment
		if err := rows.Scan(&comment.ID, &comment.UserID, &comment.Username, &comment.CreatedAt, &comment.Body, &comment.ReplyCount); err != nil {
			slog.Error("Error scanning row", "err", err)
			writeMessage(w, "Error querying database", http.StatusInternalServerError)
			return
		}
		// TODO
		comment.Replies = []Comment{}

		resBody = append(resBody, comment)
	}

	if err := rows.Err(); err != nil {
		slog.Error("error reading rows", "err", err)
		return
	}
	rows.Close()

	// === Encode in JSON
	marshalledResBody, err := json.Marshal(resBody)
	if err != nil {
		slog.Error("Error marshalling response body", "err", err)
		writeMessage(w, "Error marshalling response body", http.StatusInternalServerError)
		return
	}

	// === Respond
	w.Header().Set("Content-Type", "application/json")
	_, err = w.Write(marshalledResBody)
	if err != nil {
		slog.Warn("Error writing response", "err", err)
		return
	}
}

func handleUsers(w http.ResponseWriter, r *http.Request) {
	userID, err := authorize(r)

	// TODO: users should be able to get a limited profile of other users
	if err != nil || r.PathValue("userID") != fmt.Sprintf("%d", userID) {
		writeMessage(w, err.Error(), http.StatusUnauthorized)
		return
	}

	// === Get profile
	var resBody User
	err = pool.QueryRow(r.Context(), "SELECT id, username, rating, created_at FROM users WHERE id = ($1)", userID).
		Scan(&resBody.ID, &resBody.Username, &resBody.Rating, &resBody.CreatedAt)
	if err != nil {
		slog.Error("Error querying database", "err", err)
		writeMessage(w, "Error querying database", http.StatusInternalServerError)
		return
	}

	// === Encode in JSON
	marshalledResBody, err := json.Marshal(resBody)
	if err != nil {
		slog.Error("Error marshalling response body", "err", err)
		writeMessage(w, "Error marshalling response body", http.StatusInternalServerError)
		return
	}

	// === Respond
	w.Header().Set("Content-Type", "application/json")
	_, err = w.Write(marshalledResBody)
	if err != nil {
		slog.Warn("Error writing response", "err", err)
		return
	}
}
