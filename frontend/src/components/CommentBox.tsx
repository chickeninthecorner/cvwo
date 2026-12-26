import { Link } from 'react-router-dom'
import { useState, useContext } from 'react'
import { Typography, Box, Button, TextField, Stack, Collapse, Alert } from '@mui/material'
import { unpackComments } from '../utils/comment.js';
import { getConvenientElapsedString } from '../utils/date.js';
import { CurrentProfileContext } from '../App.js';
import { getCharacterCount } from '../utils/text.js';
import type { MessageResponse } from '../utils/message.js';
import type { CommentResponse, CommentData } from '../utils/comment.js';
import { TransitionGroup } from 'react-transition-group';
import { getCookie } from '../utils/cookies.js';
import type { IdResponse } from '../utils/id.js';

interface CommentBoxProps {
	commentData: CommentData;
	depth: number;
}

export default function CommentBox(props: CommentBoxProps) {
	const [currentProfile, _setCurrentProfile] = useContext(CurrentProfileContext);

	const [commentData, setCommentData] = useState<CommentData>(props.commentData);
	const [commentErrorMsg, setCommentErrorMsg] = useState<string | null>(null);
	const [isReplyBoxShown, setIsReplyBoxShown] = useState(false);
	const [isRepliesShown, setIsRepliesShown] = useState(true);
	const [replyDraft, setReplyDraft] = useState("");
    const [isSubmittingReply, setIsSubmittingReply] = useState(false);
    const [replyErrorMsg, setReplyErrorMsg] = useState<string | null>(null);
	const [loadDate, _setLoadDate] = useState(new Date());
	const [isReplyDraftValid, setIsReplyDraftValid] = useState(false);

	const csrfToken = getCookie("csrf_token");
	const className = props.depth > 0 ? 'comment-box__reply' : '';
	const sx = {
		p: 2, 
		border: props.depth == 0 ? '1px solid grey' : '',
		paddingBottom: props.depth == 0 ? 2 : 0,
	}
	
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
            setCommentErrorMsg((error as Error).message);
        }
    };

	const handleReplyDraftChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		setReplyDraft(e.target.value);
		if (e.target.value == "") {
			setReplyErrorMsg(null);
			setIsReplyDraftValid(false);
			return
		}
		if (getCharacterCount(e.target.value) < 10) {
			setReplyErrorMsg("A reply must have at least 10 characters");
			setIsReplyDraftValid(false);
			return
		}
		setReplyErrorMsg(null);
		setIsReplyDraftValid(true);
	}
	
	const handleReplySubmit = async () => {
        setIsSubmittingReply(true);
        if (commentData === null) {
            throw new Error('Cannot comment on a post with no data');
        }
        if (currentProfile === null) {
            throw new Error('Cannot comment on a post with no profile')
        }
        try {
            const newComment: CommentData = {
                id: -1,
                postId: commentData.postId,
                parentId: commentData.id,
                profile: currentProfile,
                createdAt: new Date(),
                body: replyDraft,
                replyCount: 0,
                replies: [],
            }

            const response = await fetch(
                `http://localhost:8080/api/comments`,
                {
                    method: "POST",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json",
                        "X-CSRF-Token": csrfToken,
                    },
                    body: JSON.stringify(newComment),
                })
            
            if (!response.ok) {
                const errorbody: MessageResponse = await response.json();
                throw new Error(errorbody.message);
            }

            const data: IdResponse = await response.json();
            newComment.id = data.id;
            
            commentData.replies.unshift(newComment);
            setCommentData({...commentData, replyCount: commentData.replyCount + 1});
            setReplyDraft("");
            setReplyErrorMsg(null);
			setIsReplyBoxShown(false);
        }
        catch (error) {
            setReplyErrorMsg((error as Error).message);
        }
        setIsSubmittingReply(false);
    }

	return (
		<Box className={className} sx={{...sx, marginLeft: props.depth == 0 ? 0 : Math.max(5 - props.depth / 2, 0.5)}}>
			<Typography variant='caption'>
                Posted by <Link to={`/users/${commentData.profile.id}`}>{commentData.profile.username}</Link> at {getConvenientElapsedString(commentData.createdAt, loadDate)}
            </Typography>
            <Typography variant='body1' gutterBottom sx={{whiteSpace: 'pre-line'}}>
				{commentData.body}
			</Typography>
			<Collapse in={isReplyBoxShown}>
				<TextField
				size='small'
				label='Reply'
				multiline
				sx={{minWidth: '100%', paddingBottom: 1}}
				onChange={handleReplyDraftChange}
				value={replyDraft}
				/>
			</Collapse>
			<Collapse in={replyErrorMsg !== null}>
				<Alert sx={{paddingTop: 1}} severity="error">{replyErrorMsg}</Alert>
			</Collapse>
			<Stack direction='row' sx={{gap: 3}}>
				<Button disabled={currentProfile === null} onClick={() => setIsReplyBoxShown(!isReplyBoxShown)}>
					{isReplyBoxShown ? 'Collapse' : 'Reply'}
				</Button>
				{commentData.replyCount > commentData.replies.length && <Button onClick={() => fetchReplies()}>Load more replies</Button>}
				{commentData.replies.length > 0 && <Button onClick={() => setIsRepliesShown(!isRepliesShown)}>
					{isRepliesShown ? "Collapse replies" : "Expand replies"}
				</Button>}
				{isReplyBoxShown && <Button 
					sx={{marginLeft: 'auto'}}
					onClick={handleReplySubmit} 
					disabled={isSubmittingReply || !isReplyDraftValid}>
						Reply
				</Button>}
			</Stack>
			<Collapse in={commentErrorMsg !== null}>
				<Alert severity="error">{commentErrorMsg}</Alert>
			</Collapse>
			<Collapse in={isRepliesShown}>
				<TransitionGroup>
				{commentData.replies.map((comment, _) => 
					<Collapse key={comment.id}>
						<CommentBox 
						commentData={comment} 
						depth={props.depth + 1}
						/>
					</Collapse>
				)}
			</TransitionGroup>
			</Collapse>
		</Box>
	);
}