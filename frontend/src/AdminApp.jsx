import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "./api";

export default function AdminApp({ setAuth }) {
  const [leagues, setLeagues] = useState([]);
  const [teams, setTeams] = useState([]);
  const [matches, setMatches] = useState([]);
  const [selected, setSelected] = useState(null);
  const [events, setEvents] = useState([]);
  const [stats, setStats] = useState({});
  const [team, setTeam] = useState("");
  const [eventType, setEventType] = useState("goal");
  const [player, setPlayer] = useState("");
  const [leagueId, setLeagueId] = useState("");
  const [homeId, setHomeId] = useState("");
  const [awayId, setAwayId] = useState("");
  const [matchDate, setMatchDate] = useState("");
  const [leagueName, setLeagueName] = useState("");
  const [country, setCountry] = useState("");
  const [teamName, setTeamName] = useState("");
  const [teamLogo, setTeamLogo] = useState("⚽");
  const [teamLeague, setTeamLeague] = useState("");
  const [page, setPage] = useState("dashboard");
  const navigate = useNavigate();

  async function load() {
    try {
      const [l, t, m] = await Promise.all([api.get("/leagues"), api.get("/teams"), api.get("/matches")]);
      setLeagues(l.data); setTeams(t.data); setMatches(m.data);
    } catch (e) { console.log(e); }
  }

  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (!selected) return;
    const t = setInterval(async () => {
      try {
        const [m, st, ev] = await Promise.all([api.get(`/matches/${selected.id}`), api.get(`/matches/${selected.id}/stats`), api.get(`/matches/${selected.id}/events`)]);
        setSelected(m.data); setStats(st.data || {}); setEvents(ev.data);
      } catch {}
    }, 1000);
    return () => clearInterval(t);
  }, [selected?.id]);

  const handleLogout = () => {
    localStorage.removeItem("isAdmin");
    setAuth(false);
    navigate("/");
  };

  async function openMatch(m) {
    setSelected(m); setTeam(String(m.home_team_id ?? ""));
    try {
      const [ev, st] = await Promise.all([api.get(`/matches/${m.id}/events`), api.get(`/matches/${m.id}/stats`)]);
      setEvents(ev.data); setStats(st.data || {});
    } catch (e) {}
  }

  async function refreshMatch() {
    if (!selected) return;
    const [m, ev, st] = await Promise.all([api.get(`/matches/${selected.id}`), api.get(`/matches/${selected.id}/events`), api.get(`/matches/${selected.id}/stats`)]);
    setSelected(m.data); setEvents(ev.data); setStats(st.data || {}); load();
  }

  async function createLeague(e) { e.preventDefault(); if (!leagueName) return; await api.post("/leagues", { name: leagueName, country }); setLeagueName(""); setCountry(""); load(); }
  async function createTeam(e) { e.preventDefault(); if (!teamName || !teamLeague) return; await api.post("/teams", { name: teamName, logo: teamLogo, league_id: Number(teamLeague) }); setTeamName(""); load(); }
  async function createMatch(e) { e.preventDefault(); if (homeId === awayId) return alert("Teams kala duwan!"); await api.post("/matches", { league_id: Number(leagueId), home_team_id: Number(homeId), away_team_id: Number(awayId), match_date: matchDate.replace("T", " ") + ":00" }); load(); }
  
  async function startMatch() { await api.put(`/matches/${selected.id}/status`, { status: "LIVE" }); await api.put(`/matches/${selected.id}/timer`, { minute: selected.minute, seconds: selected.seconds, running: true }); refreshMatch(); }
  async function pauseMatch() { await api.put(`/matches/${selected.id}/timer`, { minute: selected.minute, seconds: selected.seconds, running: false }); refreshMatch(); }
  async function fullTime() { await api.put(`/matches/${selected.id}/status`, { status: "FT" }); await api.put(`/matches/${selected.id}/timer`, { minute: selected.minute, seconds: selected.seconds, running: false }); refreshMatch(); }
  
  async function addEvent() { if (!team) return; await api.post(`/matches/${selected.id}/events`, { team_id: Number(team), event_type: eventType, player_name: player, minute: selected.minute || 0, seconds: selected.seconds || 0 }); setPlayer(""); refreshMatch(); }
  async function undo() { await api.delete(`/matches/${selected.id}/events/last`); refreshMatch(); }
  async function deleteMatch() { if (!confirm("Tirtir ciyaartan?")) return; await api.delete(`/matches/${selected.id}`); setSelected(null); load(); }

  return (
    <div>
      <header>
        <h1 style={{ color: "#ffbb42" }}>⚙️ ADMIN DASHBOARD</h1>
        <nav>
          <button onClick={() => { setPage("dashboard"); setSelected(null); }}>Dashboard</button>
          <button onClick={handleLogout} style={{ background: "#e74c5e", color: "#fff" }}>Logout</button>
        </nav>
      </header>

      <main>
        {page === "dashboard" && (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px", marginBottom: "20px" }}>
              <section className="panel">
                <h3>Create League</h3>
                <form onSubmit={createLeague}>
                  <input placeholder="League name" value={leagueName} onChange={e => setLeagueName(e.target.value)} />
                  <input placeholder="Country" value={country} onChange={e => setCountry(e.target.value)} />
                  <button className="green">Create</button>
                </form>
              </section>

              <section className="panel">
                <h3>Create Team</h3>
                <form onSubmit={createTeam}>
                  <input placeholder="Team Name" value={teamName} onChange={e => setTeamName(e.target.value)} />
                  <select value={teamLeague} onChange={e => setTeamLeague(e.target.value)}>
                    <option value="">Select League</option>
                    {leagues.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                  </select>
                  <button className="green">Create</button>
                </form>
              </section>
            </div>

            <section className="panel">
              <h3>Create Match</h3>
              <form onSubmit={createMatch}>
                <select value={leagueId} onChange={e => setLeagueId(e.target.value)}>
                  <option value="">Select League</option>
                  {leagues.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
                <select value={homeId} onChange={e => setHomeId(e.target.value)}>
                  <option value="">Home Team</option>
                  {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
                <select value={awayId} onChange={e => setAwayId(e.target.value)}>
                  <option value="">Away Team</option>
                  {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
                <input type="datetime-local" value={matchDate} onChange={e => setMatchDate(e.target.value)} />
                <button className="green">Create Match</button>
              </form>
            </section>

            <section className="panel">
              <h3>Manage Matches</h3>
              <select onChange={e => { const m = matches.find(x => String(x.id) === e.target.value); if (m) openMatch(m); }}>
                <option value="">Select Match...</option>
                {matches.map(m => <option key={m.id} value={m.id}>{m.home_name} vs {m.away_name} ({m.status})</option>)}
              </select>

              {selected && (
                <div className="admin-match">
                  <h3>{selected.home_name} vs {selected.away_name}</h3>
                  <div className="score-big">{selected.home_score} - {selected.away_score}</div>
                  <div className="timer">{selected.minute}:{String(selected.seconds).padStart(2, "0")}</div>
                  
                  <div className="buttons">
                    <button className="green" onClick={startMatch}>Start</button>
                    <button onClick={pauseMatch}>Pause</button>
                    <button onClick={fullTime}>Full Time</button>
                  </div>

                  <h4>Add Event</h4>
                  <select value={team} onChange={e => setTeam(e.target.value)}>
                    <option value={selected.home_team_id}>{selected.home_name}</option>
                    <option value={selected.away_team_id}>{selected.away_name}</option>
                  </select>
                  <select value={eventType} onChange={e => setEventType(e.target.value)}>
                    <option value="goal">⚽ Goal</option>
                    <option value="shot">🎯 Shot</option>
                    <option value="corner">🚩 Corner</option>
                    <option value="yellow">🟨 Yellow Card</option>
                    <option value="red">🟥 Red Card</option>
                  </select>
                  <input placeholder="Player Name" value={player} onChange={e => setPlayer(e.target.value)} />
                  <button className="green" onClick={addEvent}>ADD EVENT</button>
                  <button onClick={undo} style={{ marginTop: 8 }}>UNDO</button>
                  <button className="danger" onClick={deleteMatch} style={{ marginTop: 8, background: "#ff4d4f" }}>DELETE MATCH</button>
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
