import { Link } from 'react-router-dom'
import { Typography, Button } from '@mui/material'
import { useNavigate } from 'react-router-dom';
import type { PostData } from '../utils/post';

interface PostBoxProps {
	postData: PostData;
}

export default function PostBox(props: PostBoxProps) {
	const postData = props.postData;
	const navigate = useNavigate();

	return (
		<div>
			<Typography variant='h4'>{props.postData.title}</Typography>
			<Typography variant='caption'>
				Posted by <Link to={`/users/${postData.profile.id}`}>{postData.profile.username}</Link> at {postData.createdAt.toTimeString()}
			</Typography>
			<Typography variant='body1'>
				{postData.body}
			</Typography>
			<Button variant='outlined' onClick={() => navigate(`/posts/${postData.id}`)}>View more</Button>
		</div>
	);
}