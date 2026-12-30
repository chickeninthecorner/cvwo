import type { ProfileResponse, ProfileData, MiniProfile } from "./profile";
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
	deleted: boolean;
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
	deleted: boolean;
	createdAt: Date;
	activityAt: Date;
}

export function unpackPost(post: PostResponse, includeComments = true): PostData {
	return {
		id: post.id,
		profile: post.profile === null ? null : unpackProfile(post.profile),
		topicId: post.topicId,
		title: post.title,
		body: post.body,
		rating: post.rating,
		commentCount: post.commentCount,
		comments: includeComments ? unpackComments(post.comments) : [],
		deleted: post.deleted,
		createdAt: new Date(post.createdAt),
		activityAt: new Date(post.activityAt)
	};
}

export function unpackPosts(posts: PostResponse[]): PostData[] {
	return posts.map((post) => unpackPost(post, false));
}

export interface TopicLastPostResponse {
    id: number;
	profile: MiniProfile | null;
    title: string;
	deleted: boolean;
	createdAt: string;
}

export interface TopicLastPost {
    id: number;
	profile: MiniProfile | null;
    title: string;
	deleted: boolean;
	createdAt: Date;
}

export function unpackTopicLastPost(post: TopicLastPostResponse): TopicLastPost {
	return {
		...post,
		createdAt: new Date(post.createdAt),
	}
}