package main

import (
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"time"

	"github.com/jackc/pgx/v5"
)

type Comment struct {
	ID         int          `json:"id"`
	PostID     int          `json:"postId"`
	ParentID   *int         `json:"parentId"`
	Profile    *MiniProfile `json:"profile"`
	CreatedAt  time.Time    `json:"createdAt"`
	Body       *string      `json:"body"`
	ReplyCount int          `json:"replyCount"`
	Deleted    bool         `json:"deleted"`
}

func handlePostComments(w http.ResponseWriter, r *http.Request) {
	setResponseHeaders(w, r)

	// === Authenticate and get user userID
	userID, _, err := authenticate(r)
	if err != nil {
		writeMessage(w, "Error authenticating", http.StatusUnauthorized)
		return
	}

	// === Read JSON response
	byteData, _ := io.ReadAll(r.Body)

	var reqBody Comment
	json.Unmarshal(byteData, &reqBody)

	// === Check if comment is allowed
	if len([]rune(*reqBody.Body)) < 10 {
		writeMessage(w, "A comment must have at least 10 characters", http.StatusBadRequest)
		return
	}

	tx, err := pool.Begin(r.Context())
	if err != nil {
		slog.Error("handlePostComments: Begin", "err", err)
		writeMessage(w, "Error posting comment", http.StatusInternalServerError)
		return
	}
	defer tx.Rollback(r.Context())

	if reqBody.ParentID != nil {
		var deleted bool
		err = pool.QueryRow(r.Context(), `
			SELECT deleted
			FROM comments
			WHERE id = ($1);`, reqBody.ParentID).Scan(&deleted)
		if errors.Is(err, pgx.ErrNoRows) {
			writeMessage(w, "Parent comment doesn't exist", http.StatusNotFound)
			return
		} else if err != nil {
			slog.Error("handlePostComments: Exec", "err", err)
			writeMessage(w, "Error posting comment", http.StatusInternalServerError)
			return
		}

		if deleted {
			writeMessage(w, "Cannot reply to a deleted comment", http.StatusBadRequest)
			return
		}
	}

	var commentID int
	err = tx.QueryRow(r.Context(), `
		INSERT INTO comments (
			post_id,
			parent_id,
			user_id,
			body)
		VALUES ($1, $2, $3, $4)
		RETURNING id;`, reqBody.PostID, reqBody.ParentID, userID, reqBody.Body).Scan(&commentID)
	if err != nil {
		slog.Error("handlePostComments: Exec", "err", err)
		writeMessage(w, "Error posting comment", http.StatusInternalServerError)
		return
	}

	var topicID int
	err = tx.QueryRow(r.Context(), `
		SELECT topic_id
		FROM posts
		WHERE id = ($1);`, reqBody.PostID).Scan(&topicID)
	if err != nil {
		slog.Error("handlePostComments: QueryRow", "err", err)
		writeMessage(w, "Error posting comment", http.StatusInternalServerError)
		return
	}

	// === Update parent comment information
	if reqBody.ParentID != nil {
		_, err = tx.Exec(r.Context(), `
			UPDATE comments 
			SET	reply_count = reply_count + 1
			WHERE id = ($1);`, reqBody.ParentID)
		if err != nil {
			slog.Error("handlePostComments: Exec", "err", err)
			writeMessage(w, "Error posting comment", http.StatusInternalServerError)
			return
		}
	}

	// === Update post infromation
	_, err = tx.Exec(r.Context(), `
		UPDATE posts 
		SET	comment_count = comment_count + 1,
			activity_at = now()
		WHERE id = ($1);`, reqBody.PostID)
	if err != nil {
		slog.Error("handlePostComments: Exec", "err", err)
		writeMessage(w, "Error posting comment", http.StatusInternalServerError)
		return
	}

	// === Update topic information
	// _, err = tx.Exec(r.Context(), `
	// 	UPDATE topics
	// 	SET	activity_at = now()
	// 	WHERE id = ($1);`, topicID)
	// if err != nil {
	// 	slog.Error("handlePostComments: Exec", "err", err)
	// 	writeMessage(w, "Error posting comment", http.StatusInternalServerError)
	// 	return
	// }

	// === Commit
	err = tx.Commit(r.Context())
	if err != nil {
		slog.Error("handlePostComments: Commit", "err", err)
		writeMessage(w, "Error posting comment", http.StatusInternalServerError)
		return
	}

	// === Prepare response
	resBody := ID{ID: commentID}

	// === Encode in JSON
	marshalledResBody, err := json.Marshal(resBody)
	if err != nil {
		slog.Error("handlePostComments: Marshal", "err", err)
		writeMessage(w, "Error encoding response", http.StatusInternalServerError)
		return
	}

	// === Respond
	w.Write(marshalledResBody)
}

func handleGetCommentsID(w http.ResponseWriter, r *http.Request) {
	setResponseHeaders(w, r)

	// === Get comment commentID
	commentID := r.PathValue("id")

	// === Get replies
	resBody := []Comment{}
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
			WHERE parent_id = ($1) AND NOT (comments.deleted AND comments.reply_count = 0)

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
		SELECT * FROM tree;`, commentID)
	if err != nil {
		slog.Error("handleGetCommentsID: Query", "commentID", commentID, "err", err)
		writeMessage(w, "Error getting replies", http.StatusInternalServerError)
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

		resBody = append(resBody, comment)
	}

	if err := rows.Err(); err != nil {
		slog.Error("handleGetPostsID: Err", "err", err)
		writeMessage(w, "Error getting comments", http.StatusInternalServerError)
		return
	}
	rows.Close()

	marshalledResBody, err := json.Marshal(resBody)
	if err != nil {
		slog.Error("handleGetCommentsID: Marshal", "err", err)
		writeMessage(w, "Error encoding response", http.StatusInternalServerError)
		return
	}

	w.Write(marshalledResBody)
}

func handleDeleteCommentsID(w http.ResponseWriter, r *http.Request) {
	setResponseHeaders(w, r)

	userID, accessLevel, err := authenticate(r)
	if err != nil {
		writeMessage(w, "Error authenticating", http.StatusUnauthorized)
		return
	}

	commentID := r.PathValue("id")

	var postAuthorID int
	var postID int
	var commentParentID *int

	err = pool.QueryRow(r.Context(), `
		SELECT user_id, post_id, parent_id
		FROM comments
		WHERE id = $1`, commentID).Scan(&postAuthorID, &postID, &commentParentID)
	if errors.Is(err, pgx.ErrNoRows) {
		writeMessage(w, "Comment doesn't exist", http.StatusNotFound)
		return
	} else if err != nil {
		slog.Error("handleDeleteCommentsID: Scan", "err", err)
		writeMessage(w, "Error deleting comment", http.StatusInternalServerError)
		return
	}

	if userID != postAuthorID && accessLevel != "admin" {
		writeMessage(w, "Cannot delete a comment you didn't create", http.StatusUnauthorized)
		return
	}

	tx, err := pool.Begin(r.Context())
	if err != nil {
		slog.Error("handleDeleteCommentsID: Begin", "err", err)
		writeMessage(w, "Error deleting comment", http.StatusInternalServerError)
		return
	}
	defer tx.Rollback(r.Context())

	_, err = tx.Exec(r.Context(), `
		UPDATE comments
		SET deleted = TRUE
		WHERE id = ($1)`, commentID)
	if err != nil {
		slog.Error("handleDeleteCommentsID: Exec", "err", err)
		writeMessage(w, "Error deleting comment", http.StatusInternalServerError)
		return
	}

	// === Update parent comment information
	if commentParentID != nil {
		_, err = tx.Exec(r.Context(), `
		UPDATE comments
		SET reply_count = reply_count - 1
		WHERE id = ($1)`, commentParentID)
		if err != nil {
			slog.Error("handleDeleteCommentsID: Exec", "err", err)
			writeMessage(w, "Error deleting comment", http.StatusInternalServerError)
			return
		}
	}

	// === Update post information
	_, err = tx.Exec(r.Context(), `
		UPDATE posts
		SET comment_count = comment_count - 1
		WHERE id = ($1)`, postID)
	if err != nil {
		slog.Error("handleDeleteCommentsID: Exec", "err", err)
		writeMessage(w, "Error deleting comment", http.StatusInternalServerError)
		return
	}

	err = tx.Commit(r.Context())
	if err != nil {
		slog.Error("handleDeleteCommentsID: Commit", "err", err)
		writeMessage(w, "Error posting comment", http.StatusInternalServerError)
		return
	}
}
