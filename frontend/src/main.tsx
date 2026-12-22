import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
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


createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <RouterProvider router={router}/>
    </StrictMode>,
)
