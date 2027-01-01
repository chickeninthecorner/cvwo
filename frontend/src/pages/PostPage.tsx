import { useEffect, useState, useContext } from "react"
import { useParams, Link, useNavigate } from "react-router-dom"
import { TransitionGroup } from "react-transition-group"
import { TextField, Typography, Button, IconButton, Stack, Box, Alert, Collapse } from '@mui/material'
import { unpackPost } from "../utils/post"
import CommentBox from "../components/CommentBox"
import { CurrentProfileContext } from "../App"
import type { PostResponse, PostData } from '../utils/post'
import type { CommentData } from "../utils/comment"
import type { PostRating } from "../utils/post_ratings"
import ArrowUpIcon from '@mui/icons-material/ArrowUpward'
import ArrowDownward from '@mui/icons-material/ArrowDownward'
import type { IdResponse, MessageResponse } from "../utils/utils"
import { getCookie, getCharacterCount, getConvenientElapsedString } from "../utils/utils"
import { getCommentChildIdsByParentIdMap, getCommentByIdMap } from "../utils/comment"
import { unpackComments } from "../utils/comment"
import type { CommentResponse } from "../utils/comment"

export default function PostPage() {
    const postId = useParams().id;

    const [currentProfile, _setCurrentProfile] = useContext(CurrentProfileContext);

    const [state, setState] = useState(0);
    const [postData, setPostData] = useState<PostData | null>(null);
	const [postErrorMsg, setPostErrorMsg] = useState<string | null>(null);
    const [commentDraft, setCommentDraft] = useState("");
    const [isSubmittingComment, setIsSubmittingComment] = useState(false);
    const [commentErrorMsg, setCommentErrorMsg] = useState<string | null>(null);
    const [isCommentDraftValid, setIsCommentDraftValid] = useState(false);
    const [currentRatingData, setCurrentRatingData] = useState<null | PostRating>(null);
    const [ratingErrorMsg, setRatingErrorMsg] = useState<string | null>(null); 
    const [loadDate, _setLoadDate] = useState(new Date());
    const [commentById, setCommentById] = useState<null | Map<number, CommentData>>(null);
    const [commentChildIdByParentId, setCommentChildIdByParentId] = useState<null | Map<number | string, number[]>>(null);

    const navigate = useNavigate();

    const csrfToken = getCookie("csrf_token");
    const disabledRatingButtons = currentProfile === null || 
        currentRatingData === null ||
        postData === null ||
        postData.profile === null ||
        currentProfile.id === postData.profile.id;
    const canDeletePost = currentProfile != null &&
        ((postData != null && postData.profile != null &&
        postData.profile.id == currentProfile.id) || 
        currentProfile.accessLevel === "admin");
        

    const fetchPostData = async () => {
        try {
            const response = await fetch(
                `http://localhost:8080/api/posts/${postId}`,
                {
                    method: "GET",
                },
            );

            if (!response.ok) {
                const errorbody: MessageResponse = await response.json();
				throw new Error(errorbody.message);
            }

			const data: PostResponse = await response.json();
            const unpackedData = unpackPost(data);

            setPostData(unpackedData);
            setCommentById(getCommentByIdMap(new Map<number, CommentData>(), unpackedData.comments));
            setCommentChildIdByParentId(getCommentChildIdsByParentIdMap(new Map<number | string, number[]>(), unpackedData.comments));
        } catch (error) {
            setPostErrorMsg((error as Error).message);
        }
    };

    const fetchCurrentRatingData = async () => {
        try {
            const response = await fetch(
                `http://localhost:8080/api/posts/${postId}/ratings/current`,
                {
                    method: "GET",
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

			const data: PostRating = await response.json();

            setCurrentRatingData(data);
        } catch (error) {
            setRatingErrorMsg((error as Error).message);
        }
    };

    const addCommentsForClient = async (comments: CommentData[], increaseCommentCount = false) => { 
        if (commentById === null || commentChildIdByParentId === null || postData === null) {
            throw new Error("Cannot add reply without comment/post data");
        }

        comments.map((comment) => {
            if (comment.parentId !== null) {
                const parentComment = commentById.get(comment.parentId);
                if (parentComment === undefined) {
                    throw new Error("Cannot add reply without parent comment data");
                }
                if (increaseCommentCount) {
                    parentComment.replyCount += 1;
                }
            }
        })
        
        setCommentById(getCommentByIdMap(commentById, comments));
        setCommentChildIdByParentId(getCommentChildIdsByParentIdMap(commentChildIdByParentId, comments));
        setPostData({...postData, commentCount: postData.commentCount + (increaseCommentCount ? comments.length : 0)});
    }

    const deleteCommentForClient = async (id: number) => { 
        if (commentById === null || commentChildIdByParentId === null || postData === null) {
            throw new Error("Cannot add reply without comment/post data");
        }

        const comment = commentById.get(id);
        if (comment === undefined) {
            throw new Error("Cannot delete reply without comment data");
        }
        comment.body = null;
        comment.profile = null;
        comment.deleted = true;

        if (comment.parentId !== null) {
            const parentComment = commentById.get(comment.parentId);
            if (parentComment === undefined) {
                throw new Error("Cannot delete reply without parent comment data");
            }
            parentComment.replyCount -= 1;
        }

        setCommentById(commentById);
        setPostData({...postData, commentCount: postData.commentCount - 1});
    }

    const handleRatingSubmit = async (rating: number) => {
        try {
            if (postData === null) {
                throw new Error('Cannot comment on a post with no data/profile/rating data');
            }
            if (currentProfile === null) {
                throw new Error('Cannot comment on a post with no profile');
            }
            if (currentRatingData === null) {
                throw new Error('Cannot rate a post with no rating data');
            }

            if (currentRatingData.rating === rating) { // clicking like on a liked post means unlike
                rating = 0;
            }

            const response = await fetch(
                `http://localhost:8080/api/posts/${postId}/ratings`,
                {
                    method: "PUT",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json",
                        "X-CSRF-Token": csrfToken,
                    },
                    body: JSON.stringify({
                        id: null,
                        user_id: currentProfile.id,
                        post_id: Number(postId),
                        rating: rating,
                    })
                },
            );

            if (!response.ok) {
                const errorbody: MessageResponse = await response.json();
				throw new Error(errorbody.message);
            }

			setCurrentRatingData({
                id: -1, // dummy
                user_id: currentProfile.id,
                post_id: Number(postId),
                rating: rating,
            });
            setPostData({...postData, rating: postData.rating - currentRatingData.rating + rating});
        } catch (error) {
            setRatingErrorMsg((error as Error).message);
        }
    };

    const handlePostDelete = async () => {
        try {
            const response = await fetch(
                `http://localhost:8080/api/posts/${postId}`,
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

            navigate(
                "/posts"
            )
        } catch (error) {
            // setRatingErrorMsg((error as Error).message);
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
        try {
            if (postData === null) {
                throw new Error('Cannot comment on a post with no data');
            }
            if (currentProfile === null) {
                throw new Error('Cannot comment on a post with no profile')
            }
            const newComment: CommentData = {
                id: -1, // dummy value
                postId: postData.id,
                parentId: null,
                profile: currentProfile,
                createdAt: new Date(),
                body: commentDraft,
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
            
            setCommentDraft("");
            setCommentErrorMsg(null);
            addCommentsForClient([newComment], true);
        }
        catch (error) {
            setCommentErrorMsg((error as Error).message);
        }
        setIsSubmittingComment(false);
    }

    useEffect(() => {
        fetchPostData();
    }, []);

    useEffect(() => {
        if (currentProfile !== null) {
            fetchCurrentRatingData();
        }
    }, [currentProfile]);


    return (
        <div className="body">
            {postErrorMsg !== null && <Alert severity="error">{postErrorMsg}</Alert>}
            {postData !== null && <>
                <Typography variant='caption'>
                    {postData.profile === null ? "(deleted)" : <Link to={`/users/${postData.profile.id}`}>{postData.profile.username}</Link>} • Posted {getConvenientElapsedString(postData.createdAt, loadDate)} • 
                    Last activity {getConvenientElapsedString(postData.activityAt, loadDate)}
                </Typography>
                <Typography variant='h4' gutterBottom>{postData.title}</Typography>
                <Typography variant='body1' gutterBottom sx={{whiteSpace: 'pre-line', marginBottom: 1}}>
                    {postData.body === null ? "(deleted)" : postData.body}
                </Typography>
                <Stack direction='row' spacing={2} sx={{marginBottom: 1, alignItems: 'center'}}>
                    <IconButton 
                        sx={{color: currentRatingData === null || currentRatingData.rating != 1 ? "gray" : "primary.main"}}
                        disabled={disabledRatingButtons}
                        onClick={() => {handleRatingSubmit(1)}}>
                            <ArrowUpIcon/>
                    </IconButton>
                    <Box sx={{minWidth: 30, textAlign: 'center'}}>
                        <Typography variant='body2'>
                            {`${postData.rating > 0 ? "+" : ""}${postData.rating}`}
                        </Typography>
                    </Box>
                    <IconButton 
                        sx={{color: currentRatingData === null || currentRatingData.rating != -1 ? "gray" : "primary.error"}}
                        color='error' 
                        disabled={disabledRatingButtons}
                        onClick={() => {handleRatingSubmit(-1)}}>
                            <ArrowDownward/>
                    </IconButton>
                    {canDeletePost && <Button color='error' sx={{marginLeft: 'auto !important'}} onClick={() => {handlePostDelete()}}>
                        Delete
                    </Button>}
                </Stack>
                <Collapse in={ratingErrorMsg !== null}>
                    <Alert severity="error">{ratingErrorMsg}</Alert>
                </Collapse>
                <Typography variant='h4' gutterBottom>
                    Comments ({postData.commentCount})
                </Typography>
                <Box sx={{paddingBottom: 2}}>
                    <TextField value={commentDraft} 
                        onChange={handleCommentDraftChange}
                        disabled={isSubmittingComment || currentProfile === null}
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
                </Box>
                {commentChildIdByParentId !== null && commentById !== null && <TransitionGroup>
                    {
                        (commentChildIdByParentId.get("root") as number[]).map((id) => (
                            <Collapse key={id}>
                                <CommentBox 
                                    commentId={id}
                                    postId={Number(postId)}
                                    commentChildIdByParentId={commentChildIdByParentId}
                                    commentById={commentById}
                                    depth={0}
                                    addCommentsForClientHandler={addCommentsForClient}
                                    deleteCommentForClientHandler={deleteCommentForClient}
                                />
                            </Collapse>
                        ))
                    }
                </TransitionGroup>}
            </>}
            
        </div>
    );
}
