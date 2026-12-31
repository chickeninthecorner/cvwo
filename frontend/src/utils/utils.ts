export interface IdResponse {
	id: number;
}

const segmenter = new Intl.Segmenter("en", { granularity: "grapheme" });

export function getCharacterCount(text: string) {
  return [...segmenter.segment(text)].length;
}

export interface MessageResponse {
	message: string;
}

export function getConvenientElapsedString(date1: Date, date2: Date): string {
	const elapsedSeconds = Math.floor((date2.getTime() - date1.getTime()) / 1000);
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
	return `at ${date1.toLocaleDateString()}`
}

// copied from w3 schools
export function getCookie(cname: string) {
    let name = cname + "=";
    let decodedCookie = decodeURIComponent(document.cookie);
    let ca = decodedCookie.split(';');
    for(let i = 0; i <ca.length; i++) {
        let c = ca[i];
        while (c.charAt(0) == ' ') {
            c = c.substring(1);
        }
        if (c.indexOf(name) == 0) {
            return c.substring(name.length, c.length);
        }
    }
    return "";
}

export function setCookie(cname: string, cvalue: string, cdate: Date) {
	let expires = "expires="+ cdate.toUTCString();
	document.cookie = cname + "=" + cvalue + ";" + expires + ";path=/";
}