import { useEffect, useState, useContext } from "react"
import { useParams, Link } from "react-router-dom"
import { TransitionGroup } from "react-transition-group"
import { TextField, Typography, Button, Stack, Box, Alert, Collapse } from '@mui/material'
import { unpackPost } from "../utils/post"
import { getConvenientElapsedString } from "../utils/date"
import CommentBox from "../components/CommentBox"
import { AuthContext } from "../App"
import { getCookie } from "../utils/cookies"
import { getCharacterCount } from "../utils/text"
import type { MessageResponse } from "../utils/message"
import type { PostResponse, PostData } from '../utils/post'
import type { CommentData } from "../utils/comment"

export default function PostPage() {
    const { id } = useParams<{ id: string }>();

    const [authProfile, _] = useContext(AuthContext);

    const [postData, setPostData] = useState<PostData | null>(null);
	const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [newCommentBody, setNewCommentBody] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [newCommentErrorMsg, setNewCommentErrorMsg] = useState<string | null>(null);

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
                const err: MessageResponse = await response.json();
				throw new Error(err.message);
            }

			const data: PostResponse = await response.json();

            setPostData(unpackPost(data));
        } catch (error) {
            setErrorMsg((error as Error).message);
        }
    };

    const handleNewCommentChange = (e: React.ChangeEvent<HTMLInputElement>) => {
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

    const handleNewCommentPost = async () => {
        setIsSubmitting(true);
        if (postData === null) {
            throw new Error('Cannot comment on a post with no data');
        }
        if (authProfile === null) {
            throw new Error('Cannot comment on a post with no profile')
        }
        try {
            const newComment: CommentData = {
                id: postData.commentCount + 1,
                postId: postData.id,
                parentId: null,
                profile: authProfile,
                createdAt: new Date(),
                body: newCommentBody,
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
                const err: MessageResponse = await response.json();
                throw new Error(err.message);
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
            {authProfile !== null && <Box sx={{paddingBottom: 2}}>
                <TextField value={newCommentBody} 
                    onChange={handleNewCommentChange}
                    disabled={isSubmitting}
                    label="Join the conversation"
                    multiline 
                    sx={{minWidth: '100%', paddingBottom: 1}}
                />
                <Collapse in={newCommentErrorMsg !== null}>
                    <Alert severity="error">{newCommentErrorMsg}</Alert>
                </Collapse>
                <Collapse in={newCommentBody !== ""}>
                    <Stack direction='row'>
                    <Button 
                        onClick={handleNewCommentPost} 
                        disabled={isSubmitting}
                        sx={{marginLeft: 'auto'}}>
                            {isSubmitting ? "Submitting..." : "Comment"}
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
