import { useEffect, useState, useContext } from "react"
import { Button, Typography, Stack, TextField } from '@mui/material'
import { unpackPosts } from "../utils/post.js"
import PostBox from "../components/PostBox.js"
import type { PostResponse, PostData } from '../utils/post.js'
import { useNavigate, useParams } from "react-router-dom"
import { CurrentProfileContext } from "../App.js"
import type { MessageResponse } from "../utils/utils.js"
import type { Topic } from "../utils/topic.js"

export default function TopicPosts() {
    const { id } = useParams();
    
    const [currentProfile, _setCurrentProfile] = useContext(CurrentProfileContext);

    const [topic, setTopic] = useState<Topic | null>(null);
    const [postsData, setPostsData] = useState<PostData[] | null>(null);
	const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [search, setSearch] = useState("");

    const navigate = useNavigate();

    const fetchTopic = async () => {
        try {
            const response = await fetch(
                `http://localhost:8080/api/topics/${id}`,
                {
                    method: "GET",
                },
            );

            if (!response.ok) {
                const errorbody: MessageResponse = await response.json();
				throw new Error(errorbody.message);
            }

			const data: Topic = await response.json();

            setTopic(data);
        } catch (error) {
            setErrorMsg((error as Error).message);
        }
    }

    const searchPosts = async () => {
        const params = new URLSearchParams({"search": search});
        try {
            const response = await fetch(
                `http://localhost:8080/api/topics/${id}/posts?${params.toString()}`,
                {
                    method: "GET",
                },
            );

            if (!response.ok) {
                const errorbody: MessageResponse = await response.json();
				throw new Error(errorbody.message);
            }

			const data: PostResponse[] = await response.json();

            setPostsData(unpackPosts(data));
        } catch (error) {
            setErrorMsg((error as Error).message);
        }
    };

    const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setSearch(e.target.value);
    }

    useEffect(() => {
        searchPosts();
        fetchTopic();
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
            {topic !== null && <>
                <Typography variant='h2'>{topic.name}</Typography>
                <Typography variant='body1' sx={{marginBottom: 2}}>{topic.description}</Typography>
            </>}
            <Stack spacing={1} direction='row' sx={{marginBottom: 2}}>
                <TextField fullWidth label="Search" onChange={handleSearchChange}/>
                <Button variant="contained" onClick={() => searchPosts()}>Search</Button>
            </Stack>
            <Stack sx={{marginBottom: 2}}>
                <Button 
                    variant='outlined' 
                    size='large' 
                    disabled={currentProfile === null}
                    onClick={() => navigate("/posts/new")}>
                        Create a post
                </Button>
            </Stack>
            {postsData.length > 0 && postsData.map((post) => <PostBox key={post.id} postData={post}/>)}
            {postsData.length == 0 && <Typography variant="body1">No posts yet! Create a new post instead?</Typography>}
        </div>
    );
}
