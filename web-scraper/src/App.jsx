import { useState, useEffect, useCallback } from "react";
import ScraperView from "./ScraperView.jsx";
import ScrapedDataView from "./ScrapedDataView.jsx";

const API = "/api/scraper";

const NAV = [
  { id: "scraper", label: "Źródła", icon: "🌐" },
  { id: "data", label: "Zebrane dane", icon: "📰" },
];

const VIEW_TITLES = {
  scraper: "Web Scraper — Źródła",
  data: "Zebrane dane i streszczenia",
};

export default function App() {
  const [view, setView] = useState("scraper");
  const [stats, setStats] = useState(null);
  const [serverOk, setServerOk] = useState(null);

  const checkServer = useCallback(async () => {
    try {
      const res = await fetch(`${API}/stats`);
      if (!res.ok) throw new Error();
      setStats(await res.json());
      setServerOk(true);
    } catch {
      setServerOk(false);
    }
  }, []);

  useEffect(() => { checkServer(); }, [checkServer]);

  return (
    <div className="app">
      {/* SIDEBAR */}
      <aside className="sidebar">
        <div className="sidebar-logo">
          <span style={{ fontSize: 18 }}>🌐</span> Web Scraper
        </div>
        <nav className="sidebar-nav">
          <div className="nav-section">Widoki</div>
          {NAV.map(n => (
            <div key={n.id} className={`nav-item ${view === n.id ? "active" : ""}`} onClick={() => setView(n.id)}>
              <span>{n.icon}</span>
              <span style={{ flex: 1 }}>{n.label}</span>
            </div>
          ))}

          {/* Stats summary */}
          <div className="nav-section" style={{ marginTop: 12 }}>Podsumowanie</div>
          <div style={{ padding: "4px 12px", fontSize: 11, color: "var(--text3)" }}>
            {serverOk === false ? (
              <div style={{ color: "var(--red)" }}>Serwer niedostepny</div>
            ) : stats ? (
              <>
                <div>Źródeł: <strong style={{ color: "var(--text)" }}>{stats.totalSources}</strong></div>
                <div>Aktywnych: <strong style={{ color: "var(--green)" }}>{stats.activeSources}</strong></div>
                <div>Zamrożonych: <strong style={{ color: "var(--cyan)" }}>{stats.frozenSources}</strong></div>
                <div>Elementów: <strong style={{ color: "var(--text)" }}>{stats.totalItems}</strong></div>
                <div>Streszczeń: <strong style={{ color: "var(--purple)" }}>{stats.totalSummaries}</strong></div>
              </>
            ) : (
              <div>Ładowanie...</div>
            )}
          </div>

          <div className="nav-section" style={{ marginTop: 12 }}>Info</div>
          <div style={{ padding: "4px 12px", fontSize: 10, color: "var(--text3)", lineHeight: 1.5 }}>
            Backend: localhost:3001<br />
            Baza: SQLite (scraper.db)
          </div>
        </nav>
      </aside>

      {/* MAIN */}
      <main className="main">
        <div className="topbar">
          <div className="topbar-title">{VIEW_TITLES[view]}</div>
        </div>
        <div className="content">
          {view === "scraper" && <ScraperView />}
          {view === "data" && <ScrapedDataView />}
        </div>
      </main>
    </div>
  );
}
