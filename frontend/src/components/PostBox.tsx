import { useState } from 'react';
import { Link } from 'react-router-dom'
import { Typography, Box } from '@mui/material'
import LightBulbIcon from '@mui/icons-material/Lightbulb';
import { getConvenientElapsedString } from '../utils/utils.js';
import type { PostData } from '../utils/post.js';

const columns = '56px minmax(0, 1fr) 150px 150px 200px';

export function PostListHeader() {
	return (
		<Box sx={{display: 'grid', gridTemplateColumns: columns, padding: 1, paddingLeft: 2, paddingRight: 2, bgcolor: 'primary.dark', color: 'white'}}>
			<Typography variant='subtitle2' sx={{gridColumn: 'span 2'}}>Posts</Typography>
			<Typography variant='subtitle2' align='center'>Rating</Typography>
			<Typography variant='subtitle2' align='center'>Comments</Typography>
			<Typography variant='subtitle2'>Last activity</Typography>
		</Box>
	);
}

interface PostBoxProps {
	postData: PostData;
}

export default function PostBox({ postData }: PostBoxProps) {
	const [loadDate] = useState(new Date());

	return (
		<Box sx={{display: 'grid', gridTemplateColumns: columns, alignItems: 'center', padding: 1, border: '1px solid', borderColor: 'primary.dark', borderTop: 0}}>
			<Box sx={{justifySelf: 'center'}} >
				<LightBulbIcon/>
			</Box>
			<Box>
				<Typography variant='subtitle1' 
					sx={{display: '-webkit-box',
					overflow: 'hidden',
					textOverflow: 'ellipsis',
					WebkitLineClamp: 1,
					WebkitBoxOrient: 'vertical'}}>
						<Link to={`/posts/${postData.id}`}>{postData.title}</Link>
				</Typography>
				<Typography variant='body2' 
					sx={{display: '-webkit-box',
					overflow: 'hidden',
					textOverflow: 'ellipsis',
					WebkitLineClamp: 2,
					WebkitBoxOrient: 'vertical'}}>
						{postData.body === null ? "(deleted)" : postData.body}
				</Typography>
				<Typography variant='caption'>
					{postData.profile === null ? "(deleted)" : <Link to={`/users/${postData.profile.id}`}>{postData.profile.username}</Link>} • Posted {getConvenientElapsedString(postData.createdAt, loadDate)}
				</Typography>
			</Box>

			<Typography align='center'>{postData.rating > 0 ? "+" : ""}{postData.rating}</Typography>
			<Typography align='center'>{postData.commentCount}</Typography>
			<Typography>{getConvenientElapsedString(postData.activityAt, loadDate)}</Typography>
		</Box>
	);
}
