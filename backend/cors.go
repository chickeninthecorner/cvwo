package main

import (
	"net/http"
)

func withCORS(method string, next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("Access-Control-Allow-Origin", "http://localhost:5173")
		h.Set("Access-Control-Allow-Methods", method+", OPTIONS")
		h.Set("Access-Control-Allow-Headers", "Content-Type, X-CSRF-Token")
		h.Set("Access-Control-Allow-Credentials", "true")
		if r.Method != method {
			return
		}
		h.Set("Content-Type", "application/json")
		next(w, r)
	}
}
