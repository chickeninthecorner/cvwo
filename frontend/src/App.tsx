import { createContext, useEffect, useState } from 'react'
import { createBrowserRouter, Outlet, RouterProvider } from 'react-router-dom'
import { Box } from '@mui/material'
import { createTheme, ThemeProvider } from '@mui/material/styles'

import HomePage from './pages/HomePage.js'
import NotFoundPage from './pages/NotFoundPage.js'
import PostPage from './pages/PostPage.js'
import PostsPage from './pages/PostsPage.js'
import LoginPage from './pages/LoginPage.js'
import UserPage from './pages/UserPage.js'
import NavBar from './components/NavBar.js'
import SignupPage from './pages/SignupPage.js'
import CreatePostPage from './pages/CreatePostPage.js'
import TopicsPage from './pages/TopicsPage.js'
import TopicPosts from './pages/TopicPostsPage.js'

import { unpackProfile } from './utils/profile.js'
import { getCookie } from './utils/utils.js'
import type { ProfileData, ProfileResponse } from './utils/profile.js'
import type { MessageResponse } from './utils/utils.js'

import './index.css'

export const CurrentProfileContext = createContext<[null | ProfileData, null | React.Dispatch<React.SetStateAction<ProfileData | null>>]>([null, null]);

const theme = createTheme({
    components: {
        MuiTypography: {
            styleOverrides: {
                root: {
                    overflowWrap: 'break-word',
                },
            },
        },
    },
});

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
                path: 'posts/new',
                element: <CreatePostPage/>
            },
            {
                path: 'login',
                element: <LoginPage/>,
            },
            {
                path: 'users/:id',
                element: <UserPage/>,
            },
            {
                path: 'signup',
                element: <SignupPage/>
            },
            {
                path: 'topics',
                element: <TopicsPage/>
            },
            {
                path: 'topics/:id/posts',
                element: <TopicPosts/>
            },
        ],
    }
]);

export default function App() {
    const [ currentProfile, setCurrentProfile ] = useState<null | ProfileData>(null);

    const token = getCookie('csrf_token');

    const fetchAuthProfile = async () => {
        try {
            //
            const response = await fetch(
                `http://localhost:8080/api/users/current`,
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
                const errorbody: MessageResponse = await response.json();
                throw new Error(errorbody.message);
            }

            const data: ProfileResponse = await response.json();
            setCurrentProfile(unpackProfile(data));
            console.log(unpackProfile(data));
        } catch (error) {
            console.log(error);
        }
    }

    useEffect(() => {fetchAuthProfile()}, [])

    return (
        <CurrentProfileContext.Provider value={[currentProfile, setCurrentProfile]}>
            <ThemeProvider theme={theme}>
                <RouterProvider router={router}/>
            </ThemeProvider>
        </CurrentProfileContext.Provider>
    )
}
