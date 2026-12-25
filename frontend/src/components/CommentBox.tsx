import { Link } from 'react-router-dom'
import { useState, useContext } from 'react'
import { Typography, Box, Button, TextField, Stack, Collapse } from '@mui/material'
import { unpackComments } from '../utils/comment.js';
import { getConvenientElapsedString } from '../utils/date.js';
import { CurrentProfileContext } from '../App.js';
import type { MessageResponse } from '../utils/message.js';
import type { CommentResponse, CommentData } from '../utils/comment.js';
import { TransitionGroup } from 'react-transition-group';

interface CommentBoxProps {
	commentData: CommentData;
	depth: number;
}

export default function CommentBox(props: CommentBoxProps) {
	const [currentProfile, _] = useContext(CurrentProfileContext);

	const [commentData, setCommentData] = useState<CommentData>(props.commentData);
	const [errorMsg, setErrorMsg] = useState<string | null>(null);
	const [isReplyBoxShown, setIsReplyClicked] = useState(false);

	const loadDate = new Date();
	
	const fetchReplies = async () => {
        try {
            const response = await fetch(
                `http://localhost:8080/api/comments/${commentData.id}`,
                {
                    method: "GET",
                },
            );

            if (!response.ok) {
                const errorbody: MessageResponse = await response.json();
				throw new Error(errorbody.message);
            }

			const data: CommentResponse[] = await response.json();
			
			const replies = unpackComments(data);
			const newCommentData = {...commentData};
			newCommentData.replies = replies;

            setCommentData(newCommentData);
        } catch (error) {
            setErrorMsg((error as Error).message);
        }
    };

	const className = props.depth > 0 ? 'comment-box__reply' : '';
	const sx = {
		p: 2, 
		border: props.depth == 0 ? '1px solid grey' : '',
		paddingBottom: props.depth == 0 ? 2 : 0,
	}

	return (
		<Box className={className} sx={sx}>
			<Typography variant='caption'>
                Posted by <Link to={`/users/${commentData.profile.id}`}>{commentData.profile.username}</Link> at {getConvenientElapsedString(commentData.createdAt, loadDate)}
            </Typography>
            <Typography variant='body1' gutterBottom>
				{commentData.body}
			</Typography>
			<Collapse in={isReplyBoxShown}>
				<TextField
				size='small'
				label='Reply'
				multiline
				sx={{minWidth: '100%'}}
				/>
			</Collapse>
			{currentProfile !== null && <Stack direction='row' sx={{gap: 3}}>
				<Button onClick={() => setIsReplyClicked(!isReplyBoxShown)}>
					{isReplyBoxShown ? 'Close' : 'Write a reply'}
				</Button>
				{(commentData.replyCount > commentData.replies.length) && <Button onClick={() => fetchReplies()}>Load more replies</Button>}
				{isReplyBoxShown && <Button sx={{marginLeft: 'auto'}}>
					Reply
				</Button>}
			</Stack>}
			{errorMsg !== null && <p>{errorMsg}</p>}
			<TransitionGroup>
				{
				commentData.replies.map((comment, _) => 
					<Collapse>
						<CommentBox 
						key={comment.id} 
						commentData={comment} 
						depth={props.depth + 1}
						/>
					</Collapse>
				)
			}
			</TransitionGroup>
		</Box>
	);
}