import { useContext } from "react";
import { useNavigate } from "react-router-dom";
import { AppBar, Button, Container, Toolbar } from "@mui/material";
import { CurrentProfileContext } from "../App.js";
import { getCookie, setCookie } from "../utils/utils.ts"

export default function NavBar() {
	const navigate = useNavigate() 

	const [currentProfile, setCurrentProfile] = useContext(CurrentProfileContext);

	const buttonSx = {color: "white"};

	// Not sure if this is the best way to handle it, fix later
	if (setCurrentProfile == null) {
		throw new Error("Missing CurrentProfileContext provider")
	}

	const token = getCookie('csrf_token');
	const profileButtonText = currentProfile === null ? "" : currentProfile.accessLevel === "admin" ? `${currentProfile.username} (ADMIN)` : currentProfile.username;

	const handleLogout = async () => {
		try {
			await fetch(
				`http://localhost:8080/api/sessions/current`,
				{
					method: "DELETE",
					credentials: "include",
					headers: {
						"Content-Type": "application/json",
						'X-CSRF-Token': token,
					},
				},
			);
		} 
		catch (error) {
			console.log(error);
		}
		finally {
			setCurrentProfile(null);
			setCookie('csrf_token', '', new Date(new Date().getMilliseconds() - new Date().getMilliseconds()));
			setCookie('session_token', '', new Date(new Date().getMilliseconds() - new Date().getMilliseconds()));
		}
	}

	return (
		<>
			<AppBar>
				<Container maxWidth="xl">
					<Toolbar sx={{gap: 3}}>
						<Button variant="text" sx={{...buttonSx, fontWeight: "bold", fontSize: 20, fontFamily: 'cursive'}} onClick={() => navigate('/')}>Dog Forums</Button>
						<Button variant="text" sx={buttonSx} onClick={() => navigate('/topics')}>Topics</Button>
						<Button variant="text" sx={buttonSx} onClick={() => navigate('/posts')}>Posts</Button>
						{currentProfile !== null && <>
							<Button variant="text" sx={buttonSx} onClick={() => navigate(`/users/${currentProfile.id}`)}>{profileButtonText}</Button>
						</>}
						<Button variant="text" sx={{...buttonSx, marginLeft: 'auto'}} onClick={() => navigate('/signup')}>Sign up</Button>
						{currentProfile === null && <>
							<Button variant="text" sx={{...buttonSx}} onClick={() => navigate('/login')}>Login</Button>
						</>}
						{currentProfile !== null && <>
							<Button variant="text" sx={{...buttonSx}} onClick={() => handleLogout()}>Log out</Button>
						</>}
					</Toolbar>
				</Container>
			</AppBar>
		</>
	)
}