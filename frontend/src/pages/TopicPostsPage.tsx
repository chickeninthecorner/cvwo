import { useEffect, useState, useContext } from "react"
import { Button, Typography, Stack, TextField, Alert } from '@mui/material'
import { unpackPosts } from "../utils/post.js"
import PostBox from "../components/PostBox.js"
import type { PostResponse, PostData } from '../utils/post.js'
import { useNavigate, useParams } from "react-router-dom"
import { CurrentProfileContext } from "../App.js"
import type { MessageResponse } from "../utils/utils.js"
import type { TopicResponse } from "../utils/topic.js"
import { PostListHeader } from "../components/PostBox.js"

export default function TopicPosts() {
    const { id } = useParams();
    
    const [currentProfile, _setCurrentProfile] = useContext(CurrentProfileContext);

    const [topic, setTopic] = useState<TopicResponse | null>(null);
    const [postsData, setPostsData] = useState<PostData[] | null>(null);
	const [topicErrorMsg, setTopicErrorMsg] = useState<string | null>(null);
    const [postsErrorMsg, setPostsErrorMsg] = useState<string | null>(null);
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

			const data: TopicResponse = await response.json();

            setTopic(data);
        } catch (error) {
            setTopicErrorMsg((error as Error).message);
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
            setPostsErrorMsg((error as Error).message);
        }
    };

    const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setSearch(e.target.value);
    }

    useEffect(() => {
        searchPosts();
        fetchTopic();
    }, []);

    return (
        <div className="body">
            {topic !== null && <>
                <Typography variant='h2'>{topic.name}</Typography>
                <Typography variant='body1' sx={{marginBottom: 2}}>{topic.description}</Typography>
            </>}
            {topicErrorMsg !== null && <Alert severity="error">{topicErrorMsg}</Alert>}
            <Stack spacing={1} direction='row' sx={{marginBottom: 2}}>
                <TextField fullWidth label={`Search ${topic !== null ? `in ${topic.name}` : ""}`} onChange={handleSearchChange}/>
                <Button variant="contained" onClick={() => searchPosts()}>Search</Button>
            </Stack>
            <Stack sx={{marginBottom: 2}}>
                <Button 
                    variant='outlined' 
                    size='large' 
                    disabled={currentProfile === null}
                    onClick={() => navigate(`/posts/new?topic=${id}`)}>
                        Create a post {topic !== null ? `in ${topic.name}` : ""}
                </Button>
            </Stack>
            {postsData !== null && <>
                {postsData.length > 0 && <>
                    <PostListHeader/>
                    {postsData.map((post) => <PostBox key={post.id} postData={post}/>)}
                </>}
                {postsData.length == 0 && <Typography variant="body1">No posts yet! Create a new post instead?</Typography>}
            </>}
            {postsErrorMsg !== null && <Alert severity="error">{postsErrorMsg}</Alert>}
        </div>
    );
}
