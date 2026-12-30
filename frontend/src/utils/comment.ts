import { unpackProfile } from "./profile";
import type { ProfileData, ProfileResponse } from "./profile";

export interface CommentResponse {
	id: number;
	postId: number;
	parentId: null | number;
	profile: ProfileResponse | null;
    createdAt: string;
    body: string | null;
	replyCount: number;
    replies: CommentResponse[];
	deleted: boolean;
}

export interface CommentData {
	id: number;
	postId: number;
	parentId: null | number;
	profile: ProfileData | null;
	createdAt: Date;
	body: string | null;
	replyCount: number;
    replies: CommentData[];
	deleted: boolean;
}

export function unpackComments(comments: CommentResponse[]): CommentData[] {
	return comments.map((comment) => ({
		...comment,
		profile: comment.profile == null ? null : unpackProfile(comment.profile),
		createdAt: new Date(comment.createdAt),
		replies: unpackComments(comment.replies),
	}));
}