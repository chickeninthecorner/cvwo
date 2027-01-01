import type { MiniProfile } from "./profile";

export interface CommentResponse {
	id: number;
	postId: number;
	parentId: null | number;
	profile: MiniProfile | null;
    createdAt: string;
    body: string | null;
	replyCount: number;
	deleted: boolean;
}

export interface CommentData {
	id: number;
	postId: number;
	parentId: null | number;
	profile: MiniProfile | null;
	createdAt: Date;
	body: string | null;
	replyCount: number;
	deleted: boolean;
}

export function unpackComments(comments: CommentResponse[]): CommentData[] {
	return comments.map((comment) => ({
		...comment,
		createdAt: new Date(comment.createdAt),
	}));
}

export function getCommentChildIdsByParentIdMap(oldMap: Map<number | string, number[]>, comments: CommentData[]): Map<number | string, number[]>{
	const result = new Map(oldMap);

	if (!result.has("root")) {
		result.set("root", []);
	}

	comments.forEach((element) => {
		if (element.parentId === null) {
			result.get("root")!.unshift(element.id);
			return;
		}

		if (!result.has(element.parentId)) {
			result.set(element.parentId, []);
		}
		result.get(element.parentId)!.unshift(element.id);
	});

	return result;
}

export function getCommentByIdMap(oldMap: Map<number, CommentData>, comments: CommentData[]): Map<number, CommentData>{
	const result = new Map(oldMap);

	comments.forEach((element) => {
		result.set(element.id, element);
	})

	return result;
}