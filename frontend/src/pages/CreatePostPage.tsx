import { useContext, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Alert, Collapse, TextField, Typography, Stack, Button, Autocomplete } from "@mui/material";
import { CurrentProfileContext } from "../App";
import { getCookie, getCharacterCount } from "../utils/utils";
import type { PostData } from "../utils/post";
import type { MessageResponse, IdResponse } from "../utils/utils";
import type { Topic } from "../utils/topic";

export default function CreatePostPage() {
	const [currentProfile, _setCurrentProfile] = useContext(CurrentProfileContext);

	const [title, setTitle] = useState("");
	const [body, setBody] = useState("");
	const [errorMsg, setErrorMsg] = useState<string | null>(null);
	const [isDraftValid, setIsDraftValid] = useState(false);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [topicOptions, setTopicOptions] = useState<Topic[] | null>(null);
	const [topicIndex, setTopicIndex] = useState<number | null>(null);

	const navigate = useNavigate();

	const csrfToken = getCookie("csrf_token");

	const fetchTopics = async () => {
		try {
			const response = await fetch(
				`http://localhost:8080/api/topics`,
				{
					method: "GET",
				},
			);

			if (!response.ok) {
				const errorbody: MessageResponse = await response.json();
				throw new Error(errorbody.message);
			}

			const data: Topic[] = await response.json();

			setTopicOptions(data);
		} catch (error) {
			setErrorMsg((error as Error).message);
		}
	};

	const validate = (nextTitle: string, nextBody: string, nextTopic: number | null) => {
		setIsDraftValid(true);
		if (nextBody == "" || nextTitle == "" || topicOptions == null || nextTopic == null) {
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
	}

	const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		setTitle(e.target.value);
		validate(e.target.value, body, topicIndex);
	}

	const handleBodyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		setBody(e.target.value);
		validate(title, e.target.value, topicIndex);
	}

	const handleTopicIndexChange = (topicIndex: number | null) => {
		setTopicIndex(topicIndex);
		validate(title, body, topicIndex);
	}

	const handleSubmit = async () => {
		setIsSubmitting(true);
		if (currentProfile === null) {
			throw new Error('Cannot create a post without an account')
		}
		if (topicOptions === null || topicIndex === null) {
			throw new Error('Cannot create a post without a topic')
		}
		try {
			const postData: PostData = {
				id: -1,
				profile: currentProfile,
				topicId: topicOptions[topicIndex - 1].id,
				title: title,
				body: body,
				rating: 0,
				commentCount: 0,
				comments: [],
				deleted: false,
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

	useEffect(() => {fetchTopics()}, [])

	return (
		<>
			<Typography variant='h2' gutterBottom>Create a post</Typography>
			{currentProfile === null && <Alert severity="error" sx={{marginBottom: 1}}>You are not logged in!</Alert>}
			<TextField label="Title" sx={{marginBottom: 2}} fullWidth onChange={handleTitleChange}/>
			<TextField label="Body" sx={{marginBottom: 2}} fullWidth multiline minRows={5} onChange={handleBodyChange}/>
			{topicOptions !== null && <Autocomplete
				options={topicOptions}
				getOptionLabel={(option) => option.name}
				getOptionValue={(option) => option.id}
				onChange={(_, value) => handleTopicIndexChange(value)}
				sx={{marginBottom: 2}}
				renderInput={(params) => <TextField {...params} label="Topics" />}
			/>}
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