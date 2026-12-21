import type { ProfileResponse, ProfileData } from "./profile";
import type { CommentResponse, CommentData } from "./comment";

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