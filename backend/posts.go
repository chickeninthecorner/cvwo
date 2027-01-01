package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
)

type Post struct {
	ID           int       `json:"id"`
	Profile      *Profile  `json:"profile"`
	TopicID      int       `json:"topicId"`
	CreatedAt    time.Time `json:"createdAt"`
	ActivityAt   time.Time `json:"activityAt"`
	Title        string    `json:"title"`
	Body         *string   `json:"body"`
	Rating       int       `json:"rating"`
	CommentCount int       `json:"commentCount"`
	Deleted      bool      `json:"deleted"`
	Comments     []Comment `json:"comments"`
}

type TopicLastPost struct {
	ID        int          `json:"id"`
	Profile   *MiniProfile `json:"profile"`
	CreatedAt time.Time    `json:"createdAt"`
	Title     string       `json:"title"`
	Deleted   bool         `json:"deleted"`
}

type PostRating struct {
	ID     *int `json:"id"`
	UserID int  `json:"userId"`
	PostID int  `json:"postId"`
	Rating int  `json:"rating"`
}

func getPostDetails(ctx context.Context, id int) (Post, error) {
	// Gets post information without comments, useful for preview in home page

	result := Post{Profile: &Profile{}}
	deleted := false

	err := pool.QueryRow(ctx, `
		SELECT 	posts.id, users.id, users.username, users.contribution,
				posts.created_at, posts.activity_at, posts.title, posts.body,
				posts.comment_count, posts.rating, posts.deleted, posts.topic_id,
				posts.deleted
		FROM posts
		LEFT JOIN users ON users.id = posts.user_id
		WHERE posts.id = ($1);`, id).
		Scan(&result.ID, &result.Profile.ID, &result.Profile.Username, &result.Profile.Contribution,
			&result.CreatedAt, &result.ActivityAt, &result.Title, &result.Body,
			&result.CommentCount, &result.Rating, &deleted, &result.TopicID,
			&result.Deleted)
	if err != nil {
		return result, fmt.Errorf("getPostDetails: %w", err)
	}

	if deleted {
		result.Body = nil
		result.Profile = nil
	} else {
		*result.Body = truncateBody(*result.Body, 300, 5)
	}

	return result, nil
}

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
		SELECT 	posts.id, users.id, users.username, users.contribution,
				posts.created_at, posts.activity_at, posts.title, posts.body,
				posts.comment_count, posts.rating, posts.deleted, posts.topic_id
		FROM users
		INNER JOIN posts
		ON posts.user_id = users.id
		WHERE posts.title LIKE CONCAT('%', ($1)::text ,'%') 
		AND NOT posts.deleted
		ORDER BY posts.activity_at DESC;`, search)
	if err != nil {
		slog.Error("handleGetPosts: Query", "err", err)
		writeMessage(w, "Error getting posts", http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	for rows.Next() {
		post := Post{Profile: &Profile{}}

		err := rows.Scan(&post.ID, &post.Profile.ID, &post.Profile.Username, &post.Profile.Contribution,
			&post.CreatedAt, &post.ActivityAt, &post.Title, &post.Body,
			&post.CommentCount, &post.Rating, &post.Deleted, &post.TopicID)
		if err != nil {
			slog.Error("handleGetPosts: Scan", "err", err)
			writeMessage(w, "Error getting posts", http.StatusInternalServerError)
			return
		}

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

	userID, _, err := authenticate(r)
	if err != nil {
		writeMessage(w, "Error authenticating", http.StatusUnauthorized)
		return
	}

	byteData, _ := io.ReadAll(r.Body)

	var reqBody Post
	json.Unmarshal(byteData, &reqBody)

	reqBody.Title = strings.ReplaceAll(reqBody.Title, "\n", "")

	if len([]rune(reqBody.Title)) < 10 {
		writeMessage(w, "Title must have at least 10 characters!", http.StatusBadRequest)
		return
	}
	if len([]rune(*reqBody.Body)) < 10 {
		writeMessage(w, "Body must have at least 10 characters!", http.StatusBadRequest)
		return
	}

	tx, err := pool.Begin(r.Context())
	if err != nil {
		slog.Error("handlePostPosts: Begin", "err", err)
		writeMessage(w, "Error submitting post", http.StatusInternalServerError)
		return
	}
	defer tx.Rollback(r.Context())

	// === Add post
	var postID int
	err = tx.QueryRow(r.Context(), `
		INSERT INTO posts (user_id, topic_id, title, body)
		VALUES ($1, $2, $3, $4)
		RETURNING id;`, userID, reqBody.TopicID, reqBody.Title, reqBody.Body).
		Scan(&postID)
	if err != nil {
		slog.Error("handlePostPosts: Scan", "err", err)
		writeMessage(w, "Error submitting post", http.StatusInternalServerError)
		return
	}

	// === Update topic information
	_, err = tx.Exec(r.Context(), `
		UPDATE topics
		SET post_count = post_count + 1
		WHERE id = ($1);`, reqBody.TopicID)
	if err != nil {
		slog.Error("handlePostPosts: Exec", "err", err)
		writeMessage(w, "Error submitting post", http.StatusInternalServerError)
		return
	}

	err = tx.Commit(context.Background())
	if err != nil {
		slog.Error("handlePostPosts: Commit", "err", err)
		writeMessage(w, "Error submitting post", http.StatusInternalServerError)
		return
	}

	resBody := ID{ID: postID}

	marshalledResBody, err := json.Marshal(resBody)
	if err != nil {
		slog.Error("handlePostPosts: Marshal", "err", err)
		writeMessage(w, "Error encoding response", http.StatusInternalServerError)
		return
	}

	w.Write(marshalledResBody)
}

func handleDeletePostsID(w http.ResponseWriter, r *http.Request) {
	setResponseHeaders(w, r)

	userID, accessLevel, err := authenticate(r)
	if err != nil {
		writeMessage(w, "Error authenticating", http.StatusUnauthorized)
		return
	}

	postID, err := strconv.Atoi(r.PathValue("id"))
	if err != nil {
		slog.Error("handleDeletePostsID: Atoi", "err", err)
		writeMessage(w, "Error parsing path value", http.StatusInternalServerError)
		return
	}

	var postAuthorID int
	var topicID int
	err = pool.QueryRow(r.Context(), `
		SELECT user_id, topic_id
		FROM posts
		WHERE id = ($1)`, postID).
		Scan(&postAuthorID, &topicID)
	if err != nil {
		slog.Error("handleDeletePostsID: Scan", "err", err)
		writeMessage(w, "Error deleting post", http.StatusInternalServerError)
		return
	}
	if userID != postAuthorID && accessLevel != "admin" {
		writeMessage(w, "Cannot delete a post you didn't create", http.StatusUnauthorized)
		return
	}

	tx, err := pool.Begin(r.Context())
	if err != nil {
		slog.Error("handleDeletePostsID: Begin", "err", err)
		writeMessage(w, "Error deleting post", http.StatusInternalServerError)
		return
	}
	defer tx.Rollback(r.Context())

	_, err = tx.Exec(r.Context(), `
		UPDATE posts
		SET deleted = TRUE
		WHERE id = ($1)`, postID)
	if err != nil {
		slog.Error("handleDeletePostsID: Exec", "err", err)
		writeMessage(w, "Error deleting post", http.StatusInternalServerError)
		return
	}

	// === Update topic information
	_, err = tx.Exec(r.Context(), `
		UPDATE topics
		SET post_count = post_count - 1
		WHERE id = ($1)`, topicID)
	if err != nil {
		slog.Error("handleDeletePostsID: Exec", "err", err)
		writeMessage(w, "Error deleting post", http.StatusInternalServerError)
		return
	}

	err = tx.Commit(r.Context())
	if err != nil {
		slog.Error("handleDeletePostsID: Commit", "err", err)
		writeMessage(w, "Error deleting post", http.StatusInternalServerError)
		return
	}
}

func handleGetPostsID(w http.ResponseWriter, r *http.Request) {
	setResponseHeaders(w, r)

	// === Get post postID
	postID, err := strconv.Atoi(r.PathValue("id"))
	if err != nil {
		slog.Error("handleGetPostsID: Atoi", "err", err)
		writeMessage(w, "Error parsing path value", http.StatusInternalServerError)
		return
	}

	// === Get post details
	resBody, err := getPostDetails(r.Context(), postID)
	if err != nil {
		slog.Error("handleGetPostsID: getPostDetails", "err", err)
		writeMessage(w, "Error getting post details", http.StatusInternalServerError)
		return
	}

	// === Get comments
	resBody.Comments = []Comment{}

	rows, err := pool.Query(r.Context(), `
	WITH RECURSIVE tree AS (
		SELECT 	comments.id, comments.post_id, comments.parent_id, comments.created_at, 
				comments.reply_count, comments.deleted, 0 AS depth,
				CASE WHEN comments.deleted THEN NULL ELSE comments.body END,
				CASE WHEN comments.deleted THEN NULL ELSE json_build_object(
					'id', users.id,
					'username', users.username
				) END
		FROM comments
		INNER JOIN users
		ON comments.user_id = users.id
		WHERE post_id = ($1) AND parent_id IS NULL AND NOT (comments.deleted AND comments.reply_count = 0)

		UNION ALL

		SELECT 	comments.id, comments.post_id, comments.parent_id, comments.created_at,
				comments.reply_count, comments.deleted, tree.depth + 1,
				CASE WHEN comments.deleted THEN NULL ELSE comments.body END,
				CASE WHEN comments.deleted THEN NULL ELSE json_build_object(
					'id', users.id,
					'username', users.username
				) END
		FROM comments
		INNER JOIN users
		ON comments.user_id = users.id
		INNER JOIN tree
		ON comments.parent_id = tree.id
		WHERE tree.depth < 2 AND NOT (comments.deleted AND comments.reply_count = 0)
	)
	SELECT * FROM tree;`, postID)
	if err != nil {
		slog.Error("handleGetPostsID: Query", "err", err)
		writeMessage(w, "Error getting comments", http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	for rows.Next() {
		var comment Comment
		var _depth int
		err := rows.Scan(&comment.ID, &comment.PostID, &comment.ParentID, &comment.CreatedAt,
			&comment.ReplyCount, &comment.Deleted, &_depth, &comment.Body, &comment.Profile)
		if err != nil {
			slog.Error("handleGetPostsID: Scan", "err", err)
			writeMessage(w, "Error getting comments", http.StatusInternalServerError)
			return
		}

		resBody.Comments = append(resBody.Comments, comment)
	}

	if err := rows.Err(); err != nil {
		slog.Error("handleGetPostsID: Err", "err", err)
		writeMessage(w, "Error getting comments", http.StatusInternalServerError)
		return
	}
	rows.Close()

	marshalledResBody, err := json.Marshal(resBody)
	if err != nil {
		slog.Error("handleGetPostsID: Marshal", "err", err)
		writeMessage(w, "Error encoding response", http.StatusInternalServerError)
		return
	}

	w.Write(marshalledResBody)
}

func handlePutPostsIDRatings(w http.ResponseWriter, r *http.Request) {
	setResponseHeaders(w, r)

	userID, _, err := authenticate(r)
	if err != nil {
		writeMessage(w, "Error authenticating", http.StatusUnauthorized)
		return
	}

	byteData, _ := io.ReadAll(r.Body)

	var reqBody PostRating
	json.Unmarshal(byteData, &reqBody)

	if reqBody.Rating > 1 || reqBody.Rating < -1 {
		writeMessage(w, "Error rating post", http.StatusBadRequest)
		return
	}

	postID, err := strconv.Atoi(r.PathValue("id"))
	if err != nil {
		slog.Error("handlePutPostsIDRatings: Atoi", "err", err)
		writeMessage(w, "Error parsing path value", http.StatusInternalServerError)
		return
	}

	var postAuthorID int
	var deleted bool
	err = pool.QueryRow(r.Context(), `
		SELECT user_id, deleted
		FROM posts
		WHERE id = ($1)`, postID).Scan(&postAuthorID, &deleted)
	if err != nil {
		slog.Error("handlePutPostsIDRatings: Begin", "err", err)
		writeMessage(w, "Error rating post", http.StatusInternalServerError)
		return
	}

	if userID == postAuthorID {
		writeMessage(w, "Cannot rate your own post", http.StatusBadRequest)
		return
	}

	tx, err := pool.Begin(r.Context())
	if err != nil {
		slog.Error("handlePutPostsIDRatings: Begin", "err", err)
		writeMessage(w, "Error rating post", http.StatusInternalServerError)
		return
	}
	defer tx.Rollback(r.Context())

	var ratingID *int
	var rating int

	err = tx.QueryRow(r.Context(), `
		SELECT id, rating
		FROM post_ratings
		WHERE user_id = ($1) AND post_id = ($2)`, userID, postID).
		Scan(&ratingID, &rating)
	if errors.Is(err, pgx.ErrNoRows) {
		rating = 0
	} else if err != nil {
		slog.Error("handlePutPostsIDRatings: QueryRow", "err", err)
		writeMessage(w, "Error rating post", http.StatusInternalServerError)
		return
	}

	_, err = tx.Exec(r.Context(), `
		DELETE FROM post_ratings
		WHERE user_id = ($1) AND post_id = ($2)`, userID, postID)
	if err != nil {
		slog.Error("handlePutPostsIDRatings: Exec", "err", err)
		writeMessage(w, "Error rating post", http.StatusInternalServerError)
		return
	}

	_, err = tx.Exec(r.Context(), `
		UPDATE posts
		SET rating = rating - ($1)
		WHERE id = ($2)`, rating-reqBody.Rating, postID)
	if err != nil {
		slog.Error("handlePutPostsIDRatings: Exec", "err", err)
		writeMessage(w, "Error rating post", http.StatusInternalServerError)
		return
	}

	// Don't change user contribution score if post was deleted
	if !deleted {
		_, err = tx.Exec(r.Context(), `
			UPDATE users
			SET contribution = contribution - ($1)
			WHERE id = ($2)`, rating-reqBody.Rating, postAuthorID)
		if err != nil {
			slog.Error("handlePutPostsIDRatings: Exec", "err", err)
			writeMessage(w, "Error rating post", http.StatusInternalServerError)
			return
		}
	}

	if reqBody.Rating != 0 {
		_, err = tx.Exec(r.Context(), `
			INSERT INTO post_ratings
			(user_id, post_id, rating)
			VALUES (($1), ($2), ($3))
			`, userID, postID, reqBody.Rating)
		if err != nil {
			slog.Error("handlePutPostsIDRatings: Scan", "err", err)
			writeMessage(w, "Error rating post", http.StatusInternalServerError)
			return
		}
	}

	err = tx.Commit(r.Context())
	if err != nil {
		slog.Error("handlePutPostsIDRatings: Commit", "err", err)
		writeMessage(w, "Error rating post", http.StatusInternalServerError)
		return
	}
}

func handleGetPostsIDRatingsCurrent(w http.ResponseWriter, r *http.Request) {
	setResponseHeaders(w, r)

	userID, _, err := authenticate(r)
	if err != nil {
		writeMessage(w, "Error authenticating", http.StatusUnauthorized)
		return
	}

	postID, err := strconv.Atoi(r.PathValue("id"))
	if err != nil {
		slog.Error("handleGetPostsIDRatingsCurrent: Atoi", "err", err)
		writeMessage(w, "Error parsing path value", http.StatusInternalServerError)
		return
	}

	resBody := PostRating{UserID: userID, PostID: postID}

	err = pool.QueryRow(r.Context(), `
		SELECT id, rating
		FROM post_ratings
		WHERE user_id = ($1) AND post_id = ($2);
		`, userID, postID).
		Scan(&resBody.ID, &resBody.Rating)
	if errors.Is(err, pgx.ErrNoRows) {
		resBody.ID = nil
		resBody.Rating = 0
	} else if err != nil {
		slog.Error("handleGetPostsIDRatingsCurrent: Scan", "err", err)
		writeMessage(w, "Error getting post rating", http.StatusInternalServerError)
		return
	}

	marshalledResBody, err := json.Marshal(resBody)
	if err != nil {
		slog.Error("handleGetPostsIDRatingsCurrent: Marshal", "err", err)
		writeMessage(w, "Error encoding response", http.StatusInternalServerError)
		return
	}

	w.Write(marshalledResBody)
}
