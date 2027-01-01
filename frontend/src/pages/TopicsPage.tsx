import { useEffect, useState, useContext } from "react"
import { Typography, Alert } from '@mui/material'
import { CurrentProfileContext } from "../App.js"
import TopicBox, { TopicListHeader } from "../components/TopicBox.js"
import { unpackTopics } from "../utils/topic.js"
import type { TopicResponse } from "../utils/topic.js"
import type { MessageResponse } from "../utils/utils.js"
import type { Topic } from "../utils/topic.js"

export default function TopicsPage() {
	const [_currentProfile, _setCurrentProfile] = useContext(CurrentProfileContext);

	const [topics, setTopics] = useState<Topic[] | null>(null);
	const [errorMsg, setErrorMsg] = useState<string | null>(null);

	const fetchTopics = async () => {
		try {
			const response = await fetch(
				`http://localhost:8080/api/topics`,
				{
					method: "GET",
				},
			);

			if (!response.ok) {
				const errorbody: MessageResponse = await response.json();
				throw new Error(errorbody.message);
			}

			const data: TopicResponse[] = await response.json();

			setTopics(unpackTopics(data));
		} catch (error) {
			setErrorMsg((error as Error).message);
		}
	};

	useEffect(() => {fetchTopics()}, [])

	return (
		<div className="body">
			<Typography variant="h2" gutterBottom>Topics</Typography>
			{topics !== null && topics.length > 0 && <>
				<TopicListHeader/>
				{topics.map((topic) => <TopicBox key={topic.id} topic={topic}/>)}
			</>}
			{errorMsg !== null && <Alert severity="error">{errorMsg}</Alert>}
		</div>
	)
}
