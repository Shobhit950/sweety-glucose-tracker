import React, { useEffect, useState } from "react";
import axios from "axios";
const API = "http://localhost:5000/api",
  slots = [
    "Morning (fasting)",
    "After breakfast",
    "After lunch",
    "After dinner",
  ];
export default function App() {
  const [token, setToken] = useState(localStorage.token || ""),
    [user, setUser] = useState(null),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [name, setName] = useState(""),
    [mode, setMode] = useState("login");
  const [readings, setReadings] = useState([]),
    [date, setDate] = useState(new Date().toISOString().slice(0, 10)),
    [slot, setSlot] = useState(slots[0]),
    [value, setValue] = useState(""),
    [editing, setEditing] = useState(null),
    [report, setReport] = useState(null),
    [error, setError] = useState("");
  const api = axios.create({
    baseURL: API,
    headers: { Authorization: `Bearer ${token}` },
  });
  async function load() {
    if (!token) return;
    try {
      const [r, p] = await Promise.all([
        api.get("/readings"),
        api.get("/reports", { params: { date } }),
      ]);
      setReadings(r.data);
      setReport(p.data);
    } catch (e) {
      setError(e.response?.data?.message || "Could not load data.");
    }
  }
  useEffect(() => {
    load();
  }, [token, date]);
  async function submitAuth(e) {
    e.preventDefault();
    setError("");
    try {
      const url = mode === "login" ? "/auth/login" : "/auth/register";
      const r = await axios.post(API + url, { name, email, password });
      localStorage.token = r.data.token;
      setToken(r.data.token);
      setUser(r.data.user);
    } catch (e) {
      setError(e.response?.data?.message || "Authentication failed.");
    }
  }
  async function save(e) {
    e.preventDefault();
    setError("");
    try {
      const body = { date, slot, value: Number(value) };
      if (editing) await api.put(`/readings/${editing}`, body);
      else await api.post("/readings", body);
      setValue("");
      setEditing(null);
      await load();
    } catch (e) {
      setError(e.response?.data?.message || "Could not save reading.");
    }
  }
  async function remove(id) {
    if (!confirm("Delete this reading?")) return;
    try {
      await api.delete(`/readings/${id}`);
      await load();
    } catch (e) {
      setError("Could not delete reading.");
    }
  }
  function edit(r) {
    setEditing(r.id);
    setDate(r.reading_date.slice(0, 10));
    setSlot(r.slot);
    setValue(r.value);
  }
  function logout() {
    localStorage.removeItem("token");
    setToken("");
    setUser(null);
  }
  if (!token)
    return (
      <main className="auth">
        <h1>🍬 Sweety</h1>
        <p>Blood Glucose Tracker</p>
        <form onSubmit={submitAuth}>
          <h2>{mode === "login" ? "Welcome back" : "Create account"}</h2>
          {mode === "register" && (
            <input
              placeholder="Full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          )}
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <input
            type="password"
            placeholder="Password (min 6 characters)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <button>{mode === "login" ? "Log in" : "Sign up"}</button>
          <p
            onClick={() => setMode(mode === "login" ? "register" : "login")}
            className="link"
          >
            {mode === "login"
              ? "Create an account"
              : "Already registered? Log in"}
          </p>
          {error && <p className="error">{error}</p>}
        </form>
      </main>
    );
  return (
    <main>
      <header>
        <div>
          <h1>🍬 Sweety</h1>
          <small>Blood glucose tracker</small>
        </div>
        <button className="light" onClick={logout}>
          Log out
        </button>
      </header>
      <p>
        Hello{user?.name ? " " + user.name : ""}! Track your readings below.
      </p>
      {error && <p className="error">{error}</p>}
      <section className="panel">
        <h2>{editing ? "Edit reading" : "Add a reading"}</h2>
        <form className="reading-form" onSubmit={save}>
          <label>
            Date
            <input
              type="date"
              value={date}
              max={new Date().toISOString().slice(0, 10)}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </label>
          <label>
            Time slot
            <select value={slot} onChange={(e) => setSlot(e.target.value)}>
              {slots.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Value (mg/dl)
            <input
              type="number"
              min="40"
              max="600"
              step="1"
              placeholder="e.g. 110"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              required
            />
          </label>
          <button>{editing ? "Update" : "Save reading"}</button>
          {editing && (
            <button
              type="button"
              className="light"
              onClick={() => {
                setEditing(null);
                setValue("");
              }}
            >
              Cancel
            </button>
          )}
        </form>
      </section>
      <section className="panel">
        <div className="row">
          <h2>Reports</h2>
          <label>
            Selected date{" "}
            <input
              type="date"
              max={new Date().toISOString().slice(0, 10)}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
        </div>
        {report && (
          <div className="reports">
            {[
              ["Daily", report.daily],
              ["Month to date", report.monthToDate],
              ["Previous month", report.monthly],
            ].map(([label, s]) => (
              <article key={label}>
                <h3>{label}</h3>
                <small>
                  {s.from} to {s.to}
                </small>
                <p>
                  Highest: <b>{s.highest ?? "—"}</b>
                </p>
                <p>
                  Lowest: <b>{s.lowest ?? "—"}</b>
                </p>
                <p>
                  Average: <b>{s.average ?? "—"}</b>
                </p>
                <p>
                  Readings: <b>{s.count}</b>
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="panel">
        <h2>Readings for {date}</h2>
        {!report?.readings?.length ? (
          <p>No readings for this date yet. Add your first reading above.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Time slot</th>
                  <th>Value (mg/dl)</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {report.readings.map((r) => (
                  <tr key={r.id}>
                    <td>{r.slot}</td>
                    <td>{r.value}</td>
                    <td>
                      <button className="small" onClick={() => edit(r)}>
                        Edit
                      </button>{" "}
                      <button
                        className="small danger"
                        onClick={() => remove(r.id)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
