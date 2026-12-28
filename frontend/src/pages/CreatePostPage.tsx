import { useContext, useState, useEffect } from "react";
import { Alert, Collapse, TextField, Typography, Stack, Button } from "@mui/material";
import { CurrentProfileContext } from "../App";
import { getCharacterCount } from "../utils/text";
import { type PostData } from "../utils/post";
import { type MessageResponse } from "../utils/message";
import { type IdResponse } from "../utils/id";
import { getCookie } from "../utils/cookies";
import { useNavigate } from "react-router-dom";

export default function CreatePostPage() {
	const [currentProfile, _setCurrentProfile] = useContext(CurrentProfileContext);
	const [title, setTitle] = useState("");
	const [body, setBody] = useState("");
	const [errorMsg, setErrorMsg] = useState<string | null>(null);
	const [isDraftValid, setIsDraftValid] = useState(false);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const navigate = useNavigate();

	const csrfToken = getCookie("csrf_token");

	const validate = (nextTitle: string, nextBody: string) => {
		if (nextBody == "" || nextTitle == "") {
			setIsDraftValid(false);
		}
		if (nextTitle != "" && getCharacterCount(nextTitle) < 10) {
			setErrorMsg("Title must have at least 10 characters!");
			setIsDraftValid(false);
			return;
		}
		if (nextBody != "" && getCharacterCount(nextBody) < 10) {
			setErrorMsg("Body must have at least 10 characters!");
			setIsDraftValid(false);
			return;
		}
		setErrorMsg(null);
		setIsDraftValid(true);
	}

	const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		setTitle(e.target.value);
		validate(e.target.value, body);
	}

	const handleBodyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		setBody(e.target.value);
		validate(title, e.target.value);
	}

	const handleSubmit = async () => {
		setIsSubmitting(true);
		if (currentProfile === null) {
			throw new Error('Cannot comment on a post with no profile')
		}
		try {
			const postData: PostData = {
				id: -1,
				profile: currentProfile,
				title: title,
				body: body,
				rating: 0,
				commentCount: 0,
				comments: [],
				createdAt: new Date(),
				activityAt: new Date(),
			}

			const response = await fetch(
				`http://localhost:8080/api/posts`,
				{
					method: "POST",
					credentials: "include",
					headers: {
						"Content-Type": "application/json",
						"X-CSRF-Token": csrfToken,
					},
					body: JSON.stringify(postData),
				})
			
			if (!response.ok) {
				const errorbody: MessageResponse = await response.json();
				throw new Error(errorbody.message);
			}

			const data: IdResponse = await response.json();
			const id = data.id;
			
			navigate(`/posts/${id}`)
		}
		catch (error) {
			setErrorMsg((error as Error).message);
		}
		setIsSubmitting(false);
	}

	return (
		<>
			<Typography variant='h2' gutterBottom>Create a post</Typography>
			{currentProfile === null && <Alert severity="error" sx={{marginBottom: 1}}>You are not logged in!</Alert>}
			<TextField label="Title" sx={{marginBottom: 2}} fullWidth onChange={handleTitleChange}/>
			<TextField label="Body" sx={{marginBottom: 2}} fullWidth multiline minRows={5} onChange={handleBodyChange}/>
			<Collapse in={errorMsg !== null}>
				<Alert severity="error" sx={{marginBottom: 2}}>{errorMsg}</Alert>
			</Collapse>
			<Stack>
				<Button variant='contained' size='large' disabled={!isDraftValid || isSubmitting || currentProfile === null} onClick={handleSubmit}>
					{isSubmitting ? "Posting..." : "Post"}
				</Button>
			</Stack>
		</>
	)
}