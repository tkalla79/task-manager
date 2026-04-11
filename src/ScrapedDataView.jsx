import { useState, useEffect, useCallback } from "react";

const API = "/api/scraper";

export default function ScrapedDataView() {
  const [items, setItems] = useState([]);
  const [sources, setSources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterSource, setFilterSource] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [expandedItem, setExpandedItem] = useState(null);
  const [summarizing, setSummarizing] = useState({});
  const [toast, setToast] = useState(null);
  const [openaiConfigured, setOpenaiConfigured] = useState(false);

  const showToast = (msg, type = "info") => {
    setToast({ msg, type, id: Date.now() });
    setTimeout(() => setToast(null), 4000);
  };

  const [connectionError, setConnectionError] = useState(null);

  const fetchData = useCallback(async () => {
    try {
      const [itemsRes, sourcesRes, aiRes] = await Promise.all([
        fetch(`${API}/items?limit=500`),
        fetch(`${API}/sources`),
        fetch(`${API}/openai-status`),
      ]);
      if (!itemsRes.ok) throw new Error(`Serwer zwrócił błąd ${itemsRes.status}`);
      setItems(await itemsRes.json());
      setSources(await sourcesRes.json());
      setOpenaiConfigured((await aiRes.json()).configured);
      setConnectionError(null);
    } catch (err) {
      setConnectionError(
        `Nie można połączyć z serwerem scraper (port 3001). ` +
        `Upewnij się, że backend działa: npm run dev:server\n\nSzczegóły: ${err.message}`
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleSummarize = async (itemId) => {
    setSummarizing(p => ({ ...p, [itemId]: true }));
    try {
      const res = await fetch(`${API}/items/${itemId}/summarize`, { method: "POST" });
      const data = await res.json();
      if (!res.ok || data.error) {
        showToast("Błąd streszczenia: " + (data.error || `HTTP ${res.status}`), "error");
      } else {
        showToast("Streszczenie wygenerowane");
        // Update item locally
        setItems(prev => prev.map(it => it.id === itemId ? { ...it, summary: data.summary, summary_model: data.model } : it));
      }
    } catch (err) {
      showToast("Błąd: " + err.message, "error");
    } finally {
      setSummarizing(p => ({ ...p, [itemId]: false }));
    }
  };

  const handleSummarizeAll = async () => {
    try {
      const res = await fetch(`${API}/summarize-pending`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ limit: 50 }),
      });
      const data = await res.json();
      if (data.error) {
        showToast("Błąd: " + data.error, "error");
      } else {
        const ok = data.filter(d => !d.error).length;
        showToast(`Wygenerowano ${ok} streszczeń`);
        fetchData();
      }
    } catch (err) {
      showToast("Błąd: " + err.message, "error");
    }
  };

  const filteredItems = items.filter(item => {
    if (filterSource !== "all" && String(item.source_id) !== filterSource) return false;
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      return (item.title || "").toLowerCase().includes(q) ||
        (item.link || "").toLowerCase().includes(q) ||
        (item.summary || "").toLowerCase().includes(q) ||
        (item.source_name || "").toLowerCase().includes(q);
    }
    return true;
  });

  const pendingCount = items.filter(it => !it.summary && it.content).length;

  // Group by scrape date
  const groupedByDate = {};
  filteredItems.forEach(item => {
    const date = item.scraped_at ? item.scraped_at.split("T")[0].split(" ")[0] : "Brak daty";
    if (!groupedByDate[date]) groupedByDate[date] = [];
    groupedByDate[date].push(item);
  });
  const sortedDates = Object.keys(groupedByDate).sort((a, b) => b.localeCompare(a));

  if (loading) {
    return <div className="empty"><div className="empty-icon">⏳</div><div className="empty-text">Ładowanie danych...</div></div>;
  }

  return (
    <div>
      {/* Connection error */}
      {connectionError && (
        <div style={{
          background: "#ef444418", border: "1px solid #ef444440", borderRadius: 8,
          padding: "10px 16px", marginBottom: 12, display: "flex", alignItems: "flex-start", gap: 10,
        }}>
          <span style={{ color: "var(--red)", fontSize: 16, flexShrink: 0 }}>!</span>
          <div style={{ flex: 1, fontSize: 12.5, color: "var(--red)", lineHeight: 1.5, whiteSpace: "pre-wrap" }}>{connectionError}</div>
          <button className="btn-icon" onClick={() => setConnectionError(null)} style={{ color: "var(--red)" }}>✕</button>
        </div>
      )}

      {/* Filter bar */}
      <div className="filter-bar">
        <div className="search-box">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--text3)" strokeWidth="2">
            <circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" />
          </svg>
          <input className="input input-sm" value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
            placeholder="Szukaj w tytułach, linkach, streszczeniach..." style={{ minWidth: 280, paddingLeft: 32 }} />
        </div>
        <select className="input input-sm" value={filterSource} onChange={e => setFilterSource(e.target.value)} style={{ maxWidth: 200 }}>
          <option value="all">Wszystkie źródła</option>
          {sources.map(s => <option key={s.id} value={String(s.id)}>{s.name}</option>)}
        </select>
        <span style={{ fontSize: 11, color: "var(--text3)" }}>
          {filteredItems.length} elementów
        </span>
        {pendingCount > 0 && openaiConfigured && (
          <button className="btn btn-sm btn-ghost" onClick={handleSummarizeAll}
            style={{ marginLeft: "auto", borderColor: "var(--purple)40", color: "var(--purple)" }}>
            Generuj streszczenia ({pendingCount})
          </button>
        )}
      </div>

      {filteredItems.length === 0 ? (
        <div className="empty">
          <div className="empty-icon">📭</div>
          <div className="empty-text">
            {items.length === 0 ? "Brak zebranych danych. Uruchom scraping na wybranym źródle." : "Brak wyników dla podanych filtrów."}
          </div>
        </div>
      ) : (
        sortedDates.map(date => (
          <div key={date} style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text2)", padding: "8px 0", borderBottom: "1px solid var(--border)", marginBottom: 8, textTransform: "uppercase", letterSpacing: ".04em" }}>
              {date}
              <span style={{ fontWeight: 400, color: "var(--text3)", marginLeft: 8 }}>({groupedByDate[date].length} elementów)</span>
            </div>
            {groupedByDate[date].map(item => (
              <div key={item.id} style={{
                background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8,
                padding: "12px 16px", marginBottom: 6, transition: "all .12s",
                cursor: "pointer",
              }}
                onClick={() => setExpandedItem(expandedItem === item.id ? null : item.id)}
              >
                <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: 13, color: "#f1f5f9", marginBottom: 3 }}>
                      {item.title || "(Brak tytułu)"}
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      {item.link && (
                        <a href={item.link} target="_blank" rel="noopener noreferrer"
                          style={{ fontSize: 11, color: "var(--blue)", textDecoration: "none", wordBreak: "break-all" }}
                          onClick={e => e.stopPropagation()}>
                          {item.link.length > 80 ? item.link.substring(0, 80) + "..." : item.link}
                        </a>
                      )}
                      <span className="chip" style={{ background: "var(--surface2)", color: "var(--text3)", fontSize: 10 }}>
                        {item.source_name}
                      </span>
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                    {item.summary ? (
                      <span className="chip" style={{ background: "#22c55e18", color: "var(--green)", fontSize: 10 }}>Streszczono</span>
                    ) : item.content ? (
                      openaiConfigured ? (
                        <button className="btn btn-sm btn-ghost" onClick={e => { e.stopPropagation(); handleSummarize(item.id); }}
                          disabled={summarizing[item.id]}
                          style={{ borderColor: "var(--purple)40", color: "var(--purple)", fontSize: 10 }}>
                          {summarizing[item.id] ? "⏳" : "AI"} Streść
                        </button>
                      ) : (
                        <span className="chip" style={{ background: "#f9731618", color: "var(--orange)", fontSize: 10 }}>Brak API</span>
                      )
                    ) : null}
                    <span style={{ fontSize: 16, color: "var(--text3)", transition: "transform .15s", transform: expandedItem === item.id ? "rotate(180deg)" : "rotate(0deg)" }}>
                      ▾
                    </span>
                  </div>
                </div>

                {expandedItem === item.id && (
                  <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid var(--border)" }}>
                    {item.summary && (
                      <div style={{ marginBottom: 12 }}>
                        <div style={{ fontSize: 10, fontWeight: 700, color: "var(--purple)", textTransform: "uppercase", letterSpacing: ".04em", marginBottom: 4 }}>
                          Streszczenie AI {item.summary_model && `(${item.summary_model})`}
                        </div>
                        <div style={{ fontSize: 12.5, color: "var(--text)", lineHeight: 1.6, background: "var(--surface2)", padding: "10px 14px", borderRadius: 6, borderLeft: "3px solid var(--purple)" }}>
                          {item.summary}
                        </div>
                      </div>
                    )}
                    {item.content && (
                      <div>
                        <div style={{ fontSize: 10, fontWeight: 700, color: "var(--text3)", textTransform: "uppercase", letterSpacing: ".04em", marginBottom: 4 }}>
                          Treść
                        </div>
                        <div style={{ fontSize: 11.5, color: "var(--text2)", lineHeight: 1.5, maxHeight: 200, overflow: "auto", whiteSpace: "pre-wrap", background: "var(--surface2)", padding: "8px 12px", borderRadius: 6 }}>
                          {item.content}
                        </div>
                      </div>
                    )}
                    <div style={{ marginTop: 8, fontSize: 10, color: "var(--text3)" }}>
                      ID: {item.id} | Zebrano: {item.scraped_at ? new Date(item.scraped_at + "Z").toLocaleString("pl-PL") : "—"}
                      {item.summary_date && ` | Streszczono: ${new Date(item.summary_date + "Z").toLocaleString("pl-PL")}`}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        ))
      )}

      {/* Toast */}
      {toast && (
        <div style={{
          position: "fixed", bottom: 24, right: 24, zIndex: 2000,
          background: toast.type === "error" ? "var(--red)" : "var(--surface2)",
          border: `1px solid ${toast.type === "error" ? "var(--red)" : "var(--border2)"}`,
          color: "#fff", padding: "10px 18px", borderRadius: 8,
          fontSize: 13, fontWeight: 500, boxShadow: "0 8px 24px rgba(0,0,0,.4)",
          animation: "slideUp .2s ease-out",
        }}>
          {toast.msg}
        </div>
      )}
    </div>
  );
}
