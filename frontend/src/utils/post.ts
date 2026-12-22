import type { ProfileResponse, ProfileData } from "./profile";
import { type CommentResponse, type CommentData, unpackComments } from "./comment";
import { unpackProfile } from "./profile";

export interface PostResponse {
    id: number;
	profile: ProfileResponse
    title: string;
    body: string;
    createdAt: string;
	commentCount: number;
	comments: CommentResponse[];
}

export interface PostData {
    id: number;
	profile: ProfileData;
    title: string;
    body: string;
    createdAt: Date;
	commentCount: number;
	comments: CommentData[];
}

export function unpackPost(post: PostResponse): PostData {
	return {
		id: post.id,
		profile: unpackProfile(post.profile),
		title: post.title,
		body: post.body,
		createdAt: new Date(post.createdAt),
		commentCount: post.commentCount,
		comments: unpackComments(post.comments),
	};
}

export function unpackPosts(posts: PostResponse[]): PostData[] {
	return posts.map((post) => ({
		id: post.id,
		profile: unpackProfile(post.profile),
		title: post.title,
		body: post.body,
		createdAt: new Date(post.createdAt),
		commentCount: post.commentCount,
		comments: [],
	}));
}