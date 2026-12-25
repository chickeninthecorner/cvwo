import { useState, useContext, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Typography, TextField, Stack, Button, Alert, Box } from "@mui/material"
import { CurrentProfileContext } from "../App.js";
import { unpackProfile } from "../utils/profile.js";
import type { MessageResponse } from "../utils/message.js";
import type { ProfileResponse } from "../utils/profile.js";

interface Credentials {
	username: string;
	password: string;
}

export default function LoginPage() {
	const [_, setCurrentProfile] = useContext(CurrentProfileContext);

	const timer = useRef<undefined | ReturnType<typeof setTimeout>>(undefined);
	const [credentials, setCredentials] = useState<Credentials>({username: "", password: ""})
	const [errorMsg, setErrorMsg] = useState<string | null>(null);
	const [isOk, setIsOk] = useState<boolean>(false); // temp
	const navigate = useNavigate();
	
	const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		setCredentials({...credentials, password: e.target.value});
	}

	const handleUsernameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		setCredentials({...credentials, username: e.target.value});
	}

	// Not sure if this is the best way to handle it, fix later
	if (setCurrentProfile == null) {
		throw new Error("Missing CurrentProfileContext provider");
	}

	const handleLogin = async () => {
		try {
			const response = await fetch(
                `http://localhost:8080/api/sessions`,
                {
                    method: "POST",
					credentials: "include",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify(credentials)
                },
            );

			if (!response.ok) {
				const errorbody: MessageResponse = await response.json();
				throw new Error(errorbody.message);
			}

			const data: ProfileResponse = await response.json();

			setIsOk(true);
			setErrorMsg(null);
			setCurrentProfile(unpackProfile(data));
			
			timer.current = setTimeout(() => navigate("/"), 3000);
		} 
		catch (error) {
			setErrorMsg((error as Error).message);
			setIsOk(false);
		}
	}

	useEffect(() =>
		(() => clearTimeout(timer.current))
	, [])

	return (
		<Box>
			<Typography variant="h2" gutterBottom={true}>
				Login
			</Typography>
			<Stack direction={"row"} spacing={2}>
				<TextField label="Username" variant="outlined" onChange={handleUsernameChange}/>
				<TextField label="Password" variant="outlined" onChange={handlePasswordChange}/>
				<Button variant="contained" onClick={handleLogin}>Log in</Button>
				{errorMsg !== null && <Alert severity="error">{errorMsg}</Alert>}
				{isOk && <Alert severity="success">Successfully logged in!</Alert>}
			</Stack>
		</Box>
	);
}