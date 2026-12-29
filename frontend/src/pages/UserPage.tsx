import { useState, useEffect } from "react"
import { useParams } from "react-router-dom";
import { Typography, Alert } from "@mui/material"
import { unpackProfile } from "../utils/profile.js";
import type { ProfileResponse, ProfileData } from "../utils/profile.js";
import type { MessageResponse } from "../utils/utils.js";
import { getConvenientElapsedString } from "../utils/utils.js";


export default function UserPage() {
	const { id } = useParams<{ id: string }>();
	
	const [profileData, setProfileData] = useState<ProfileData | null>(null)
	const [errorMsg, setErrorMsg] = useState<string | null>(null);
	const [loadDate, _setLoadDate] = useState(new Date());

	const fetchPostData = async () => {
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
				setErrorMsg((error as Error).message);
			}
		};
	
	useEffect(() => {fetchPostData()}, [])

	return (
		<>
			{profileData !== null && <>
				<Typography variant='h2'>{`${profileData.username}'s profile`}</Typography>
				<Typography variant='body1'>{`Rating: ${profileData.rating}`}</Typography>
				<Typography variant='body1'>{`Account created ${getConvenientElapsedString(profileData.createdAt, loadDate)}`}</Typography>
			</>}
			{errorMsg !== null && <Alert severity="error">{errorMsg}</Alert>}
		</>
		
	);
}