import { useContext } from "react";
import { Typography } from "@mui/material";
import { AuthContext } from "../App.js";

export default function HomePage() {
	
	const [authProfile, _] = useContext(AuthContext);
	
	console.log(authProfile);

	return (
		<>
			<Typography variant="h2">{`Welcome to the site, ${authProfile === null ? "guest" : authProfile.username}!`}</Typography>
		</>
	);
}