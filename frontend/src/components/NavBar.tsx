import { useContext } from "react";
import { useNavigate } from "react-router-dom";
import { AppBar, Button, Container, Toolbar, Typography } from "@mui/material";
import { AuthContext } from "../App.js";

export default function NavBar() {
	const navigate = useNavigate() 

	const [authProfile, _] = useContext(AuthContext);

	const buttonSx = {color: "white"};

	return (
		<>
			<AppBar>
				<Container maxWidth="xl">
					<Toolbar>
						<Typography variant="h6" sx={{fontWeight: "bold", paddingRight: 3}}>Dog Forums</Typography>
						<Button variant="text" sx={buttonSx} onClick={() => navigate('/')}>Home</Button>
						<Button variant="text" sx={buttonSx} onClick={() => navigate('/posts')}>Posts</Button>
						{authProfile === null && <Button variant="text" sx={{...buttonSx, marginLeft: 'auto'}} onClick={() => navigate('/login')}>Login</Button>}
					</Toolbar>
				</Container>
			</AppBar>
		</>
	)
}