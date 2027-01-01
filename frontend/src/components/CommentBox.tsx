import { Link } from 'react-router-dom'
import { useState, useContext } from 'react'
import { Typography, Box, Button, TextField, Stack, Collapse, Alert } from '@mui/material'
import { CurrentProfileContext } from '../App.js';
import { TransitionGroup } from 'react-transition-group';
import { getCharacterCount, getCookie, getConvenientElapsedString } from '../utils/utils.js';
import type { MessageResponse, IdResponse } from '../utils/utils.js';
import type { CommentData, CommentResponse } from '../utils/comment.js';
import { unpackComments } from '../utils/comment.js';
import { BorderBottom, BorderColor } from '@mui/icons-material';

interface CommentBoxProps {
	commentId: number;
	postId: number;
	commentChildIdByParentId: Map<number | string, number[]>;
	commentById: Map<number, CommentData>;
	depth: number;
	addCommentsForClientHandler: Function;
	deleteCommentForClientHandler: Function;
}

export default function CommentBox({commentId, postId, commentChildIdByParentId, commentById, depth, addCommentsForClientHandler, deleteCommentForClientHandler}: CommentBoxProps) {
	const [currentProfile, _setCurrentProfile] = useContext(CurrentProfileContext);

	const [commentErrorMsg, setCommentErrorMsg] = useState<string | null>(null);
	const [isReplyBoxShown, setIsReplyBoxShown] = useState(false);
	const [isRepliesShown, setIsRepliesShown] = useState(true);
	const [replyDraft, setReplyDraft] = useState("");
    const [isSubmittingReply, setIsSubmittingReply] = useState(false);
    const [replyErrorMsg, setReplyErrorMsg] = useState<string | null>(null);
	const [loadDate, _setLoadDate] = useState(new Date());
	const [isReplyDraftValid, setIsReplyDraftValid] = useState(false);

	const csrfToken = getCookie("csrf_token");
	const className = depth > 0 ? 'comment-box__reply' : '';
	const sx = {
		marginBottom: depth == 0 ? 2 : 0,
		paddingLeft: depth == 0 ? 0 : 3,
		paddingTop: depth == 0 ? 0 : 2,
		paddingBottom: depth == 0 ? 2 : 0,
		borderBottom: depth == 0 ? '1px solid' : 0,
		borderBottomColor: '#D3D3D3',
	}
	const comment = commentById.get(commentId) as CommentData;
	const canDeleteComment = currentProfile !== null &&
		!comment.deleted && 
		((comment.profile !== null 
		&& currentProfile.id === comment.profile.id) || 
		currentProfile.accessLevel === "admin");
	const showLoadMoreReplies = (commentChildIdByParentId.has(commentId) &&
		comment.replyCount > (commentChildIdByParentId.get(commentId) as number[]).length) ||
		(!commentChildIdByParentId.has(commentId) &&
		comment.replyCount > 0);
	
	const handleReplyDraftChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		setReplyDraft(e.target.value);
		if (e.target.value == "") {
			setReplyErrorMsg(null);
			setIsReplyDraftValid(false);
			return;
		}
		if (getCharacterCount(e.target.value) < 10) {
			setReplyErrorMsg("A reply must have at least 10 characters");
			setIsReplyDraftValid(false);
			return;
		}
		setReplyErrorMsg(null);
		setIsReplyDraftValid(true);
	}
	
	const handleReplySubmit = async () => {
        setIsSubmittingReply(true);
        if (currentProfile === null) {
            throw new Error('Cannot comment on a post with no profile');
        }
        try {
            const newComment: CommentData = {
                id: -1,
                postId: postId,
                parentId: commentId,
                profile: currentProfile,
                createdAt: new Date(),
                body: replyDraft,
                replyCount: 0,
				deleted: false,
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
            
            setReplyDraft("");
            setReplyErrorMsg(null);
			setIsReplyBoxShown(false);
			addCommentsForClientHandler([newComment], true);
        }
        catch (error) {
            setReplyErrorMsg((error as Error).message);
        }
        setIsSubmittingReply(false);
	}

	const handleLoadReplies = async () => {
		try {
			const response = await fetch(
				`http://localhost:8080/api/comments/${commentId}`,
				{
					method: "GET",
				},
			);

			if (!response.ok) {
				const errorbody: MessageResponse = await response.json();
				throw new Error(errorbody.message);
			}

			const data: CommentResponse[] = await response.json();
			const unpackedData = unpackComments(data);

			addCommentsForClientHandler(unpackedData);
		} catch (error) {
			setCommentErrorMsg((error as Error).message);
		}
	};

	const handleDeleteComment = async () => {
		try {
			const response = await fetch(
				`http://localhost:8080/api/comments/${commentId}`,
				{
					method: "DELETE",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json",
                        "X-CSRF-Token": csrfToken,
                    },
				},
			);

			if (!response.ok) {
				const errorbody: MessageResponse = await response.json();
				throw new Error(errorbody.message);
			}

			deleteCommentForClientHandler(commentId);
		} catch (error) {
			setCommentErrorMsg((error as Error).message);
		}
	};

	return (
		<Box className={className} sx={{...sx, marginLeft: depth == 0 ? 0 : Math.max(5 - depth / 2, 0.5)}}>
			<Typography variant='caption'>
                {comment.profile === null ? "(deleted)" : <Link to={`/users/${comment.profile.id}`}>{comment.profile.username}</Link>} • {getConvenientElapsedString(comment.createdAt, loadDate)}
            </Typography>
            <Typography variant='body1' gutterBottom sx={{whiteSpace: 'pre-line'}}>
				{comment.body === null ? "(deleted)" : comment.body}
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
				{!comment.deleted && <Button disabled={currentProfile === null } onClick={() => setIsReplyBoxShown(!isReplyBoxShown)}>
					{isReplyBoxShown ? 'Collapse' : 'Reply'}
				</Button>}
				{showLoadMoreReplies && <Button onClick={() => handleLoadReplies()}>Load more replies</Button>}
				{commentChildIdByParentId.has(commentId) && <Button onClick={() => setIsRepliesShown(!isRepliesShown)}>
					{isRepliesShown ? "Collapse replies" : "Expand replies"}
				</Button>}
				{canDeleteComment && <Button color='error' onClick={() => handleDeleteComment()} sx={{marginLeft: 'auto'}}>
					Delete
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
				{commentChildIdByParentId.has(commentId) && (commentChildIdByParentId.get(commentId) as number[]).map((id) => 
					<Collapse key={id}>
						<CommentBox 
						commentId={id}
						postId={postId}
						commentChildIdByParentId={commentChildIdByParentId}
						commentById={commentById}
						depth={depth + 1}
						addCommentsForClientHandler={addCommentsForClientHandler}
						deleteCommentForClientHandler={deleteCommentForClientHandler}
						/>
					</Collapse>
				)}
				</TransitionGroup>
			</Collapse>
		</Box>
	);
}