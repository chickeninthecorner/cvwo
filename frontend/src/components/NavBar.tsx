import { AppBar, Button, Container, Toolbar, Typography, Box } from "@mui/material";
import { useNavigate } from "react-router-dom";
import { useEffect } from "react";

export default function NavBar() {
	const navigate = useNavigate() 

	useEffect(() => console.log("loaded navbar"), [])

	const buttonSx = {color: "white"};

	return (
		<>
			<AppBar>
				<Container maxWidth="xl">
					<Toolbar>
						<Typography variant="h6" sx={{fontWeight: "bold", paddingRight: 3}}>Dog Forums</Typography>
						<Button variant="text" sx={buttonSx} onClick={() => navigate('/')}>Home</Button>
						<Button variant="text" sx={buttonSx} onClick={() => navigate('/posts')}>Posts</Button>
						<Button variant="text" sx={{...buttonSx, marginLeft: 'auto'}} onClick={() => navigate('/login')}>Login</Button>
					</Toolbar>
				</Container>
			</AppBar>
		</>
	)
}