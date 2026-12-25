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

export default function PostPage() {
    const { id } = useParams<{ id: string }>();

    const [currentProfile, _] = useContext(CurrentProfileContext);

    const [postData, setPostData] = useState<PostData | null>(null);
	const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [commentDraft, setNewCommentBody] = useState("");
    const [isSubmittingComment, setIsSubmitting] = useState(false);
    const [commentErrorMessage, setNewCommentErrorMsg] = useState<string | null>(null);

    const token = getCookie("csrf_token");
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
            setErrorMsg((error as Error).message);
        }
    };

    const handleCommentDraftChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		setNewCommentBody(e.target.value);
        if (e.target.value == "") {
            setNewCommentErrorMsg(null);
            return
        }
        if (getCharacterCount(e.target.value) < 10) {
            setNewCommentErrorMsg("A comment must have at least 10 characters");
            return
        }
        setNewCommentErrorMsg(null);
	}

    const handleCommentSubmit = async () => {
        setIsSubmitting(true);
        if (postData === null) {
            throw new Error('Cannot comment on a post with no data');
        }
        if (currentProfile === null) {
            throw new Error('Cannot comment on a post with no profile')
        }
        try {
            const newComment: CommentData = {
                id: postData.commentCount + 1,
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
                        "X-CSRF-Token": token,
                    },
                    body: JSON.stringify(newComment),
                })
            
            if (!response.ok) {
                const errorbody: MessageResponse = await response.json();
                throw new Error(errorbody.message);
            }

            const data: CommentData = await response.json();
            newComment.id = data.id;
            
            postData.comments.unshift(newComment);
            setPostData({...postData, commentCount: postData.commentCount + 1});
            setNewCommentBody("");
            setNewCommentErrorMsg(null);
        }
        catch (error) {
            setNewCommentErrorMsg((error as Error).message);
        }
        setIsSubmitting(false);
    }

    useEffect(() => {
        fetchPostData();
    }, []);

	if (errorMsg !== null) {
		return (
			<>
				<h1>{errorMsg}</h1>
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
            <Typography variant='body1' gutterBottom>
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
                <Collapse in={commentErrorMessage !== null}>
                    <Alert severity="error">{commentErrorMessage}</Alert>
                </Collapse>
                <Collapse in={commentDraft !== ""}>
                    <Stack direction='row'>
                    <Button 
                        onClick={handleCommentSubmit} 
                        disabled={isSubmittingComment}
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
