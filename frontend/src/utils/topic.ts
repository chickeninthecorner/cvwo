export interface TopicResponse {
	id: number;
	name: string;
	description: string;
	postCount: number;
	activityAt: string;
}

export interface Topic {
	id: number;
	name: string;
	description: string;
	postCount: number;
	activityAt: Date;
}

export function unpackTopic(topic: TopicResponse): Topic {
	return {
		...topic,
		activityAt: new Date(topic.activityAt),
	}
}

export function unpackTopics(topics: TopicResponse[]): Topic[] {
	return topics.map((topic) => unpackTopic(topic));
}