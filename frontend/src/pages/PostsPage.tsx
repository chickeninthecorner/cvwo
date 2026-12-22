import { useEffect, useState } from "react"
import { Typography } from '@mui/material'
import { unpackPosts } from "../utils/post.js"
import PostBox from "../components/PostBox.js"
import type { MessageResponse } from "../utils/message.js"
import type { PostResponse, PostData } from '../utils/post.js'

export default function PostPage() {
    const [postsData, setPostsData] = useState<PostData[] | null>(null);
	const [errorMsg, setErrorMsg] = useState<string | null>(null);

    const fetchPostData = async () => {
        try {
            const response = await fetch(
                `http://localhost:8080/api/posts`,
                {
                    method: "GET",
                },
            );

            if (!response.ok) {
                const err = (await response.json()) as MessageResponse;
				throw new Error(err.message);
            }

			const data = await response.json() as PostResponse[];

            setPostsData(unpackPosts(data));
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

    if (postsData === null) {
        return (<></>);
    }

    return (
        <div className="body">
            <Typography variant='h2'>Posts</Typography>
            <Typography variant="h2"></Typography>
            {errorMsg !== null && <p>{errorMsg}</p>}
            {postsData.map((post) => <PostBox key={post.id} postData={post}/>)}
        </div>
    );
}
