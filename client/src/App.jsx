import { HashRouter as Router, Route, Routes, useLocation } from "react-router-dom";

import Navbar from "./components/Navbar.jsx";

import Home from "./pages/Home.jsx";
import Login from "./pages/Login.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import CreateRoom from "./pages/CreateRoom.jsx";
import JoinRoom from "./pages/JoinRoom.jsx";
import Room from "./pages/Room.jsx";
import TransferScene from "./components/TransferScene.jsx";

import { AuthProvider } from "./context/AuthContext.jsx";

function PageBackdrop() {
    const { pathname } = useLocation();
    return pathname === "/" ? null : <TransferScene />;
}

const App = () => {
    return (
        <Router>
            <AuthProvider>
                <PageBackdrop />
                <Navbar />

                <Routes>
                    <Route
                        path="/"
                        element={<Home />}
                    />

                    <Route
                        path="/login"
                        element={<Login />}
                    />

                    <Route element={<ProtectedRoute />}>
                        <Route
                            path="/create-room"
                            element={<CreateRoom />}
                        />

                        <Route
                            path="/join-room"
                            element={<JoinRoom />}
                        />

                        <Route
                            path="/room/:roomId"
                            element={<Room />}
                        />
                    </Route>
                </Routes>
            </AuthProvider>
        </Router>
    );
};

export default App;
