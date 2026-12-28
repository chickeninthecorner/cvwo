import { useNavigate } from 'react-router-dom'
import { Typography, Button, Box } from '@mui/material'
import type { Topic } from '../utils/topic.js';

interface TopicBoxProps {
	topic: Topic;
}

export default function TopicBox(props: TopicBoxProps) {
	const topic = props.topic;
	const navigate = useNavigate();

	return (
		<Box sx={{p: 3, border: '1px solid grey', display: 'flex', alignItems: 'center'}}>
			<Box>
				<Typography variant='h4'>{topic.name}</Typography>
				<Typography variant='body1' sx={{whiteSpace: 'pre-line'}}>
					{topic.description}
				</Typography>
				<Button variant='text' onClick={() => navigate(`/topics/${topic.id}/posts`)}>View more</Button>
			</Box>
			<Typography variant='h4' sx={{marginLeft: 'auto'}}>
				{`${topic.postCount} posts`}
			</Typography>
		</Box>
	);
}