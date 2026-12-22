import { Typography, TextField, Stack, Button, Alert, Box} from "@mui/material"
import { useNavigate } from "react-router-dom";
import { useState } from "react";
import React from "react";

interface Credentials {
	username: string;
	password: string;
}

interface MessageResponse {
	message: string;
}

export default function LoginPage() {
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

	const handleLogin = async () => {
		try {
			const response = await fetch(
                `http://localhost:8080/api/login`,
                {
                    method: "POST",
					credentials: "include",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify(credentials)
                },
            );

			const data = await response.json() as MessageResponse;
			if (!response.ok) {
				throw new Error(data.message);
			}
			setIsOk(true);
			setErrorMsg(null);
			
			setTimeout(() => navigate("/"), 3000);
		} 
		catch (error) {
			setErrorMsg((error as Error).message);
			setIsOk(false)
		}
	}

	return (
		<Box>
			<Typography variant="h2" gutterBottom={true}>
				Login
			</Typography>
			<Stack direction={"row"} spacing={2}>
				<TextField label="Username" variant="outlined" onChange={handleUsernameChange}/>
				<TextField label="Password" variant="outlined" onChange={handlePasswordChange}/>
				<Button variant="contained" onClick={handleLogin}>Login</Button>
				{errorMsg !== null && <Alert severity="error">{errorMsg}</Alert>}
				{isOk && <Alert severity="success">Successfully logged in!</Alert>}
			</Stack>
		</Box>
	);
}