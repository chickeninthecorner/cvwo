package main

import (
	"crypto/rand"
	"encoding/base64"
	"fmt"
	"strings"

	"golang.org/x/crypto/bcrypt"
)

func hashPassword(password string) (string, error) {
	bytes, err := bcrypt.GenerateFromPassword([]byte(password), 10)
	if err != nil {
		return "", fmt.Errorf("hashPassword: %w", err)
	}
	return string(bytes), nil
}

func isPasswordHash(password string, hash string) bool {
	err := bcrypt.CompareHashAndPassword([]byte(hash), []byte(password))
	return err == nil
}

func generateToken(length int) (string, error) {
	bytes := make([]byte, length)
	_, err := rand.Read(bytes)
	if err != nil {
		return "", fmt.Errorf("generateToken: %w", err)
	}
	return base64.URLEncoding.EncodeToString(bytes), nil
}

func findNthNewline(s string, n int) int {
	offset := 0
	for i := 0; i < n; i++ {
		idx := strings.IndexByte(s[offset:], '\n')
		if idx == -1 {
			return -1
		}
		if i == n-1 {
			return offset + idx
		}
		offset += idx + 1
	}
	return -1
}

func truncateBody(str string, length int, newlines int) string {
	runes := []rune(str)
	shortened := false
	if len(runes) > length {
		runes = runes[:length-3]
		shortened = true
	}
	result := string(runes)
	i := findNthNewline(result, newlines)
	if i != -1 {
		result = result[:i]
		shortened = true
	}
	if shortened {
		result += "..."
	}

	return result
}
