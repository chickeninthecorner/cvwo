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

func writeError(w http.ResponseWriter, message string, statusCode int) {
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
		writeError(w, "Error registering", http.StatusInternalServerError)
		return
	}
	if count != 0 {
		writeError(w, "Username in use", http.StatusBadRequest)
		return
	}

	// === Write to database
	hashedPassword, err := hashPassword(reqBody.Password)
	if err != nil {
		slog.Error("Error hashing password", "err", err)
		writeError(w, "Error registering", http.StatusInternalServerError)
		return
	}
	_, err = pool.Exec(r.Context(), "INSERT INTO users (username, password_hash) VALUES ($1, $2);", reqBody.Username, hashedPassword)
	if err != nil {
		slog.Error("Error inserting password to database", "err", err)
		writeError(w, "Error registering", http.StatusInternalServerError)
		return
	}

	w.Write([]byte("Success!!"))
}

func handleLogin(w http.ResponseWriter, r *http.Request) {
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
		writeError(w, "Invalid username/password", http.StatusUnauthorized)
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
		writeError(w, "Error logging in", http.StatusInternalServerError)
		slog.Error("Error inserting session to database", "err", err)
		return
	}

	w.Write([]byte("Success!!"))
}

func handleProtected(w http.ResponseWriter, r *http.Request) {
	userID, err := authorize(r)
	if err != nil {
		writeError(w, err.Error(), http.StatusUnauthorized)
		return
	}

	w.Write([]byte(fmt.Sprintf("Success!! User %d authorized", userID)))
}
