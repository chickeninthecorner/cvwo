import { useContext } from "react";
import { Typography } from "@mui/material";
import { CurrentProfileContext } from "../App.js";

export default function HomePage() {
	
	const [currentProfile, _] = useContext(CurrentProfileContext);
	
	console.log(currentProfile);

	return (
		<>
			<Typography variant="h2">{`Welcome to the site, ${currentProfile === null ? "guest" : currentProfile.username}!`}</Typography>
		</>
	);
}