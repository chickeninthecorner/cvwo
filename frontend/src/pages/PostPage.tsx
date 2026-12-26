import { useEffect, useState, useContext } from "react"
import { useParams, Link } from "react-router-dom"
import { TransitionGroup } from "react-transition-group"
import { TextField, Typography, Button, Stack, Box, Alert, Collapse } from '@mui/material'
import { unpackPost } from "../utils/post"
import { getConvenientElapsedString } from "../utils/date"
import CommentBox from "../components/CommentBox"
import { CurrentProfileContext } from "../App"
import { getCookie } from "../utils/cookies"
import { getCharacterCount } from "../utils/text"
import type { MessageResponse } from "../utils/message"
import type { PostResponse, PostData } from '../utils/post'
import type { CommentData } from "../utils/comment"
import type { IdResponse } from "../utils/id"

export default function PostPage() {
    const { id } = useParams<{ id: string }>();

    const [currentProfile, _] = useContext(CurrentProfileContext);

    const [postData, setPostData] = useState<PostData | null>(null);
	const [postErrorMsg, setPostErrorMsg] = useState<string | null>(null);
    const [commentDraft, setCommentDraft] = useState("");
    const [isSubmittingComment, setIsSubmittingComment] = useState(false);
    const [commentErrorMsg, setCommentErrorMsg] = useState<string | null>(null);
    const [isCommentDraftValid, setIsCommentDraftValid] = useState(false);

    const csrfToken = getCookie("csrf_token");
    const loadDate = new Date();

    const fetchPostData = async () => {
        try {
            const response = await fetch(
                `http://localhost:8080/api/posts/${id}`,
                {
                    method: "GET",
                },
            );

            if (!response.ok) {
                const errorbody: MessageResponse = await response.json();
				throw new Error(errorbody.message);
            }

			const data: PostResponse = await response.json();

            setPostData(unpackPost(data));
        } catch (error) {
            setPostErrorMsg((error as Error).message);
        }
    };

    const handleCommentDraftChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		setCommentDraft(e.target.value);
        if (e.target.value == "") {
            setCommentErrorMsg(null);
            setIsCommentDraftValid(false);
            return
        }
        if (getCharacterCount(e.target.value) < 10) {
            setCommentErrorMsg("A comment must have at least 10 characters");
            setIsCommentDraftValid(false);
            return
        }
        setCommentErrorMsg(null);
        setIsCommentDraftValid(true);
	}

    const handleCommentSubmit = async () => {
        setIsSubmittingComment(true);
        if (postData === null) {
            throw new Error('Cannot comment on a post with no data');
        }
        if (currentProfile === null) {
            throw new Error('Cannot comment on a post with no profile')
        }
        try {
            const newComment: CommentData = {
                id: -1, // dummy value
                postId: postData.id,
                parentId: null,
                profile: currentProfile,
                createdAt: new Date(),
                body: commentDraft,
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
            
            postData.comments.unshift(newComment);
            setPostData({...postData, commentCount: postData.commentCount + 1});
            setCommentDraft("");
            setCommentErrorMsg(null);
        }
        catch (error) {
            setCommentErrorMsg((error as Error).message);
        }
        setIsSubmittingComment(false);
    }

    useEffect(() => {
        fetchPostData();
    }, []);

	if (postErrorMsg !== null) {
		return (
			<>
				<h1>{postErrorMsg}</h1>
			</>
		)
	}

    if (postData === null) {
        return (<></>);
    }

    return (
        <div className="body">
            <Typography variant='h2'>{postData.title}</Typography>
            <Typography variant='caption'>
                Posted by <Link to={`/users/${postData.profile.id}`}>{postData.profile.username}</Link> {getConvenientElapsedString(postData.createdAt, loadDate)}.  
                Last activity {getConvenientElapsedString(postData.activityAt, loadDate)}
            </Typography>
            <Typography variant='body1' gutterBottom sx={{whiteSpace: 'pre-line'}}>
                {postData.body}
            </Typography>
			<Typography variant='h4' gutterBottom>
                Comments ({postData.commentCount})
            </Typography>
            {currentProfile !== null && <Box sx={{paddingBottom: 2}}>
                <TextField value={commentDraft} 
                    onChange={handleCommentDraftChange}
                    disabled={isSubmittingComment}
                    label="Join the conversation"
                    multiline 
                    sx={{minWidth: '100%', paddingBottom: 1}}
                />
                <Collapse in={commentErrorMsg !== null}>
                    <Alert severity="error">{commentErrorMsg}</Alert>
                </Collapse>
                <Collapse in={commentDraft !== ""}>
                    <Stack direction='row'>
                    <Button 
                        onClick={handleCommentSubmit} 
                        disabled={isSubmittingComment || !isCommentDraftValid}
                        sx={{marginLeft: 'auto'}}>
                            {isSubmittingComment ? "Submitting..." : "Comment"}
                    </Button>
                    </Stack>
                </Collapse>
            </Box>}
            <TransitionGroup>
                {
                    postData.comments.map((comment, _) => (
                        <Collapse key={comment.id}>
                            <CommentBox 
                                commentData={comment}
                                depth={0}
                            />
                        </Collapse>
                    ))
                }
            </TransitionGroup>
        </div>
    );
}
