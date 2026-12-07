
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
    {
        username: {
            type: String,
            required: true,
            unique: true,
            trim: true
        },
        email: {
            type: String,
            required: true,
            unique: true,
            trim: true,
            lowercase: true
        },
        password: {
            type: String,
            required: true
        },
        name: {
            type: String,
            default: ""
        },
        profilePicture: {
            type: String,
            default: ""
        },
        coverPicture: {
            type: String,
            default: ""
        },
        bio: {
            type: String,
            default: ""
        },
        location: {
            type: String,
            default: ""
        },
        website: {
            type: String,
            default: ""
        },
        followers: [
          {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
          }
        ],

         following: [
    {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    }
]
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("User", userSchema);
