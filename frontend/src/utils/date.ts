export function getConvenientElapsedString(date: Date): string {
	const elapsedSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
	const elapsedMinutes = Math.floor(elapsedSeconds / 60);
	const elapsedHours = Math.floor(elapsedMinutes / 60);
	const elapsedDays = Math.floor(elapsedHours / 24);

	if (elapsedSeconds < 60) {
		return `${elapsedSeconds}s ago`
	}
	else if (elapsedMinutes < 60) {
		return `${elapsedMinutes}m ago`
	}
	else if (elapsedHours < 24) {
		return `${elapsedHours}h ago`
	}
	else if (elapsedDays < 14) {
		return `${elapsedDays}d ago`
	}
	return `at ${date.toLocaleDateString}`
}