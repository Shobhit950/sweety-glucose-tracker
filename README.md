# Sweety – Blood Glucose Tracker

A simple full-stack app for users to record up to four glucose readings per day and view daily, month-to-date and previous-month summaries.

## Tech

- Frontend: React + Vite
- Backend: Node.js + Express
- Database: PostgreSQL (`pg`)
- Authentication: bcrypt password hashing + JWT

## Requirements

Node.js 18+, PostgreSQL 14+.

## 1. Database setup

Create a database:

```sql
CREATE DATABASE sweety;
```

Run the schema:

```bash
psql -d sweety -f server/src/schema.sql
```

## 2. Server setup

```bash
cd server
npm install
```

Copy `.env.example` to `.env` and update `DATABASE_URL` and `JWT_SECRET`.

```bash
npm run dev
```

API runs at `http://localhost:5000`.

## 3. Client setup

In a second terminal:

```bash
cd client
npm install
npm run dev
```

Open `http://localhost:5173`.

## 4. Demo user

After setting up the database and server:

```bash
cd server
npm run seed
```

Login: `demo@sweety.com` / `Sweety123`

## 5. Tests

```bash
cd server
npm test
```

## API endpoints

- `POST /api/auth/register` – register
- `POST /api/auth/login` – login
- `GET /api/auth/me` – current user
- `GET /api/readings` – authenticated user's readings
- `POST /api/readings` – add reading
- `PUT /api/readings/:id` – edit reading
- `DELETE /api/readings/:id` – delete reading
- `GET /api/reports?date=YYYY-MM-DD` – daily, month-to-date and previous-month reports

## Notes / assumptions

- Each user can have only one reading for each of the four slots per date; the database unique constraint enforces this.
- A database constraint limits glucose values to 40–600 mg/dl.
- The previous-month report always covers the complete previous calendar month.
- Dates are stored as PostgreSQL `DATE` values. The app uses the browser's local date for the default selected date.
- JWT is stored in browser localStorage for this small assignment demo. For production, use secure HttpOnly cookies, rate limiting, stronger session management and HTTPS.
- The UI is intentionally minimal. With more time, I would add pagination, charts, stronger integration tests, accessibility improvements and deployment.
