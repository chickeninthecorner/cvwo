import { Link } from 'react-router-dom'
import { useState } from 'react'
import { Typography, Box, Button } from '@mui/material'
import { unpackComments } from '../utils/comment.js';
import { getConvenientElapsedString } from '../utils/date.js';
import type { MessageResponse } from '../utils/message.js';
import type { CommentResponse, CommentData } from '../utils/comment.js';

interface CommentBoxProps {
	commentData: CommentData;
	depth: number;
}

export default function CommentBox(props: CommentBoxProps) {
	const [commentData, setCommentData] = useState<CommentData>(props.commentData);
	const [errorMsg, setErrorMsg] = useState<string | null>(null);
	
	const fetchReplies = async () => {
        try {
            const response = await fetch(
                `http://localhost:8080/api/comments/${commentData.id}/replies`,
                {
                    method: "GET",
                },
            );

            if (!response.ok) {
                const err = (await response.json()) as MessageResponse;
				throw new Error(err.message);
            }

			const data = await response.json() as CommentResponse[];
			
			const replies = unpackComments(data);
			const newCommentData = {...commentData};
			newCommentData.replies = replies;

            setCommentData(newCommentData);
        } catch (error) {
            setErrorMsg((error as Error).message)
        }
    };

	const className = props.depth > 0 ? 'comment-box__reply' : '';
	const sx = {
		p: 2, 
		border: props.depth == 0 ? '1px solid grey' : '',
		paddingBottom: props.depth == 0 ? 2 : 0
	}

	return (
		<Box className={className} sx={sx}>
			<Typography variant='caption'>
                Posted by <Link to={`/users/${commentData.profile.id}`}>{commentData.profile.username}</Link> at {getConvenientElapsedString(commentData.createdAt)}
            </Typography>
            <Typography variant='body1'>
				{commentData.body}
			</Typography>
			{errorMsg !== null && <p>{errorMsg}</p>}
			{(commentData.replyCount > commentData.replies.length) && <Button onClick={() => fetchReplies()}>Load more replies</Button>}
			{
				commentData.replies.map((comment, _) => 
					<CommentBox key={comment.id} commentData={comment} depth={props.depth + 1}/>
				)
			}
		</Box>
	);
}