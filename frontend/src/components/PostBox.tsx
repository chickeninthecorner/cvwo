import { Link } from 'react-router-dom'
import { Typography, Button, Box } from '@mui/material'
import { useNavigate } from 'react-router-dom';
import type { PostData } from '../utils/post';
import { getConvenientElapsedString } from '../utils/date';

interface PostBoxProps {
	postData: PostData;
}

export default function PostBox(props: PostBoxProps) {
	const postData = props.postData;
	const navigate = useNavigate();

	return (
		<Box sx={{p: 3, border: '1px solid grey'}}>
			<Typography variant='h4'>{props.postData.title}</Typography>
			<Typography variant='caption'>
				Posted by <Link to={`/users/${postData.profile.id}`}>{postData.profile.username}</Link> {getConvenientElapsedString(postData.createdAt)}. 
				Last activity {getConvenientElapsedString(postData.activityAt)}	
			</Typography>
			<Typography variant='body1'>
				{postData.body}
			</Typography>
			<Button variant='text' onClick={() => navigate(`/posts/${postData.id}`)}>View more</Button>
		</Box>
	);
}