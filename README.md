# 💙 VibeSpace – Full-Stack Social Media Platform

<p align="center">
  <b>Connect. Share. Communicate. Explore.</b>
</p>

VibeSpace is a full-stack social media platform designed to bring people together through posts, interactions, and real-time communication. It provides users with an interactive social networking experience through a modern blue-black interface.

🌐 **Live Website:** https://vibe-space-beige.vercel.app/

---

## ✨ Features

- **User Authentication** – Register and log in securely.
- **User Profiles** – View and edit profile information.
- **Create Posts** – Share content with other users.
- **Likes and Comments** – Interact with posts.
- **Follow System** – Follow and unfollow other users.
- **Real-Time Messaging** – Chat with users using Socket.IO.
- **Online Status** – View online status and last seen information.
- **Notifications** – Receive notifications about user activities.
- **Stories** – Share and view stories.
- **Explore** – Discover content and users.
- **Saved Posts** – Save posts for later.
- **Responsive UI** – Modern blue-black themed interface.

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| React.js | Frontend development |
| JavaScript | Application logic |
| HTML5 | Structure |
| CSS3 | Styling |
| Node.js | Backend runtime |
| Express.js | Backend framework |
| MongoDB Atlas | Database |
| Mongoose | Database modeling |
| Socket.IO | Real-time communication |
| Vite | Frontend development and build |
| JSON Web Token | Authentication |
| bcryptjs | Password hashing |

## 📂 Project Structure

```text
VibeSpace/
│
├── backend/
│   ├── models/
│   │   ├── Message.js
│   │   ├── Notification.js
│   │   ├── Post.js
│   │   └── User.js
│   │
│   ├── routes/
│   │   ├── auth.js
│   │   ├── messages.js
│   │   └── posts.js
│   │
│   ├── server.js
│   └── package.json
│
├── VibeSpace/
│   └── frontend/
│       ├── public/
│       ├── src/
│       │   ├── assets/
│       │   ├── App.jsx
│       │   ├── App.css
│       │   ├── index.css
│       │   └── main.jsx
│       │
│       ├── package.json
│       └── vite.config.js
│
└── .gitignore
```

## 🚀 Getting Started

Follow these steps to run VibeSpace locally.

### 1. Clone the Repository

```bash
git clone https://github.com/vijayashreerajkumar11-dot/VibeSpace.git
```

```bash
cd VibeSpace
```

### 2. Backend Setup

Navigate to the backend directory:

```bash
cd backend
```

Install dependencies:

```bash
npm install
```

Create a `.env` file inside the backend directory:

```env
MONGO_URI=your_mongodb_atlas_connection_string
PORT=5000
```

Replace the MongoDB placeholder with your own MongoDB Atlas connection string.

Start the backend:

```bash
npm start
```

For development:

```bash
npm run dev
```

### 3. Frontend Setup

Open another terminal from the repository root and navigate to:

```bash
cd VibeSpace/frontend
```

Install dependencies:

```bash
npm install
```

Create a `.env.local` file:

```env
VITE_API_URL=http://localhost:5000
```

Start the frontend:

```bash
npm run dev
```

Open the local URL displayed in your terminal, usually:

```text
http://localhost:5173
```

## ☁️ Deployment

VibeSpace is deployed using the following services:

| Service | Platform |
|---|---|
| Frontend | Vercel |
| Backend | Render |
| Database | MongoDB Atlas |
| Source Code | GitHub |

**Live Application:** https://vibe-space-beige.vercel.app/

**Backend URL:** https://vibespace-amxm.onrender.com

## 🔐 Environment Variables

For security purposes, sensitive information such as database credentials and secret keys should never be uploaded to GitHub.

Configure the required environment variables separately for local development and production deployment.

## 🎯 Project Objective

The main objective of VibeSpace is to develop a social networking platform that combines essential social media functionalities with real-time communication.

Through this project, practical experience was gained in frontend development, backend development, database integration, REST API development, real-time communication, and full-stack application deployment.

## 👩‍💻 Developer

**Vijayashree R.**

- GitHub: [vijayashreerajkumar11-dot](https://github.com/vijayashreerajkumar11-dot)
- Project: [VibeSpace](https://github.com/vijayashreerajkumar11-dot/VibeSpace)
- Live Website: [VibeSpace](https://vibe-space-beige.vercel.app/)

---

⭐ If you find this project interesting, feel free to explore the repository!

**Built with 💙 by Vijayashree R.**
