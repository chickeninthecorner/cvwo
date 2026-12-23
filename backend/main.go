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
	"strconv"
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

type Profile struct {
	ID        int       `json:"id"`
	Username  string    `json:"username"`
	Rating    int       `json:"rating"`
	CreatedAt time.Time `json:"createdAt"`
}

type Comment struct {
	ID         int       `json:"id"`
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
	CommentCount int       `json:"commentCount"`
	Comments     []Comment `json:"comments"`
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

	mux.HandleFunc("/api/signup", handleSignup)
	mux.HandleFunc("/api/login", handleLogin)
	mux.HandleFunc("/api/logout", handleLogout)
	mux.HandleFunc("/api/protected", handleProtected)
	mux.HandleFunc("/api/posts", handlePosts)
	mux.HandleFunc("/api/posts/{postID}", handlePost)
	mux.HandleFunc("/api/posts/{postID}/comment", handlePostComment)
	mux.HandleFunc("/api/comments/{commentID}", handleComment)
	mux.HandleFunc("/api/users/{userID}", handleUsers)
	mux.HandleFunc("/api/authprofile", handleAuthProfile)

	log.Fatal(http.ListenAndServe(":8080", mux))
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
				posts.comment_count
		FROM users
		INNER JOIN posts ON users.id = posts.user_id
		WHERE posts.id = ($1);`, id).
		Scan(&result.ID, &result.Profile.ID, &result.Profile.Username, &result.Profile.Rating,
			&result.CreatedAt, &result.ActivityAt, &result.Title, &result.Body,
			&result.CommentCount)
	if err != nil {
		return result, fmt.Errorf("getPostDetails: %w", err)
	}

	return result, nil
}

func writeMessage(w http.ResponseWriter, message string, statusCode int) error {
	w.WriteHeader(statusCode)

	resBody := ErrorResponseBody{Message: message}
	marshalledResBody, _ := json.Marshal(resBody)

	_, err := w.Write(marshalledResBody)
	if err != nil {
		return fmt.Errorf("writeMessage: %w", err)
	}

	return nil
}

func handleSignup(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "http://localhost:5173") // cannot be * if we allow credentials
	w.Header().Set("Access-Control-Allow-Methods", "POST, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")

	if r.Method != http.MethodPost {
		return
	}

	w.Header().Set("Content-Type", "application/json")

	// === Read JSON response
	byteData, _ := io.ReadAll(r.Body)

	var reqBody Credentials
	json.Unmarshal(byteData, &reqBody)

	// === Check if username exists
	var count int
	err := pool.QueryRow(r.Context(), "SELECT COUNT(*) FROM users WHERE username = ($1)", reqBody.Username).Scan(&count)
	if err != nil {
		slog.Error("handleRegister: Scan", "err", err)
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
		slog.Error("handleRegister: hashPassword", "err", err)
		writeMessage(w, "Error registering", http.StatusInternalServerError)
		return
	}
	_, err = pool.Exec(r.Context(), "INSERT INTO users (username, password_hash) VALUES ($1, $2);", reqBody.Username, hashedPassword)
	if err != nil {
		slog.Error("handleRegister: Exec", "err", err)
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

	w.Header().Set("Content-Type", "application/json")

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
	resBody, err := getProfile(r.Context(), userID)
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

func handleLogout(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "http://localhost:5173") // cannot be * if we allow credentials
	w.Header().Set("Access-Control-Allow-Methods", "GET, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type, X-CSRF-Token")
	w.Header().Set("Access-Control-Allow-Credentials", "true")

	if r.Method != http.MethodGet {
		return
	}

	w.Header().Set("Content-Type", "application/json")

	// === Get session token cookie
	reqSessionTokenCookie, err := r.Cookie("session_token")
	if err != nil {
		slog.Warn("handleLogout warn", "err", err)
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
		slog.Warn("handleLogout warn", "err", err)
		writeMessage(w, "Invalid session", http.StatusUnauthorized)
		return
	}

	writeMessage(w, "Session deleted", http.StatusOK)
}

func handleProtected(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	userID, err := authenticate(r)
	if err != nil {
		writeMessage(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	writeMessage(w, fmt.Sprintf("User ID %d authorized", userID), http.StatusOK)
}

func handlePost(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "GET, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")

	if r.Method != http.MethodGet {
		return
	}

	w.Header().Set("Content-Type", "application/json")

	postID, err := strconv.Atoi(r.PathValue("postID"))
	if err != nil {
		slog.Error("handlePosts: Atoi", "err", err)
		writeMessage(w, "Error parsing path value", http.StatusInternalServerError)
		return
	}

	// === Get post details
	resBody, err := getPostDetails(r.Context(), postID)
	if err != nil {
		slog.Error("handlePosts: getPostDetails", "err", err)
		writeMessage(w, "Error getting post details", http.StatusInternalServerError)
		return
	}

	// === Get comments
	resBody.Comments = []Comment{}

	rows, err := pool.Query(r.Context(), `
			SELECT comments.id, users.id, comments.created_at, body, reply_count 
			FROM comments 
			INNER JOIN users
			ON comments.user_id = users.id
			WHERE post_id = ($1) AND parent_id IS NULL 
			ORDER BY comments.created_at DESC;`, postID)
	if err != nil {
		slog.Error("handlePosts: Query", "err", err)
		writeMessage(w, "Error getting comments", http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	for rows.Next() {
		var userID int
		var comment Comment
		if err := rows.Scan(&comment.ID, &userID, &comment.CreatedAt, &comment.Body, &comment.ReplyCount); err != nil {
			slog.Error("handlePosts: Scan", "err", err)
			writeMessage(w, "Error getting comments", http.StatusInternalServerError)
			return
		}
		comment.Profile, err = getProfile(r.Context(), userID)
		if err != nil {
			slog.Error("handlePosts: getProfile", "err", err)
			writeMessage(w, "Error getting comments", http.StatusInternalServerError)
			return
		}
		// temp
		comment.Replies = []Comment{}

		resBody.Comments = append(resBody.Comments, comment)
	}

	if err := rows.Err(); err != nil {
		slog.Error("handlePosts: Err", "err", err)
		return
	}
	rows.Close()

	// === Encode in JSON
	marshalledResBody, err := json.Marshal(resBody)
	if err != nil {
		slog.Error("handlePosts: Marshal", "err", err)
		writeMessage(w, "Error encoding response", http.StatusInternalServerError)
		return
	}

	// === Respond
	w.Write(marshalledResBody)
}

func handlePosts(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "GET, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")

	if r.Method != http.MethodGet {
		return
	}

	w.Header().Set("Content-Type", "application/json")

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
		slog.Error("handlePostsNoID: Query", "err", err)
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
			slog.Error("handlePostsNoID: Scan", "err", err)
			writeMessage(w, "Error getting posts", http.StatusInternalServerError)
			return
		}

		post.Body = truncateRunes(post.Body, 50)

		resBody = append(resBody, post)
	}

	if err := rows.Err(); err != nil {
		slog.Error("handlePostsNoID: Err", "err", err)
		writeMessage(w, "Error getting posts", http.StatusInternalServerError)
		return
	}
	rows.Close()

	// === Encode in JSON
	marshalledResBody, err := json.Marshal(resBody)
	if err != nil {
		slog.Error("handlePostsNoID: Marshal", "err", err)
		writeMessage(w, "Error encoding response", http.StatusInternalServerError)
		return
	}

	// === Respond
	w.Write(marshalledResBody)
}

func handlePostComment(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "http://localhost:5173") // cannot be * if we allow credentials
	w.Header().Set("Access-Control-Allow-Methods", "POST, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type, X-CSRF-Token")
	w.Header().Set("Access-Control-Allow-Credentials", "true")

	if r.Method != http.MethodPost {
		return
	}

	w.Header().Set("Content-Type", "application/json")

	// === Authenticate and get user ID
	userID, err := authenticate(r)
	if err != nil {
		writeMessage(w, "Error authenticating", http.StatusUnauthorized)
		return
	}

	// === Get post ID
	postID, err := strconv.Atoi(r.PathValue("postID"))
	if err != nil {
		slog.Error("handlePostsComment: Atoi", "err", err)
		writeMessage(w, "Error parsing path value", http.StatusInternalServerError)
		return
	}

	// === Read JSON response
	byteData, _ := io.ReadAll(r.Body)

	var reqBody Comment
	json.Unmarshal(byteData, &reqBody)

	// === Begin transaction
	tx, err := pool.Begin(r.Context())
	if err != nil {
		slog.Error("handlePostsComment: Begin", "err", err)
		writeMessage(w, "Error posting comment", http.StatusInternalServerError)
		return
	}
	defer tx.Rollback(r.Context())

	// === Insert comments
	_, err = tx.Exec(r.Context(), `
		INSERT INTO comments (
			post_id,
			user_id,
			body)
		VALUES ($1, $2, $3);`, postID, userID, reqBody.Body)
	if err != nil {
		slog.Error("handlePostsComment: Exec", "err", err)
		writeMessage(w, "Error posting comment", http.StatusInternalServerError)
		return
	}

	// === Update post infromation
	_, err = tx.Exec(r.Context(), `
		UPDATE posts 
		SET	comment_count = comment_count + 1,
			activity_at = now()
		WHERE id = ($1);`, postID)
	if err != nil {
		slog.Error("handlePostsComment: Exec", "err", err)
		writeMessage(w, "Error posting comment", http.StatusInternalServerError)
		return
	}

	// === Commit
	err = tx.Commit(context.Background())
	if err != nil {
		slog.Error("handlePostsComment: Commit", "err", err)
		writeMessage(w, "Error posting comment", http.StatusInternalServerError)
		return
	}

	writeMessage(w, "Successfully posted comment", http.StatusOK)
}

func handleComment(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "GET, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")

	if r.Method != http.MethodGet {
		return
	}

	w.Header().Set("Content-Type", "application/json")

	commentID := r.PathValue("commentID")

	// === Get replies
	resBody := []Comment{}
	rows, err := pool.Query(r.Context(), `
		SELECT 	comments.id, comments.created_at, comments.body, comments.reply_count,
				users.id, users.username, users.rating, users.created_at
		FROM comments
		INNER JOIN users ON users.id = comments.user_id
		WHERE comments.parent_id = $1
		ORDER BY comments.created_at DESC`, commentID)
	if err != nil {
		slog.Error("handleCommentReplies: Query", "commentID", commentID, "err", err)
		writeMessage(w, "Error getting replies", http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	for rows.Next() {
		var comment Comment
		err := rows.Scan(
			&comment.ID, &comment.CreatedAt, &comment.Body, &comment.ReplyCount,
			&comment.Profile.ID, &comment.Profile.Username, &comment.Profile.Rating, &comment.Profile.CreatedAt,
		)
		if err != nil {
			slog.Error("handleCommentReplies: Scan", "commentID", commentID, "err", err)
			writeMessage(w, "Error getting replies", http.StatusInternalServerError)
			return
		}
		// TODO
		comment.Replies = []Comment{}

		resBody = append(resBody, comment)
	}

	if err := rows.Err(); err != nil {
		slog.Error("handleCommentReplies: Err", "err", err)
		writeMessage(w, "Error getting replies", http.StatusInternalServerError)
		return
	}
	rows.Close()

	// === Encode in JSON
	marshalledResBody, err := json.Marshal(resBody)
	if err != nil {
		slog.Error("handleCommentReplies: Marshal", "err", err)
		writeMessage(w, "Error encoding response", http.StatusInternalServerError)
		return
	}

	// === Respond
	w.Write(marshalledResBody)
}

func handleUsers(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "GET, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")

	if r.Method != http.MethodGet {
		return
	}

	w.Header().Set("Content-Type", "application/json")

	userID, err := strconv.Atoi(r.PathValue("userID"))
	if err != nil {
		slog.Error("handleUsers: Atoi", "err", err)
		writeMessage(w, "Error parsing path value", http.StatusInternalServerError)
		return
	}

	// === Get profile
	resBody, err := getProfile(r.Context(), userID)
	if err != nil {
		slog.Error("handleUsers: getProfile", "err", err)
		writeMessage(w, "Error getting profile", http.StatusInternalServerError)
		return
	}

	// === Encode in JSON
	marshalledResBody, err := json.Marshal(resBody)
	if err != nil {
		slog.Error("handleUsers: Marshal", "err", err)
		writeMessage(w, "Error encoding response", http.StatusInternalServerError)
		return
	}

	// === Respond
	w.Write(marshalledResBody)
}

func handleAuthProfile(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "http://localhost:5173")
	w.Header().Set("Access-Control-Allow-Methods", "GET, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type, X-CSRF-Token")
	w.Header().Set("Access-Control-Allow-Credentials", "true")

	if r.Method != http.MethodGet {
		return
	}

	w.Header().Set("Content-Type", "application/json")

	// === Authenticate and get ID
	userID, err := authenticate(r)
	if err != nil {
		writeMessage(w, "Error authenticating", http.StatusUnauthorized)
		return
	}

	// === Get profile
	resBody, err := getProfile(r.Context(), userID)
	if err != nil {
		slog.Error("handleAuthProfile: getProfile", "err", err)
		writeMessage(w, "Error getting profile", http.StatusInternalServerError)
		return
	}

	// === Encode in JSON
	marshalledResBody, err := json.Marshal(resBody)
	if err != nil {
		slog.Error("handleAuthProfile: Marshal", "err", err)
		writeMessage(w, "Error encoding response", http.StatusInternalServerError)
		return
	}

	// === Respond
	w.Write(marshalledResBody)
}
