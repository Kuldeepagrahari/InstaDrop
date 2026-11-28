import express from "express"
import { createServer } from "node:http"
import cors from "cors"
import dotenv from "dotenv"
dotenv.config()
import mongo from "./utils/db.js"
import router from "./routes/roomRoutes.js"
import { adminAuth } from "./config/firebaseAdmin.js"
import Room from "./models/rooms.js"
import Item from "./models/items.js"
import ShareBudget from "./models/shareBudget.js"
import { attachRoomSocket } from "./utils/roomSocket.js"
const app = express();
const server = createServer(app);
const allowedOrigins = [
    "https://instadrop-sigma.vercel.app",
    process.env.CLIENT_ORIGIN,
    ...(process.env.NODE_ENV !== "production" ? ["http://localhost:5173", "http://127.0.0.1:5173"] : [])
].filter(Boolean);

app.locals.publishRoomItem = attachRoomSocket(server, {
    verifyToken: (token) => adminAuth.verifyIdToken(token),
    roomExists: (roomId) => Room.exists({ roomId }),
    allowedOrigins
});

app.use(cors({
    origin: allowedOrigins,
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true
}));
app.get("/", (req, res) => {
    res.json({
        message: "QuickDrop server is running"
    });
});

app.use("/api/rooms", router);

app.get("/hi", (req, res) => {
    try {
        return res.json(
            {
                "Message": "Hello Server",
                "Status": "ok"
            }
        )
    } catch (error) {
        return error
    }
})

const PORT = process.env.PORT || 5000;

const runServer = async () => {
    await mongo()
    await Promise.all([Item.init(), ShareBudget.init()]);
    server.listen(PORT, "0.0.0.0", () => {
        console.log(`Server running on http://localhost:${PORT}`);
    });  
}

runServer().catch((error) => {
    console.error("Could not start server:", error.message);
    process.exitCode = 1;
});
