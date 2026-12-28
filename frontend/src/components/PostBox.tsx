import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom'
import { Typography, Button, Box } from '@mui/material'
import { getConvenientElapsedString } from '../utils/date.js';
import type { PostData } from '../utils/post.js';

interface PostBoxProps {
	postData: PostData;
}

export default function PostBox(props: PostBoxProps) {
	const postData = props.postData;
	const navigate = useNavigate();
	const [loadDate, _setLoadDate] = useState(new Date());

	return (
		<Box sx={{p: 3, border: '1px solid grey'}}>
			<Typography variant='h4'>{props.postData.title}</Typography>
			<Typography variant='caption'>
				Posted by {postData.profile === null ? "(deleted)" : <Link to={`/users/${postData.profile.id}`}>{postData.profile.username}</Link>} {getConvenientElapsedString(postData.createdAt, loadDate)}. 
				Last activity {getConvenientElapsedString(postData.activityAt, loadDate)}	
			</Typography>
			<Typography variant='body1' sx={{whiteSpace: 'pre-line'}}>
				{postData.body}
			</Typography>
			<Button variant='text' onClick={() => navigate(`/posts/${postData.id}`)}>View more</Button>
		</Box>
	);
}