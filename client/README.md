# GeoAttend

GeoAttend is a web app that takes class attendance by location. A lecturer starts a time-limited session and shares a link. A student can only sign in if their phone is physically close to the lecture venue, and the lecturer sees sign-ins appear live.

**Live demo**

- Frontend: https://geo-attendanc-app.vercel.app
- API: https://geo-attendanc-app.onrender.com/api/health

The API runs on Render's free plan, so the first request after a quiet period can take up to a minute.

## Features

- Register and log in as a **student** or a **lecturer**, with role-based access
- Passwords are hashed with bcrypt, and logins use JWT tokens
- Forgotten password reset using matric/staff ID and email
- Lecturers add courses and start attendance sessions with a chosen radius and duration
- Each session gets a secret link that expires automatically
- **Geo-fencing:** the server measures the distance between the lecturer and the student with the Haversine formula and rejects sign-ins from outside the radius
- A small allowance for GPS error, based on the accuracy reported by the student's device
- Students are marked **Present** or **Late**, and can sign only once per session
- Live list of students who have signed in, refreshing every 5 seconds
- Attendance Record page: view records for one lecture or all lectures, filtered by course
- Dashboard state survives a page refresh, and a Refresh button reloads the data

## Tech stack

| Part | Technology |
|---|---|
| Frontend | React, Vite, React Router, Axios |
| Backend | Node.js, Express |
| Database | PostgreSQL on Supabase |
| Auth | JWT, bcryptjs |
| Location | HTML5 Geolocation API, Haversine formula |
| Hosting | Vercel (frontend), Render (backend) |

## How it works

1. The lecturer logs in, picks a course and clicks **Start Session**. The browser captures the lecturer's GPS position.
2. The server saves the position, the allowed radius and the expiry time, and creates a secret token for the link.
3. The lecturer shares the link. A student opens it and logs in if needed.
4. The student's browser asks for permission to use their location and sends the coordinates to the server.
5. The server checks that the session is open and that the student hasn't signed already, then calculates the distance.
6. If the distance is within the radius, the attendance is saved. If not, the student sees "You are too far from the lecture venue".

## Project structure

```
geo-attendance-app/
├── client/                     React frontend
│   ├── src/
│   │   ├── components/         ProtectedRoute
│   │   ├── pages/              Login, ForgotPassword, LecturerDashboard,
│   │   │                       AttendanceRecords, StudentHome, StudentSignIn
│   │   ├── api.js              Axios instance that sends the login token
│   │   ├── auth.js             Saves and reads the logged-in user
│   │   ├── App.jsx
│   │   └── main.jsx
│   └── vercel.json
└── server/                     Express backend
    └── src/
        ├── config/             Database connection
        ├── controllers/        auth, course, session, attendance logic
        ├── middleware/         Token check and role check
        ├── routes/             API endpoints
        ├── utils/              Haversine distance formula
        └── server.js           Entry point
```

## API endpoints

| Method | Endpoint | Who | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | Anyone | Create an account |
| POST | `/api/auth/login` | Anyone | Log in and get a token |
| POST | `/api/auth/reset-password` | Anyone | Reset a forgotten password |
| GET | `/api/courses` | Lecturer | List own courses |
| POST | `/api/courses` | Lecturer | Add a course |
| POST | `/api/sessions` | Lecturer | Start an attendance session |
| GET | `/api/sessions` | Lecturer | List own sessions |
| GET | `/api/sessions/active` | Lecturer | Get the current open session |
| GET | `/api/sessions/records` | Lecturer | Records across lectures, with filters |
| GET | `/api/sessions/:id/records` | Lecturer | Records for one session |
| POST | `/api/attendance/sign` | Student | Sign attendance with a location |

## Database

Four tables: `users`, `courses`, `attendance_sessions` and `attendance_records`. A student can have only one record per session. Row Level Security is switched on for all tables, because the Express server connects directly to the database.

## Run it locally

You need Node.js and a PostgreSQL database (a free Supabase project works).

**1. Backend**

```bash
cd server
npm install
```

Create `server/.env`:

```
DATABASE_URL=your-postgres-connection-string
JWT_SECRET=a-long-random-secret
PORT=5000
CLIENT_URL=http://localhost:5173
```

```bash
npm run dev
```

**2. Frontend**

```bash
cd client
npm install
npm run dev
```

The app opens at `http://localhost:5173`. For a different API address, create `client/.env` with `VITE_API_URL=https://your-api-address/api`.

## Deployment

- **Backend on Render:** root directory `server`, build command `npm install`, start command `npm start`. Add `DATABASE_URL`, `JWT_SECRET` and `CLIENT_URL` (the Vercel address) as environment variables.
- **Frontend on Vercel:** root directory `client`, framework Vite. Add `VITE_API_URL` (the Render address ending in `/api`). The `vercel.json` file makes direct links to the sign-in page work.

## Testing the location check

A laptop doesn't move, so mock locations in Chrome: open DevTools with F12, then the three dots, **More tools**, **Sensors**, and set a custom **Location**. A far location should be rejected, and **No override** should be accepted.

## Known limitations

- GPS is accurate to about 5 to 20 m outdoors and can be worse indoors, so a radius of 30 to 50 m works better than 15 m for real classrooms.
- Laptops estimate location from Wi-Fi and are far less accurate than phones.
- Password reset uses matric/staff ID and email rather than an emailed link, which is simpler but less secure.
- Render's free plan sleeps after a period of inactivity.