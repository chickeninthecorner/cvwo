import type { TopicLastPost, TopicLastPostResponse } from "./post";
import { unpackTopicLastPost } from "./post";

export interface TopicResponse {
	id: number;
	name: string;
	description: string;
	postCount: number;
	lastPost: TopicLastPostResponse | null;
}

export interface Topic {
	id: number;
	name: string;
	description: string;
	postCount: number;
	lastPost: TopicLastPost | null;
}

export function unpackTopic(topic: TopicResponse): Topic {
	return {
		...topic,
		lastPost: topic.lastPost === null ? null : unpackTopicLastPost(topic.lastPost),
	}
}

export function unpackTopics(topics: TopicResponse[]): Topic[] {
	return topics.map((topic) => unpackTopic(topic));
}