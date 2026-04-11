import { useState, useEffect, useCallback } from "react";

const API = "/api/scraper";

// ──────────────────────────────────────────────
// Helper components
// ──────────────────────────────────────────────
const StatusBadge = ({ status }) => {
  const meta = {
    active: { bg: "#22c55e18", col: "#22C55E", label: "Aktywne" },
    frozen: { bg: "#3b82f618", col: "#3B82F6", label: "Zamrożone" },
    deleted: { bg: "#ef444418", col: "#EF4444", label: "Usunięte" },
  };
  const m = meta[status] || meta.active;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "2px 8px", borderRadius: 4, fontSize: 10.5, fontWeight: 600, background: m.bg, color: m.col }}>
      {status === "frozen" ? "❄" : status === "active" ? "●" : "✕"} {m.label}
    </span>
  );
};

const ScheduleBadge = ({ source }) => {
  if (source.schedule_type === "manual") return <span style={{ fontSize: 11, color: "var(--text3)" }}>Ręczne</span>;
  let desc = "";
  if (source.cron_expression) {
    desc = `Cron: ${source.cron_expression}`;
  } else if (source.interval_hours) {
    desc = `Co ${source.interval_hours}h`;
  } else if (source.schedule_days) {
    const dayNames = ["Nd", "Pn", "Wt", "Śr", "Cz", "Pt", "So"];
    const days = source.schedule_days.split(",").map(d => dayNames[Number(d)] || d).join(", ");
    desc = `${days} o ${source.schedule_time || "08:00"}`;
  } else {
    desc = `Codziennie ${source.schedule_time || "08:00"}`;
  }
  const typeLabel = source.schedule_type === "once" ? " (jednorazowo)" : " (cyklicznie)";
  return <span style={{ fontSize: 11, color: "var(--cyan)" }}>{desc}{typeLabel}</span>;
};

const ErrorBanner = ({ message, onDismiss }) => {
  if (!message) return null;
  return (
    <div style={{
      background: "#ef444418", border: "1px solid #ef444440", borderRadius: 8,
      padding: "10px 16px", marginBottom: 12, display: "flex", alignItems: "flex-start", gap: 10,
    }}>
      <span style={{ color: "var(--red)", fontSize: 16, flexShrink: 0 }}>!</span>
      <div style={{ flex: 1, fontSize: 12.5, color: "var(--red)", lineHeight: 1.5, whiteSpace: "pre-wrap" }}>{message}</div>
      {onDismiss && <button className="btn-icon" onClick={onDismiss} style={{ color: "var(--red)" }}>✕</button>}
    </div>
  );
};

// ──────────────────────────────────────────────
// Add/Edit Source Modal
// ──────────────────────────────────────────────
const SourceFormModal = ({ open, onClose, onSave, editSource }) => {
  const [url, setUrl] = useState("");
  const [name, setName] = useState("");
  const [scheduleType, setScheduleType] = useState("manual");
  const [scheduleTime, setScheduleTime] = useState("08:00");
  const [scheduleDays, setScheduleDays] = useState([]);
  const [intervalHours, setIntervalHours] = useState("");
  const [cronExpression, setCronExpression] = useState("");
  const [scheduleDate, setScheduleDate] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editSource) {
      setUrl(editSource.url || "");
      setName(editSource.name || "");
      setScheduleType(editSource.schedule_type || "manual");
      setScheduleTime(editSource.schedule_time || "08:00");
      setScheduleDays(editSource.schedule_days ? editSource.schedule_days.split(",") : []);
      setIntervalHours(editSource.interval_hours || "");
      setCronExpression(editSource.cron_expression || "");
      setScheduleDate(editSource.schedule_date || "");
    } else {
      setUrl(""); setName(""); setScheduleType("manual"); setScheduleTime("08:00");
      setScheduleDays([]); setIntervalHours(""); setCronExpression(""); setScheduleDate("");
    }
  }, [editSource, open]);

  if (!open) return null;

  const handleSave = async () => {
    if (!url.trim()) return;
    setSaving(true);
    try {
      const data = {
        url: url.trim(),
        name: name.trim() || url.trim(),
        schedule_type: scheduleType,
        schedule_time: scheduleTime,
        schedule_days: scheduleDays.length > 0 ? scheduleDays.join(",") : null,
        interval_hours: intervalHours ? Number(intervalHours) : null,
        cron_expression: cronExpression.trim() || null,
        schedule_date: scheduleDate || null,
      };
      await onSave(data, editSource?.id);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const dayOptions = [
    { val: "1", label: "Pn" }, { val: "2", label: "Wt" }, { val: "3", label: "Śr" },
    { val: "4", label: "Cz" }, { val: "5", label: "Pt" }, { val: "6", label: "So" }, { val: "0", label: "Nd" },
  ];

  const toggleDay = (d) => {
    setScheduleDays(prev => prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d]);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 560 }} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{editSource ? "Edytuj źródło" : "Dodaj źródło"}</h3>
          <button className="btn-icon" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <div className="form-group">
            <label className="form-label">URL strony</label>
            <input className="input" value={url} onChange={e => setUrl(e.target.value)} placeholder="https://example.com" />
          </div>
          <div className="form-group">
            <label className="form-label">Nazwa (opcjonalna)</label>
            <input className="input" value={name} onChange={e => setName(e.target.value)} placeholder="Nazwa źródła" />
          </div>

          <div className="form-group">
            <label className="form-label">Harmonogram</label>
            <select className="input" value={scheduleType} onChange={e => setScheduleType(e.target.value)}>
              <option value="manual">Ręcznie (na żądanie)</option>
              <option value="once">Jednorazowo</option>
              <option value="recurring">Cyklicznie</option>
            </select>
          </div>

          {scheduleType !== "manual" && (
            <>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Godzina</label>
                  <input className="input" type="time" value={scheduleTime} onChange={e => setScheduleTime(e.target.value)} />
                </div>
                {scheduleType === "once" && (
                  <div className="form-group">
                    <label className="form-label">Data</label>
                    <input className="input" type="date" value={scheduleDate} onChange={e => setScheduleDate(e.target.value)} />
                  </div>
                )}
                {scheduleType === "recurring" && (
                  <div className="form-group">
                    <label className="form-label">Interwał (godziny)</label>
                    <input className="input" type="number" min="1" max="720" value={intervalHours}
                      onChange={e => setIntervalHours(e.target.value)} placeholder="np. 24" />
                  </div>
                )}
              </div>

              {scheduleType === "recurring" && (
                <div className="form-group">
                  <label className="form-label">Dni tygodnia (opcjonalnie)</label>
                  <div style={{ display: "flex", gap: 6 }}>
                    {dayOptions.map(d => (
                      <button key={d.val} className={`btn btn-sm ${scheduleDays.includes(d.val) ? "btn-primary" : "btn-ghost"}`}
                        onClick={() => toggleDay(d.val)} type="button">
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="form-group">
                <label className="form-label">Wyrażenie cron (zaawansowane, nadpisuje powyższe)</label>
                <input className="input input-sm" value={cronExpression} onChange={e => setCronExpression(e.target.value)}
                  placeholder="np. */30 * * * * (co 30 min)" />
                <div style={{ fontSize: 10, color: "var(--text3)", marginTop: 3 }}>
                  Format: minuta godzina dzień-miesiąca miesiąc dzień-tygodnia
                </div>
              </div>
            </>
          )}
        </div>
        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={onClose}>Anuluj</button>
          <button className="btn btn-primary" onClick={handleSave} disabled={saving || !url.trim()}>
            {saving ? "Zapisywanie..." : (editSource ? "Zapisz zmiany" : "Dodaj źródło")}
          </button>
        </div>
      </div>
    </div>
  );
};

// ──────────────────────────────────────────────
// Preview Modal
// ──────────────────────────────────────────────
const PreviewModal = ({ open, onClose, url }) => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!open || !url) return;
    setLoading(true);
    setError(null);
    setItems([]);
    fetch(`${API}/preview`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok || data.error) throw new Error(data.error || `HTTP ${res.status}`);
        setItems(data.items || []);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [open, url]);

  if (!open) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 700, maxHeight: "85vh" }} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Podgląd scrapingu</h3>
          <button className="btn-icon" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body" style={{ maxHeight: "65vh", overflowY: "auto" }}>
          <div style={{ fontSize: 11, color: "var(--text3)", marginBottom: 12, wordBreak: "break-all" }}>{url}</div>

          {loading && (
            <div style={{ textAlign: "center", padding: 32, color: "var(--text3)" }}>
              <div style={{ fontSize: 28, marginBottom: 8, animation: "fadeIn .3s" }}>⏳</div>
              <div style={{ fontSize: 13 }}>Pobieranie i analizowanie strony...</div>
            </div>
          )}

          {error && <ErrorBanner message={error} />}

          {!loading && !error && items.length === 0 && (
            <div style={{ textAlign: "center", padding: 24, color: "var(--text3)", fontSize: 13 }}>
              Nie znaleziono nagłówków ani linków na tej stronie.
            </div>
          )}

          {!loading && items.length > 0 && (
            <>
              <div style={{ fontSize: 12, color: "var(--green)", fontWeight: 600, marginBottom: 10 }}>
                Znaleziono {items.length} elementów
              </div>
              {items.map((item, i) => (
                <div key={i} style={{
                  background: "var(--surface2)", border: "1px solid var(--border)",
                  borderRadius: 6, padding: "8px 12px", marginBottom: 6,
                }}>
                  <div style={{ fontWeight: 600, fontSize: 12.5, color: "#f1f5f9", marginBottom: 2 }}>
                    {item.title || "(brak tytułu)"}
                  </div>
                  {item.link && (
                    <div style={{ fontSize: 10.5, color: "var(--blue)", wordBreak: "break-all" }}>
                      {item.link.length > 90 ? item.link.substring(0, 90) + "..." : item.link}
                    </div>
                  )}
                  {item.content && (
                    <div style={{ fontSize: 10.5, color: "var(--text3)", marginTop: 4, maxHeight: 40, overflow: "hidden" }}>
                      {item.content.substring(0, 200)}...
                    </div>
                  )}
                </div>
              ))}
            </>
          )}
        </div>
        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={onClose}>Zamknij</button>
        </div>
      </div>
    </div>
  );
};

// ──────────────────────────────────────────────
// Confirm Dialog
// ──────────────────────────────────────────────
const ConfirmDeleteModal = ({ open, onClose, onConfirm, sourceName }) => {
  if (!open) return null;
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 400 }} onClick={e => e.stopPropagation()}>
        <div className="modal-header"><h3>Usuń źródło</h3><button className="btn-icon" onClick={onClose}>✕</button></div>
        <div className="modal-body">
          <p className="confirm-text">Czy na pewno chcesz usunąć źródło <strong>"{sourceName}"</strong>?</p>
          <p className="confirm-warn">Zostaną usunięte również wszystkie zebrane dane i streszczenia.</p>
        </div>
        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={onClose}>Anuluj</button>
          <button className="btn btn-danger" onClick={onConfirm}>Usuń</button>
        </div>
      </div>
    </div>
  );
};

// ──────────────────────────────────────────────
// Main ScraperView
// ──────────────────────────────────────────────
export default function ScraperView() {
  const [sources, setSources] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editSource, setEditSource] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [scraping, setScraping] = useState({}); // sourceId -> true
  const [scrapeErrors, setScrapeErrors] = useState({}); // sourceId -> error message
  const [globalError, setGlobalError] = useState(null);
  const [toast, setToast] = useState(null);
  const [openaiConfigured, setOpenaiConfigured] = useState(false);

  const showToast = (msg, type = "info") => {
    setToast({ msg, type, id: Date.now() });
    setTimeout(() => setToast(null), 4000);
  };

  const fetchSources = useCallback(async () => {
    try {
      const [srcRes, statsRes, aiRes] = await Promise.all([
        fetch(`${API}/sources`),
        fetch(`${API}/stats`),
        fetch(`${API}/openai-status`),
      ]);
      if (!srcRes.ok) throw new Error(`Serwer zwrócił błąd ${srcRes.status}`);
      setSources(await srcRes.json());
      setStats(await statsRes.json());
      setOpenaiConfigured((await aiRes.json()).configured);
      setGlobalError(null);
    } catch (err) {
      setGlobalError(
        `Nie można połączyć z serwerem scraper (port 3001). ` +
        `Upewnij się, że backend działa: npm run dev:server\n\nSzczegóły: ${err.message}`
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchSources(); }, [fetchSources]);

  const handleSaveSource = async (data, editId) => {
    try {
      if (editId) {
        const res = await fetch(`${API}/sources/${editId}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
        if (!res.ok) { const d = await res.json(); throw new Error(d.error || `HTTP ${res.status}`); }
        showToast("Źródło zaktualizowane");
      } else {
        const res = await fetch(`${API}/sources`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
        if (!res.ok) { const d = await res.json(); throw new Error(d.error || `HTTP ${res.status}`); }
        showToast("Źródło dodane");
      }
      fetchSources();
    } catch (err) {
      showToast("Błąd zapisu: " + err.message, "error");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await fetch(`${API}/sources/${deleteTarget.id}`, { method: "DELETE" });
      showToast("Źródło usunięte");
      setDeleteTarget(null);
      fetchSources();
    } catch (err) {
      showToast("Błąd usuwania: " + err.message, "error");
    }
  };

  const handleFreeze = async (id, frozen) => {
    try {
      const res = await fetch(`${API}/sources/${id}/${frozen ? "unfreeze" : "freeze"}`, { method: "POST" });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error || `HTTP ${res.status}`); }
      showToast(frozen ? "Źródło odblokowane" : "Źródło zamrożone");
      fetchSources();
    } catch (err) {
      showToast("Błąd: " + err.message, "error");
    }
  };

  const handleScrapeNow = async (id) => {
    setScraping(p => ({ ...p, [id]: true }));
    setScrapeErrors(p => { const n = { ...p }; delete n[id]; return n; });
    try {
      const res = await fetch(`${API}/sources/${id}/scrape`, { method: "POST" });
      const data = await res.json();
      if (!res.ok || data.error) {
        setScrapeErrors(p => ({ ...p, [id]: data.error || `HTTP ${res.status}` }));
        showToast("Scraping nie powiódł się", "error");
      } else {
        showToast(`Pobrano ${data.itemsCount} elementów z ${data.url}`);
        setScrapeErrors(p => { const n = { ...p }; delete n[id]; return n; });
      }
      fetchSources();
    } catch (err) {
      setScrapeErrors(p => ({ ...p, [id]: `Brak połączenia z serwerem: ${err.message}` }));
      showToast("Błąd scrapingu", "error");
    } finally {
      setScraping(p => ({ ...p, [id]: false }));
    }
  };

  const handleSummarizePending = async () => {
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
        fetchSources();
      }
    } catch (err) {
      showToast("Błąd: " + err.message, "error");
    }
  };

  if (loading) {
    return <div className="empty"><div className="empty-icon">⏳</div><div className="empty-text">Ładowanie...</div></div>;
  }

  return (
    <div>
      {/* Global connection error */}
      <ErrorBanner message={globalError} onDismiss={() => setGlobalError(null)} />

      {/* Stats cards */}
      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-label">Źródła</div>
          <div className="stat-value">{stats?.totalSources || 0}</div>
          <div className="stat-sub">Aktywne: {stats?.activeSources || 0} | Zamrożone: {stats?.frozenSources || 0}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Zebrane elementy</div>
          <div className="stat-value">{stats?.totalItems || 0}</div>
          <div className="stat-sub">Nagłówki i linki</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Streszczenia</div>
          <div className="stat-value">{stats?.totalSummaries || 0}</div>
          <div className="stat-sub">Oczekujących: {stats?.pendingSummaries || 0}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">OpenAI</div>
          <div className="stat-value" style={{ fontSize: 18 }}>{openaiConfigured ? "Aktywne" : "Brak klucza"}</div>
          <div className="stat-sub">{openaiConfigured ? "Automatyczne streszczenia" : "Ustaw OPENAI_API_KEY"}</div>
        </div>
      </div>

      {/* Action bar */}
      <div className="filter-bar">
        <button className="btn btn-primary" onClick={() => { setEditSource(null); setShowForm(true); }}>
          + Dodaj źródło
        </button>
        {stats?.pendingSummaries > 0 && openaiConfigured && (
          <button className="btn btn-ghost" onClick={handleSummarizePending} style={{ borderColor: "var(--purple)40", color: "var(--purple)" }}>
            Generuj streszczenia ({stats.pendingSummaries})
          </button>
        )}
      </div>

      {/* Sources list */}
      {sources.length === 0 ? (
        <div className="empty">
          <div className="empty-icon">🌐</div>
          <div className="empty-text">Brak źródeł. Dodaj pierwszą stronę do scrapowania.</div>
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Nazwa / URL</th>
                <th>Status</th>
                <th>Harmonogram</th>
                <th>Ostatni scraping</th>
                <th style={{ textAlign: "right" }}>Akcje</th>
              </tr>
            </thead>
            <tbody>
              {sources.map(src => (
                <tr key={src.id}>
                  <td>
                    <div style={{ fontWeight: 600, fontSize: 13, color: "#f1f5f9", marginBottom: 2 }}>{src.name}</div>
                    <div style={{ fontSize: 11, color: "var(--text3)", wordBreak: "break-all" }}>{src.url}</div>
                    {scrapeErrors[src.id] && (
                      <div style={{ marginTop: 4, fontSize: 11, color: "var(--red)", background: "#ef444410", padding: "4px 8px", borderRadius: 4, lineHeight: 1.4 }}>
                        {scrapeErrors[src.id]}
                      </div>
                    )}
                  </td>
                  <td><StatusBadge status={src.status} /></td>
                  <td><ScheduleBadge source={src} /></td>
                  <td style={{ fontSize: 11, color: "var(--text2)" }}>
                    {src.last_scraped_at ? new Date(src.last_scraped_at + "Z").toLocaleString("pl-PL") : "—"}
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: 4, justifyContent: "flex-end", flexWrap: "wrap" }}>
                      <button
                        className="btn btn-sm btn-ghost"
                        onClick={() => setPreviewUrl(src.url)}
                        title="Podgląd — sprawdź co zostanie pobrane"
                      >
                        👁 Podgląd
                      </button>
                      <button
                        className="btn btn-sm btn-primary"
                        onClick={() => handleScrapeNow(src.id)}
                        disabled={scraping[src.id] || src.status === "frozen"}
                        title="Uruchom scraping teraz"
                      >
                        {scraping[src.id] ? "⏳ Pobieram..." : "▶ Scrape"}
                      </button>
                      <button
                        className="btn btn-sm btn-ghost"
                        onClick={() => handleFreeze(src.id, src.status === "frozen")}
                        title={src.status === "frozen" ? "Odblokuj" : "Zamróź"}
                        style={src.status === "frozen" ? { borderColor: "var(--green)40", color: "var(--green)" } : { borderColor: "var(--cyan)40", color: "var(--cyan)" }}
                      >
                        {src.status === "frozen" ? "▶ Odblokuj" : "❄ Zamróź"}
                      </button>
                      <button
                        className="btn btn-sm btn-ghost"
                        onClick={() => { setEditSource(src); setShowForm(true); }}
                        title="Edytuj"
                      >
                        ✎
                      </button>
                      <button
                        className="btn btn-sm btn-danger"
                        onClick={() => setDeleteTarget(src)}
                        title="Usuń"
                      >
                        ✕
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modals */}
      <SourceFormModal
        open={showForm}
        onClose={() => { setShowForm(false); setEditSource(null); }}
        onSave={handleSaveSource}
        editSource={editSource}
      />
      <ConfirmDeleteModal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        sourceName={deleteTarget?.name || ""}
      />
      <PreviewModal
        open={!!previewUrl}
        onClose={() => setPreviewUrl(null)}
        url={previewUrl}
      />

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
