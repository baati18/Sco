require("dotenv").config();
const express = require("express");
const cors = require("cors");
const db = require("./db");

const app = express();
app.use(cors());
app.use(express.json());

/* ---------- ADMIN AUTH: every write (non-GET) needs x-admin-token ---------- */
const crypto = require("crypto");
app.use("/api", (req, res, next) => {
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") return next();
  const expected = process.env.ADMIN_TOKEN;
  if (!expected) return res.status(503).json({ error: "Writes disabled: ADMIN_TOKEN is not set" });
  const a = crypto.createHash("sha256").update(String(req.get("x-admin-token") || "")).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  if (!crypto.timingSafeEqual(a, b)) return res.status(401).json({ error: "Unauthorized" });
  next();
});

app.get("/", (req, res) => res.json({ message: "⚽ ScoreHub API Running" }));

/* ---------- LEAGUES ---------- */
app.get("/api/leagues", async (req, res) => {
  try {
    const [rows] = await db.query("SELECT * FROM leagues ORDER BY name");
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});
app.post("/api/leagues", async (req, res) => {
  try {
    const { name, country } = req.body;
    const [r] = await db.query("INSERT INTO leagues (name, country) VALUES (?, ?)", [name, country || ""]);
    res.status(201).json({ id: r.insertId, name });
  } catch (err) { res.status(500).json({ error: err.message }); }
});
app.delete("/api/leagues/:id", async (req, res) => {
  try {
    await db.query("DELETE FROM leagues WHERE id = ?", [req.params.id]);
    res.json({ message: "League deleted" });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

/* ---------- TEAMS ---------- */
app.get("/api/teams", async (req, res) => {
  try {
    const [rows] = await db.query(`SELECT t.*, l.name AS league_name FROM teams t LEFT JOIN leagues l ON l.id = t.league_id ORDER BY t.name`);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});
app.post("/api/teams", async (req, res) => {
  try {
    const { name, logo, league_id } = req.body;
    const [r] = await db.query("INSERT INTO teams (name, logo, league_id) VALUES (?, ?, ?)", [name, logo || "⚽", league_id]);
    res.status(201).json({ id: r.insertId, name });
  } catch (err) { res.status(500).json({ error: err.message }); }
});
app.delete("/api/teams/:id", async (req, res) => {
  try {
    await db.query("DELETE FROM teams WHERE id = ?", [req.params.id]);
    res.json({ message: "Team deleted" });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

/* ---------- MATCHES ---------- */
app.get("/api/matches", async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT m.*, l.name AS league_name, h.name AS home_name, h.logo AS home_logo, a.name AS away_name, a.logo AS away_logo
      FROM matches m
      JOIN leagues l ON l.id = m.league_id
      JOIN teams h ON h.id = m.home_team_id
      JOIN teams a ON a.id = m.away_team_id
      ORDER BY m.match_date DESC
    `);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});
app.get("/api/matches/:id", async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT m.*, l.name AS league_name, h.name AS home_name, h.logo AS home_logo, a.name AS away_name, a.logo AS away_logo
      FROM matches m
      JOIN leagues l ON l.id = m.league_id
      JOIN teams h ON h.id = m.home_team_id
      JOIN teams a ON a.id = m.away_team_id
      WHERE m.id = ?
    `, [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: "Match not found" });
    res.json(rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});
app.post("/api/matches", async (req, res) => {
  try {
    const { league_id, home_team_id, away_team_id, match_date } = req.body;
    const [r] = await db.query(`INSERT INTO matches (league_id, home_team_id, away_team_id, match_date) VALUES (?, ?, ?, ?)`, [league_id, home_team_id, away_team_id, match_date]);
    await db.query("INSERT INTO match_stats (match_id) VALUES (?)", [r.insertId]);
    res.status(201).json({ id: r.insertId, message: "Match created" });
  } catch (err) { res.status(500).json({ error: err.message }); }
});
app.put("/api/matches/:id/status", async (req, res) => {
  try {
    await db.query("UPDATE matches SET status = ? WHERE id = ?", [req.body.status, req.params.id]);
    res.json({ message: "Status updated" });
  } catch (err) { res.status(500).json({ error: err.message }); }
});
app.put("/api/matches/:id/timer", async (req, res) => {
  try {
    const { minute, seconds, running } = req.body;
    await db.query(`UPDATE matches SET minute = ?, seconds = ?, running = ? WHERE id = ?`, [minute, seconds, running ? 1 : 0, req.params.id]);
    res.json({ message: "Timer updated" });
  } catch (err) { res.status(500).json({ error: err.message }); }
});
app.delete("/api/matches/:id", async (req, res) => {
  try {
    await db.query("DELETE FROM matches WHERE id = ?", [req.params.id]);
    res.json({ message: "Match deleted" });
  } catch (err) { res.status(500).json({ error: err.message }); }
});
app.post("/api/matches/:id/reset", async (req, res) => {
  const c = await db.getConnection();
  try {
    await c.beginTransaction();
    const id = req.params.id;
    await c.query("DELETE FROM match_events WHERE match_id = ?", [id]);
    await c.query(`UPDATE matches SET home_score=0, away_score=0, minute=0, seconds=0, running=0, status='NS' WHERE id = ?`, [id]);
    await c.query(`
      UPDATE match_stats SET 
        home_shots=0, away_shots=0, home_shots_on=0, away_shots_on=0, home_shots_off=0, away_shots_off=0,
        home_corners=0, away_corners=0, home_fouls=0, away_fouls=0, home_offsides=0, away_offsides=0,
        home_yellow=0, away_yellow=0, home_red=0, away_red=0, home_big_chances=0, away_big_chances=0,
        home_xg=0.00, away_xg=0.00
      WHERE match_id = ?
    `, [id]);
    await c.commit();
    res.json({ message: "Match reset" });
  } catch (err) {
    await c.rollback();
    res.status(500).json({ error: err.message });
  } finally { c.release(); }
});

/* ---------- STATS ---------- */
app.get("/api/matches/:id/stats", async (req, res) => {
  try {
    const [rows] = await db.query("SELECT * FROM match_stats WHERE match_id = ?", [req.params.id]);
    res.json(rows[0] || {});
  } catch (err) { res.status(500).json({ error: err.message }); }
});

/* ---------- EVENTS ---------- */
app.get("/api/matches/:id/events", async (req, res) => {
  try {
    const [rows] = await db.query(`SELECT e.*, t.name AS team_name, t.logo FROM match_events e JOIN teams t ON t.id = e.team_id WHERE e.match_id = ? ORDER BY e.id ASC`, [req.params.id]);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post("/api/matches/:id/events", async (req, res) => {
  const c = await db.getConnection();
  try {
    await c.beginTransaction();
    const matchId = req.params.id;
    const { team_id, event_type, player_name, minute, seconds } = req.body;

    const [ms] = await c.query("SELECT * FROM matches WHERE id = ? FOR UPDATE", [matchId]);
    if (!ms.length) { await c.rollback(); return res.status(404).json({ error: "Match not found" }); }

    const m = ms[0];
    const isHome = Number(team_id) === Number(m.home_team_id);
    const isAway = Number(team_id) === Number(m.away_team_id);
    if (!isHome && !isAway) { await c.rollback(); return res.status(400).json({ error: "Invalid team" }); }

    await c.query(`INSERT INTO match_events (match_id, team_id, event_type, player_name, minute, seconds) VALUES (?, ?, ?, ?, ?, ?)`, 
      [matchId, team_id, event_type, player_name || "", Number(minute) || 0, Number(seconds) || 0]);

    if (event_type === "goal") {
      const f = isHome ? "home_score" : "away_score";
      await c.query(`UPDATE matches SET ${f} = ${f} + 1 WHERE id = ?`, [matchId]);
    } else if (event_type === "xg") {
      const xgVal = parseFloat(player_name) || 0;
      const f = isHome ? "home_xg" : "away_xg";
      await c.query(`UPDATE match_stats SET ${f} = ${f} + ? WHERE match_id = ?`, [xgVal, matchId]);
    } else {
      const map = {
        shot: isHome ? "home_shots" : "away_shots",
        shot_on: isHome ? "home_shots_on" : "away_shots_on",
        shot_off: isHome ? "home_shots_off" : "away_shots_off",
        corner: isHome ? "home_corners" : "away_corners",
        foul: isHome ? "home_fouls" : "away_fouls",
        offside: isHome ? "home_offsides" : "away_offsides",
        yellow: isHome ? "home_yellow" : "away_yellow",
        red: isHome ? "home_red" : "away_red",
        big_chance: isHome ? "home_big_chances" : "away_big_chances"
      };
      const f = map[event_type];
      if (f) await c.query(`UPDATE match_stats SET ${f} = ${f} + 1 WHERE match_id = ?`, [matchId]);
    }

    await c.commit();
    res.status(201).json({ message: "Event saved" });
  } catch (err) {
    await c.rollback();
    res.status(500).json({ error: err.message });
  } finally { c.release(); }
});

app.delete("/api/matches/:id/events/last", async (req, res) => {
  const c = await db.getConnection();
  try {
    await c.beginTransaction();
    const matchId = req.params.id;

    const [evs] = await c.query(`SELECT * FROM match_events WHERE match_id = ? ORDER BY id DESC LIMIT 1 FOR UPDATE`, [matchId]);
    if (!evs.length) { await c.rollback(); return res.status(404).json({ error: "No events" }); }

    const e = evs[0];
    const [ms] = await c.query("SELECT * FROM matches WHERE id = ? FOR UPDATE", [matchId]);
    const m = ms[0];
    const isHome = Number(e.team_id) === Number(m.home_team_id);

    if (e.event_type === "goal") {
      const f = isHome ? "home_score" : "away_score";
      await c.query(`UPDATE matches SET ${f} = GREATEST(${f}-1,0) WHERE id=?`, [matchId]);
    } else if (e.event_type === "xg") {
      const xgVal = parseFloat(e.player_name) || 0;
      const f = isHome ? "home_xg" : "away_xg";
      await c.query(`UPDATE match_stats SET ${f} = GREATEST(${f} - ?, 0) WHERE match_id=?`, [xgVal, matchId]);
    } else {
      const map = {
        shot: isHome ? "home_shots" : "away_shots",
        shot_on: isHome ? "home_shots_on" : "away_shots_on",
        shot_off: isHome ? "home_shots_off" : "away_shots_off",
        corner: isHome ? "home_corners" : "away_corners",
        foul: isHome ? "home_fouls" : "away_fouls",
        offside: isHome ? "home_offsides" : "away_offsides",
        yellow: isHome ? "home_yellow" : "away_yellow",
        red: isHome ? "home_red" : "away_red",
        big_chance: isHome ? "home_big_chances" : "away_big_chances"
      };
      const f = map[e.event_type];
      if (f) await c.query(`UPDATE match_stats SET ${f} = GREATEST(${f}-1,0) WHERE match_id=?`, [matchId]);
    }

    await c.query("DELETE FROM match_events WHERE id = ?", [e.id]);
    await c.commit();
    res.json({ message: "Last event undone" });
  } catch (err) {
    await c.rollback();
    res.status(500).json({ error: err.message });
  } finally { c.release(); }
});

/* ---------- LINEUPS ---------- */
app.get("/api/matches/:id/lineups", async (req, res) => {
  try {
    const [rows] = await db.query("SELECT * FROM match_lineups WHERE match_id = ? ORDER BY is_starter DESC, shirt_number ASC", [req.params.id]);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});
app.post("/api/matches/:id/lineups", async (req, res) => {
  try {
    const { team_id, player_name, shirt_number, is_starter } = req.body;
    const [r] = await db.query("INSERT INTO match_lineups (match_id, team_id, player_name, shirt_number, is_starter) VALUES (?, ?, ?, ?, ?)", [req.params.id, team_id, player_name, shirt_number || 0, is_starter ? 1 : 0]);
    res.status(201).json({ id: r.insertId });
  } catch (err) { res.status(500).json({ error: err.message }); }
});
app.delete("/api/lineups/:lineupId", async (req, res) => {
  try {
    await db.query("DELETE FROM match_lineups WHERE id = ?", [req.params.lineupId]);
    res.json({ message: "Player removed" });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

/* ---------- TIMER TICK ---------- */
setInterval(async () => {
  try {
    await db.query(`UPDATE matches SET minute = minute + FLOOR((seconds + 1) / 60), seconds = (seconds + 1) % 60 WHERE running = 1 AND status = 'LIVE'`);
  } catch (err) {}
}, 1000);

const PORT = process.env.PORT || 5000;
app.listen(PORT, "0.0.0.0", () => {
  console.log(`⚽ ScoreHub API: http://localhost:${PORT}`);
  console.log(`⏱ Timer tick: ON (1s)`);
});
