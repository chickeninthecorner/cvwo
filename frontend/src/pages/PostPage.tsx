import { useEffect, useState } from "react"
import { Typography } from '@mui/material'
import CommentBox from "../components/CommentBox.tsx"
import { Link } from 'react-router-dom'
import { useParams } from "react-router-dom"

interface PostResponse {
	userId: number;
    username: string;
    title: string;
    body: string;
    createdAt: string;
	comments: CommentResponse[];
}

interface CommentResponse {
	id: number;
	userId: number;
    username: string;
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
	userId: number;
	username: string;
	createdAt: Date;
	body: string;
	replyCount: number;
    replies: CommentData[];
}

interface PostData {
	userId: number;
    username: string;
    title: string;
    body: string;
    createdAt: Date;
	comments: Array<CommentData>;
}

function unpackComments(comments: CommentResponse[]): CommentData[] {
	return comments.map((comment) => ({
		id: comment.id,
		userId: comment.userId,
		username: comment.username,
		body: comment.body,
		createdAt: new Date(comment.createdAt),
		replyCount: comment.replyCount,
        replies: unpackComments(comment.replies),
	}));
}

export default function PostPage() {
    const { id } = useParams<{ id: string }>();
    const [postData, setPostData] = useState<PostData | null>(null);
	const [errorMsg, setErrorMsg] = useState<string | null>(null);

    const fetchPostData = async () => {
        try {
            const response = await fetch(
                `http://localhost:8080/api/posts/${id}`,
                {
                    method: "GET",
                },
            );

            if (!response.ok) {
                const err = (await response.json()) as MessageResponse;
				throw new Error(err.message);
            }

			const data = await response.json() as PostResponse;

            setPostData({
				userId: data.userId,
                username: data.username,
                title: data.title,
                body: data.body,
                createdAt: new Date(data.createdAt),
				comments: unpackComments(data.comments),
            });
        } catch (error) {
            setErrorMsg((error as Error).message);
        }
    };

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
                Posted by <Link to={`/users/${postData.userId}`}>{postData.username}</Link> at {postData.createdAt.toTimeString()}
            </Typography>
            <Typography variant='body1' gutterBottom={true}>
                {postData.body}
            </Typography>
			<Typography variant='h4'>
                Comments
            </Typography>
			{
				postData.comments.map((comment, index) => <CommentBox key={index} commentData={comment} depth={0}/>)
			}
        </div>
    );
}
