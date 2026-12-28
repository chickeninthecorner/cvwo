package main

import (
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"strconv"
)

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

	// === Authenticate and get ID
	id, err := authenticate(r)
	if err != nil {
		writeMessage(w, "Error authenticating", http.StatusUnauthorized)
		return
	}

	// === Get profile
	resBody, err := getProfile(r.Context(), &id)
	if err != nil {
		slog.Error("handleGetUsersCurrent: getProfile", "err", err)
		writeMessage(w, "Error getting profile", http.StatusInternalServerError)
		return
	}

	// === Encode in JSON
	marshalledResBody, err := json.Marshal(resBody)
	if err != nil {
		slog.Error("handleGetUsersCurrent: Marshal", "err", err)
		writeMessage(w, "Error encoding response", http.StatusInternalServerError)
		return
	}

	// === Respond
	w.Write(marshalledResBody)
}
