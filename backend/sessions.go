package main

import (
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"time"
)

type Credentials struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

func handlePostSessions(w http.ResponseWriter, r *http.Request) {
	setResponseHeaders(w, r)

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
		Path:     "/",
	})

	http.SetCookie(w, &http.Cookie{
		Name:     "csrf_token",
		Value:    csrfToken,
		Expires:  time.Now().Add(24 * time.Hour),
		HttpOnly: false,
		Path:     "/",
	})

	// === Store session information
	_, err = pool.Exec(r.Context(), "INSERT INTO sessions (user_id, session_token, csrf_token, expired_at) VALUES ($1, $2, $3, $4);",
		userID, sessionToken, csrfToken, time.Now().Add(24*time.Hour))
	if err != nil {
		writeMessage(w, "Error logging in", http.StatusInternalServerError)
		slog.Error("handleLogin: Exec", "err", err)
		return
	}

	// === Get profile
	resBody, err := getProfile(r.Context(), &userID)
	if err != nil {
		slog.Error("handleLogin: getProfile:", "err", err)
		writeMessage(w, "Error authenticating", http.StatusInternalServerError)
		return
	}

	// === Encode in JSON
	marshalledResBody, err := json.Marshal(resBody)
	if err != nil {
		slog.Error("handleLogin: Marshal", "err", err)
		writeMessage(w, "Error encoding response", http.StatusInternalServerError)
		return
	}

	// === Respond
	w.Write(marshalledResBody)
}

func handleDeleteSessionsCurrent(w http.ResponseWriter, r *http.Request) {
	setResponseHeaders(w, r)

	// === Get session token cookie
	reqSessionTokenCookie, err := r.Cookie("session_token")
	if err != nil {
		slog.Warn("handlePostSessions warn", "err", err)
		writeMessage(w, "Invalid session", http.StatusUnauthorized)
		return
	}

	// === Get CSRF token
	reqCSRFToken := r.Header.Get("X-CSRF-Token")

	// === Delete session
	_, err = pool.Exec(r.Context(), `
		DELETE FROM sessions
		WHERE session_token = ($1) AND csrf_token = ($2);
		`, reqSessionTokenCookie.Value, reqCSRFToken)
	if err != nil {
		slog.Warn("handlePostSessions warn", "err", err)
		writeMessage(w, "Invalid session", http.StatusUnauthorized)
		return
	}

	writeMessage(w, "Session deleted", http.StatusOK)
}
