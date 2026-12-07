
const express = require("express");
const router = express.Router();

const Message = require("../models/Message");
const User = require("../models/User");

// SEND A MESSAGE
router.post("/", async (req, res) => {
    try {
        const { sender, receiver, text } = req.body;

        if (!sender || !receiver || !text || !text.trim()) {
            return res.status(400).json({
                message: "Please provide all message details."
            });
        }

        const senderUser = await User.findById(sender);
        const receiverUser = await User.findById(receiver);

        if (!senderUser || !receiverUser) {
            return res.status(404).json({
                message: "User not found."
            });
        }

        const newMessage = await Message.create({
            sender,
            receiver,
            text: text.trim()
        });

        const populatedMessage = await Message.findById(newMessage._id)
            .populate("sender", "username name profilePicture")
            .populate("receiver", "username name profilePicture");

        res.status(201).json({
            message: "Message sent successfully! 💙",
            newMessage: populatedMessage
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});

// GET CONVERSATION BETWEEN TWO USERS
router.get("/:userId/:otherUserId", async (req, res) => {
    try {
        const { userId, otherUserId } = req.params;

        const messages = await Message.find({
            $or: [
                { sender: userId, receiver: otherUserId },
                { sender: otherUserId, receiver: userId }
            ]
        })
            .populate("sender", "username name profilePicture")
            .populate("receiver", "username name profilePicture")
            .sort({ createdAt: 1 });

        res.json({
            message: "Messages fetched successfully!",
            messages
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});

module.exports = router;
