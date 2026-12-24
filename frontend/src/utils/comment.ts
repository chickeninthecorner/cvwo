import { unpackProfile } from "./profile";
import type { ProfileData, ProfileResponse } from "./profile";

export interface CommentResponse {
	id: number;
	postId: number;
	parentId: null | number;
	profile: ProfileResponse;
    createdAt: string;
    body: string;
	replyCount: number;
    replies: CommentResponse[];
}

export interface CommentData {
	id: number;
	postId: number;
	parentId: null | number;
	profile: ProfileData;
	createdAt: Date;
	body: string;
	replyCount: number;
    replies: CommentData[];
}

export function unpackComments(comments: CommentResponse[]): CommentData[] {
	return comments.map((comment) => ({
		id: comment.id,
		postId: comment.postId,
		parentId: comment.parentId,
		profile: unpackProfile(comment.profile),
		body: comment.body,
		createdAt: new Date(comment.createdAt),
		replyCount: comment.replyCount,
        replies: unpackComments(comment.replies),
	}));
}