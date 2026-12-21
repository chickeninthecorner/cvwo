import { useEffect, useState } from "react"
import { Typography } from '@mui/material'
import CommentBox from "../components/CommentBox.tsx"
import { Link } from 'react-router-dom'
import { useParams } from "react-router-dom"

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

interface PostResponse {
    id: number;
	profile: ProfileResponse
    title: string;
    body: string;
    createdAt: string;
	comments: CommentResponse[];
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

interface PostData {
    id: number;
	profile: ProfileData;
    title: string;
    body: string;
    createdAt: Date;
	comments: Array<CommentData>;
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
                id: data.id,
				profile: unpackProfile(data.profile),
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
                Posted by <Link to={`/users/${postData.profile.id}`}>{postData.profile.username}</Link> at {postData.createdAt.toTimeString()}
            </Typography>
            <Typography variant='body1' gutterBottom={true}>
                {postData.body}
            </Typography>
			<Typography variant='h4'>
                Comments
            </Typography>
			{
				postData.comments.map((comment, _) => <CommentBox key={comment.id} commentData={comment} depth={0}/>)
			}
        </div>
    );
}
