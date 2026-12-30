import { useState, useEffect } from "react"
import { useParams } from "react-router-dom";
import { Typography, Alert, Box } from "@mui/material"
import { unpackProfile } from "../utils/profile.js";
import type { ProfileResponse, ProfileData } from "../utils/profile.js";
import type { MessageResponse } from "../utils/utils.js";
import { getConvenientElapsedString } from "../utils/utils.js";
import { unpackPosts } from "../utils/post.js";
import type { PostResponse, PostData } from "../utils/post.js";
import PostBox, { PostListHeader } from "../components/PostBox.js";
import StarIcon from '@mui/icons-material/Star';


export default function UserPage() {
	const { id } = useParams<{ id: string }>();

	const [profileData, setProfileData] = useState<ProfileData | null>(null)
	const [profileErrorMsg, setProfileErrorMsg] = useState<string | null>(null);
	const [postErrorMsg, setPostsErrorMsg] = useState<string | null>(null);
	const [loadDate, _setLoadDate] = useState(new Date());
	const [postsData, setPostsData] = useState<PostData[] | null>(null);

	const fetchProfileData = async () => {
			try {
				const response = await fetch(
					`http://localhost:8080/api/users/${id}`,
					{
						method: "GET",
					},
				);
	
				if (!response.ok) {
					const errorbody: MessageResponse = await response.json();
					throw new Error(errorbody.message);
				}
	
				const data: ProfileResponse = await response.json();
	
				setProfileData(unpackProfile(data));
			} catch (error) {
				setProfileErrorMsg((error as Error).message);
			}
		};
	
	const searchPosts = async () => {
		try {
			const response = await fetch(
				`http://localhost:8080/api/users/${id}/posts`,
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
	
	useEffect(() => {
		fetchProfileData();
		searchPosts();
	}, [])

	return (
		<>
			{profileData !== null && <>
				<Typography variant='h2'>{`${profileData.username}'s profile`}</Typography>
				<Box sx={{display: 'flex', alignItems: 'center', gap: 1}}>
					<StarIcon fontSize="large"/>
					<Typography variant='body1'>{`Contribution: ${profileData.contribution > 0 ? "+" : ""}${profileData.contribution}`}</Typography>
				</Box>
				<Typography variant='body1' gutterBottom>{`Account created ${getConvenientElapsedString(profileData.createdAt, loadDate)}`}</Typography>
			</>}
			{profileErrorMsg !== null && <Alert severity="error" sx={{marginBottom: 1}}>{profileErrorMsg}</Alert>}
			{postErrorMsg != null && <Alert severity="error" sx={{marginBottom: 1}}>{postErrorMsg}</Alert>}
			{postsData !== null && <>
				<Typography variant='h4' gutterBottom>{`Posts (${postsData.length})`}</Typography>
                {postsData.length > 0 && <>
					<PostListHeader/>
					{postsData.map((post) => <PostBox key={post.id} postData={post}/>)}
				</>}
                {postsData.length == 0 && <Typography variant="body1">No posts yet!</Typography>}
            </>}
		</>
		
	);
}