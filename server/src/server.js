require("dotenv").config();
const express = require("express");
const cors = require("cors");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const db = require("./db");
const auth = require("./auth");
const app = express();
app.use(cors());
app.use(express.json());

const slots = [
  "Morning (fasting)",
  "After breakfast",
  "After lunch",
  "After dinner",
];
const tokenFor = (user) =>
  jwt.sign({ id: user.id, name: user.name }, process.env.JWT_SECRET, {
    expiresIn: "7d",
  });

app.post("/api/auth/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password || password.length < 6)
      return res
        .status(400)
        .json({
          message:
            "Name, email and password (minimum 6 characters) are required.",
        });
    const hash = await bcrypt.hash(password, 10);
    const result = await db.query(
      "INSERT INTO users(name,email,password_hash) VALUES($1,$2,$3) RETURNING id,name,email",
      [name.trim(), email.toLowerCase().trim(), hash],
    );
    res
      .status(201)
      .json({ token: tokenFor(result.rows[0]), user: result.rows[0] });
  } catch (e) {
    res
      .status(e.code === "23505" ? 409 : 500)
      .json({
        message:
          e.code === "23505"
            ? "Email already registered."
            : "Could not register.",
      });
  }
});
app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body;
  const result = await db.query("SELECT * FROM users WHERE email=$1", [
    (email || "").toLowerCase().trim(),
  ]);
  if (
    !result.rows[0] ||
    !(await bcrypt.compare(password || "", result.rows[0].password_hash))
  )
    return res.status(401).json({ message: "Invalid email or password." });
  const u = result.rows[0];
  res.json({
    token: tokenFor(u),
    user: { id: u.id, name: u.name, email: u.email },
  });
});
app.get("/api/auth/me", auth, async (req, res) => {
  const r = await db.query("SELECT id,name,email FROM users WHERE id=$1", [
    req.user.id,
  ]);
  res.json(r.rows[0]);
});

app.get("/api/readings", auth, async (req, res) => {
  const r = await db.query(
    "SELECT id,reading_date,slot,value FROM readings WHERE user_id=$1 ORDER BY reading_date DESC, slot",
    [req.user.id],
  );
  res.json(r.rows);
});
app.post("/api/readings", auth, async (req, res) => {
  const { date, slot, value } = req.body;
  if (!value && value !== 0)
    return res.status(400).json({ message: "Please enter a glucose value." });
  if (
    !Number.isInteger(Number(value)) ||
    Number(value) < 40 ||
    Number(value) > 600
  )
    return res
      .status(400)
      .json({ message: "Value must be between 40 and 600 mg/dl." });
  if (!slots.includes(slot))
    return res
      .status(400)
      .json({ message: "Please select a valid time slot." });
  if (!date || date > new Date().toISOString().slice(0, 10))
    return res.status(400).json({ message: "Date cannot be in the future." });
  try {
    const count = await db.query(
      "SELECT COUNT(*)::int AS count FROM readings WHERE user_id=$1 AND reading_date=$2",
      [req.user.id, date],
    );
    if (count.rows[0].count >= 4)
      return res
        .status(400)
        .json({ message: "You can add only 4 readings per day." });
    const r = await db.query(
      "INSERT INTO readings(user_id,reading_date,slot,value) VALUES($1,$2,$3,$4) RETURNING id,reading_date,slot,value",
      [req.user.id, date, slot, Number(value)],
    );
    res.status(201).json(r.rows[0]);
  } catch (e) {
    res
      .status(e.code === "23505" ? 409 : 500)
      .json({
        message:
          e.code === "23505"
            ? `You already have a ${slot} reading for this date.`
            : "Could not save reading.",
      });
  }
});
app.put("/api/readings/:id", auth, async (req, res) => {
  const { date, slot, value } = req.body;
  if (
    !Number.isInteger(Number(value)) ||
    Number(value) < 40 ||
    Number(value) > 600
  )
    return res
      .status(400)
      .json({ message: "Value must be between 40 and 600 mg/dl." });
  if (!date || date > new Date().toISOString().slice(0, 10))
    return res.status(400).json({ message: "Date cannot be in the future." });
  if (!slots.includes(slot))
    return res
      .status(400)
      .json({ message: "Please select a valid time slot." });
  try {
    const count = await db.query(
      "SELECT COUNT(*)::int AS count FROM readings WHERE user_id=$1 AND reading_date=$2 AND id<>$3",
      [req.user.id, date, req.params.id],
    );
    if (count.rows[0].count >= 4)
      return res
        .status(400)
        .json({ message: "You can add only 4 readings per day." });
    const r = await db.query(
      "UPDATE readings SET reading_date=$1,slot=$2,value=$3 WHERE id=$4 AND user_id=$5 RETURNING id,reading_date,slot,value",
      [date, slot, Number(value), req.params.id, req.user.id],
    );
    if (!r.rows[0])
      return res.status(404).json({ message: "Reading not found." });
    res.json(r.rows[0]);
  } catch (e) {
    res
      .status(e.code === "23505" ? 409 : 500)
      .json({
        message:
          e.code === "23505"
            ? `You already have a ${slot} reading for this date.`
            : "Could not update reading.",
      });
  }
});
app.delete("/api/readings/:id", auth, async (req, res) => {
  const r = await db.query("DELETE FROM readings WHERE id=$1 AND user_id=$2", [
    req.params.id,
    req.user.id,
  ]);
  if (!r.rowCount)
    return res.status(404).json({ message: "Reading not found." });
  res.json({ message: "Deleted." });
});
app.get("/api/reports", auth, async (req, res) => {
  const selected = req.query.date || new Date().toISOString().slice(0, 10);
  if (selected > new Date().toISOString().slice(0, 10))
    return res.status(400).json({ message: "Date cannot be in the future." });
  const [year, month] = selected.split("-").map(Number);
  const first = `${year}-${String(month).padStart(2, "0")}-01`;
  const prevMonthDate = new Date(Date.UTC(year, month - 2, 1));
  const prevStart = prevMonthDate.toISOString().slice(0, 10);
  const prevEnd = new Date(Date.UTC(year, month - 1, 0))
    .toISOString()
    .slice(0, 10);
  async function stats(from, to) {
    const r = await db.query(
      "SELECT MAX(value)::int AS highest, MIN(value)::int AS lowest, ROUND(AVG(value),1)::float AS average, COUNT(*)::int AS count FROM readings WHERE user_id=$1 AND reading_date BETWEEN $2 AND $3",
      [req.user.id, from, to],
    );
    return { from, to, ...r.rows[0] };
  }
  const daily = await stats(selected, selected),
    monthToDate = await stats(first, selected),
    monthly = await stats(prevStart, prevEnd);
  const readings = await db.query(
    "SELECT id,reading_date,slot,value FROM readings WHERE user_id=$1 AND reading_date=$2 ORDER BY slot",
    [req.user.id, selected],
  );
  res.json({ daily, monthToDate, monthly, readings: readings.rows });
});

const port = process.env.PORT || 5000;
app.listen(port, () => console.log(`API running on ${port}`));
