const express = require("express");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Notification = require("../models/Notification");

const router = express.Router();

// USER REGISTRATION
router.post("/register", async (req, res) => {
    try {
        const { username, email, password } = req.body;

        // Check if all fields are provided
        if (!username || !email || !password) {
            return res.status(400).json({
                message: "Please fill all fields"
            });
        }

        // Check if user already exists
        const existingUser = await User.findOne({
            $or: [{ email }, { username }]
        });

        if (existingUser) {
            return res.status(400).json({
                message: "Username or email already exists"
            });
        }

        // Encrypt password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Create new user
        const newUser = new User({
            username,
            email,
            password: hashedPassword
        });

        await newUser.save();

        res.status(201).json({
            message: "Account created successfully!",
            user: {
                id: newUser._id,
                username: newUser.username,
                email: newUser.email
            }
        });

    } catch (error) {
        res.status(500).json({
            message: "Registration failed",
            error: error.message
        });
    }
});


// USER LOGIN
router.post("/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        // Find user
        const user = await User.findOne({ email });

        if (!user) {
            return res.status(400).json({
                message: "Invalid email or password"
            });
        }

        // Check password
        const isMatch = await bcrypt.compare(
            password,
            user.password
        );

        if (!isMatch) {
            return res.status(400).json({
                message: "Invalid email or password"
            });
        }

        res.status(200).json({
            message: "Login successful!",
            user: {
                id: user._id,
                username: user.username,
                email: user.email
            }
        });

    } catch (error) {
        res.status(500).json({
            message: "Login failed",
            error: error.message
        });
    }
});

// GET ALL REGISTERED USERS
router.get("/users", async (req, res) => {
    try {
        const users = await User.find()
            .select("-password")
            .sort({ createdAt: -1 });

        res.json({
            message: "Users fetched successfully!",
            users
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});

 // GET USER PROFILE
router.get("/:userId", async (req, res) => {
    try {
        const user = await User.findById(req.params.userId)
            .select("-password");

        if (!user) {
            return res.status(404).json({
                message: "User not found."
            });
        }

        res.status(200).json({
            message: "Profile loaded successfully!",
            user
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});


// UPDATE USER PROFILE
router.put("/:userId/profile", async (req, res) => {
    try {
        const {
            name,
            username,
            bio,
            profilePicture,
            coverPicture,
            location,
            website
        } = req.body;

        const user = await User.findById(req.params.userId);

        if (!user) {
            return res.status(404).json({
                message: "User not found."
            });
        }

        // Update full name
        if (name !== undefined) {
            user.name = name.trim();
        }

        // Update username
        if (username !== undefined) {
            const cleanUsername = username.trim().replace(/^@/, "");

            if (!cleanUsername) {
                return res.status(400).json({
                    message: "Username cannot be empty."
                });
            }

            const existingUser = await User.findOne({
                username: cleanUsername,
                _id: { $ne: user._id }
            });

            if (existingUser) {
                return res.status(400).json({
                    message: "Username already exists."
                });
            }

            user.username = cleanUsername;
        }

        // Update remaining profile details
        if (bio !== undefined) user.bio = bio;
        if (profilePicture !== undefined) user.profilePicture = profilePicture;
        if (coverPicture !== undefined) user.coverPicture = coverPicture;
        if (location !== undefined) user.location = location;
        if (website !== undefined) user.website = website;

        await user.save();

        res.status(200).json({
            message: "Profile updated successfully!",
            user: {
                id: user._id,
                name: user.name,
                username: user.username,
                email: user.email,
                bio: user.bio,
                profilePicture: user.profilePicture,
                coverPicture: user.coverPicture,
                location: user.location,
                website: user.website
            }
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});


// FOLLOW A USER

router.post("/:userId/follow/:targetUserId", async (req, res) => {
    try {
        const { userId, targetUserId } = req.params;

        if (userId === targetUserId) {
            return res.status(400).json({
                message: "You cannot follow yourself."
            });
        }

        const user = await User.findById(userId);
        const targetUser = await User.findById(targetUserId);

        if (!user || !targetUser) {
            return res.status(404).json({
                message: "User not found."
            });
        }

        if (user.following.some(
            id => id.toString() === targetUserId
        )) {
            return res.status(400).json({
                message: "You are already following this user."
            });
        }

        // Update followers and following
        user.following.push(targetUserId);
        targetUser.followers.push(userId);

        await user.save();
        await targetUser.save();

        // Create a notification
        await Notification.create({
            recipient: targetUserId,
            sender: userId,
            type: "follow",
            message: `${user.username} started following you.`
        });

        res.json({
            message: "User followed successfully! 💙"
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});


// UNFOLLOW A USER
router.delete("/:userId/follow/:targetUserId", async (req, res) => {
    try {
        const { userId, targetUserId } = req.params;

        const user = await User.findById(userId);
        const targetUser = await User.findById(targetUserId);

        if (!user || !targetUser) {
            return res.status(404).json({
                message: "User not found."
            });
        }

        user.following = user.following.filter(
            id => id.toString() !== targetUserId
        );

        targetUser.followers = targetUser.followers.filter(
            id => id.toString() !== userId
        );

        await user.save();
        await targetUser.save();

        res.json({
            message: "User unfollowed successfully!"
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});

// GET USER NOTIFICATIONS
router.get("/:userId/notifications", async (req, res) => {
    try {
        const { userId } = req.params;

        const notifications = await Notification.find({
            recipient: userId
        })
            .populate("sender", "username name profilePicture")
            .sort({ createdAt: -1 });

        res.json({
            message: "Notifications fetched successfully!",
            notifications
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});

module.exports = router;