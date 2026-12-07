
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const http = require("http");
const { Server } = require("socket.io");

require("dotenv").config();

const authRoutes = require("./routes/auth");
const postRoutes = require("./routes/posts");
const messageRoutes = require("./routes/messages");

const app = express();

// Create HTTP server
const server = http.createServer(app);

// Connect Socket.IO
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

// Middleware
app.use(cors());
app.use(express.json());

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/posts", postRoutes);
app.use("/api/messages", messageRoutes);

// MongoDB Connection
mongoose.connect(process.env.MONGO_URI, {
    dbName: "vibespace"
})
    .then(() => {
        console.log("MongoDB Connected Successfully! 💙");
    })
    .catch((error) => {
        console.log("MongoDB Connection Error:", error.message);
    });

// Socket.IO connection

// Track online users
const onlineUsers = new Map();
const lastSeenUsers = new Map();

// Socket.IO connection

// Socket.IO connection
io.on("connection", (socket) => {
    console.log("A user connected:", socket.id);

    // User joins their personal room
    socket.on("joinRoom", (userId) => {
        const id = String(userId);

        socket.data.userId = id;
        socket.join(id);

        if (!onlineUsers.has(id)) {
            onlineUsers.set(id, new Set());
        }

        onlineUsers.get(id).add(socket.id);

        // Notify everyone that this user is online
        io.emit("userStatus", {
            userId: id,
            online: true
        });

        // Send current online users
        socket.emit("onlineUsers", Array.from(onlineUsers.keys()));

        // Send last seen information
        socket.emit(
            "lastSeenUsers",
            Object.fromEntries(lastSeenUsers)
        );

        console.log("User online:", id);
    });

    // Send real-time messages
    socket.on("sendMessage", (data) => {
        const { receiverId, message } = data;

        if (receiverId && message) {
            io.to(String(receiverId)).emit("receiveMessage", message);
        }
    });

    // Handle disconnection
    socket.on("disconnect", () => {
        const userId = socket.data.userId;

        if (userId && onlineUsers.has(userId)) {
            const userSockets = onlineUsers.get(userId);

            userSockets.delete(socket.id);

            // Mark offline only when all connections close
            if (userSockets.size === 0) {
                onlineUsers.delete(userId);

                const lastSeen = new Date().toISOString();

                lastSeenUsers.set(userId, lastSeen);

                io.emit("userStatus", {
                    userId,
                    online: false,
                    lastSeen
                });

                console.log("User offline:", userId);
            }
        }

        console.log("A user disconnected:", socket.id);
    });
});


// Test route
app.get("/", (req, res) => {
    res.send("Welcome to VibeSpace Backend! 💙");
});

// Start Server
const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
    console.log(`VibeSpace server running on port ${PORT}`);
});
