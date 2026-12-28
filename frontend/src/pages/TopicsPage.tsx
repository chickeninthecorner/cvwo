import { useEffect, useState, useContext } from "react"
import { Typography } from '@mui/material'
import { useNavigate } from "react-router-dom"
import { CurrentProfileContext } from "../App.js"
import type { MessageResponse } from "../utils/utils.js"
import TopicBox from "../components/TopicBox.js"
import type { Topic } from "../utils/topic.js"

export default function TopicsPage() {
	const [currentProfile, _setCurrentProfile] = useContext(CurrentProfileContext);

	const [topics, setTopics] = useState<Topic[] | null>(null);
	const [errorMsg, setErrorMsg] = useState<string | null>(null);

	const navigate = useNavigate();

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

			const data: Topic[] = await response.json();

			setTopics(data);
		} catch (error) {
			setErrorMsg((error as Error).message);
		}
	};

	useEffect(() => {fetchTopics()}, [])

	if (topics === null) {
		return (
			<h1>
				Loading...
			</h1>
		)
	}

	return (
		<div className="body">
			<Typography variant="h2" gutterBottom>Topics</Typography>
			{topics.map((topic) => <TopicBox key={topic.id} topic={topic}/>)}
		</div>
	)
}
