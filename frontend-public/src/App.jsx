import { useEffect, useState, useRef } from "react";
import api from "./api";

export default function App() {
  const [leagues, setLeagues] = useState([]);
  const [teams, setTeams] = useState([]);
  const [matches, setMatches] = useState([]);
  const [selected, setSelected] = useState(null);
  const [events, setEvents] = useState([]);
  const [stats, setStats] = useState({});
  const [lineups, setLineups] = useState([]);
  const [filter, setFilter] = useState("all");
  const [matchTab, setMatchTab] = useState("preview");
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split("T")[0]);
  const scrollRef = useRef(null);

  const getDates = () => {
    const dates = [];
    const today = new Date();
    for (let i = -7; i <= 14; i++) { const d = new Date(today); d.setDate(today.getDate() + i); dates.push(d); }
    return dates;
  };

  const getDateLabel = (dateObj) => {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const d = new Date(dateObj); d.setHours(0, 0, 0, 0);
    const diffDays = Math.round((d - today) / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return "Today";
    if (diffDays === 1) return "Tomorrow";
    if (diffDays === -1) return "Yesterday";
    return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  };

  const formatDateStr = (dateObj) => {
    const year = dateObj.getFullYear(); const month = String(dateObj.getMonth() + 1).padStart(2, "0"); const day = String(dateObj.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  async function load() {
    try {
      const [l, t, m] = await Promise.all([api.get("/leagues"), api.get("/teams"), api.get("/matches")]);
      setLeagues(l.data); setTeams(t.data); setMatches(m.data);
    } catch (e) { console.log("API error:", e.message); }
  }

  useEffect(() => {
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      const activeBtn = scrollRef.current.querySelector('.date-btn.active');
      if (activeBtn) activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, []);

  useEffect(() => {
    if (!selected) return;
    const t = setInterval(async () => {
      try {
        const [m, st, ev, lu] = await Promise.all([
          api.get(`/matches/${selected.id}`), api.get(`/matches/${selected.id}/stats`), api.get(`/matches/${selected.id}/events`), api.get(`/matches/${selected.id}/lineups`)
        ]);
        setSelected(m.data); setStats(st.data || {}); setEvents(ev.data); setLineups(lu.data);
      } catch {}
    }, 2000);
    return () => clearInterval(t);
  }, [selected?.id]);

  async function openMatch(m) {
    setSelected(m); setMatchTab("preview");
    try {
      const [ev, st, lu] = await Promise.all([api.get(`/matches/${m.id}/events`), api.get(`/matches/${m.id}/stats`), api.get(`/matches/${m.id}/lineups`)]);
      setEvents(ev.data); setStats(st.data || {}); setLineups(lu.data);
    } catch (e) {}
  }

  // XOGTA CUSUB EE STATS-KA
  const homeStats = { 
    shots: stats.home_shots || 0, shots_on: stats.home_shots_on || 0, shots_off: stats.home_shots_off || 0,
    corners: stats.home_corners || 0, fouls: stats.home_fouls || 0, offsides: stats.home_offsides || 0,
    yellow: stats.home_yellow || 0, red: stats.home_red || 0, big_chances: stats.home_big_chances || 0,
    xg: Number(stats.home_xg) || 0
  };
  const awayStats = { 
    shots: stats.away_shots || 0, shots_on: stats.away_shots_on || 0, shots_off: stats.away_shots_off || 0,
    corners: stats.away_corners || 0, fouls: stats.away_fouls || 0, offsides: stats.away_offsides || 0,
    yellow: stats.away_yellow || 0, red: stats.away_red || 0, big_chances: stats.away_big_chances || 0,
    xg: Number(stats.away_xg) || 0
  };

  const statNames = [
    ["Total Shots", "shots"], ["Shots on Target", "shots_on"], ["Shots off Target", "shots_off"],
    ["Big Chances", "big_chances"], ["Corners", "corners"], ["Fouls", "fouls"],
    ["Offsides", "offsides"], ["Yellow Cards", "yellow"], ["Red Cards", "red"], ["Expected Goals (xG)", "xg"]
  ];

  const filtered = matches.filter(m => {
    const isStatusMatch = filter === "all" || m.status === filter;
    if (!isStatusMatch || !m.match_date) return false;
    return m.match_date.split(" ")[0].split("T")[0] === selectedDate;
  });

  const StatsBars = () => (
    <div className="stats-container" style={{ marginTop: "15px", marginBottom: "20px" }}>
      {statNames.map(([label, key]) => {
        const hVal = Number(homeStats[key]) || 0; 
        const aVal = Number(awayStats[key]) || 0; 
        const total = hVal + aVal;
        
        const displayH = key === "xg" ? hVal.toFixed(2) : hVal;
        const displayA = key === "xg" ? aVal.toFixed(2) : aVal;

        return (
          <div className="stat-row" key={key}>
            <div className="stat-numbers">
              <span>{displayH}</span>
              <span className="stat-label">{label}</span>
              <span>{displayA}</span>
            </div>
            <div className="stat-bar">
              <div className="stat-bar-home" style={{ width: `${total === 0 ? 50 : (hVal / total) * 100}%` }}></div>
              <div className="stat-bar-away" style={{ width: `${total === 0 ? 50 : (aVal / total) * 100}%` }}></div>
            </div>
          </div>
        );
      })}
    </div>
  );

  const GroupTable = ({ groupName, leagueId }) => {
    const groupTeams = teams.filter(t => t.group_name === groupName && Number(t.league_id) === Number(leagueId));
    const rows = groupTeams.map(t => {
      let p = 0, w = 0, d = 0, l = 0, gf = 0, ga = 0, pts = 0;
      matches.filter(m => m.status === "FT" && (Number(m.home_team_id) === Number(t.id) || Number(m.away_team_id) === Number(t.id))).forEach(m => {
        const home = Number(m.home_team_id) === Number(t.id);
        const my = home ? Number(m.home_score) : Number(m.away_score); const opp = home ? Number(m.away_score) : Number(m.home_score);
        p++; gf += my; ga += opp; if (my > opp) { w++; pts += 3; } else if (my === opp) { d++; pts++; } else l++;
      });
      return { t, p, w, d, l, gf, ga, pts };
    }).sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga));
    if (rows.length === 0) return null;
    return (
      <div className="table-wrap"><table><thead><tr><th>#</th><th>Team</th><th>P</th><th>GD</th><th>Pts</th></tr></thead>
        <tbody>{rows.map((r, i) => (<tr key={r.t.id}><td>{i + 1}</td><td>{r.t.logo} {r.t.name}</td><td>{r.p}</td><td>{r.gf - r.ga}</td><td style={{ color: "#20e58b", fontWeight: "bold" }}>{r.pts}</td></tr>))}</tbody>
      </table></div>
    );
  };

  function matchCard(m) {
    return (
      <div className="match" key={m.id} onClick={() => openMatch(m)}>
        <div className="match-league">{m.league_name}</div>
        <div className="match-row">
          <div className="club"><span>{m.home_logo || "⚽"}</span>{m.home_name}</div>
          <div className="score">
            {m.status === "NS" ? "VS" : `${m.home_score} - ${m.away_score}`}
            <small>{m.status === "LIVE" ? `${m.minute}′ LIVE` : m.status === "HT" ? `${m.minute}′ HT` : m.status === "FT" ? "FT" : new Date(m.match_date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</small>
          </div>
          <div className="club right">{m.away_name}<span>{m.away_logo || "⚽"}</span></div>
        </div>
      </div>
    );
  }

  const LineupTab = () => {
    const homeStarters = lineups.filter(l => Number(l.team_id) === Number(selected.home_team_id) && l.is_starter === 1);
    const homeSubs = lineups.filter(l => Number(l.team_id) === Number(selected.home_team_id) && l.is_starter === 0);
    const awayStarters = lineups.filter(l => Number(l.team_id) === Number(selected.away_team_id) && l.is_starter === 1);
    const awaySubs = lineups.filter(l => Number(l.team_id) === Number(selected.away_team_id) && l.is_starter === 0);

    if (lineups.length === 0) return <p style={{ color: "#8e9cb1", textAlign: "center" }}>Lineups-ka wali lama soo gelin.</p>;

    return (
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px", marginTop: "20px" }}>
        <div>
          <h3 style={{ textAlign: "center", color: "#20e58b", marginBottom: "15px" }}>{selected.home_name}</h3>
          <h4 style={{ color: "#8e9cb1", borderBottom: "1px solid #26334b", paddingBottom: "5px", marginBottom: "10px" }}>Starting XI</h4>
          {homeStarters.map(p => <div key={p.id} style={{ display: "flex", gap: "10px", marginBottom: "8px", background: "#0b1120", padding: "8px", borderRadius: "8px" }}><span style={{ color: "#20e58b", fontWeight: "bold", width: "25px" }}>{p.shirt_number}</span><span>{p.player_name}</span></div>)}
          <h4 style={{ color: "#8e9cb1", borderBottom: "1px solid #26334b", paddingBottom: "5px", marginTop: "15px", marginBottom: "10px" }}>Substitutes</h4>
          {homeSubs.map(p => <div key={p.id} style={{ display: "flex", gap: "10px", marginBottom: "8px", background: "#0b1120", padding: "8px", borderRadius: "8px" }}><span style={{ color: "#8e9cb1", fontWeight: "bold", width: "25px" }}>{p.shirt_number}</span><span>{p.player_name}</span></div>)}
        </div>
        <div>
          <h3 style={{ textAlign: "center", color: "#4a85f6", marginBottom: "15px" }}>{selected.away_name}</h3>
          <h4 style={{ color: "#8e9cb1", borderBottom: "1px solid #26334b", paddingBottom: "5px", marginBottom: "10px" }}>Starting XI</h4>
          {awayStarters.map(p => <div key={p.id} style={{ display: "flex", gap: "10px", marginBottom: "8px", background: "#0b1120", padding: "8px", borderRadius: "8px" }}><span style={{ color: "#4a85f6", fontWeight: "bold", width: "25px" }}>{p.shirt_number}</span><span>{p.player_name}</span></div>)}
          <h4 style={{ color: "#8e9cb1", borderBottom: "1px solid #26334b", paddingBottom: "5px", marginTop: "15px", marginBottom: "10px" }}>Substitutes</h4>
          {awaySubs.map(p => <div key={p.id} style={{ display: "flex", gap: "10px", marginBottom: "8px", background: "#0b1120", padding: "8px", borderRadius: "8px" }}><span style={{ color: "#8e9cb1", fontWeight: "bold", width: "25px" }}>{p.shirt_number}</span><span>{p.player_name}</span></div>)}
        </div>
      </div>
    );
  };

  return (
    <div>
      <header><h1>⚽ SCOREHUB</h1></header>
      <main>
        {!selected && (
          <>
            <div className="hero"><h2>Live Football Scores</h2><p>Fixtures · Results · Standings</p></div>
            <div className="date-slider" ref={scrollRef}>
              {getDates().map((dateObj) => { const dateStr = formatDateStr(dateObj); return <button key={dateStr} className={`date-btn ${selectedDate === dateStr ? "active" : ""}`} onClick={() => setSelectedDate(dateStr)}>{getDateLabel(dateObj)}</button>; })}
            </div>
            <div className="filters">{["all", "LIVE", "FT", "NS"].map(f => <button key={f} className={filter === f ? "active" : ""} onClick={() => setFilter(f)}>{f === "all" ? "All Matches" : f === "LIVE" ? "Live" : f === "FT" ? "Finished" : "Upcoming"}</button>)}</div>
            {filtered.length > 0 ? filtered.map(matchCard) : <div className="empty">No matches found for this date.</div>}
            <h2 style={{ marginTop: "40px", marginBottom: "15px" }}>League Standings</h2>
            {leagues.filter(l => teams.some(t => Number(t.league_id) === Number(l.id) && t.group_name)).map(l => (
              <section className="panel" key={l.id}>
                <h3 style={{ marginBottom: "15px" }}>{l.name} · {l.country}</h3>
                <div className="groups-grid">
                  {["A", "B", "C", "D", "E", "F", "G", "H"].map(group => {
                    const hasGroupTeams = teams.some(t => t.group_name === group && Number(t.league_id) === Number(l.id));
                    if (hasGroupTeams) return <div className="group-box" key={group}><h4>GROUP {group}</h4><GroupTable groupName={group} leagueId={l.id} /></div>;
                    return null;
                  })}
                </div>
              </section>
            ))}
          </>
        )}

        {selected && (
          <section className="panel">
            <button onClick={() => setSelected(null)} style={{ marginBottom: "20px" }}>← Back to Matches</button>
            <div style={{ textAlign: "center", marginBottom: "20px" }}>
              <h2>{selected.home_name} {selected.home_score} - {selected.away_score} {selected.away_name}</h2>
              <small style={{ color: "#8e9cb1" }}>{selected.league_name}</small>
            </div>
            <div className="match-tabs">
              <button className={`tab-btn ${matchTab === "preview" ? "active" : ""}`} onClick={() => setMatchTab("preview")}>Match Stats</button>
              <button className={`tab-btn ${matchTab === "lineup" ? "active" : ""}`} onClick={() => setMatchTab("lineup")}>Lineup</button>
              <button className={`tab-btn ${matchTab === "table" ? "active" : ""}`} onClick={() => setMatchTab("table")}>Table</button>
            </div>
            {matchTab === "preview" && (
              <>
                <h3 style={{ marginTop: 20 }}>Match Statistics</h3>
                <StatsBars />
                <h3 style={{ marginTop: 16 }}>Events</h3>
                {events.length === 0 && <p style={{ color: "#8e9cb1" }}>No events.</p>}
                {[...events].reverse().map(e => <div className="event" key={e.id}><span>{e.minute}′{String(e.seconds || 0).padStart(2, "0")}″</span><b>{e.event_type}</b><span>{e.player_name || "—"}</span><small>{e.team_name}</small></div>)}
              </>
            )}
            {matchTab === "lineup" && <LineupTab />}
            {matchTab === "table" && (
              <><h3 style={{ marginTop: 20, textAlign: "center" }}>{teams.find(t => t.id === selected.home_team_id)?.group_name ? `Group ${teams.find(t => t.id === selected.home_team_id).group_name} Table` : "League Table"}</h3><GroupTable groupName={teams.find(t => t.id === selected.home_team_id)?.group_name} leagueId={selected.league_id} /></>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
