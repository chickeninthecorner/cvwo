import { Link } from 'react-router-dom'
import { useState } from "react"
import { Typography } from '@mui/material'

interface CommentBoxProps {
	commentData: CommentData;
	depth: number;
}

interface ProfileResponse {
    id: number;
    username: string;
    rating: number;
    createdAt: string;
}

interface ProfileData {
    id: number;
    username: string;
    rating: number;
    createdAt: Date;
}

interface CommentResponse {
	id: number;
	profile: ProfileResponse;
    createdAt: string;
    body: string;
	replyCount: number;
    replies: CommentResponse[];
}

interface MessageResponse {
	message: string
}

interface CommentData {
	id: number;
	profile: ProfileData;
	createdAt: Date;
	body: string;
	replyCount: number;
    replies: CommentData[];
}

function unpackProfile(profile: ProfileResponse): ProfileData {
    return {
        id: profile.id,
        username: profile.username,
        rating: profile.rating,
        createdAt: new Date(profile.createdAt),
    }
}

function unpackComments(comments: CommentResponse[]): CommentData[] {
	return comments.map((comment) => ({
		id: comment.id,
		profile: unpackProfile(comment.profile),
		body: comment.body,
		createdAt: new Date(comment.createdAt),
		replyCount: comment.replyCount,
        replies: unpackComments(comment.replies),
	}));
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

	return (
		<div className={className}>
			<Typography variant='caption'>
                Posted by <Link to={`/users/${commentData.profile.id}`}>{commentData.profile.username}</Link> at {commentData.createdAt.toTimeString()}
            </Typography>
            <Typography variant='body1'>
				{commentData.body}
			</Typography>
			{errorMsg !== null && <p>{errorMsg}</p>}
			{(commentData.replyCount > commentData.replies.length) && <button onClick={() => fetchReplies()}>Load more replies</button>}
			{
				commentData.replies.map((comment, index) => 
					<>
						<CommentBox key={index} commentData={comment} depth={props.depth + 1}/>
					</>
				)
			}
		</div>
	);
}