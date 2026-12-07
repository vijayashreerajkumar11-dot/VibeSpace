import { useState, useEffect, useRef } from "react";
import { io } from "socket.io-client";
import "./App.css";
const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  `http://${window.location.hostname}:5000`;

const readStorage = (key, fallback) => {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
};

function App() {
  const socketRef = useRef(null);
  const [onlineUsers, setOnlineUsers] = useState([]);
const [lastSeenUsers, setLastSeenUsers] = useState({});
const [users, setUsers] = useState([]);
    // AUTHENTICATION
  const [authUser, setAuthUser] = useState(() =>
    readStorage("vibespace_user", null)
  );

  const [authMode, setAuthMode] = useState("login");
  const [authUsername, setAuthUsername] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  // SETTINGS
  const [darkMode, setDarkMode] = useState(true);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);

// NOTIFICATIONS FROM MONGODB
  const [notifications, setNotifications] = useState([]);
  // PROFILE
  const [profile, setProfile] = useState(() =>
    readStorage("vibespace_profile", {
      name: "Vijayashree",
      username: "@vijayashree",
      bio: "Welcome to my VibeSpace profile! 💙",
      location: "Chennai, India",
      website: "",
      avatar: "",
      cover: ""
    })
  );

  const [profileDraft, setProfileDraft] = useState(profile);
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileTab, setProfileTab] = useState("Posts");

  const avatarInputRef = useRef(null);
  const coverInputRef = useRef(null);

  useEffect(() => {
    localStorage.setItem("vibespace_profile", JSON.stringify(profile));
  }, [profile]);

// REAL-TIME SOCKET CONNECTION

useEffect(() => {
    if (!authUser?.id) return;

    const socket = io(API_BASE_URL);

    socketRef.current = socket;

    socket.on("connect", () => {
        console.log("Connected to VibeSpace chat! 💙");
        socket.emit("joinRoom", String(authUser.id));
    });

    // Receive messages instantly
    socket.on("receiveMessage", (message) => {
        const senderId = String(message.senderId);

        setChats(previous => ({
            ...previous,
            [senderId]: [
                ...(previous[senderId] || []),
                message
            ]
        }));
    });

    // Get the list of currently online users
    socket.on("onlineUsers", (users) => {
        setOnlineUsers(users.map(String));
    });
    // Receive last seen information
socket.on("lastSeenUsers", (lastSeen) => {
    setLastSeenUsers(lastSeen || {});
});

    // Update online/offline status and last seen
socket.on("userStatus", ({ userId, online, lastSeen }) => {
    const id = String(userId);

    setOnlineUsers(previous => {
        if (online) {
            return previous.includes(id)
                ? previous
                : [...previous, id];
        }

        return previous.filter(user => user !== id);
    });

    setLastSeenUsers(previous => {
        if (online) {
            const updated = { ...previous };
            delete updated[id];
            return updated;
        }

        return {
            ...previous,
            [id]: lastSeen || new Date().toISOString()
        };
    });
});

    return () => {
        socket.disconnect();
        socketRef.current = null;
    };
}, [authUser?.id]);


// LOAD NOTIFICATIONS FROM MONGODB
useEffect(() => {
    if (!authUser?.id || !notificationsEnabled) return;

    const loadNotifications = async () => {
        try {
            const response = await fetch(
                `${API_BASE_URL}/api/auth/${authUser.id}/notifications`
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Could not load notifications.");
            }

            setNotifications(data.notifications || []);

        } catch (error) {
            console.error("Notification loading error:", error.message);
        }
    };

    loadNotifications();
}, [authUser?.id, notificationsEnabled]);



  const compressImage = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = () => {
        const image = new Image();

        image.onload = () => {
          const ratio = Math.min(
            1200 / image.width,
            1200 / image.height,
            1
          );

          const canvas = document.createElement("canvas");
          canvas.width = Math.round(image.width * ratio);
          canvas.height = Math.round(image.height * ratio);

          canvas.getContext("2d").drawImage(
            image,
            0,
            0,
            canvas.width,
            canvas.height
          );

          canvas.toBlob(blob => {
            if (!blob) {
              return reject(new Error("Image compression failed."));
            }

            const result = new FileReader();

            result.onloadend = () => resolve(result.result);
            result.onerror = reject;
            result.readAsDataURL(blob);
          }, "image/jpeg", 0.75);
        };

        image.onerror = reject;
        image.src = reader.result;
      };

      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

  const handleProfileImage = async (event, field) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Please select a valid image.");
      event.target.value = "";
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      alert("Please select an image smaller than 8 MB.");
      event.target.value = "";
      return;
    }

    try {
      const image = await compressImage(file);

      setProfileDraft(previous => ({
    ...previous,
    [field]: image
}));
    } catch {
      alert("Unable to upload this image.");
    }

    event.target.value = "";
  };

  
const saveProfile = async () => {
    if (!profileDraft.name.trim() || !profileDraft.username.trim()) {
        alert("Name and username are required.");
        return;
    }

    const updated = {
        ...profileDraft,
        name: profileDraft.name.trim(),
        username: profileDraft.username.trim().startsWith("@")
            ? profileDraft.username.trim()
            : `@${profileDraft.username.trim()}`
    };

    try {
        const response = await fetch(
            `${API_BASE_URL}/api/auth/${authUser.id}/profile`,
            {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    name: updated.name,
                    username: updated.username.replace(/^@/, ""),
                    bio: updated.bio,
                    location: updated.location,
                    website: updated.website,
                    profilePicture: updated.avatar,
                    coverPicture: updated.cover
                })
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Could not update profile.");
        }

        const savedUser = data.user;

        const savedProfile = {
            name: savedUser.name || savedUser.username,
            username: `@${savedUser.username}`,
            bio: savedUser.bio || "",
            location: savedUser.location || "",
            website: savedUser.website || "",
            avatar: savedUser.profilePicture || "",
            cover: savedUser.coverPicture || ""
        };

        setProfile(savedProfile);
        setProfileDraft(savedProfile);

        // Update the logged-in user's username
        const updatedAuthUser = {
            ...authUser,
            username: savedUser.username
        };

        setAuthUser(updatedAuthUser);
        localStorage.setItem(
            "vibespace_user",
            JSON.stringify(updatedAuthUser)
        );

        // Update this user's existing posts
        setPosts(previous =>
            previous.map(post =>
                post.username === profile.username
                    ? {
                        ...post,
                        name: savedProfile.name,
                        username: savedProfile.username,
                        avatar: savedProfile.name.charAt(0).toUpperCase()
                    }
                    : post
            )
        );

        setEditingProfile(false);

        alert("Profile updated successfully! 💙");

    } catch (error) {
        alert(error.message);
    }
};


  const openProfileEditor = () => {
    setProfileDraft(profile);
    setEditingProfile(true);
  };
  const formatLastSeen = (timestamp) => {
    if (!timestamp) return "Last seen recently";

    const seconds = Math.max(
        0,
        Math.floor((Date.now() - new Date(timestamp).getTime()) / 1000)
    );

    if (!Number.isFinite(seconds)) return "Last seen recently";
    if (seconds < 60) return "Last seen just now";

    const minutes = Math.floor(seconds / 60);

    if (minutes < 60) {
        return `Last seen ${minutes} minute${minutes === 1 ? "" : "s"} ago`;
    }

    const hours = Math.floor(minutes / 60);

    if (hours < 24) {
        return `Last seen ${hours} hour${hours === 1 ? "" : "s"} ago`;
    }

    const days = Math.floor(hours / 24);
    return `Last seen ${days} day${days === 1 ? "" : "s"} ago`;
};

  // POSTS
  
  // POSTS
  const [posts, setPosts] = useState(() =>
    readStorage("vibespace_posts", [
      {
        id: 1,
        name: "Sophia Williams",
        username: "@sophia",
        avatar: "S",
        content:
          "Starting my day with positive energy! ✨ What are your goals for today? #DailyInspiration",
        image: "",
        category: "Lifestyle",
        likes: 24,
        comments: [],
        liked: false
      },
      {
        id: 2,
        name: "Alex Morgan",
        username: "@alexm",
        avatar: "A",
        content:
          "Just finished working on my new web development project. Building something amazing! 🚀 #WebDevelopment",
        image: "",
        category: "Technology",
        likes: 42,
        comments: [],
        liked: false
      }
    ])
  );

  // FETCH POSTS FROM MONGODB
  useEffect(() => {
    if (!authUser?.id) return;

    const fetchPosts = async () => {
      try {
        const response = await fetch(
          `${API_BASE_URL}/api/posts`
        );

        if (!response.ok) {
          throw new Error("Unable to load posts");
        }

        const data = await response.json();

        const loadedPosts = data.map((post) => ({
          id: post._id,
          name: post.author?.username || "User",
          username: `@${post.author?.username || "user"}`,
          avatar:
            post.author?.username?.charAt(0).toUpperCase() || "U",
          content: post.content,
          image: post.image,
          category: post.category || "Community",
          likes: post.likes?.length || 0,
          comments: (post.comments || []).map((comment, index) => ({
            id: comment._id || index,
            username: comment.user?.username || "User",
            text: comment.text
          })),
          liked: false
        }));

        setPosts(loadedPosts);

      } catch (error) {
        console.error("Error loading posts:", error);
      }
    };

    fetchPosts();
  }, [authUser?.id]);

  // SAVE POSTS TO LOCAL STORAGE
  useEffect(() => {
    try {
      localStorage.setItem(
        "vibespace_posts",
        JSON.stringify(posts)
      );
    } catch (error) {
      console.error(error);
      alert("Storage is full. Try using smaller images.");
    }
  }, [posts]);


  // NAVIGATION AND SAVED POSTS
  const [activePage, setActivePage] = useState("Home");

  const [savedPosts, setSavedPosts] = useState(() =>
    readStorage("vibespace_saved", [])
  );

  useEffect(() => {
    localStorage.setItem("vibespace_saved", JSON.stringify(savedPosts));
  }, [savedPosts]);

  // SEARCH AND EXPLORE
  const [search, setSearch] = useState("");
  const [exploreSearch, setExploreSearch] = useState("");
  const [exploreCategory, setExploreCategory] = useState("All");

  // FOLLOWING AND FOLLOWERS
const [following, setFollowing] = useState(() =>
  readStorage("vibespace_following", [])
);

const [followersCount, setFollowersCount] = useState(0);

// LOAD REGISTERED USERS FROM MONGODB
useEffect(() => {
  if (!authUser?.id) return;

  const loadUsers = async () => {
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/auth/users`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load users.");
      }

      setUsers(
        (data.users || []).filter(
          user => user._id !== authUser.id
        )
      );

    } catch (error) {
      console.error("Users loading error:", error.message);
    }
  };

  loadUsers();
}, [authUser?.id]);

  useEffect(() => {
    localStorage.setItem("vibespace_following", JSON.stringify(following));
  }, [following]);

  // POST AND COMMENT STATES
  const [newPost, setNewPost] = useState("");
  const [newPostCategory, setNewPostCategory] = useState("Community");
  const [commentInputs, setCommentInputs] = useState({});
  const [activePostMenu, setActivePostMenu] = useState(null);
  const [postImage, setPostImage] = useState("");
  const [imageError, setImageError] = useState("");

  const imageInputRef = useRef(null);

  const handlePostImage = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setImageError("");

    if (!file.type.startsWith("image/")) {
      setImageError("Please select a valid image.");
      event.target.value = "";
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      setImageError("Image must be smaller than 8 MB.");
      event.target.value = "";
      return;
    }

    try {
      setPostImage(await compressImage(file));
    } catch {
      setImageError("Unable to upload this image.");
    }

    event.target.value = "";
  };

  const removePostImage = () => {
    setPostImage("");
    setImageError("");

    if (imageInputRef.current) {
      imageInputRef.current.value = "";
    }
  };

  // STORIES
  const [storyText, setStoryText] = useState("");
  const storyInputRef = useRef(null);

  const [stories, setStories] = useState(() =>
    readStorage("vibespace_stories", [
      {
        id: 1,
        name: "Sophia",
        avatar: "S",
        text: "Having a beautiful day! ✨"
      },
      {
        id: 2,
        name: "Alex",
        avatar: "A",
        text: "Working on something exciting! 🚀"
      },
      {
        id: 3,
        name: "James",
        avatar: "J",
        text: "Coffee time! ☕"
      },
      {
        id: 4,
        name: "Emma",
        avatar: "E",
        text: "Stay positive! 💙"
      }
    ])
  );

  const [activeStoryIndex, setActiveStoryIndex] = useState(null);

  useEffect(() => {
    localStorage.setItem("vibespace_stories", JSON.stringify(stories));
  }, [stories]);

  const addStory = () => {
    if (!storyText.trim()) return;

    setStories(previous => [
      {
        id: Date.now(),
        name: profile.name,
        avatar: profile.name.charAt(0).toUpperCase(),
        text: storyText.trim()
      },
      ...previous
    ]);

    setStoryText("");
  };

  const nextStory = () => {
    setActiveStoryIndex(previous =>
      previous < stories.length - 1 ? previous + 1 : null
    );
  };

  const previousStory = () => {
    setActiveStoryIndex(previous => Math.max(previous - 1, 0));
  };

 // FILTER REGISTERED USERS
const filteredUsers = users.filter(user =>
  (user.name || "").toLowerCase().includes(search.toLowerCase()) ||
  (user.username || "").toLowerCase().includes(search.toLowerCase())
);

  // EXPLORE CATEGORIES
  const categories = [
    "All",
    "Technology",
    "Gaming",
    "Creativity",
    "Lifestyle",
    "Community"
  ];

  const categoryEmojis = {
    All: "🌈",
    Technology: "💻",
    Gaming: "🎮",
    Creativity: "🎨",
    Lifestyle: "🌿",
    Community: "🤝"
  };

  const getPostCategory = (post) => {
    if (post.category) return post.category;

    const content = (post.content || "").toLowerCase();

    if (/code|programming|web development|technology|\bai\b/.test(content)) {
      return "Technology";
    }

    if (/game|gaming|gamer/.test(content)) {
      return "Gaming";
    }

    if (/design|art|creative/.test(content)) {
      return "Creativity";
    }

    if (/food|travel|fitness|lifestyle/.test(content)) {
      return "Lifestyle";
    }

    return "Community";
  };

  const extractHashtags = (content = "") =>
    content.match(/#[a-zA-Z0-9_]+/g) || [];

  const hashtagCounts = {};

  posts.forEach(post => {
    extractHashtags(post.content).forEach(tag => {
      const hashtag = tag.toLowerCase();
      hashtagCounts[hashtag] = (hashtagCounts[hashtag] || 0) + 1;
    });
  });

  const trendingHashtags = Object.entries(hashtagCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);

  const filteredExplorePosts = posts.filter(post => {
    const matchesCategory =
      exploreCategory === "All" ||
      getPostCategory(post) === exploreCategory;

    const query = exploreSearch.toLowerCase().trim();

    const matchesSearch =
      !query ||
      (post.content || "").toLowerCase().includes(query) ||
      post.name.toLowerCase().includes(query) ||
      post.username.toLowerCase().includes(query);

    return matchesCategory && matchesSearch;
  });

  const popularPosts = [...filteredExplorePosts]
    .sort((a, b) => b.likes - a.likes);

  // CREATE POST
  
// CREATE POST
const addPost = async () => {
  if (!newPost.trim() && !postImage) return;

  if (!authUser?.id) {
    alert("Please log in before publishing.");
    return;
  }

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/posts`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          userId: authUser.id,
          content: newPost.trim(),
          image: postImage,
          category: newPostCategory
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to create post.");
    }

    const savedPost = data.post;

    const post = {
      id: savedPost._id,
      name: savedPost.author.username,
      username: `@${savedPost.author.username}`,
      avatar: savedPost.author.username.charAt(0).toUpperCase(),
      content: savedPost.content,
      image: savedPost.image,
      category: savedPost.category || "Community",
      likes: savedPost.likes.length,
      comments: [],
      liked: false
    };

    setPosts(previous => [post, ...previous]);

    setNewPost("");
    setNewPostCategory("Community");
    setPostImage("");
    setImageError("");

    alert("Your post has been published! 💙");

  } catch (error) {
    console.error("Post error:", error);
    alert(error.message || "Unable to connect to the server.");
  }
};


  // EDIT AND DELETE POSTS
  
const editPost = async (post) => {
  const updatedContent = window.prompt(
    "✏️ Edit your post:",
    post.content || ""
  );

  if (updatedContent === null) return;

  if (!updatedContent.trim() && !post.image) {
    alert("A post must contain text or an image.");
    return;
  }

  if (!authUser?.id) {
    alert("Please log in to edit posts.");
    return;
  }

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/posts/${post.id}`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          userId: authUser.id,
          content: updatedContent.trim()
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to edit post.");
    }

    setPosts(previous =>
      previous.map(item =>
        item.id === post.id
          ? { ...item, content: data.post.content }
          : item
      )
    );

    setActivePostMenu(null);

    alert("Post updated successfully! 💙");

  } catch (error) {
    console.error("Edit error:", error);
    alert(error.message || "Unable to connect to the server.");
  }
};



  
const deletePost = async (postId) => {
  if (!window.confirm("🗑️ Are you sure you want to delete this post?")) {
    return;
  }

  if (!authUser?.id) {
    alert("Please log in to delete posts.");
    return;
  }

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/posts/${postId}`,
      {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          userId: authUser.id
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to delete post.");
    }

    setPosts(previous =>
      previous.filter(post => post.id !== postId)
    );

    setSavedPosts(previous =>
      previous.filter(id => id !== postId)
    );

    setActivePostMenu(null);

    alert("Post deleted successfully! 💙");

  } catch (error) {
    console.error("Delete error:", error);
    alert(error.message || "Unable to connect to the server.");
  }
};


  // LIKE, SAVE AND COMMENT
  
const toggleLike = async (id) => {
  if (!authUser?.id) {
    alert("Please log in to like posts.");
    return;
  }

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/posts/${id}/like`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          userId: authUser.id
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to update like.");
    }

    setPosts(previous =>
      previous.map(post =>
        post.id === id
          ? {
              ...post,
              liked: data.liked,
              likes: data.likes
            }
          : post
      )
    );

  } catch (error) {
    console.error("Like error:", error);
    alert(error.message || "Unable to connect to the server.");
  }
};


  const toggleSavePost = (id) => {
    setSavedPosts(previous =>
      previous.includes(id)
        ? previous.filter(postId => postId !== id)
        : [...previous, id]
    );
  };

  
const addComment = async (postId) => {
  const comment = commentInputs[postId]?.trim();

  if (!comment) return;

  if (!authUser?.id) {
    alert("Please log in to comment.");
    return;
  }

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/posts/${postId}/comment`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          userId: authUser.id,
          text: comment
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to add comment.");
    }

    const updatedComments = data.post.comments.map((item) => ({
      id: item._id,
      username: item.user?.username || "User",
      text: item.text
    }));

    setPosts(previous =>
      previous.map(post =>
        post.id === postId
          ? {
              ...post,
              comments: updatedComments
            }
          : post
      )
    );

    setCommentInputs(previous => ({
      ...previous,
      [postId]: ""
    }));

  } catch (error) {
    console.error("Comment error:", error);
    alert(error.message || "Unable to connect to the server.");
  }
};


  // FOLLOW AND UNFOLLOW USERS
const toggleFollow = async (targetUser) => {
  if (!authUser?.id || !targetUser?._id) return;

  const targetId = targetUser._id;
  const isFollowing = following.includes(targetId);

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/auth/${authUser.id}/follow/${targetId}`,
      {
        method: isFollowing ? "DELETE" : "POST"
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to update follow.");
    }

    setFollowing(previous =>
      isFollowing
        ? previous.filter(id => id !== targetId)
        : [...previous, targetId]
    );

    setUsers(previous =>
      previous.map(user =>
        user._id === targetId
          ? {
              ...user,
              followers: isFollowing
                ? (user.followers || []).filter(
                    id => id.toString() !== authUser.id
                  )
                : [...(user.followers || []), authUser.id]
            }
          : user
      )
    );

  } catch (error) {
    alert(error.message);
  }
};

  // MESSAGES
  
  // MESSAGES - MONGODB

  const [selectedContact, setSelectedContact] = useState("");
  const [messageText, setMessageText] = useState("");
  const [chats, setChats] = useState({});
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messageSending, setMessageSending] = useState(false);

  // Select the first registered user when users are loaded
  useEffect(() => {
    if (users.length > 0 && !selectedContact) {
      setSelectedContact(users[0]._id);
    }
  }, [users, selectedContact]);

  // GET MESSAGES FROM MONGODB
  useEffect(() => {
    if (!authUser?.id || !selectedContact) return;

    let cancelled = false;

    const loadMessages = async () => {
      setMessagesLoading(true);

      try {
        const response = await fetch(
          `${API_BASE_URL}/api/messages/${authUser.id}/${selectedContact}`
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load messages.");
        }

        if (cancelled) return;

        const loadedMessages = (data.messages || []).map(message => ({
          id: message._id,
          text: message.text,
          senderId: message.sender?._id || message.sender,
          createdAt: message.createdAt
        }));

        setChats(previous => ({
          ...previous,
          [selectedContact]: loadedMessages
        }));

      } catch (error) {
        console.error("Message loading error:", error.message);
      } finally {
        if (!cancelled) {
          setMessagesLoading(false);
        }
      }
    };

    loadMessages();

    return () => {
      cancelled = true;
    };
  }, [authUser?.id, selectedContact]);

  // SEND MESSAGE TO MONGODB
  
// SEND MESSAGE TO MONGODB + REAL-TIME SOCKET
const sendMessage = async () => {
    if (!messageText.trim() || !selectedContact) return;

    if (!authUser?.id) {
        alert("Please log in to send messages.");
        return;
    }

    setMessageSending(true);

    try {
        const response = await fetch(
            `${API_BASE_URL}/api/messages`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    sender: authUser.id,
                    receiver: selectedContact,
                    text: messageText.trim()
                })
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to send message.");
        }

        const savedMessage = data.newMessage;

        const newMessage = {
            id: savedMessage._id,
            text: savedMessage.text,
            senderId: String(authUser.id),
            createdAt: savedMessage.createdAt
        };

        // Show message immediately for sender
        setChats(previous => ({
            ...previous,
            [selectedContact]: [
                ...(previous[selectedContact] || []),
                newMessage
            ]
        }));

        // Send message notification to receiver
        if (socketRef.current?.connected) {
            socketRef.current.emit("sendMessage", {
                receiverId: String(selectedContact),
                message: newMessage
            });
        }

        setMessageText("");

    } catch (error) {
        console.error("Send message error:", error);
        alert(error.message || "Unable to send message.");
    } finally {
        setMessageSending(false);
    }
};


    
  // SETTINGS
 

  // PROFILE POSTS AND STATS
  const myPosts = posts.filter(
    post => post.username === profile.username
  );

  const likedPosts = posts.filter(post => post.liked);

  const mySavedPosts = posts.filter(
    post => savedPosts.includes(post.id)
  );
  // LOGIN AND REGISTER
  const handleAuthSubmit = async (event) => {
    event.preventDefault();

    setAuthError("");
    setAuthLoading(true);

    try {
      const endpoint =
        authMode === "register"
          ? "register"
          : "login";

      const requestBody =
        authMode === "register"
          ? {
              username: authUsername.trim(),
              email: authEmail.trim(),
              password: authPassword
            }
          : {
              email: authEmail.trim(),
              password: authPassword
            };

      const response = await fetch(
        `${API_BASE_URL}/api/auth/${endpoint}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(requestBody)
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Authentication failed."
        );
      }

      const user = data.user;
      setFollowing(
  (user.following || []).map(id => id.toString())
);

setFollowersCount(
  (user.followers || []).length
);

      // Save user information, never the password
      localStorage.setItem(
        "vibespace_user",
        JSON.stringify(user)
      );

      setAuthUser(user);

      // Set the profile to the logged-in username
      setProfile(previous => ({
        ...previous,
        name: user.username,
        username: `@${user.username}`
      }));

      setAuthPassword("");
      setAuthError("");
      setActivePage("Home");

    } catch (error) {
      setAuthError(
        error.message || "Unable to connect to the server."
      );
    } finally {
      setAuthLoading(false);
    }
  };

  // LOGOUT
  
  // LOGOUT
  const handleLogout = () => {
    const confirmLogout = window.confirm(
      "Are you sure you want to log out of VibeSpace?"
    );

    if (!confirmLogout) return;

    localStorage.removeItem("vibespace_user");

    setAuthUser(null);
    setAuthUsername("");
    setAuthEmail("");
    setAuthPassword("");
    setAuthError("");
    setAuthMode("login");
    setActivePage("Home");

    setEditingProfile(false);

    alert("You have successfully logged out! 💙");
  };

  // AVATAR DISPLAY
  const renderAvatar = (
    letter,
    image,
    className = "avatar"
  ) => (
    <div className={`${className} ${image ? "image-avatar" : ""}`}>
      {image
        ? <img src={image} alt="Profile" />
        : letter}
    </div>
  );

  // USER CARD
const renderUser = (user) => {
  const isFollowing = following.includes(user._id);

  const displayName = user.name || user.username;
  const displayUsername = `@${user.username}`;

  return (
    <div className="suggestion" key={user._id}>
      {renderAvatar(
        displayName.charAt(0).toUpperCase(),
        user.profilePicture || "",
        "avatar"
      )}

      <div className="suggestion-info">
        <strong>{displayName}</strong>
        <p>{displayUsername}</p>
      </div>

      <button
        className={isFollowing ? "following-btn" : ""}
        onClick={() => toggleFollow(user)}
      >
        {isFollowing ? "✓ Following" : "➕ Follow"}
      </button>
    </div>
  );
};

  // POST CARD
  const renderPost = (post) => {
    const isMyPost = post.username === profile.username;

    return (
      <article className="post" key={post.id}>
        <div className="post-header">
          {renderAvatar(
            isMyPost
              ? profile.name.charAt(0).toUpperCase()
              : post.avatar,
            isMyPost ? profile.avatar : "",
            "avatar"
          )}

          <div className="post-user-info">
            <strong>{isMyPost ? profile.name : post.name}</strong>
            <p>{post.username} · Just now</p>
          </div>

          <div className="post-menu-container">
            <button
              className="post-more"
              aria-label="More post options"
              onClick={() =>
                setActivePostMenu(
                  activePostMenu === post.id ? null : post.id
                )
              }
            >
              ⋯
            </button>

            {activePostMenu === post.id && (
              <div className="post-menu">
                {isMyPost ? (
                  <>
                    <button onClick={() => editPost(post)}>
                      ✏️ Edit Post
                    </button>

                    <button
                      className="delete-post-option"
                      onClick={() => deletePost(post.id)}
                    >
                      🗑️ Delete Post
                    </button>
                  </>
                ) : (
                  <p>ℹ️ No options available</p>
                )}
              </div>
            )}
          </div>
        </div>

        {post.content && (
          <p className="post-content">{post.content}</p>
        )}

        {post.image && (
          <div className="post-image-container">
            <img
              src={post.image}
              alt="Post upload"
              className="post-image"
            />
          </div>
        )}

        <div className="post-stats">
          <span>❤️ {post.likes} likes</span>

          <span>
            💬 {Array.isArray(post.comments)
              ? post.comments.length
              : 0} comments
          </span>
        </div>

        <div className="post-footer">
          <button
            className={post.liked ? "liked" : ""}
            onClick={() => toggleLike(post.id)}
          >
            {post.liked ? "❤️ Liked" : "🤍 Like"}
          </button>

          <button
            onClick={() =>
              document.getElementById(`comment-${post.id}`)?.focus()
            }
          >
            💬 Comment
          </button>

          <button
            onClick={() => {
              if (navigator.clipboard?.writeText) {
                navigator.clipboard.writeText(
                  post.content || "Check out this post!"
                )
                  .then(() => alert("🚀 Post copied!"))
                  .catch(() => alert("Unable to copy this post."));
              } else {
                alert("Clipboard is unavailable.");
              }
            }}
          >
            🚀 Share
          </button>

          <button
            className={
              savedPosts.includes(post.id)
                ? "saved-post-btn"
                : ""
            }
            onClick={() => toggleSavePost(post.id)}
          >
            {savedPosts.includes(post.id)
              ? "🔖 Saved"
              : "🔖 Save"}
          </button>
        </div>

        <div className="comments-section">
          {(Array.isArray(post.comments) ? post.comments : []).map(
            comment => (
              <div className="comment" key={comment.id}>
                <strong>👤 {comment.username}</strong>
                <p>{comment.text}</p>
              </div>
            )
          )}

          <div className="comment-input">
            <input
              id={`comment-${post.id}`}
              type="text"
              placeholder="💬 Write a comment..."
              value={commentInputs[post.id] || ""}
              onChange={e =>
                setCommentInputs(previous => ({
                  ...previous,
                  [post.id]: e.target.value
                }))
              }
              onKeyDown={e => {
                if (e.key === "Enter") {
                  addComment(post.id);
                }
              }}
            />

            <button onClick={() => addComment(post.id)}>
              ➤ Comment
            </button>
          </div>
        </div>
      </article>
    );
  };
  // SHOW LOGIN SCREEN WHEN USER IS NOT LOGGED IN
  if (!authUser) {
    return (
      <div className="auth-page">
        <div className="auth-card">

          <h1 className="auth-logo">
            VibeSpace<span>.</span> ✨
          </h1>

          <p className="auth-tagline">
            Your space. Your people. Your vibe.
          </p>

          <h2>
            {authMode === "login"
              ? "Welcome back"
              : "Create your account"}
          </h2>

          <p className="auth-description">
            {authMode === "login"
              ? "Log in to continue your journey."
              : "Create an account and meet your community."}
          </p>

          <form onSubmit={handleAuthSubmit}>

            {authMode === "register" && (
              <input
                type="text"
                placeholder="Choose a username"
                value={authUsername}
                onChange={e =>
                  setAuthUsername(e.target.value)
                }
                required
                minLength="3"
              />
            )}

            <input
              type="email"
              placeholder="Email address"
              value={authEmail}
              onChange={e =>
                setAuthEmail(e.target.value)
              }
              required
            />

            <input
              type="password"
              placeholder="Password"
              value={authPassword}
              onChange={e =>
                setAuthPassword(e.target.value)
              }
              required
              minLength="6"
            />

            {authError && (
              <p className="auth-error">
                {authError}
              </p>
            )}

            <button
              type="submit"
              className="auth-submit"
              disabled={authLoading}
            >
              {authLoading
                ? "Please wait..."
                : authMode === "login"
                  ? "🚀 Login"
                  : "✨ Create Account"}
            </button>

          </form>

          <div className="auth-switch">
            {authMode === "login"
              ? "Don't have an account?"
              : "Already have an account?"}

            <button
              type="button"
              onClick={() => {
                setAuthMode(
                  authMode === "login"
                    ? "register"
                    : "login"
                );
                setAuthError("");
              }}
            >
              {authMode === "login"
                ? " Register"
                : " Login"}
            </button>
          </div>

        </div>
      </div>
    );
  }
  return (
    <div className={`app ${darkMode ? "dark-mode" : "light-mode"}`}>
      {/* LEFT SIDEBAR */}
      <aside className="sidebar">
        <h1 className="logo">
          VibeSpace<span>.</span> ✨
        </h1>

        <div className="sidebar-label">EXPLORE YOUR SPACE</div>

        <nav>
          {[
            ["Home", "🏠"],
            ["Explore", "🔍"],
            ["Notifications", "🔔"],
            ["Messages", "💬"],
            ["Saved", "🔖"],
            ["Profile", "👤"],
            ["Settings", "⚙️"]
          ].map(([page, icon]) => (
            <button
              type="button"
              key={page}
              className={`nav-link ${
                activePage === page ? "active" : ""
              }`}
              onClick={() => setActivePage(page)}
            >
              <span className="nav-icon">{icon}</span>
              <span>{page}</span>

              {page === "Notifications" &&
                notificationsEnabled && (
                  <span className="nav-dot" />
                )}
            </button>
          ))}
        </nav>

        <button
          className="sidebar-create"
          onClick={() => {
            setActivePage("Home");

            setTimeout(() =>
              document
                .querySelector(".create-post textarea")
                ?.focus(), 0
            );
          }}
        >
          <span>✨</span> Create Post
        </button>

        <div className="sidebar-profile">
          {renderAvatar(
            profile.name.charAt(0).toUpperCase(),
            profile.avatar,
            "avatar profile-avatar"
          )}

          <div className="sidebar-profile-info">
            <strong>{profile.name}</strong>
            <p>{profile.username}</p>
          </div>

                    <button
            className="logout-btn"
            onClick={handleLogout}
            title="Logout"
          >
            ↪
          </button>
        </div>
      </aside>

      {/* CENTRE FEED */}
      <main className="feed">
        <header className="topbar">
          <div>
            <p className="topbar-eyebrow">✨ YOUR COMMUNITY</p>
            <h2>
              {activePage === "Home"
                ? "🏠 Home Feed"
                : activePage}
            </h2>
          </div>

          <div className="topbar-actions">
            <button
              className="topbar-icon"
              onClick={() => setActivePage("Notifications")}
              aria-label="Notifications"
            >
              🔔
            </button>

            <button
              className="top-avatar"
              onClick={() => setActivePage("Profile")}
              aria-label="Open profile"
            >
              {profile.avatar
                ? <img src={profile.avatar} alt="Profile" />
                : profile.name.charAt(0).toUpperCase()}
            </button>
          </div>
        </header>

        {/* HOME */}
        {activePage === "Home" && (
          <>
            <section className="welcome">
              <div>
                <span className="welcome-tag">
                  ✨ YOUR SPACE. YOUR VIBE.
                </span>

                <h2>Welcome to VibeSpace! 👋</h2>

                <p>
                  Connect, share and discover amazing things. 💙
                </p>
              </div>

              <div className="welcome-decoration">✦</div>
            </section>

            {/* STORIES */}
            <section className="stories-section">
              <div className="section-heading">
                <div>
                  <h3>🌈 Stories</h3>
                  <p>See what's happening around you</p>
                </div>

                <span className="section-small-label">
                  VIEW ALL ✨
                </span>
              </div>

              <div className="stories-container">
                <button
                  className="story-card your-story"
                  onClick={() => storyInputRef.current?.focus()}
                >
                  <div className="story-circle add-story-circle">
                    <span>＋</span>
                  </div>

                  <span>Your Story</span>
                </button>

                {stories.map((story, index) => (
                  <button
                    className="story-card"
                    key={story.id}
                    onClick={() => setActiveStoryIndex(index)}
                  >
                    <div className="story-circle">
                      <span>{story.avatar}</span>
                    </div>

                    <span>{story.name}</span>
                  </button>
                ))}
              </div>

              <div className="add-story-form">
                <input
                  ref={storyInputRef}
                  type="text"
                  placeholder="✨ Write a quick story..."
                  value={storyText}
                  onChange={e => setStoryText(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === "Enter") addStory();
                  }}
                />

                <button onClick={addStory}>
                  ➕ Add Story
                </button>
              </div>
            </section>

            {/* CREATE POST */}
            <section className="create-post">
              <div className="create-post-heading">
                {renderAvatar(
                  profile.name.charAt(0).toUpperCase(),
                  profile.avatar,
                  "avatar"
                )}

                <div>
                  <h3>✨ Create a post</h3>
                  <p>Share what's on your mind 💭</p>
                </div>
              </div>

              <textarea
                placeholder="💭 What's happening in your world?"
                value={newPost}
                onChange={e => setNewPost(e.target.value)}
              />

              <select
                className="post-category-select"
                value={newPostCategory}
                onChange={e => setNewPostCategory(e.target.value)}
              >
                {categories
                  .filter(category => category !== "All")
                  .map(category => (
                    <option key={category} value={category}>
                      {categoryEmojis[category]} {category}
                    </option>
                  ))}
              </select>

              {postImage && (
                <div className="image-preview-container">
                  <img
                    src={postImage}
                    alt="Selected preview"
                    className="image-preview"
                  />

                  <button
                    type="button"
                    className="remove-image-btn"
                    onClick={removePostImage}
                  >
                    ✕ Remove image
                  </button>
                </div>
              )}

              {imageError && (
                <p className="image-error">{imageError}</p>
              )}

              <div className="post-actions">
                <div className="composer-tools">
                  <button
                    type="button"
                    className="image-upload-btn"
                    onClick={() => imageInputRef.current?.click()}
                  >
                    🖼️ Add Photo
                  </button>

                  <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePostImage}
                    hidden
                  />

                  <span className="composer-hint">
                    ✨ Share your thoughts with the community
                  </span>
                </div>

                <button
                  onClick={addPost}
                  disabled={!newPost.trim() && !postImage}
                >
                  🚀 Publish Post
                </button>
              </div>
            </section>

            {/* RECENT POSTS */}
            <div className="feed-heading">
              <div>
                <h3>📰 Recent Posts</h3>
                <p>Latest updates from your community</p>
              </div>

              <span className="feed-filter">
                ✨ Latest
              </span>
            </div>

            {posts.length === 0
              ? (
                <div className="empty-state">
                  <span>✨</span>
                  <h3>No posts yet</h3>
                  <p>
                    Be the first to share something with the community.
                  </p>
                </div>
              )
              : posts.map(renderPost)}
          </>
        )}

        {/* EXPLORE */}
        {activePage === "Explore" && (
          <>
            <section className="welcome">
              <div>
                <span className="welcome-tag">
                  🔍 FIND YOUR COMMUNITY
                </span>

                <h2>Discover Something New ✨</h2>

                <p>
                  Explore ideas, creators and communities. 💙
                </p>
              </div>

              <div className="welcome-decoration">⌕</div>
            </section>

            <div className="explore-search">
              <span>🔍</span>

              <input
                placeholder="Search posts, people or topics..."
                value={exploreSearch}
                onChange={e => setExploreSearch(e.target.value)}
              />

              {exploreSearch && (
                <button onClick={() => setExploreSearch("")}>
                  ✕
                </button>
              )}
            </div>

            {/* TRENDING HASHTAGS */}
            <section className="explore-trending">
              <div className="feed-heading">
                <div>
                  <h3>🔥 Trending Hashtags</h3>
                  <p>Explore what people are talking about</p>
                </div>
              </div>

              <div className="hashtag-list">
                {trendingHashtags.length > 0
                  ? trendingHashtags.map(([tag, count]) => (
                    <button
                      key={tag}
                      className="hashtag-chip"
                      onClick={() => setExploreSearch(tag)}
                    >
                      {tag} <span>{count} posts</span>
                    </button>
                  ))
                  : [
                    "#VibeSpace",
                    "#Technology",
                    "#Gaming",
                    "#Creativity"
                  ].map(tag => (
                    <button
                      key={tag}
                      className="hashtag-chip"
                      onClick={() => setExploreSearch(tag)}
                    >
                      {tag}
                    </button>
                  ))}
              </div>
            </section>

            {/* CATEGORIES */}
            <div className="feed-heading">
              <div>
                <h3>🎯 Explore Categories</h3>
                <p>Find content that interests you</p>
              </div>
            </div>

            <div className="explore-categories">
              {categories.map(category => (
                <button
                  key={category}
                  className={
                    exploreCategory === category
                      ? "category-chip active"
                      : "category-chip"
                  }
                  onClick={() => setExploreCategory(category)}
                >
                  {categoryEmojis[category]} {category}
                </button>
              ))}
            </div>

            <div className="feed-heading">
              <div>
                <h3>🚀 Popular in VibeSpace</h3>
                <p>Posts with the most likes</p>
              </div>

              <span className="feed-filter">
                ❤️ Most liked
              </span>
            </div>

            {popularPosts.length === 0
              ? (
                <div className="empty-state">
                  <span>🔍</span>
                  <h3>No posts found</h3>
                  <p>Try another search or category.</p>

                  <button
                    className="explore-reset-btn"
                    onClick={() => {
                      setExploreSearch("");
                      setExploreCategory("All");
                    }}
                  >
                    🔄 Reset filters
                  </button>
                </div>
              )
              : popularPosts.map(renderPost)}
          </>
        )}

        {/* NOTIFICATIONS */}
        
{activePage === "Notifications" && (
    <section className="page-section">
        <div className="page-section-heading">
            <h3>🔔 Your Notifications</h3>
            <p>Stay updated with your community.</p>
        </div>

        {!notificationsEnabled && (
            <p className="settings-note">
                🔕 Notifications are currently disabled in Settings.
            </p>
        )}

        {notificationsEnabled && notifications.length > 0 && (
            notifications.map(notification => (
                <div
                    className="notification-item"
                    key={notification._id}
                >
                    <span className="notification-icon">
                        {notification.type === "follow" ? "👤" :
                         notification.type === "like" ? "❤️" :
                         notification.type === "comment" ? "💬" : "🔔"}
                    </span>

                    <div>
                        <strong>
                            {notification.sender?.name ||
                             notification.sender?.username ||
                             "Someone"}
                        </strong>

                        <p>
                            {notification.type === "follow"
                                ? "started following you."
                                : notification.message}
                        </p>

                        <small>
                            {new Date(notification.createdAt).toLocaleString()}
                        </small>
                    </div>
                </div>
            ))
        )}

        {notificationsEnabled && notifications.length === 0 && (
            <p className="no-results">
                🔔 No notifications yet. They will appear here!
            </p>
        )}
    </section>
)}


        
        {/* MESSAGES */}
        {activePage === "Messages" && (
          <section className="page-section">
            <div className="page-section-heading">
              <h3>💬 Messages</h3>
              <p>Chat with your VibeSpace connections.</p>
            </div>

            <div className="chat-layout">
              <div className="chat-contacts">
                <h4>👥 Conversations</h4>

                {users.length === 0 && (
                  <p className="chat-empty">
                    No other registered users yet.
                  </p>
                )}

                {users.map(user => {
    const isOnline = onlineUsers.includes(String(user._id));

    return (
        <button
            key={user._id}
            className={
                selectedContact === user._id
                    ? "selected-contact"
                    : ""
            }
            onClick={() => setSelectedContact(user._id)}
        >
            <span className="avatar">
                {(user.username || "U").charAt(0).toUpperCase()}
            </span>

            <span className="contact-name">
                {user.name || user.username}
            </span>

            <span
                className={`contact-status-dot ${
                    isOnline ? "online" : "offline"
                }`}
                title={isOnline ? "Online" : "Offline"}
            />
        </button>
    );
})}
              </div>

              <div className="chat-window">
                {selectedContact && users.find(
                  user => user._id === selectedContact
                ) ? (
                  <>
                    <div className="chat-header">
                      <div className="avatar">
                        {(
                          users.find(user => user._id === selectedContact)
                            ?.username || "U"
                        ).charAt(0).toUpperCase()}
                      </div>

                      <div>
                        <h4>
                          {users.find(
                            user => user._id === selectedContact
                          )?.name ||
                            users.find(
                              user => user._id === selectedContact
                            )?.username}
                        </h4>
      <p>
    {onlineUsers.includes(String(selectedContact))
        ? "🟢 Online"
        : lastSeenUsers[String(selectedContact)]
            ? `⚫ ${formatLastSeen(lastSeenUsers[String(selectedContact)])}`
            : "⚫ Offline"}
</p>
                      </div>
                    </div>

                    
<div className="chat-messages">
  {messagesLoading ? (
    <p className="chat-empty">
      Loading messages... 💙
    </p>
  ) : (chats[selectedContact] || []).length === 0 ? (
    <p className="chat-empty">
      No messages yet. Say hello! 👋
    </p>
  ) : (
    (chats[selectedContact] || []).map(message => (
      <div
        className={`chat-message ${
          String(message.senderId) === String(authUser.id)
            ? "my-message"
            : "other-message"
        }`}
        key={message.id}
      >
        {message.text}
      </div>
    ))
  )}
</div>

                

                    <div className="chat-input">
                      <input
                        value={messageText}
                        placeholder="💬 Type a message..."
                        onChange={e => setMessageText(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === "Enter") sendMessage();
                        }}
                      />

                      <button
                        onClick={sendMessage}
                        disabled={
                          !messageText.trim() ||
                          messageSending ||
                          messagesLoading
                        }
                      >
                        {messageSending ? "Sending..." : "🚀 Send"}
                      </button>
                    </div>
                  </>
                ) : (
                  <p className="chat-empty">
                    Select a VibeSpace member to start chatting! 💙
                  </p>
                )}
              </div>
            </div>
          </section>
        )}

        

        {/* SAVED */}
        {activePage === "Saved" && (
          <section className="saved-page">
            <section className="welcome">
              <div>
                <span className="welcome-tag">
                  💙 YOUR PERSONAL COLLECTION
                </span>

                <h2>Your Saved Space 🔖</h2>

                <p>
                  All the posts you loved, collected in one place.
                </p>
              </div>

              <div className="welcome-decoration">♡</div>
            </section>

            <div className="saved-heading">
              <div>
                <h3>📚 Saved Collections</h3>
                <p>{savedPosts.length} posts saved</p>
              </div>

              <span className="saved-count">
                🔖 {savedPosts.length}
              </span>
            </div>

            {mySavedPosts.length === 0 ? (
              <div className="empty-state">
                <span>🔖</span>
                <h3>Your collection is empty</h3>
                <p>Save posts you love and they'll appear here.</p>

                <button
                  className="explore-reset-btn"
                  onClick={() => setActivePage("Explore")}
                >
                  🔍 Discover posts
                </button>
              </div>
            ) : (
              mySavedPosts.map(renderPost)
            )}
          </section>
        )}

        {/* PROFILE */}
        {activePage === "Profile" && (
          <>
            <section className="profile-page">
              <div
                className="profile-cover"
                style={
                  profile.cover
                    ? { backgroundImage: `url(${profile.cover})` }
                    : {}
                }
              >
                <button
                  className="edit-cover-btn"
                  onClick={() => coverInputRef.current?.click()}
                >
                  📷 Edit Cover
                </button>

                <input
                  ref={coverInputRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={e => handleProfileImage(e, "cover")}
                />
              </div>

              <div className="profile-main">
                <div className="profile-top-row">
                  {renderAvatar(
                    profile.name.charAt(0).toUpperCase(),
                    profile.avatar,
                    "profile-photo"
                  )}

                  <button
                    className="edit-profile-btn"
                    onClick={openProfileEditor}
                  >
                    ✏️ Edit Profile
                  </button>
                </div>

                <div className="profile-identity">
                  <h2>{profile.name}</h2>

                  <p className="profile-username">
                    {profile.username}
                  </p>

                  <p className="profile-bio">
                    {profile.bio || "No bio added yet."}
                  </p>

                  <div className="profile-extra-info">
                    {profile.location && (
                      <span>📍 {profile.location}</span>
                    )}

                    {profile.website && (
                      <a
                        href={
                          profile.website.startsWith("http")
                            ? profile.website
                            : `https://${profile.website}`
                        }
                        target="_blank"
                        rel="noreferrer"
                      >
                        🔗 {profile.website}
                      </a>
                    )}
                  </div>
                </div>

                <div className="profile-stats">
                  <span>
                    <strong>{myPosts.length}</strong>
                    📝 Posts
                  </span>

                  <span>
                   <strong>{followersCount}</strong>
                    👥 Followers
                  </span>

                  <span>
                    <strong>{following.length}</strong>
                    ➕ Following
                  </span>
                </div>
              </div>
            </section>

            {/* PROFILE TABS */}
            <div className="profile-tabs">
              {["Posts", "Liked", "Saved"].map(tab => (
                <button
                  key={tab}
                  className={
                    profileTab === tab
                      ? "profile-tab active"
                      : "profile-tab"
                  }
                  onClick={() => setProfileTab(tab)}
                >
                  {tab === "Posts"
                    ? "📝"
                    : tab === "Liked"
                      ? "❤️"
                      : "🔖"}{" "}
                  {tab}
                </button>
              ))}
            </div>

            <div className="feed-heading">
              <div>
                <h3>
                  {profileTab === "Posts"
                    ? "📝 My Posts"
                    : profileTab === "Liked"
                      ? "❤️ Liked Posts"
                      : "🔖 Saved Posts"}
                </h3>

                <p>
                  {profileTab === "Posts"
                    ? "Your latest updates"
                    : profileTab === "Liked"
                      ? "Posts you have liked"
                      : "Posts you have saved"}
                </p>
              </div>
            </div>

            {(
              profileTab === "Posts"
                ? myPosts
                : profileTab === "Liked"
                  ? likedPosts
                  : mySavedPosts
            ).length === 0 ? (
              <div className="empty-state">
                <span>
                  {profileTab === "Posts"
                    ? "📝"
                    : profileTab === "Liked"
                      ? "❤️"
                      : "🔖"}
                </span>

                <h3>
                  {profileTab === "Posts"
                    ? "No posts yet"
                    : profileTab === "Liked"
                      ? "No liked posts yet"
                      : "No saved posts yet"}
                </h3>

                <p>
                  {profileTab === "Posts"
                    ? "Publish your first post to see it here."
                    : "Your collection will appear here when you add something."}
                </p>

                {profileTab === "Posts" && (
                  <button
                    className="explore-reset-btn"
                    onClick={() => setActivePage("Home")}
                  >
                    ✨ Create a post
                  </button>
                )}
              </div>
            ) : (
              (
                profileTab === "Posts"
                  ? myPosts
                  : profileTab === "Liked"
                    ? likedPosts
                    : mySavedPosts
              ).map(renderPost)
            )}
          </>
        )}

        {/* SETTINGS */}
        {activePage === "Settings" && (
          <section className="page-section">
            <div className="page-section-heading">
              <h3>⚙️ Settings</h3>
              <p>Customize your VibeSpace experience.</p>
            </div>

            <div className="setting-item">
              <div className="setting-icon">🌙</div>

              <div className="setting-description">
                <strong>Dark Mode</strong>
                <p>Use the dark appearance.</p>
              </div>

              <button
                className={`toggle-btn ${
                  darkMode ? "toggle-on" : ""
                }`}
                onClick={() =>
                  setDarkMode(previous => !previous)
                }
              >
                {darkMode ? "🌙 On" : "☀️ Off"}
              </button>
            </div>

            <div className="setting-item">
              <div className="setting-icon">🔔</div>

              <div className="setting-description">
                <strong>Notifications</strong>
                <p>Enable or disable notifications.</p>
              </div>

              <button
                className={`toggle-btn ${
                  notificationsEnabled ? "toggle-on" : ""
                }`}
                onClick={() =>
                  setNotificationsEnabled(previous => !previous)
                }
              >
                {notificationsEnabled ? "🔔 On" : "🔕 Off"}
              </button>
            </div>

<div className="setting-item">
  <div className="setting-icon">🚪</div>

  <div className="setting-description">
    <strong>Log Out</strong>
    <p>Sign out of your VibeSpace account.</p>
  </div>

  <button
    className="logout-btn"
    onClick={handleLogout}
  >
    ↪ Log Out
  </button>
</div>

          </section>
        )}
      </main>

      {/* STORY VIEWER */}
      {activeStoryIndex !== null &&
        stories[activeStoryIndex] && (
          <div
            className="story-viewer"
            onClick={() => setActiveStoryIndex(null)}
          >
            <div
              className="story-content"
              onClick={e => e.stopPropagation()}
            >
              <div className="story-progress">
                {stories.map((story, index) => (
                  <div
                    key={story.id}
                    className={
                      index === activeStoryIndex
                        ? "story-progress-active"
                        : index < activeStoryIndex
                          ? "story-progress-done"
                          : ""
                    }
                  />
                ))}
              </div>

              <button
                className="close-story"
                onClick={() => setActiveStoryIndex(null)}
              >
                ✕
              </button>

              <div className="story-viewer-avatar">
                {stories[activeStoryIndex].avatar}
              </div>

              <h2>{stories[activeStoryIndex].name}</h2>

              <p>{stories[activeStoryIndex].text}</p>

              <div className="story-navigation">
                <button
                  onClick={previousStory}
                  disabled={activeStoryIndex === 0}
                >
                  ← Previous
                </button>

                <button onClick={nextStory}>
                  {activeStoryIndex === stories.length - 1
                    ? "Finish ✨"
                    : "Next →"}
                </button>
              </div>
            </div>
          </div>
        )}

      {/* EDIT PROFILE MODAL */}
      {editingProfile && (
        <div
          className="profile-modal-overlay"
          onClick={() => setEditingProfile(false)}
        >
          <div
            className="profile-modal"
            onClick={e => e.stopPropagation()}
          >
            <div className="profile-modal-heading">
              <div>
                <h2>✏️ Edit Profile</h2>
                <p>Update your personal information.</p>
              </div>

              <button
                onClick={() => setEditingProfile(false)}
              >
                ✕
              </button>
            </div>

            <div className="profile-upload-section">
              {renderAvatar(
                profileDraft.name.charAt(0).toUpperCase() || "V",
                profileDraft.avatar,
                "profile-photo modal-avatar"
              )}

              <div>
                <strong>📷 Profile Picture</strong>
                <p>Choose a photo for your profile.</p>

                <button
                  className="modal-upload-btn"
                  onClick={() => avatarInputRef.current?.click()}
                >
                  📤 Upload Photo
                </button>

                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={e =>
                    handleProfileImage(e, "avatar")
                  }
                />

                {profileDraft.avatar && (
                  <button
                    className="modal-remove-btn"
                    onClick={() =>
                      setProfileDraft(previous => ({
                        ...previous,
                        avatar: ""
                      }))
                    }
                  >
                    🗑️ Remove
                  </button>
                )}
              </div>
            </div>

            <label>
              👤 Full Name

              <input
                value={profileDraft.name}
                onChange={e =>
                  setProfileDraft(previous => ({
                    ...previous,
                    name: e.target.value
                  }))
                }
                placeholder="Your name"
              />
            </label>

            <label>
              @ Username

              <input
                value={profileDraft.username}
                onChange={e =>
                  setProfileDraft(previous => ({
                    ...previous,
                    username: e.target.value
                  }))
                }
                placeholder="@username"
              />
            </label>

            <label>
              💭 Bio

              <textarea
                rows="3"
                maxLength="160"
                value={profileDraft.bio}
                onChange={e =>
                  setProfileDraft(previous => ({
                    ...previous,
                    bio: e.target.value
                  }))
                }
                placeholder="Write something about yourself..."
              />

              <small>
                {profileDraft.bio.length}/160 characters
              </small>
            </label>

            <label>
              📍 Location

              <input
                value={profileDraft.location}
                onChange={e =>
                  setProfileDraft(previous => ({
                    ...previous,
                    location: e.target.value
                  }))
                }
                placeholder="Your location"
              />
            </label>

            <label>
              🔗 Website

              <input
                value={profileDraft.website}
                onChange={e =>
                  setProfileDraft(previous => ({
                    ...previous,
                    website: e.target.value
                  }))
                }
                placeholder="www.example.com"
              />
            </label>

            <div className="profile-modal-actions">
              <button
                className="cancel-profile-btn"
                onClick={() => setEditingProfile(false)}
              >
                Cancel
              </button>

              <button
                className="save-profile-btn"
                onClick={saveProfile}
              >
                💾 Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RIGHT SIDEBAR */}
      <aside className="rightbar">
        <div className="search">
          <span>🔍</span>

          <input
            placeholder="Search people..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />

          {search && (
            <button onClick={() => setSearch("")}>
              ✕
            </button>
          )}
        </div>

        {search.trim() !== "" && (
          <section className="suggestions">
            <div className="right-section-heading">
              <h3>🔎 Search Results</h3>
            </div>

            {filteredUsers.length > 0
              ? filteredUsers.map(renderUser)
              : <p className="no-results">No users found.</p>}
          </section>
        )}

        <section className="suggestions">
          <div className="right-section-heading">
            <h3>👥 Who to follow</h3>
            <span>See all</span>
          </div>

          {users.length > 0
  ? users.slice(0, 3).map(renderUser)
  : <p className="no-results">No other registered users yet.</p>}
        </section>

        <section className="trending-section">
          <div className="right-section-heading">
            <h3>🔥 Trending Topics</h3>
          </div>

          <div className="trend-item">
            <span>#01 · COMMUNITY</span>
            <strong>#VibeSpace</strong>
            <p>💙 Connect with your people</p>
          </div>

          <div className="trend-item">
            <span>#02 · TECHNOLOGY</span>
            <strong>#WebDevelopment</strong>
            <p>🚀 Build something amazing</p>
          </div>

          <div className="trend-item">
            <span>#03 · CREATIVITY</span>
            <strong>#DailyInspiration</strong>
            <p>✨ Share a little positivity</p>
          </div>
        </section>

        <div className="rightbar-footer">
          About · Privacy · Terms
          <br />
          💙 © 2026 VibeSpace
        </div>
      </aside>
    </div>
  );
}
export default App;
