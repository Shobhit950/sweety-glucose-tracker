require("dotenv").config();
const bcrypt = require("bcrypt"),
  db = require("./db");
(async () => {
  const hash = await bcrypt.hash("Sweety123", 10);
  const u = await db.query(
    "INSERT INTO users(name,email,password_hash) VALUES('Demo User','demo@sweety.com',$1) ON CONFLICT(email) DO UPDATE SET name=EXCLUDED.name RETURNING id",
    [hash],
  );
  const id = u.rows[0].id,
    today = new Date().toISOString().slice(0, 10);
  for (const [slot, value] of [
    ["Morning (fasting)", 105],
    ["After breakfast", 142],
    ["After lunch", 128],
  ])
    await db.query(
      "INSERT INTO readings(user_id,reading_date,slot,value) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING",
      [id, today, slot, value],
    );
  console.log("Demo login: demo@sweety.com / Sweety123");
  await db.end();
})().catch(async (e) => {
  console.error(e);
  await db.end();
  process.exit(1);
});
