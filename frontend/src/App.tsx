import { createContext, useEffect, useState } from 'react'
import { createBrowserRouter, Outlet, RouterProvider } from 'react-router-dom'
import './index.css'
import { Box } from '@mui/material'

import HomePage from './pages/HomePage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'
import PostPage from './pages/PostPage.jsx'
import PostsPage from './pages/PostsPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import UserPage from './pages/UserPage.js'
import NavBar from './components/NavBar.js'

import { unpackProfile, type ProfileData, type ProfileResponse } from './utils/profile.js'

interface MessageResponse {
	message: string
}

// Not sure if this is the best way to handle it, fix later
export const AuthContext = createContext<[null | ProfileData, null | React.Dispatch<React.SetStateAction<ProfileData | null>>]>([null, null]);

const router = createBrowserRouter([
    {
        path: '/',
        element: 
            <>
                <NavBar/>
                <Box sx={{minHeight: 50}}/>
                <Outlet/>
            </>,
        errorElement: <NotFoundPage/>,
        children: [
            { 
                index: true, 
                element: <HomePage/>,
            },
            {
                path: 'posts',
                element: <PostsPage/>,
            },
            {
                path: 'posts/:id',
                element: <PostPage/>,
            },
            {
                path: 'login',
                element: <LoginPage/>,
            },
            {
                path: '/users/:id',
                element: <UserPage/>,
            },
        ],
    }
]);

// copied from w3 schools
function getCookie(cname: string) {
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

export default function App() {

    const [ authProfile, setAuthProfile ] = useState<null | ProfileData>(null);

    const token = getCookie('csrf_token');

    const fetchAuthProfile = async () => {
        try {
            //
            const response = await fetch(
                `http://localhost:8080/api/authprofile`,
                {
                    method: "GET",
					credentials: "include",
					headers: {
						"Content-Type": "application/json",
                        'X-CSRF-Token': token,
					},
                },
            );

            if (!response.ok) {
                const err = (await response.json()) as MessageResponse;
                throw new Error(err.message);
            }

            const data = await response.json() as ProfileResponse;
            setAuthProfile(unpackProfile(data));
        } catch (error) {
            console.log(error);
        }
    }

    useEffect(() => {fetchAuthProfile()}, [])

    return (
        <AuthContext.Provider value={[authProfile, setAuthProfile]}>
            <RouterProvider router={router}/>
        </AuthContext.Provider>
    )
}
