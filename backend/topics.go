package main

import (
	"encoding/json"
	"log/slog"
	"net/http"
	"strconv"
)

type Topic struct {
	ID          int            `json:"id"`
	Name        string         `json:"name"`
	Description string         `json:"description"`
	PostCount   int            `json:"postCount"`
	LastPost    *TopicLastPost `json:"lastPost"`
}

func handleGetTopics(w http.ResponseWriter, r *http.Request) {
	setResponseHeaders(w, r)

	resBody := []Topic{}

	rows, err := pool.Query(r.Context(), `
		SELECT 	topics.id, topics.name, topics.description, topics.post_count,
				CASE WHEN topics.post_count = 0 THEN NULL ELSE json_build_object(
					'id', posts.id,
					'profile', CASE WHEN posts.deleted THEN NULL ELSE json_build_object(
						'id', users.id,
						'username', users.username
					) END,
					'createdAt', posts.created_at,
					'title', posts.title,
					'deleted', posts.deleted
				) END
		FROM topics
		LEFT JOIN LATERAL (
			SELECT *
			FROM posts
			WHERE NOT posts.deleted AND posts.topic_id = topics.id
			ORDER BY posts.created_at DESC
			LIMIT 1
		) AS posts
		ON TRUE
		LEFT JOIN users
		ON posts.user_id = users.id
		ORDER BY topics.name;`)
	if err != nil {
		slog.Error("handleGetTopics: Query", "err", err)
		writeMessage(w, "Error getting topics", http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	for rows.Next() {
		var topic Topic

		err := rows.Scan(
			&topic.ID, &topic.Name, &topic.Description, &topic.PostCount, &topic.LastPost)
		if err != nil {
			slog.Error("handleGetTopics: Scan", "err", err)
			writeMessage(w, "Error getting topics", http.StatusInternalServerError)
			return
		}

		resBody = append(resBody, topic)
	}

	if err := rows.Err(); err != nil {
		slog.Error("handleGetTopics: Err", "err", err)
		writeMessage(w, "Error getting posts", http.StatusInternalServerError)
		return
	}
	rows.Close()

	marshalledResBody, err := json.Marshal(resBody)
	if err != nil {
		slog.Error("handleGetTopics: Marshal", "err", err)
		writeMessage(w, "Error encoding response", http.StatusInternalServerError)
		return
	}

	w.Write(marshalledResBody)
}

func handleGetTopicsID(w http.ResponseWriter, r *http.Request) {
	setResponseHeaders(w, r)

	topicID, err := strconv.Atoi(r.PathValue("id"))
	if err != nil {
		slog.Error("handleGetTopicsID: Atoi", "err", err)
		writeMessage(w, "Error parsing path value", http.StatusInternalServerError)
		return
	}

	var resBody Topic

	err = pool.QueryRow(r.Context(), `
		SELECT id, name, description, post_count
		FROM topics
		WHERE id = ($1);`, topicID).
		Scan(&resBody.ID, &resBody.Name, &resBody.Description, &resBody.PostCount)
	if err != nil {
		slog.Error("handleGetTopicsID: Scan", "err", err)
		writeMessage(w, "Error getting topic information", http.StatusInternalServerError)
		return
	}

	marshalledResBody, err := json.Marshal(resBody)
	if err != nil {
		slog.Error("handleGetTopicsID: Marshal", "err", err)
		writeMessage(w, "Error encoding response", http.StatusInternalServerError)
		return
	}

	w.Write(marshalledResBody)
}

func handleGetTopicsIDPosts(w http.ResponseWriter, r *http.Request) {
	setResponseHeaders(w, r)

	params := r.URL.Query()
	searchList := params["search"]

	var search string
	if len(searchList) != 1 {
		search = ""
	} else {
		search = searchList[0]
	}

	topicID, err := strconv.Atoi(r.PathValue("id"))
	if err != nil {
		slog.Error("handleGetTopicsIDPosts: Atoi", "err", err)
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
		WHERE posts.topic_id = ($1)
		AND posts.title LIKE CONCAT('%', ($2)::text ,'%')
		AND NOT posts.deleted
		ORDER BY posts.activity_at DESC;`, topicID, search)
	if err != nil {
		slog.Error("handleGetTopicsIDPosts: Query", "err", err)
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
			slog.Error("handleGetTopicsIDPosts: Scan", "err", err)
			writeMessage(w, "Error getting posts", http.StatusInternalServerError)
			return
		}

		resBody = append(resBody, post)
	}

	if err := rows.Err(); err != nil {
		slog.Error("handleGetTopicsIDPosts: Err", "err", err)
		writeMessage(w, "Error getting posts", http.StatusInternalServerError)
		return
	}
	rows.Close()

	// === Encode in JSON
	marshalledResBody, err := json.Marshal(resBody)
	if err != nil {
		slog.Error("handleGetTopicsIDPosts: Marshal", "err", err)
		writeMessage(w, "Error encoding response", http.StatusInternalServerError)
		return
	}

	// === Respond
	w.Write(marshalledResBody)
}
