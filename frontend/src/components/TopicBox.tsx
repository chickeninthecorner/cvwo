import { useState } from 'react';
import { Link } from 'react-router-dom'
import { Typography, Box, } from '@mui/material'
import type { Topic } from '../utils/topic.js';
import ArticleIcon from '@mui/icons-material/Article';
import { getConvenientElapsedString } from '../utils/utils.js';

const columns = '56px minmax(0, 1fr) 150px 300px';

export function TopicListHeader() {
	return (
		<Box sx={{display: 'grid', gridTemplateColumns: columns, padding: 1, paddingLeft: 2, paddingRight: 2, bgcolor: 'primary.dark', color: 'white'}}>
			<Typography variant='subtitle2' sx={{gridColumn: 'span 2'}}>Topics</Typography>
			<Typography variant='subtitle2' align='center'>Posts</Typography>
			<Typography variant='subtitle2'>Last post</Typography>
		</Box>
	);
}

interface TopicBoxProps {
	topic: Topic;
}

export default function TopicBoxProps({ topic }: TopicBoxProps) {
	const [loadDate] = useState(new Date());

	return (
		<Box sx={{display: 'grid', gridTemplateColumns: columns, alignItems: 'center', padding: 2, border: '1px solid', borderColor: 'primary.dark', borderTop: 0}}>
			<Box sx={{justifySelf: 'center'}} >
				<ArticleIcon/>
			</Box>
			<Box>
				<Typography variant='subtitle1'
					sx={{display: '-webkit-box',
					overflow: 'hidden',
					textOverflow: 'ellipsis',
					WebkitLineClamp: 1,
					WebkitBoxOrient: 'vertical'}}>
						<Link to={`/topics/${topic.id}/posts`}>{topic.name}</Link>
				</Typography>
				<Typography variant='body2' sx={{display: '-webkit-box',
					overflow: 'hidden',
					textOverflow: 'ellipsis',
					WebkitLineClamp: 2,
					WebkitBoxOrient: 'vertical'}}>
						{topic.description}
				</Typography>
			</Box>

			<Typography align='center'>{topic.postCount}</Typography>
			<Box>
				{topic.postCount === 0 && <Typography>No posts yet</Typography>}
				{topic.lastPost !== null && <>
					<Typography variant='subtitle1' 
						sx={{display: '-webkit-box',
						overflow: 'hidden',
						textOverflow: 'ellipsis',
						WebkitLineClamp: 1,
						WebkitBoxOrient: 'vertical'}}>
							<Link to={`/posts/${topic.lastPost.id}`}>{topic.lastPost.title}</Link>
					</Typography>
					<Typography variant='caption'>
						Posted by {topic.lastPost.profile === null ? "(deleted)" : <Link to={`/users/${topic.lastPost.profile.id}`}>{topic.lastPost.profile.username}</Link>} {getConvenientElapsedString(topic.lastPost.createdAt, loadDate)}
					</Typography>
				</>}
			</Box>
			
		</Box>
	);
}