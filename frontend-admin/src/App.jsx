import { useEffect, useState } from "react";
import api from "./api";

export default function App() {
  const [adminTab, setAdminTab] = useState("matches");

  const [leagues, setLeagues] = useState([]);
  const [teams, setTeams] = useState([]);
  const [matches, setMatches] = useState([]);
  
  const [selected, setSelected] = useState(null);
  const [events, setEvents] = useState([]);
  const [stats, setStats] = useState({});
  const [team, setTeam] = useState("");
  const [eventType, setEventType] = useState("goal");
  const [player, setPlayer] = useState("");
  
  const [lineups, setLineups] = useState([]);
  const [lineupTeam, setLineupTeam] = useState("");
  const [lineupName, setLineupName] = useState("");
  const [lineupNumber, setLineupNumber] = useState("");
  const [lineupStarter, setLineupStarter] = useState("1");

  const [leagueName, setLeagueName] = useState("");
  const [country, setCountry] = useState("");
  const [teamName, setTeamName] = useState("");
  const [teamLogo, setTeamLogo] = useState("⚽");
  const [teamLeague, setTeamLeague] = useState("");

  async function load() {
    try {
      const [l, t, m] = await Promise.all([api.get("/leagues"), api.get("/teams"), api.get("/matches")]);
      setLeagues(l.data); setTeams(t.data); setMatches(m.data);
    } catch (e) { console.log(e); }
  }

  // Xogta si toos ah ayaa loo soo qaadayaa marka boggu furmo
  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (!selected) return;
    const t = setInterval(async () => {
      try {
        const [m, st, ev, lu] = await Promise.all([
          api.get(`/matches/${selected.id}`), api.get(`/matches/${selected.id}/stats`), api.get(`/matches/${selected.id}/events`), api.get(`/matches/${selected.id}/lineups`)
        ]);
        setSelected(m.data); setStats(st.data || {}); setEvents(ev.data); setLineups(lu.data);
      } catch {}
    }, 1000);
    return () => clearInterval(t);
  }, [selected?.id]);

  async function openMatch(m) {
    setSelected(m); setTeam(String(m.home_team_id ?? "")); setLineupTeam(String(m.home_team_id ?? ""));
    try {
      const [ev, st, lu] = await Promise.all([api.get(`/matches/${m.id}/events`), api.get(`/matches/${m.id}/stats`), api.get(`/matches/${m.id}/lineups`)]);
      setEvents(ev.data); setStats(st.data || {}); setLineups(lu.data);
    } catch (e) {}
  }

  async function refreshMatch() {
    if (!selected) return;
    const [m, ev, st, lu] = await Promise.all([
      api.get(`/matches/${selected.id}`), api.get(`/matches/${selected.id}/events`), api.get(`/matches/${selected.id}/stats`), api.get(`/matches/${selected.id}/lineups`)
    ]);
    setSelected(m.data); setEvents(ev.data); setStats(st.data || {}); setLineups(lu.data); load();
  }

  async function createLeague(e) { e.preventDefault(); await api.post("/leagues", { name: leagueName, country }); setLeagueName(""); setCountry(""); load(); alert("✅ League Created"); }
  async function createTeam(e) { e.preventDefault(); await api.post("/teams", { name: teamName, logo: teamLogo, league_id: Number(teamLeague) }); setTeamName(""); load(); alert("✅ Team Created"); }
  async function createMatch(e) { 
    e.preventDefault(); 
    const homeId = e.target.home.value; const awayId = e.target.away.value;
    if (homeId === awayId) return alert("Teams kala duwan!");
    await api.post("/matches", { league_id: Number(e.target.league.value), home_team_id: Number(homeId), away_team_id: Number(awayId), match_date: e.target.date.value.replace("T", " ") + ":00" }); 
    load(); alert("✅ Match Created");
  }

  async function startMatch() { 
    await api.put(`/matches/${selected.id}/status`, { status: "LIVE" }); 
    await api.put(`/matches/${selected.id}/timer`, { minute: selected.minute || 0, seconds: selected.seconds || 0, running: true }); 
    refreshMatch(); 
  }
  
  async function pauseMatch() { 
    await api.put(`/matches/${selected.id}/timer`, { minute: selected.minute || 0, seconds: selected.seconds || 0, running: false }); 
    refreshMatch(); 
  }

  async function halfTime() { 
    await api.put(`/matches/${selected.id}/status`, { status: "HT" }); 
    await api.put(`/matches/${selected.id}/timer`, { minute: selected.minute || 0, seconds: selected.seconds || 0, running: false }); 
    refreshMatch(); 
  }
  
  async function fullTime() { 
    await api.put(`/matches/${selected.id}/status`, { status: "FT" }); 
    await api.put(`/matches/${selected.id}/timer`, { minute: selected.minute || 0, seconds: selected.seconds || 0, running: false }); 
    refreshMatch(); 
  }

  async function adjustTime(mins) {
    let newMin = Math.max(0, (selected.minute || 0) + mins);
    await api.put(`/matches/${selected.id}/timer`, { minute: newMin, seconds: selected.seconds || 0, running: selected.running });
    refreshMatch();
  }
  
  async function addEvent() { 
    if (!team) return; 
    await api.post(`/matches/${selected.id}/events`, { team_id: Number(team), event_type: eventType, player_name: player, minute: selected.minute || 0, seconds: selected.seconds || 0 }); 
    setPlayer(""); refreshMatch(); 
  }
  
  async function undo() { await api.delete(`/matches/${selected.id}/events/last`); refreshMatch(); }
  
  async function resetMatch() {
    if (!window.confirm("Ma hubtaa inaad dib u bilaabayso ciyaartan?")) return;
    await api.post(`/matches/${selected.id}/reset`); refreshMatch(); alert("✅ Match waa la Reset gareeyay!");
  }

  async function addLineupPlayer(e) {
    e.preventDefault();
    if (!lineupName) return;
    await api.post(`/matches/${selected.id}/lineups`, { team_id: Number(lineupTeam), player_name: lineupName, shirt_number: Number(lineupNumber) || 0, is_starter: Number(lineupStarter) });
    setLineupName(""); setLineupNumber(""); refreshMatch();
  }
  async function deleteLineupPlayer(id) { if (!window.confirm("Tirtir ciyaartoygan?")) return; await api.delete(`/lineups/${id}`); refreshMatch(); }

  return (
    <div>
      <header>
        <h1>⚙️ ADMIN DASHBOARD</h1>
      </header>

      <main>
        <div className="match-tabs" style={{ marginBottom: "30px" }}>
          <button className={`tab-btn ${adminTab === "matches" ? "active" : ""}`} onClick={() => setAdminTab("matches")}>⚽ Matches</button>
          <button className={`tab-btn ${adminTab === "leagues" ? "active" : ""}`} onClick={() => setAdminTab("leagues")}>🏆 Leagues</button>
          <button className={`tab-btn ${adminTab === "teams" ? "active" : ""}`} onClick={() => setAdminTab("teams")}>👥 Teams</button>
        </div>

        {adminTab === "leagues" && (
          <section className="panel">
            <h3>Create League</h3>
            <form onSubmit={createLeague} style={{ marginBottom: "20px" }}>
              <input placeholder="League name" value={leagueName} onChange={e => setLeagueName(e.target.value)} required />
              <input placeholder="Country" value={country} onChange={e => setCountry(e.target.value)} required />
              <button className="green">Create League</button>
            </form>
            <h3>All Leagues</h3>
            {leagues.map(l => <div key={l.id} style={{ padding: "10px", background: "#0b1120", marginBottom: "8px", borderRadius: "8px" }}><span>{l.name} ({l.country})</span></div>)}
          </section>
        )}

        {adminTab === "teams" && (
          <section className="panel">
            <h3>Create Team</h3>
            <form onSubmit={createTeam} style={{ marginBottom: "20px" }}>
              <input placeholder="Team Name" value={teamName} onChange={e => setTeamName(e.target.value)} required />
              <input placeholder="Logo Emoji" value={teamLogo} onChange={e => setTeamLogo(e.target.value)} />
              <select value={teamLeague} onChange={e => setTeamLeague(e.target.value)} required>
                <option value="">Select League</option>
                {leagues.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
              <button className="green">Create Team</button>
            </form>
            <h3>All Teams</h3>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              {teams.map(t => <div key={t.id} style={{ padding: "10px", background: "#0b1120", borderRadius: "8px" }}><b>{t.logo} {t.name}</b><br/><small style={{ color: "#8e9cb1" }}>{t.league_name}</small></div>)}
            </div>
          </section>
        )}

        {adminTab === "matches" && (
          <>
            <section className="panel">
              <h3>Create Match</h3>
              <form onSubmit={createMatch}>
                <select name="league" required><option value="">Select League</option>{leagues.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
                <select name="home" required><option value="">Home Team</option>{teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
                <select name="away" required><option value="">Away Team</option>{teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
                <input type="datetime-local" name="date" required />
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
                  
                  <div style={{ textAlign: "center", marginBottom: "10px" }}>
                    <small style={{ color: "#8e9cb1" }}>Status: <b style={{ color: "#20e58b" }}>{selected.status}</b></small>
                  </div>

                  <div className="score-big">{selected.home_score} - {selected.away_score}</div>
                  <div className="timer">
                    {selected.minute || 0}:{String(selected.seconds || 0).padStart(2, "0")} {selected.running ? " ▶" : " ⏸"}
                  </div>

                  <div className="buttons" style={{ marginBottom: "10px" }}>
                    <button className="green" onClick={startMatch}>▶ Start</button>
                    <button onClick={pauseMatch}>⏸ Pause</button>
                    <button onClick={halfTime} style={{ background: "#ffbb42", color: "#000" }}>⏸ HT</button>
                    <button onClick={fullTime} style={{ background: "#e74c5e", color: "#fff" }}>⏹ FT</button>
                  </div>

                  <div className="buttons" style={{ marginBottom: "20px" }}>
                    <button onClick={() => adjustTime(1)}>+1 Min</button>
                    <button onClick={() => adjustTime(5)}>+5 Min</button>
                    <button onClick={() => adjustTime(15)}>+15 Min</button>
                    <button onClick={() => adjustTime(-1)} style={{ background: "#34435d" }}>-1 Min</button>
                  </div>

                  <h4>Add Event</h4>
                  <select value={team} onChange={e => setTeam(e.target.value)}>
                    <option value={selected.home_team_id}>{selected.home_name}</option>
                    <option value={selected.away_team_id}>{selected.away_name}</option>
                  </select>
                  <select value={eventType} onChange={e => setEventType(e.target.value)}>
                    <option value="goal">⚽ Goal</option>
                    <option value="shot">🎯 Total Shot</option>
                    <option value="shot_on">🎯 Shot on Target</option>
                    <option value="shot_off">🎯 Shot off Target</option>
                    <option value="big_chance">🔥 Big Chance</option>
                    <option value="xg">📊 Expected Goals (xG)</option>
                    <option value="corner">🚩 Corner</option>
                    <option value="foul">🦵 Foul</option>
                    <option value="offside">🚫 Offside</option>
                    <option value="yellow">🟨 Yellow Card</option>
                    <option value="red">🟥 Red Card</option>
                  </select>
                  <input 
                    placeholder={eventType === "xg" ? "Enter xG Value (e.g. 0.45)" : "Player Name"} 
                    value={player} 
                    onChange={e => setPlayer(e.target.value)} 
                  />
                  
                  <div className="buttons" style={{ marginTop: "15px" }}>
                    <button className="green" onClick={addEvent}>ADD EVENT</button>
                    <button onClick={undo}>UNDO LAST EVENT</button>
                  </div>

                  <h4 style={{ marginTop: "30px", borderTop: "1px solid #26334b", paddingTop: "20px" }}>Manage Lineups</h4>
                  <form onSubmit={addLineupPlayer} style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "20px" }}>
                    <select value={lineupTeam} onChange={e => setLineupTeam(e.target.value)} required>
                      <option value={selected.home_team_id}>{selected.home_name}</option>
                      <option value={selected.away_team_id}>{selected.away_name}</option>
                    </select>
                    <input placeholder="Player Name" value={lineupName} onChange={e => setLineupName(e.target.value)} required />
                    <input placeholder="Shirt No." type="number" value={lineupNumber} onChange={e => setLineupNumber(e.target.value)} />
                    <select value={lineupStarter} onChange={e => setLineupStarter(e.target.value)}>
                      <option value="1">Starter (Kooxda Hore)</option>
                      <option value="0">Substitute (Beddel)</option>
                    </select>
                    <button className="green" style={{ gridColumn: "span 2" }}>ADD PLAYER</button>
                  </form>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "15px", marginBottom: "20px" }}>
                    <div>
                      <h5 style={{ color: "#20e58b", marginBottom: "5px" }}>{selected.home_name}</h5>
                      {lineups.filter(l => Number(l.team_id) === Number(selected.home_team_id)).map(p => (
                        <div key={p.id} style={{ display: "flex", justifyContent: "space-between", background: "#0b1120", padding: "5px", marginBottom: "5px", borderRadius: "5px", fontSize: "12px" }}>
                          <span>{p.shirt_number} - {p.player_name} {p.is_starter ? "(Start)" : "(Sub)"}</span>
                          <button onClick={() => deleteLineupPlayer(p.id)} style={{ background: "none", color: "#e74c5e", padding: "0 5px" }}>X</button>
                        </div>
                      ))}
                    </div>
                    <div>
                      <h5 style={{ color: "#4a85f6", marginBottom: "5px" }}>{selected.away_name}</h5>
                      {lineups.filter(l => Number(l.team_id) === Number(selected.away_team_id)).map(p => (
                        <div key={p.id} style={{ display: "flex", justifyContent: "space-between", background: "#0b1120", padding: "5px", marginBottom: "5px", borderRadius: "5px", fontSize: "12px" }}>
                          <span>{p.shirt_number} - {p.player_name} {p.is_starter ? "(Start)" : "(Sub)"}</span>
                          <button onClick={() => deleteLineupPlayer(p.id)} style={{ background: "none", color: "#e74c5e", padding: "0 5px" }}>X</button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div style={{ marginTop: "20px", borderTop: "1px solid #26334b", paddingTop: "15px" }}>
                    <button onClick={resetMatch} style={{ width: "100%", background: "#e74c5e", color: "#fff", padding: "12px", fontWeight: "bold" }}>🔄 RESET MATCH (Dib u Bilaab)</button>
                  </div>
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
