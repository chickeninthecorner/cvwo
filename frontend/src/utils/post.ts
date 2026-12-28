import type { ProfileResponse, ProfileData } from "./profile";
import { type CommentResponse, type CommentData, unpackComments } from "./comment";
import { unpackProfile } from "./profile";

export interface PostResponse {
    id: number;
	profile: ProfileResponse | null;
	topicId: number;
    title: string;
    body: string | null;
	rating: number;
	commentCount: number;
	comments: CommentResponse[];
	createdAt: string;
	activityAt: string;
}

export interface PostData {
    id: number;
	profile: ProfileData | null;
	topicId: number;
    title: string;
    body: string | null;
	rating: number;
	commentCount: number;
	comments: CommentData[];
	createdAt: Date;
	activityAt: Date;
}

export function unpackPost(post: PostResponse): PostData {
	return {
		id: post.id,
		profile: post.profile === null ? null : unpackProfile(post.profile),
		topicId: post.topicId,
		title: post.title,
		body: post.body,
		rating: post.rating,
		commentCount: post.commentCount,
		comments: unpackComments(post.comments),
		createdAt: new Date(post.createdAt),
		activityAt: new Date(post.activityAt)
	};
}

export function unpackPosts(posts: PostResponse[]): PostData[] {
	return posts.map((post) => ({
		id: post.id,
		profile: post.profile === null ? null : unpackProfile(post.profile),
		topicId: post.topicId,
		title: post.title,
		body: post.body,
		rating: post.rating,
		commentCount: post.commentCount,
		comments: [],
		createdAt: new Date(post.createdAt),
		activityAt: new Date(post.activityAt)
	}));
}