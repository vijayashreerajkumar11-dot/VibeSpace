
const express = require("express");
const router = express.Router();

const Post = require("../models/Post");
const User = require("../models/User");

// CREATE A NEW POST
router.post("/", async (req, res) => {
    try {
        const { userId, content, image, category } = req.body;

        if (!userId) {
            return res.status(400).json({
                message: "User ID is required."
            });
        }

        const user = await User.findById(userId);

        if (!user) {
            return res.status(404).json({
                message: "User not found."
            });
        }

        if (!content?.trim() && !image) {
            return res.status(400).json({
                message: "Write something or add an image."
            });
        }

        const newPost = new Post({
    author: userId,
    content,
    image,
    category
});

        await newPost.save();

        const savedPost = await Post.findById(newPost._id)
            .populate("author", "username profilePicture");

        res.status(201).json({
            message: "Post created successfully!",
            post: savedPost
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});


// GET ALL POSTS
router.get("/", async (req, res) => {
    try {
        const posts = await Post.find()
            .populate("author", "username profilePicture")
            .sort({ createdAt: -1 });

        res.status(200).json(posts);

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});

// LIKE OR UNLIKE A POST
router.post("/:postId/like", async (req, res) => {
    try {
        const { userId } = req.body;

        if (!userId) {
            return res.status(400).json({
                message: "User ID is required."
            });
        }

        const post = await Post.findById(req.params.postId);

        if (!post) {
            return res.status(404).json({
                message: "Post not found."
            });
        }

        const alreadyLiked = post.likes.some(
            (id) => id.toString() === userId
        );

        if (alreadyLiked) {
            post.likes.pull(userId);
        } else {
            post.likes.addToSet(userId);
        }

        await post.save();

        res.status(200).json({
            message: alreadyLiked ? "Post unliked!" : "Post liked!",
            likes: post.likes.length,
            liked: !alreadyLiked
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});

 // ADD A COMMENT
router.post("/:postId/comment", async (req, res) => {
    try {
        const { userId, text } = req.body;

        if (!userId || !text?.trim()) {
            return res.status(400).json({
                message: "User ID and comment are required."
            });
        }

        const user = await User.findById(userId);

        if (!user) {
            return res.status(404).json({
                message: "User not found."
            });
        }

        const post = await Post.findById(req.params.postId);

        if (!post) {
            return res.status(404).json({
                message: "Post not found."
            });
        }

        post.comments.push({
            user: userId,
            text: text.trim()
        });

        await post.save();

        const updatedPost = await Post.findById(post._id)
            .populate("author", "username profilePicture")
            .populate("comments.user", "username");

        res.status(201).json({
            message: "Comment added successfully!",
            post: updatedPost
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});


// DELETE A POST
router.delete("/:postId", async (req, res) => {
    try {
        const { userId } = req.body;

        const post = await Post.findById(req.params.postId);

        if (!post) {
            return res.status(404).json({
                message: "Post not found."
            });
        }

        if (!userId || post.author.toString() !== userId) {
            return res.status(403).json({
                message: "You cannot delete this post."
            });
        }

        await post.deleteOne();

        res.status(200).json({
            message: "Post deleted successfully!"
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});

// EDIT A POST
router.put("/:postId", async (req, res) => {
    try {
        const { userId, content } = req.body;

        if (!userId || typeof content !== "string") {
            return res.status(400).json({
                message: "User ID and post content are required."
            });
        }

        const post = await Post.findById(req.params.postId);

        if (!post) {
            return res.status(404).json({
                message: "Post not found."
            });
        }

        if (post.author.toString() !== userId) {
            return res.status(403).json({
                message: "You cannot edit this post."
            });
        }

        post.content = content.trim();

        await post.save();

        await post.populate("author", "username profilePicture");

        res.status(200).json({
            message: "Post updated successfully!",
            post
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});

module.exports = router;
