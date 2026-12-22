import { useEffect, useState } from "react"
import { Typography } from '@mui/material'
import CommentBox from "../components/CommentBox.tsx"
import { Link } from 'react-router-dom'
import { useParams } from "react-router-dom"
import type { PostResponse, PostData } from '../utils/post'
import { unpackComments } from '../utils/comment'
import { unpackProfile } from '../utils/profile'


interface MessageResponse {
	message: string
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
            console.log(data)

            setPostData({
                id: data.id,
				profile: unpackProfile(data.profile),
                title: data.title,
                body: data.body,
                createdAt: new Date(data.createdAt),
                commentCount: data.commentCount,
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
                Comments ({postData.commentCount})
            </Typography>
			{
				postData.comments.map((comment, _) => <CommentBox key={comment.id} commentData={comment} depth={0}/>)
			}
        </div>
    );
}
