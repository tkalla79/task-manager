import { useState, useMemo, useCallback, useRef, useEffect } from "react";
import "./App.css";
import ScraperView from "./ScraperView.jsx";
import ScrapedDataView from "./ScrapedDataView.jsx";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, CartesianGrid, Legend, LineChart, Line,
  AreaChart, Area
} from "recharts";

// ══════════════════════════════════════════════════════════════
// DATA & CONSTANTS
// ══════════════════════════════════════════════════════════════
const INITIAL_TEAM = [
  { id:"T01", name:"Anna Kowalska", role:"Kierownik", hours:40, color:"#3B82F6", avatar:"AK", email:"a.kowalska@firma.pl" },
  { id:"T02", name:"Marcin Nowak", role:"PM", hours:40, color:"#22C55E", avatar:"MN", email:"m.nowak@firma.pl" },
  { id:"T03", name:"Katarzyna Wiśniewska", role:"PM", hours:40, color:"#EF4444", avatar:"KW", email:"k.wisniewska@firma.pl" },
  { id:"T04", name:"Piotr Zieliński", role:"Specjalista", hours:40, color:"#EAB308", avatar:"PZ", email:"p.zielinski@firma.pl" },
  { id:"T05", name:"Ewa Lewandowska", role:"Specjalista", hours:32, color:"#A855F7", avatar:"EL", email:"e.lewandowska@firma.pl" },
  { id:"T06", name:"Tomasz Kamiński", role:"Specjalista", hours:40, color:"#F97316", avatar:"TK", email:"t.kaminski@firma.pl" },
  { id:"T07", name:"Magdalena Szymańska", role:"Specjalista", hours:40, color:"#06B6D4", avatar:"MS", email:"m.szymanska@firma.pl" },
  { id:"T08", name:"Jan Dąbrowski", role:"PM", hours:40, color:"#78716C", avatar:"JD", email:"j.dabrowski@firma.pl" },
  { id:"T09", name:"Agnieszka Wójcik", role:"Specjalista", hours:24, color:"#EC4899", avatar:"AW", email:"a.wojcik@firma.pl" },
  { id:"T10", name:"Robert Mazur", role:"Kierownik", hours:40, color:"#64748B", avatar:"RM", email:"r.mazur@firma.pl" },
];

const CATEGORIES = ["FENG","KPO","Horyzont Europa","Konsulting","Marketing","Administracja","Doradztwo","Wewnętrzne"];
const STATUSES = ["Do zrobienia","W trakcie","Do weryfikacji","Zakończone","Zablokowane"];
const PRIORITIES = ["Krytyczny","Wysoki","Średni","Niski"];
const ROLES = ["Kierownik","PM","Specjalista"];
const DEADLINE_TYPES = ["DEADLINE","DEKLAROWANY"];
const TASK_MODES = ["Ciągłe","Rozłożone","Auto"];

const STATUS_META = {
  "Do zrobienia": { col: "#94A3B8", bg: "#94a3b815", icon: "○" },
  "W trakcie": { col: "#3B82F6", bg: "#3b82f615", icon: "◐" },
  "Do weryfikacji": { col: "#F97316", bg: "#f9731615", icon: "◑" },
  "Zakończone": { col: "#22C55E", bg: "#22c55e15", icon: "●" },
  "Zablokowane": { col: "#EF4444", bg: "#ef444415", icon: "⊘" },
};

const PRIO_META = {
  "Krytyczny": { col: "#DC2626", icon: "▲▲", bg: "#dc262618" },
  "Wysoki": { col: "#F97316", icon: "▲", bg: "#f9731618" },
  "Średni": { col: "#EAB308", icon: "—", bg: "#eab30818" },
  "Niski": { col: "#94A3B8", icon: "▼", bg: "#94a3b818" },
};

const CAT_COLORS = {
  "FENG":"#3B82F6","KPO":"#22C55E","Horyzont Europa":"#A855F7",
  "Konsulting":"#F97316","Marketing":"#EC4899","Administracja":"#64748B",
  "Doradztwo":"#06B6D4","Wewnętrzne":"#78716C"
};

const fmtDate = d => {
  if (!d) return "";
  const dt = new Date(d);
  return dt.toLocaleDateString("pl-PL", { day:"2-digit", month:"2-digit" });
};

const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000);
const today = new Date(); today.setHours(0,0,0,0);
const todayStr = today.toISOString().split("T")[0];

let _taskIdCounter = 100;
const nextTaskId = () => `ZAD-${String(++_taskIdCounter).padStart(3,"0")}`;
let _teamIdCounter = 20;
const nextTeamId = () => `T${String(++_teamIdCounter).padStart(2,"0")}`;

const makeInitialTasks = () => [
  { id:"ZAD-001", title:"Raport metodologiczny FENG", desc:"", assignee:"T02", status:"W trakcie", priority:"Krytyczny", deadlineType:"DEADLINE", category:"FENG", startDate:"2026-02-03", dueDate:"2026-02-28", doneDate:"", estimated:30, actual:7.5, progress:25, tags:["raport","metodologia"], dependency:"", mode:"Rozłożone" },
  { id:"ZAD-002", title:"Analiza budżetu KPO", desc:"", assignee:"T03", status:"Do zrobienia", priority:"Wysoki", deadlineType:"DEADLINE", category:"KPO", startDate:"2026-02-10", dueDate:"2026-02-24", doneDate:"", estimated:16, actual:0, progress:0, tags:["budżet"], dependency:"", mode:"Rozłożone" },
  { id:"ZAD-003", title:"Przegląd dokumentacji Horyzont", desc:"", assignee:"T04", status:"W trakcie", priority:"Średni", deadlineType:"DEKLAROWANY", category:"Horyzont Europa", startDate:"2026-02-05", dueDate:"2026-02-20", doneDate:"", estimated:12, actual:4, progress:33, tags:["dokumentacja"], dependency:"", mode:"Rozłożone" },
  { id:"ZAD-004", title:"Kampania social media Q1", desc:"", assignee:"T07", status:"W trakcie", priority:"Wysoki", deadlineType:"DEADLINE", category:"Marketing", startDate:"2026-01-20", dueDate:"2026-02-18", doneDate:"", estimated:20, actual:14, progress:70, tags:["social","kampania"], dependency:"", mode:"Rozłożone" },
  { id:"ZAD-005", title:"Szkolenie nowych PM-ów", desc:"", assignee:"T01", status:"Do zrobienia", priority:"Średni", deadlineType:"DEKLAROWANY", category:"Wewnętrzne", startDate:"2026-02-17", dueDate:"2026-03-07", doneDate:"", estimated:8, actual:0, progress:0, tags:["szkolenie"], dependency:"", mode:"Rozłożone" },
  { id:"ZAD-006", title:"Audyt procesów administracyjnych", desc:"", assignee:"T06", status:"Zablokowane", priority:"Wysoki", deadlineType:"DEKLAROWANY", category:"Administracja", startDate:"2026-02-01", dueDate:"2026-02-21", doneDate:"", estimated:10, actual:3, progress:30, tags:["audyt"], dependency:"ZAD-003", mode:"Rozłożone" },
  { id:"ZAD-007", title:"Oferta konsultingowa Klient X", desc:"", assignee:"T08", status:"Do weryfikacji", priority:"Krytyczny", deadlineType:"DEADLINE", category:"Konsulting", startDate:"2026-02-10", dueDate:"2026-02-17", doneDate:"", estimated:6, actual:5, progress:85, tags:["oferta","klient"], dependency:"", mode:"Ciągłe" },
  { id:"ZAD-008", title:"Raport doradczy — restrukturyzacja", desc:"", assignee:"T05", status:"W trakcie", priority:"Wysoki", deadlineType:"DEADLINE", category:"Doradztwo", startDate:"2026-02-03", dueDate:"2026-02-25", doneDate:"", estimated:24, actual:8, progress:33, tags:["raport","restrukturyzacja"], dependency:"", mode:"Rozłożone" },
  { id:"ZAD-009", title:"Aktualizacja strony WWW", desc:"", assignee:"T07", status:"Do zrobienia", priority:"Niski", deadlineType:"DEKLAROWANY", category:"Marketing", startDate:"2026-02-20", dueDate:"2026-03-10", doneDate:"", estimated:6, actual:0, progress:0, tags:["www"], dependency:"ZAD-004", mode:"Ciągłe" },
  { id:"ZAD-010", title:"Przygotowanie wniosku FENG 2.0", desc:"", assignee:"T02", status:"Do zrobienia", priority:"Krytyczny", deadlineType:"DEADLINE", category:"FENG", startDate:"2026-02-18", dueDate:"2026-03-15", doneDate:"", estimated:40, actual:0, progress:0, tags:["wniosek"], dependency:"ZAD-001", mode:"Rozłożone" },
  { id:"ZAD-011", title:"Spotkanie z partnerami KPO", desc:"", assignee:"T03", status:"Do zrobienia", priority:"Średni", deadlineType:"DEKLAROWANY", category:"KPO", startDate:"2026-02-19", dueDate:"2026-02-19", doneDate:"", estimated:2, actual:0, progress:0, tags:["spotkanie"], dependency:"", mode:"Ciągłe" },
  { id:"ZAD-012", title:"Ewaluacja mid-term Horyzont", desc:"", assignee:"T04", status:"Do zrobienia", priority:"Wysoki", deadlineType:"DEADLINE", category:"Horyzont Europa", startDate:"2026-02-24", dueDate:"2026-03-14", doneDate:"", estimated:18, actual:0, progress:0, tags:["ewaluacja"], dependency:"ZAD-003", mode:"Rozłożone" },
  { id:"ZAD-013", title:"Newsletter firmowy — luty", desc:"", assignee:"T09", status:"W trakcie", priority:"Średni", deadlineType:"DEKLAROWANY", category:"Marketing", startDate:"2026-02-10", dueDate:"2026-02-18", doneDate:"", estimated:4, actual:2, progress:50, tags:["newsletter"], dependency:"", mode:"Ciągłe" },
  { id:"ZAD-014", title:"Optymalizacja procesu fakturowania", desc:"", assignee:"T06", status:"Do zrobienia", priority:"Niski", deadlineType:"DEKLAROWANY", category:"Administracja", startDate:"2026-02-24", dueDate:"2026-03-14", doneDate:"", estimated:8, actual:0, progress:0, tags:["fakturowanie"], dependency:"", mode:"Rozłożone" },
  { id:"ZAD-015", title:"Analiza rynku — nowy segment", desc:"", assignee:"T05", status:"Do zrobienia", priority:"Średni", deadlineType:"DEKLAROWANY", category:"Doradztwo", startDate:"2026-02-25", dueDate:"2026-03-20", doneDate:"", estimated:14, actual:0, progress:0, tags:["analiza","rynek"], dependency:"", mode:"Rozłożone" },
  { id:"ZAD-016", title:"Warsztaty team building", desc:"", assignee:"T01", status:"Do weryfikacji", priority:"Niski", deadlineType:"DEKLAROWANY", category:"Wewnętrzne", startDate:"2026-02-05", dueDate:"2026-02-14", doneDate:"", estimated:3, actual:3, progress:90, tags:["team-building"], dependency:"", mode:"Ciągłe" },
  { id:"ZAD-017", title:"Migracja danych CRM", desc:"", assignee:"T10", status:"W trakcie", priority:"Wysoki", deadlineType:"DEADLINE", category:"Administracja", startDate:"2026-02-03", dueDate:"2026-02-21", doneDate:"", estimated:20, actual:12, progress:60, tags:["crm","migracja"], dependency:"", mode:"Rozłożone" },
  { id:"ZAD-018", title:"Prezentacja wyników Q4", desc:"", assignee:"T10", status:"Zakończone", priority:"Wysoki", deadlineType:"DEADLINE", category:"Wewnętrzne", startDate:"2026-02-01", dueDate:"2026-02-10", doneDate:"2026-02-09", estimated:6, actual:5, progress:100, tags:["prezentacja"], dependency:"", mode:"Ciągłe" },
];

// ══════════════════════════════════════════════════════════════
// ICONS (inline SVG helpers)
// ══════════════════════════════════════════════════════════════
const Icon = ({ d, size=16, color="currentColor", ...p }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d={d}/>
  </svg>
);
const PlusIcon = (p) => <Icon d="M12 5v14M5 12h14" {...p}/>;
const TrashIcon = (p) => <Icon {...p}><svg width={p.size||16} height={p.size||16} viewBox="0 0 24 24" fill="none" stroke={p.color||"currentColor"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg></Icon>;
const EditIcon = (p) => <svg width={p.size||16} height={p.size||16} viewBox="0 0 24 24" fill="none" stroke={p.color||"currentColor"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>;
const XIcon = (p) => <svg width={p.size||16} height={p.size||16} viewBox="0 0 24 24" fill="none" stroke={p.color||"currentColor"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>;
const CheckIcon = (p) => <svg width={p.size||16} height={p.size||16} viewBox="0 0 24 24" fill="none" stroke={p.color||"currentColor"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>;
const SearchIcon = (p) => <svg width={p.size||16} height={p.size||16} viewBox="0 0 24 24" fill="none" stroke={p.color||"currentColor"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>;
const ChevronDown = (p) => <svg width={p.size||16} height={p.size||16} viewBox="0 0 24 24" fill="none" stroke={p.color||"currentColor"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"/></svg>;
const AlertTriangle = (p) => <svg width={p.size||16} height={p.size||16} viewBox="0 0 24 24" fill="none" stroke={p.color||"currentColor"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>;
const CopyIcon = (p) => <svg width={p.size||16} height={p.size||16} viewBox="0 0 24 24" fill="none" stroke={p.color||"currentColor"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>;

// ══════════════════════════════════════════════════════════════
// STYLES (CSS-in-JS)
// ══════════════════════════════════════════════════════════════

// ══════════════════════════════════════════════════════════════
// REUSABLE COMPONENTS
// ══════════════════════════════════════════════════════════════

function Modal({ open, onClose, title, children, footer, width }) {
  if (!open) return null;
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={width ? {maxWidth:width} : {}} onClick={e=>e.stopPropagation()}>
        <div className="modal-header">
          <h3>{title}</h3>
          <button className="btn-icon" onClick={onClose}><XIcon size={18}/></button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

function ConfirmDialog({ open, onClose, onConfirm, title, message, danger }) {
  if (!open) return null;
  return (
    <Modal open={open} onClose={onClose} title={title || "Potwierdź"} width="400px" footer={
      <>
        <button className="btn btn-ghost" onClick={onClose}>Anuluj</button>
        <button className={`btn ${danger ? "btn-danger" : "btn-primary"}`} onClick={onConfirm}>
          {danger ? "Usuń" : "Potwierdź"}
        </button>
      </>
    }>
      <p className="confirm-text">{message}</p>
    </Modal>
  );
}

function TagInput({ tags, onChange }) {
  const [input, setInput] = useState("");
  const handleKey = (e) => {
    if ((e.key === "Enter" || e.key === ",") && input.trim()) {
      e.preventDefault();
      const tag = input.trim().replace(/^#/, "");
      if (tag && !tags.includes(tag)) onChange([...tags, tag]);
      setInput("");
    } else if (e.key === "Backspace" && !input && tags.length) {
      onChange(tags.slice(0,-1));
    }
  };
  return (
    <div className="tag-input" onClick={()=>document.getElementById("tag-in")?.focus()}>
      {tags.map((t,i) => (
        <span key={i} className="tag" style={{background:"var(--blue)18",color:"var(--blue)"}}>
          #{t}
          <span className="tag-remove" onClick={()=>onChange(tags.filter((_,j)=>j!==i))}>×</span>
        </span>
      ))}
      <input id="tag-in" value={input} onChange={e=>setInput(e.target.value)} onKeyDown={handleKey} placeholder={tags.length?"":"Wpisz tag i Enter"} />
    </div>
  );
}

function Dropdown({ value, onChange, options, placeholder, allowEmpty, small }) {
  return (
    <select className={`input ${small ? "input-sm" : ""}`} value={value} onChange={e=>onChange(e.target.value)}>
      {(allowEmpty || placeholder) && <option value="">{placeholder || "— Wybierz —"}</option>}
      {options.map(o => {
        const val = typeof o === "string" ? o : o.value;
        const label = typeof o === "string" ? o : o.label;
        return <option key={val} value={val}>{label}</option>;
      })}
    </select>
  );
}

// ══════════════════════════════════════════════════════════════
// TASK FORM MODAL
// ══════════════════════════════════════════════════════════════
const EMPTY_TASK = {
  id:"", title:"", desc:"", assignee:"", status:"Do zrobienia", priority:"Średni",
  deadlineType:"DEKLAROWANY", category:"", startDate:"", dueDate:"", doneDate:"",
  estimated:0, actual:0, progress:0, tags:[], dependency:"", mode:"Auto"
};

function TaskFormModal({ open, onClose, onSave, task, team, tasks }) {
  const isEdit = !!task?.id;
  const [form, setForm] = useState({...EMPTY_TASK});
  
  useEffect(() => {
    if (open) {
      setForm(task?.id ? {...task, tags: [...(task.tags||[])]} : {...EMPTY_TASK});
    }
  }, [open, task]);

  const set = (k,v) => setForm(p => ({...p, [k]:v}));
  const valid = form.title.trim() && form.assignee && form.status;

  const handleSave = () => {
    if (!valid) return;
    const f = {...form};
    if (!f.id) f.id = nextTaskId();
    if (f.status === "Zakończone" && !f.doneDate) f.doneDate = todayStr;
    if (f.status === "Zakończone") f.progress = 100;
    if (f.status !== "Zakończone") f.doneDate = "";
    if (f.mode === "Auto") {
      f.mode = f.estimated <= 2 ? "Ciągłe" : "Rozłożone";
    }
    onSave(f);
    onClose();
  };

  const otherTasks = tasks?.filter(t => t.id !== form.id) || [];

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? `Edytuj: ${form.title}` : "Nowe zadanie"} width="640px"
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>Anuluj</button>
          <button className="btn btn-primary" onClick={handleSave} disabled={!valid}>
            <CheckIcon size={14}/> {isEdit ? "Zapisz" : "Dodaj zadanie"}
          </button>
        </>
      }>
      <div className="form-group">
        <label className="form-label">Nazwa zadania *</label>
        <input className="input" value={form.title} onChange={e=>set("title",e.target.value)} placeholder="Wpisz nazwę zadania..." autoFocus />
      </div>

      <div className="form-group">
        <label className="form-label">Opis</label>
        <textarea className="input" value={form.desc} onChange={e=>set("desc",e.target.value)} placeholder="Opcjonalny opis..." rows={2} />
      </div>

      <div className="form-row">
        <div className="form-group">
          <label className="form-label">Przypisany *</label>
          <Dropdown value={form.assignee} onChange={v=>set("assignee",v)} placeholder="— Wybierz osobę —"
            options={team.map(t=>({value:t.id, label:`${t.name} (${t.role})`}))} />
        </div>
        <div className="form-group">
          <label className="form-label">Kategoria</label>
          <Dropdown value={form.category} onChange={v=>set("category",v)} allowEmpty options={CATEGORIES} />
        </div>
      </div>

      <div className="form-row-3">
        <div className="form-group">
          <label className="form-label">Status *</label>
          <Dropdown value={form.status} onChange={v=>set("status",v)} options={STATUSES} />
        </div>
        <div className="form-group">
          <label className="form-label">Priorytet</label>
          <Dropdown value={form.priority} onChange={v=>set("priority",v)} options={PRIORITIES} />
        </div>
        <div className="form-group">
          <label className="form-label">Typ terminu</label>
          <Dropdown value={form.deadlineType} onChange={v=>set("deadlineType",v)} options={DEADLINE_TYPES} />
        </div>
      </div>

      <div className="form-row-3">
        <div className="form-group">
          <label className="form-label">Data początkowa</label>
          <input className="input" type="date" value={form.startDate} onChange={e=>set("startDate",e.target.value)} />
        </div>
        <div className="form-group">
          <label className="form-label">Termin</label>
          <input className="input" type="date" value={form.dueDate} onChange={e=>set("dueDate",e.target.value)} />
        </div>
        <div className="form-group">
          <label className="form-label">Tryb</label>
          <Dropdown value={form.mode} onChange={v=>set("mode",v)} options={TASK_MODES} />
        </div>
      </div>

      <div className="form-row-3">
        <div className="form-group">
          <label className="form-label">Szacowane (h)</label>
          <input className="input" type="number" min={0} step={0.5} value={form.estimated||""} onChange={e=>set("estimated",parseFloat(e.target.value)||0)} />
        </div>
        <div className="form-group">
          <label className="form-label">Faktyczne (h)</label>
          <input className="input" type="number" min={0} step={0.5} value={form.actual||""} onChange={e=>set("actual",parseFloat(e.target.value)||0)} />
        </div>
        <div className="form-group">
          <label className="form-label">Postęp: {form.progress}%</label>
          <input type="range" min={0} max={100} step={5} value={form.progress} onChange={e=>set("progress",parseInt(e.target.value))}
            style={{width:"100%",accentColor:"var(--blue)",marginTop:4}} />
        </div>
      </div>

      <div className="form-group">
        <label className="form-label">Zależność (blokujący TaskID)</label>
        <Dropdown value={form.dependency} onChange={v=>set("dependency",v)} allowEmpty placeholder="— Brak —"
          options={otherTasks.map(t=>({value:t.id, label:`${t.id}: ${t.title}`}))} />
      </div>

      <div className="form-group">
        <label className="form-label">Tagi</label>
        <TagInput tags={form.tags||[]} onChange={v=>set("tags",v)} />
      </div>
    </Modal>
  );
}

// ══════════════════════════════════════════════════════════════
// TEAM MEMBER FORM MODAL
// ══════════════════════════════════════════════════════════════
const EMPTY_MEMBER = { id:"", name:"", role:"Specjalista", hours:40, color:"#3B82F6", avatar:"", email:"" };

function MemberFormModal({ open, onClose, onSave, member }) {
  const isEdit = !!member?.id;
  const [form, setForm] = useState({...EMPTY_MEMBER});

  useEffect(() => {
    if (open) setForm(member?.id ? {...member} : {...EMPTY_MEMBER});
  }, [open, member]);

  const set = (k,v) => setForm(p=>({...p,[k]:v}));
  const valid = form.name.trim() && form.role && form.hours > 0 && form.email.trim();

  const handleSave = () => {
    if (!valid) return;
    const f = {...form};
    if (!f.id) f.id = nextTeamId();
    if (!f.avatar) {
      const parts = f.name.trim().split(/\s+/);
      f.avatar = parts.length >= 2 ? (parts[0][0]+parts[parts.length-1][0]).toUpperCase() : f.name.substring(0,2).toUpperCase();
    }
    onSave(f);
    onClose();
  };

  const colors = ["#3B82F6","#22C55E","#EF4444","#EAB308","#A855F7","#F97316","#06B6D4","#EC4899","#78716C","#64748B","#14B8A6","#8B5CF6"];

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? `Edytuj: ${form.name}` : "Nowy członek zespołu"} width="460px"
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>Anuluj</button>
          <button className="btn btn-primary" onClick={handleSave} disabled={!valid}>
            <CheckIcon size={14}/> {isEdit ? "Zapisz" : "Dodaj osobę"}
          </button>
        </>
      }>
      <div className="form-group">
        <label className="form-label">Imię i nazwisko *</label>
        <input className="input" value={form.name} onChange={e=>set("name",e.target.value)} placeholder="Jan Kowalski" autoFocus />
      </div>
      <div className="form-group">
        <label className="form-label">Email *</label>
        <input className="input" type="email" value={form.email} onChange={e=>set("email",e.target.value)} placeholder="jan.kowalski@firma.pl" />
      </div>
      <div className="form-row">
        <div className="form-group">
          <label className="form-label">Rola *</label>
          <Dropdown value={form.role} onChange={v=>set("role",v)} options={ROLES} />
        </div>
        <div className="form-group">
          <label className="form-label">Godziny / tydzień *</label>
          <input className="input" type="number" min={1} max={60} value={form.hours} onChange={e=>set("hours",parseInt(e.target.value)||40)} />
        </div>
      </div>
      <div className="form-group">
        <label className="form-label">Kolor</label>
        <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
          {colors.map(c=>(
            <div key={c} onClick={()=>set("color",c)}
              style={{width:28,height:28,borderRadius:"50%",background:c,cursor:"pointer",
                border:form.color===c?"3px solid #fff":"3px solid transparent",transition:"border .1s"}} />
          ))}
        </div>
      </div>
      <div className="form-group">
        <label className="form-label">Inicjały (auto)</label>
        <input className="input" value={form.avatar} onChange={e=>set("avatar",e.target.value.toUpperCase().substring(0,3))} placeholder="Auto z imienia" maxLength={3} />
      </div>
    </Modal>
  );
}

// ══════════════════════════════════════════════════════════════
// VIEWS
// ══════════════════════════════════════════════════════════════

// ── KPI DASHBOARD ──
function DashboardView({ tasks, team }) {
  const active = tasks.filter(t=>t.status!=="Zakończone");
  const done = tasks.filter(t=>t.status==="Zakończone");
  const overdue = active.filter(t=>t.dueDate && new Date(t.dueDate)<today);
  const blocked = active.filter(t=>t.status==="Zablokowane");
  const approaching = active.filter(t=>{
    if(!t.dueDate) return false;
    const d = daysBetween(todayStr, t.dueDate);
    return d >= 0 && d <= 2;
  });

  const statusData = STATUSES.map(s=>({name:s, value:tasks.filter(t=>t.status===s).length, color:STATUS_META[s].col}));
  const catData = CATEGORIES.map(c=>({name:c, value:tasks.filter(t=>t.category===c).length, color:CAT_COLORS[c]})).filter(c=>c.value>0);

  const wlData = team.map(m=>{
    const remain = active.filter(t=>t.assignee===m.id).reduce((s,t)=>s+t.estimated*(1-t.progress/100),0);
    const util = m.hours > 0 ? (remain/m.hours*100) : 0;
    return { name:m.name.split(" ")[0], remain:Math.round(remain*10)/10, capacity:m.hours, util:Math.round(util) };
  });

  const prioData = PRIORITIES.map(p=>({name:p, value:active.filter(t=>t.priority===p).length, color:PRIO_META[p].col}));

  const avgTime = done.length > 0 ? Math.round(done.reduce((s,t)=>{
    const start = t.startDate ? new Date(t.startDate) : new Date(t.dueDate);
    const end = t.doneDate ? new Date(t.doneDate) : new Date();
    return s + daysBetween(start, end);
  },0)/done.length) : 0;

  return (
    <div>
      <div className="stat-grid">
        <div className="stat-card"><div className="stat-label">Łącznie zadań</div><div className="stat-value">{tasks.length}</div><div className="stat-sub">{active.length} aktywnych · {done.length} zakończonych</div></div>
        <div className="stat-card" style={{borderLeft:`3px solid var(--red)`}}><div className="stat-label">Przeterminowane</div><div className="stat-value" style={{color:"var(--red)"}}>{overdue.length}</div><div className="stat-sub">{blocked.length} zablokowanych</div></div>
        <div className="stat-card" style={{borderLeft:`3px solid var(--yellow)`}}><div className="stat-label">Zbliżający się deadline</div><div className="stat-value" style={{color:"var(--yellow)"}}>{approaching.length}</div><div className="stat-sub">W ciągu 2 dni</div></div>
        <div className="stat-card" style={{borderLeft:`3px solid var(--green)`}}><div className="stat-label">Wskaźnik realizacji</div><div className="stat-value" style={{color:"var(--green)"}}>{tasks.length?Math.round(done.length/tasks.length*100):0}%</div><div className="stat-sub">Średni czas: {avgTime} dni</div></div>
      </div>

      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16,marginBottom:20}}>
        <div className="stat-card">
          <div className="stat-label" style={{marginBottom:12}}>Rozkład statusów</div>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart><Pie data={statusData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value" paddingAngle={2} label={({name,value})=>`${name}: ${value}`}>
              {statusData.map((e,i)=><Cell key={i} fill={e.color}/>)}
            </Pie><Tooltip/></PieChart>
          </ResponsiveContainer>
        </div>
        <div className="stat-card">
          <div className="stat-label" style={{marginBottom:12}}>Obciążenie zespołu (h)</div>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={wlData} layout="vertical" margin={{left:10}}>
              <CartesianGrid strokeDasharray="3 3" stroke="#2A3A56"/>
              <XAxis type="number" tick={{fill:"#94A3B8",fontSize:10}} />
              <YAxis type="category" dataKey="name" tick={{fill:"#E2E8F0",fontSize:11}} width={70}/>
              <Tooltip contentStyle={{background:"#1C2A42",border:"1px solid #2A3A56",borderRadius:8,fontSize:12}} />
              <Bar dataKey="remain" name="Pozostałe (h)" radius={[0,4,4,0]}>
                {wlData.map((e,i)=><Cell key={i} fill={e.util>100?"#EF4444":e.util>90?"#F97316":e.util>70?"#EAB308":"#22C55E"}/>)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
        <div className="stat-card">
          <div className="stat-label" style={{marginBottom:12}}>Wg kategorii</div>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={catData} margin={{left:0}}>
              <CartesianGrid strokeDasharray="3 3" stroke="#2A3A56"/>
              <XAxis dataKey="name" tick={{fill:"#94A3B8",fontSize:9}} angle={-30} textAnchor="end" height={50}/>
              <YAxis tick={{fill:"#94A3B8",fontSize:10}} allowDecimals={false}/>
              <Tooltip contentStyle={{background:"#1C2A42",border:"1px solid #2A3A56",borderRadius:8,fontSize:12}}/>
              <Bar dataKey="value" name="Zadania" radius={[4,4,0,0]}>
                {catData.map((e,i)=><Cell key={i} fill={e.color}/>)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="stat-card">
          <div className="stat-label" style={{marginBottom:12}}>Wg priorytetu (aktywne)</div>
          <ResponsiveContainer width="100%" height={180}>
            <PieChart><Pie data={prioData.filter(p=>p.value>0)} cx="50%" cy="50%" outerRadius={70} dataKey="value" label={({name,value})=>`${name}: ${value}`}>
              {prioData.map((e,i)=><Cell key={i} fill={e.color}/>)}
            </Pie><Tooltip/></PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

// ── KANBAN BOARD ──
function KanbanView({ tasks, team, onUpdateTask, onEditTask, onDeleteTask, onAddTask }) {
  const [dragId, setDragId] = useState(null);
  const [overCol, setOverCol] = useState(null);
  const [groupBy, setGroupBy] = useState("none");
  const [filterAssignee, setFilterAssignee] = useState("");
  const [filterPriority, setFilterPriority] = useState("");

  const columns = ["Do zrobienia","W trakcie","Do weryfikacji","Zakończone","Zablokowane"];
  const teamSize = team.length;
  const wipLimits = {"W trakcie":Math.ceil(teamSize*0.8),"Do weryfikacji":Math.ceil(teamSize*0.4)};

  let filtered = tasks;
  if (filterAssignee) filtered = filtered.filter(t=>t.assignee===filterAssignee);
  if (filterPriority) filtered = filtered.filter(t=>t.priority===filterPriority);

  const getMember = id => team.find(m=>m.id===id);

  const handleDrop = (status) => {
    if (dragId) {
      const task = tasks.find(t=>t.id===dragId);
      if (task && task.status !== status) {
        const upd = {...task, status};
        if (status === "Zakończone") { upd.doneDate = todayStr; upd.progress = 100; }
        if (status !== "Zakończone") upd.doneDate = "";
        onUpdateTask(upd);
      }
    }
    setDragId(null);
    setOverCol(null);
  };

  return (
    <div>
      <div className="filter-bar">
        <button className="btn btn-primary btn-sm" onClick={onAddTask}><PlusIcon size={14}/> Nowe zadanie</button>
        <Dropdown value={filterAssignee} onChange={setFilterAssignee} allowEmpty placeholder="Wszyscy" small
          options={team.map(t=>({value:t.id,label:t.name}))} />
        <Dropdown value={filterPriority} onChange={setFilterPriority} allowEmpty placeholder="Priorytet" small options={PRIORITIES} />
        <Dropdown value={groupBy} onChange={setGroupBy} small options={[
          {value:"none",label:"Bez grupowania"},{value:"priority",label:"Wg priorytetu"},{value:"category",label:"Wg kategorii"}
        ]} />
      </div>

      <div className="kanban">
        {columns.map(col => {
          const colTasks = filtered.filter(t=>t.status===col);
          const meta = STATUS_META[col];
          const wip = wipLimits[col];
          const overWip = wip && colTasks.length > wip;

          return (
            <div key={col} className="kanban-col"
              onDragOver={e=>{e.preventDefault(); setOverCol(col);}}
              onDragLeave={()=>setOverCol(null)}
              onDrop={()=>handleDrop(col)}>
              <div className="kanban-col-header">
                <span className="kanban-col-title" style={{color:meta.col}}>{meta.icon} {col}</span>
                <span className="kanban-col-count" style={{
                  background: overWip ? "#ef444430" : meta.bg,
                  color: overWip ? "var(--red)" : meta.col
                }}>
                  {colTasks.length}{wip ? `/${wip}` : ""}
                </span>
              </div>
              <div className="kanban-col-body">
                {overCol===col && dragId && <div className="kanban-drop-zone active"/>}
                {colTasks.length === 0 && !dragId && (
                  <div className="empty" style={{padding:20}}><div className="empty-text" style={{fontSize:11}}>Brak zadań</div></div>
                )}
                {colTasks.map(task => {
                  const member = getMember(task.assignee);
                  const isOverdue = task.dueDate && new Date(task.dueDate) < today && task.status !== "Zakończone";
                  const isApproaching = task.dueDate && !isOverdue && daysBetween(todayStr, task.dueDate) <= 2 && task.status !== "Zakończone";

                  return (
                    <div key={task.id} className={`kanban-card ${dragId===task.id?"dragging":""}`}
                      draggable onDragStart={()=>setDragId(task.id)} onDragEnd={()=>{setDragId(null);setOverCol(null);}}
                      style={{borderLeft:`3px solid ${PRIO_META[task.priority]?.col||"var(--border)"}`}}>
                      <div className="kanban-card-actions">
                        <button className="btn-icon" onClick={()=>onEditTask(task)} title="Edytuj"><EditIcon size={13}/></button>
                        <button className="btn-icon" onClick={()=>onDeleteTask(task)} title="Usuń" style={{color:"var(--red)"}}><XIcon size={13}/></button>
                      </div>
                      <div className="kanban-card-title">{task.title}</div>
                      <div style={{display:"flex",gap:4,flexWrap:"wrap",marginBottom:4}}>
                        {task.category && <span className="tag" style={{background:(CAT_COLORS[task.category]||"#64748B")+"18",color:CAT_COLORS[task.category]||"#64748B"}}>{task.category}</span>}
                        {task.deadlineType === "DEADLINE" && <span className="tag" style={{background:"#ef444420",color:"var(--red)"}}>DEADLINE</span>}
                      </div>
                      <div className="progress-bar">
                        <div className="progress-fill" style={{width:`${task.progress}%`,background:meta.col}}/>
                      </div>
                      <div className="kanban-card-meta">
                        <span>
                          {task.progress}%
                          {task.estimated > 0 && ` · ${Math.round(task.estimated*(1-task.progress/100)*10)/10}h`}
                        </span>
                        <span style={{display:"flex",alignItems:"center",gap:6}}>
                          {task.dueDate && (
                            <span style={{color: isOverdue?"var(--red)": isApproaching?"var(--yellow)":"var(--text3)"}}>
                              {fmtDate(task.dueDate)}
                            </span>
                          )}
                          {member && <div className="avatar avatar-sm" style={{background:member.color}}>{member.avatar}</div>}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── TASK LIST (TABLE) ──
function TaskListView({ tasks, team, onEditTask, onDeleteTask, onAddTask, onUpdateTask }) {
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState("dueDate");
  const [sortDir, setSortDir] = useState("asc");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterCat, setFilterCat] = useState("");

  const getMember = id => team.find(m=>m.id===id);

  const toggleSort = (key) => {
    if (sortKey === key) setSortDir(d=>d==="asc"?"desc":"asc");
    else { setSortKey(key); setSortDir("asc"); }
  };

  const filtered = useMemo(() => {
    let f = [...tasks];
    if (search) {
      const s = search.toLowerCase();
      f = f.filter(t => t.title.toLowerCase().includes(s) || t.id.toLowerCase().includes(s) || t.tags.some(tg=>tg.toLowerCase().includes(s)));
    }
    if (filterStatus) f = f.filter(t=>t.status===filterStatus);
    if (filterCat) f = f.filter(t=>t.category===filterCat);
    f.sort((a,b) => {
      let va = a[sortKey], vb = b[sortKey];
      if (sortKey === "dueDate" || sortKey === "startDate") {
        va = va ? new Date(va).getTime() : Infinity;
        vb = vb ? new Date(vb).getTime() : Infinity;
      }
      if (typeof va === "number" && typeof vb === "number") return sortDir==="asc"? va-vb : vb-va;
      return sortDir==="asc"? String(va||"").localeCompare(String(vb||"")) : String(vb||"").localeCompare(String(va||""));
    });
    return f;
  }, [tasks, search, filterStatus, filterCat, sortKey, sortDir]);

  const SortTh = ({k, children}) => (
    <th style={{cursor:"pointer",userSelect:"none"}} onClick={()=>toggleSort(k)}>
      {children} {sortKey===k ? (sortDir==="asc"?"↑":"↓") : ""}
    </th>
  );

  return (
    <div>
      <div className="filter-bar">
        <button className="btn btn-primary btn-sm" onClick={onAddTask}><PlusIcon size={14}/> Nowe zadanie</button>
        <div className="search-box">
          <SearchIcon size={14} color="var(--text3)"/>
          <input className="input input-sm" placeholder="Szukaj zadania..." value={search} onChange={e=>setSearch(e.target.value)} style={{width:200,paddingLeft:32}} />
        </div>
        <Dropdown value={filterStatus} onChange={setFilterStatus} allowEmpty placeholder="Status" small options={STATUSES} />
        <Dropdown value={filterCat} onChange={setFilterCat} allowEmpty placeholder="Kategoria" small options={CATEGORIES} />
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <SortTh k="id">ID</SortTh>
              <SortTh k="title">Zadanie</SortTh>
              <SortTh k="assignee">Przypisany</SortTh>
              <SortTh k="status">Status</SortTh>
              <SortTh k="priority">Priorytet</SortTh>
              <SortTh k="dueDate">Termin</SortTh>
              <th>Postęp</th>
              <SortTh k="estimated">Szac. (h)</SortTh>
              <th style={{width:80}}>Akcje</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(task => {
              const member = getMember(task.assignee);
              const isOverdue = task.dueDate && new Date(task.dueDate) < today && task.status !== "Zakończone";
              const prio = PRIO_META[task.priority];
              return (
                <tr key={task.id}>
                  <td style={{fontFamily:"monospace",fontSize:11,color:"var(--text3)"}}>{task.id}</td>
                  <td>
                    <div style={{fontWeight:600,fontSize:12.5}}>{task.title}</div>
                    <div style={{display:"flex",gap:3,marginTop:3}}>
                      {task.category && <span className="tag" style={{background:(CAT_COLORS[task.category]||"#64748B")+"18",color:CAT_COLORS[task.category]||"#64748B"}}>{task.category}</span>}
                      {task.deadlineType==="DEADLINE" && <span className="tag" style={{background:"#ef444420",color:"var(--red)",fontSize:9}}>DL</span>}
                    </div>
                  </td>
                  <td>
                    {member && (
                      <div style={{display:"flex",alignItems:"center",gap:6}}>
                        <div className="avatar avatar-sm" style={{background:member.color}}>{member.avatar}</div>
                        <span style={{fontSize:12}}>{member.name.split(" ")[0]}</span>
                      </div>
                    )}
                  </td>
                  <td><span className="chip" style={{background:STATUS_META[task.status]?.bg,color:STATUS_META[task.status]?.col}}>{STATUS_META[task.status]?.icon} {task.status}</span></td>
                  <td><span className="chip" style={{background:prio?.bg,color:prio?.col}}>{prio?.icon} {task.priority}</span></td>
                  <td style={{color:isOverdue?"var(--red)":"var(--text)",fontWeight:isOverdue?600:400}}>
                    {task.dueDate ? fmtDate(task.dueDate) : "—"}
                    {isOverdue && " ⚠"}
                  </td>
                  <td>
                    <div style={{display:"flex",alignItems:"center",gap:6}}>
                      <div className="progress-bar" style={{flex:1,height:5}}>
                        <div className="progress-fill" style={{width:`${task.progress}%`,background:STATUS_META[task.status]?.col||"var(--blue)"}} />
                      </div>
                      <span style={{fontSize:11,minWidth:30,textAlign:"right"}}>{task.progress}%</span>
                    </div>
                  </td>
                  <td style={{textAlign:"center"}}>{task.estimated||"—"}</td>
                  <td>
                    <div style={{display:"flex",gap:2}}>
                      <button className="btn-icon" onClick={()=>onEditTask(task)} title="Edytuj"><EditIcon size={14}/></button>
                      <button className="btn-icon" onClick={()=>onDeleteTask(task)} title="Usuń" style={{color:"var(--red)"}}><XIcon size={14} color="var(--red)"/></button>
                      {task.status !== "Zakończone" && (
                        <button className="btn-icon" title="Oznacz jako zakończone"
                          onClick={()=>onUpdateTask({...task, status:"Zakończone", doneDate:todayStr, progress:100})}
                          style={{color:"var(--green)"}}><CheckIcon size={14} color="var(--green)"/></button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr><td colSpan={9}><div className="empty"><div className="empty-icon">🔍</div><div className="empty-text">Brak pasujących zadań</div></div></td></tr>
            )}
          </tbody>
        </table>
      </div>
      <div style={{marginTop:8,fontSize:11,color:"var(--text3)"}}>
        Wyświetlono {filtered.length} z {tasks.length} zadań
      </div>
    </div>
  );
}

// ── TIMELINE ──
function TimelineView({ tasks, team, onEditTask }) {
  const [zoom, setZoom] = useState("week");
  const active = tasks.filter(t => t.startDate && t.dueDate && t.status !== "Zakończone");

  // Date range: 4 weeks around today
  const rangeStart = new Date(today); rangeStart.setDate(rangeStart.getDate() - 7);
  const rangeEnd = new Date(today); rangeEnd.setDate(rangeEnd.getDate() + 35);

  const days = [];
  const d = new Date(rangeStart);
  while (d <= rangeEnd) {
    days.push(new Date(d));
    d.setDate(d.getDate() + 1);
  }

  const dayWidth = zoom === "day" ? 48 : zoom === "week" ? 36 : 14;

  const getOffset = (date) => {
    const diff = daysBetween(rangeStart, new Date(date));
    return Math.max(0, diff) * dayWidth;
  };
  const getWidth = (start, end) => {
    const s = new Date(start) < rangeStart ? rangeStart : new Date(start);
    const e = new Date(end) > rangeEnd ? rangeEnd : new Date(end);
    return Math.max(dayWidth, daysBetween(s, e) * dayWidth);
  };

  const getMember = id => team.find(m=>m.id===id);

  return (
    <div>
      <div className="filter-bar">
        <span style={{fontSize:12,color:"var(--text2)"}}>Zoom:</span>
        {["day","week","month"].map(z => (
          <button key={z} className={`btn btn-sm ${zoom===z?"btn-primary":"btn-ghost"}`}
            onClick={()=>setZoom(z)}>
            {z==="day"?"Dzień":z==="week"?"Tydzień":"Miesiąc"}
          </button>
        ))}
        <span style={{fontSize:11,color:"var(--text3)",marginLeft:8}}>{active.length} zadań na osi czasu</span>
      </div>

      <div className="stat-card" style={{padding:0,overflow:"hidden"}}>
        <div className="tl-container" style={{overflowX:"auto"}}>
          {/* Header */}
          <div className="tl-header">
            <div className="tl-label-col">Zadanie</div>
            <div className="tl-dates" style={{minWidth:days.length*dayWidth}}>
              {days.map((day,i) => {
                const isToday = day.toDateString() === today.toDateString();
                const isWeekend = day.getDay() === 0 || day.getDay() === 6;
                return (
                  <div key={i} className={`tl-date ${isToday?"today":""} ${isWeekend?"weekend":""}`} style={{minWidth:dayWidth}}>
                    {zoom !== "month" && <div>{day.getDate()}</div>}
                    {zoom !== "month" && <div>{day.toLocaleDateString("pl-PL",{weekday:"short"}).substring(0,2)}</div>}
                    {zoom === "month" && i % 7 === 0 && <div style={{fontSize:8}}>{day.getDate()}/{day.getMonth()+1}</div>}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Rows */}
          {active.map(task => {
            const member = getMember(task.assignee);
            const prio = PRIO_META[task.priority];
            const isOverdue = task.dueDate && new Date(task.dueDate) < today;
            const barLeft = getOffset(task.startDate);
            const barW = getWidth(task.startDate, task.dueDate);

            return (
              <div key={task.id} className="tl-row" style={{cursor:"pointer"}} onClick={()=>onEditTask(task)}>
                <div className="tl-row-label">
                  {member && <div className="avatar avatar-sm" style={{background:member.color}}>{member.avatar}</div>}
                  <span style={{overflow:"hidden",textOverflow:"ellipsis"}}>{task.title}</span>
                </div>
                <div className="tl-row-bars" style={{minWidth:days.length*dayWidth}}>
                  {/* Today line */}
                  <div className="tl-today-line" style={{left:getOffset(todayStr)}}/>
                  {/* Task bar */}
                  <div className="tl-bar" style={{
                    left:barLeft, width:barW,
                    background: isOverdue ? `linear-gradient(90deg, ${prio?.col||"var(--blue)"}, var(--red))` : (prio?.col||"var(--blue)"),
                    opacity: task.progress >= 100 ? 0.5 : 0.85
                  }}>
                    {barW > 60 && `${task.progress}%`}
                  </div>
                  {/* Progress overlay */}
                  {task.progress > 0 && task.progress < 100 && (
                    <div style={{
                      position:"absolute", left:barLeft, width:barW * task.progress / 100, height:20, top:4,
                      background:"rgba(255,255,255,.12)", borderRadius:"4px 0 0 4px", pointerEvents:"none"
                    }}/>
                  )}
                </div>
              </div>
            );
          })}

          {active.length === 0 && (
            <div className="empty" style={{padding:32}}>
              <div className="empty-icon">📅</div>
              <div className="empty-text">Brak zadań z datami na osi czasu</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── WORKLOAD ──
function WorkloadView({ tasks, team, onEditTask }) {
  const active = tasks.filter(t=>t.status!=="Zakończone");

  const data = team.map(m => {
    const memberTasks = active.filter(t=>t.assignee===m.id);
    const remain = memberTasks.reduce((s,t) => s + t.estimated * (1 - t.progress/100), 0);
    const util = m.hours > 0 ? (remain / m.hours * 100) : 0;
    const ragColor = util > 100 ? "var(--red)" : util > 90 ? "var(--orange)" : util > 70 ? "var(--yellow)" : "var(--green)";
    const ragLabel = util > 100 ? "Przeciążony" : util > 90 ? "Na granicy" : util > 70 ? "Optymalnie" : "Dostępny";
    return { ...m, tasks: memberTasks, remain: Math.round(remain*10)/10, util: Math.round(util), ragColor, ragLabel };
  }).sort((a,b) => b.util - a.util);

  const teamTotal = data.reduce((s,d) => s + d.remain, 0);
  const teamCap = data.reduce((s,d) => s + d.hours, 0);
  const teamUtil = teamCap > 0 ? Math.round(teamTotal / teamCap * 100) : 0;

  return (
    <div>
      <div className="stat-grid" style={{gridTemplateColumns:"repeat(3,1fr)"}}>
        <div className="stat-card"><div className="stat-label">Łączne obciążenie</div><div className="stat-value">{Math.round(teamTotal)}h</div><div className="stat-sub">z {teamCap}h pojemności</div></div>
        <div className="stat-card"><div className="stat-label">Wykorzystanie zespołu</div><div className="stat-value" style={{color:teamUtil>100?"var(--red)":teamUtil>80?"var(--yellow)":"var(--green)"}}>{teamUtil}%</div><div className="stat-sub">Cel: 70–80%</div></div>
        <div className="stat-card"><div className="stat-label">Przeciążeni</div><div className="stat-value" style={{color:"var(--red)"}}>{data.filter(d=>d.util>100).length}</div><div className="stat-sub">z {team.length} osób</div></div>
      </div>

      <div className="stat-card" style={{padding:"16px 20px"}}>
        {data.map(d => (
          <div key={d.id} className="wl-row">
            <div className="wl-name" style={{display:"flex",alignItems:"center",gap:8}}>
              <div className="avatar" style={{background:d.color}}>{d.avatar}</div>
              <div>
                <div style={{fontWeight:600,fontSize:13}}>{d.name}</div>
                <div style={{fontSize:10,color:"var(--text3)"}}>{d.role} · {d.hours}h/tydz</div>
              </div>
            </div>
            <div className="wl-bar-wrap">
              <div className="wl-bar-fill" style={{width:`${Math.min(d.util,150)}%`,background:d.ragColor}} />
              <div className="wl-bar-limit" style={{left:"100%"}} />
              {/* 70% mark */}
              <div style={{position:"absolute",top:0,bottom:0,left:"70%",width:1,background:"var(--green)",opacity:.3}} />
              {/* 90% mark */}
              <div style={{position:"absolute",top:0,bottom:0,left:"90%",width:1,background:"var(--orange)",opacity:.3}} />
            </div>
            <div className="wl-pct" style={{color:d.ragColor}}>{d.util}%</div>
            <div className="wl-hours">{d.remain}h / {d.hours}h</div>
            <span className="chip" style={{background:d.ragColor+"18",color:d.ragColor,fontSize:10,minWidth:80,justifyContent:"center"}}>{d.ragLabel}</span>
          </div>
        ))}
      </div>

      <div style={{marginTop:16}}>
        <h3 style={{fontSize:14,fontWeight:600,marginBottom:12,color:"var(--text2)"}}>Zadania osób przeciążonych</h3>
        {data.filter(d=>d.util>90).map(d => (
          <div key={d.id} style={{marginBottom:12}}>
            <div style={{fontSize:12,fontWeight:600,color:d.ragColor,marginBottom:6}}>
              {d.name} — {d.util}% ({d.remain}h / {d.hours}h)
            </div>
            {d.tasks.sort((a,b)=>{
              const pa = PRIORITIES.indexOf(a.priority), pb = PRIORITIES.indexOf(b.priority);
              return pa - pb;
            }).map(t=>(
              <div key={t.id} style={{display:"flex",alignItems:"center",gap:8,padding:"4px 0",fontSize:12,cursor:"pointer"}}
                onClick={()=>onEditTask(t)}>
                <span className="chip" style={{background:PRIO_META[t.priority]?.bg,color:PRIO_META[t.priority]?.col,fontSize:10}}>{PRIO_META[t.priority]?.icon}</span>
                <span style={{flex:1}}>{t.title}</span>
                <span style={{color:"var(--text3)"}}>{Math.round(t.estimated*(1-t.progress/100)*10)/10}h poz.</span>
                <span style={{color:t.dueDate && new Date(t.dueDate)<today?"var(--red)":"var(--text3)"}}>{fmtDate(t.dueDate)}</span>
              </div>
            ))}
          </div>
        ))}
        {data.filter(d=>d.util>90).length === 0 && (
          <div className="empty" style={{padding:24}}>
            <div className="empty-text" style={{color:"var(--green)"}}>✓ Nikt nie jest przeciążony</div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── ALERTS ──
function AlertsView({ tasks, team, onEditTask }) {
  const active = tasks.filter(t=>t.status!=="Zakończone");

  const alerts = [];

  // Overdue
  active.filter(t=>t.dueDate && new Date(t.dueDate)<today).forEach(t=>{
    const days = daysBetween(t.dueDate, todayStr);
    alerts.push({
      type:"overdue", severity: days>=7?"critical":days>=3?"high":"medium",
      task:t, icon:"🔴", color:"var(--red)",
      title:`Przeterminowane: ${t.title}`,
      desc:`${days} dni po terminie (${fmtDate(t.dueDate)}) · ${t.deadlineType}`,
      sort: -days
    });
  });

  // Approaching
  active.filter(t=>{
    if(!t.dueDate) return false;
    const d = daysBetween(todayStr, t.dueDate);
    return d>=0 && d<=2;
  }).forEach(t=>{
    const d = daysBetween(todayStr, t.dueDate);
    alerts.push({
      type:"approaching", severity:"medium", task:t, icon:"🟡", color:"var(--yellow)",
      title:`Zbliżający się deadline: ${t.title}`,
      desc:`${d===0?"Dziś!":d+" dni"} do terminu (${fmtDate(t.dueDate)}) · Postęp: ${t.progress}%`,
      sort: d
    });
  });

  // Blocked
  active.filter(t=>t.status==="Zablokowane").forEach(t=>{
    alerts.push({
      type:"blocked", severity:"high", task:t, icon:"⊘", color:"var(--orange)",
      title:`Zablokowane: ${t.title}`,
      desc:t.dependency ? `Blokowane przez ${t.dependency}` : "Zadanie zablokowane",
      sort: 0
    });
  });

  // Stale (in progress > 3 days no update implied by low progress)
  active.filter(t=>t.status==="W trakcie" && t.progress<=10 && t.startDate && daysBetween(t.startDate, todayStr)>5).forEach(t=>{
    alerts.push({
      type:"stale", severity:"low", task:t, icon:"💤", color:"var(--text3)",
      title:`Brak postępu: ${t.title}`,
      desc:`W trakcie od ${fmtDate(t.startDate)} · Postęp: ${t.progress}%`,
      sort: 10
    });
  });

  // Capacity
  const overloaded = team.filter(m=>{
    const remain = active.filter(t=>t.assignee===m.id).reduce((s,t)=>s+t.estimated*(1-t.progress/100),0);
    return m.hours > 0 && (remain/m.hours*100) > 100;
  });
  overloaded.forEach(m=>{
    const remain = active.filter(t=>t.assignee===m.id).reduce((s,t)=>s+t.estimated*(1-t.progress/100),0);
    alerts.push({
      type:"capacity", severity:"high", task:null, icon:"🔥", color:"var(--red)",
      title:`Przeciążenie: ${m.name}`,
      desc:`${Math.round(remain)}h przypisanych / ${m.hours}h pojemności (${Math.round(remain/m.hours*100)}%)`,
      sort: 5
    });
  });

  const sevOrder = {critical:0,high:1,medium:2,low:3};
  alerts.sort((a,b) => sevOrder[a.severity] - sevOrder[b.severity] || a.sort - b.sort);

  return (
    <div>
      <div className="stat-grid" style={{gridTemplateColumns:"repeat(4,1fr)"}}>
        <div className="stat-card" style={{borderLeft:"3px solid var(--red)"}}><div className="stat-label">Przeterminowane</div><div className="stat-value" style={{color:"var(--red)"}}>{alerts.filter(a=>a.type==="overdue").length}</div></div>
        <div className="stat-card" style={{borderLeft:"3px solid var(--yellow)"}}><div className="stat-label">Zbliżający się DL</div><div className="stat-value" style={{color:"var(--yellow)"}}>{alerts.filter(a=>a.type==="approaching").length}</div></div>
        <div className="stat-card" style={{borderLeft:"3px solid var(--orange)"}}><div className="stat-label">Zablokowane</div><div className="stat-value" style={{color:"var(--orange)"}}>{alerts.filter(a=>a.type==="blocked").length}</div></div>
        <div className="stat-card" style={{borderLeft:"3px solid var(--red)"}}><div className="stat-label">Przeciążeni</div><div className="stat-value" style={{color:"var(--red)"}}>{overloaded.length}</div></div>
      </div>

      {alerts.length === 0 ? (
        <div className="empty"><div className="empty-icon">✅</div><div className="empty-text">Brak aktywnych alertów — wszystko w porządku!</div></div>
      ) : (
        alerts.map((a,i) => (
          <div key={i} className="alert-item" style={{cursor:a.task?"pointer":"default",borderLeft:`3px solid ${a.color}`}}
            onClick={()=>a.task && onEditTask(a.task)}>
            <div className="alert-icon" style={{background:a.color+"18",fontSize:16}}>{a.icon}</div>
            <div className="alert-content">
              <div className="alert-title">{a.title}</div>
              <div className="alert-desc">{a.desc}</div>
              {a.task && <div className="alert-time">
                {a.task.assignee && team.find(m=>m.id===a.task.assignee)?.name} · {a.task.priority} · {a.task.category}
              </div>}
            </div>
            <span className="chip" style={{
              background:a.severity==="critical"?"#ef444430":a.severity==="high"?"#f9731630":a.severity==="medium"?"#eab30830":"#94a3b830",
              color:a.severity==="critical"?"var(--red)":a.severity==="high"?"var(--orange)":a.severity==="medium"?"var(--yellow)":"var(--text3)",
              fontSize:10
            }}>
              {a.severity==="critical"?"KRYTYCZNY":a.severity==="high"?"WYSOKI":a.severity==="medium"?"ŚREDNI":"NISKI"}
            </span>
          </div>
        ))
      )}
    </div>
  );
}

// ── TEAM MANAGEMENT ──
function TeamView({ team, tasks, onEditMember, onDeleteMember, onAddMember }) {
  const active = tasks.filter(t=>t.status!=="Zakończone");

  return (
    <div>
      <div className="filter-bar">
        <button className="btn btn-primary btn-sm" onClick={onAddMember}><PlusIcon size={14}/> Nowa osoba</button>
        <span style={{fontSize:11,color:"var(--text3)"}}>{team.length} członków zespołu</span>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th></th>
              <th>Imię i nazwisko</th>
              <th>Email</th>
              <th>Rola</th>
              <th>Pojemność</th>
              <th>Zadania</th>
              <th>Obciążenie</th>
              <th>Wykorzystanie</th>
              <th style={{width:80}}>Akcje</th>
            </tr>
          </thead>
          <tbody>
            {team.map(m => {
              const memberTasks = active.filter(t=>t.assignee===m.id);
              const remain = memberTasks.reduce((s,t)=>s+t.estimated*(1-t.progress/100),0);
              const util = m.hours > 0 ? Math.round(remain/m.hours*100) : 0;
              const ragColor = util > 100 ? "var(--red)" : util > 90 ? "var(--orange)" : util > 70 ? "var(--yellow)" : "var(--green)";
              const hasActiveTasks = memberTasks.length > 0;

              return (
                <tr key={m.id}>
                  <td><div className="avatar" style={{background:m.color}}>{m.avatar}</div></td>
                  <td style={{fontWeight:600}}>{m.name}</td>
                  <td style={{fontSize:11,color:"var(--text2)"}}>{m.email||"—"}</td>
                  <td><span className="chip" style={{background:"var(--blue)18",color:"var(--blue)"}}>{m.role}</span></td>
                  <td>{m.hours}h / tydzień</td>
                  <td>{memberTasks.length} aktywnych</td>
                  <td>{Math.round(remain*10)/10}h</td>
                  <td>
                    <div style={{display:"flex",alignItems:"center",gap:8}}>
                      <div className="progress-bar" style={{flex:1,height:6}}>
                        <div className="progress-fill" style={{width:`${Math.min(util,100)}%`,background:ragColor}}/>
                      </div>
                      <span style={{fontSize:12,fontWeight:700,color:ragColor,minWidth:40,textAlign:"right"}}>{util}%</span>
                    </div>
                  </td>
                  <td>
                    <div style={{display:"flex",gap:2}}>
                      <button className="btn-icon" onClick={()=>onEditMember(m)} title="Edytuj"><EditIcon size={14}/></button>
                      <button className="btn-icon" onClick={()=>onDeleteMember(m)} title="Usuń"
                        style={{color:hasActiveTasks?"var(--text3)":"var(--red)",opacity:hasActiveTasks?.4:1}}
                        disabled={hasActiveTasks}><XIcon size={14} color={hasActiveTasks?"var(--text3)":"var(--red)"}/></button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}


// ══════════════════════════════════════════════════════════════
// NOTIFICATION SYSTEM
// ══════════════════════════════════════════════════════════════

const NOTIF_TYPES = {
  task_created: { icon:"➕", label:"Nowe zadanie", color:"var(--green)" },
  task_updated: { icon:"✏️", label:"Zmiana w zadaniu", color:"var(--blue)" },
  task_status:  { icon:"🔄", label:"Zmiana statusu", color:"var(--blue)" },
  task_assigned:{ icon:"👤", label:"Przypisanie", color:"var(--purple)" },
  task_deleted: { icon:"🗑️", label:"Usunięcie zadania", color:"var(--red)" },
  task_done:    { icon:"✅", label:"Zakończone", color:"var(--green)" },
  deadline_change:{ icon:"📅", label:"Zmiana terminu", color:"var(--yellow)" },
  member_added: { icon:"👋", label:"Nowy członek", color:"var(--green)" },
  member_updated:{ icon:"✏️", label:"Zmiana danych", color:"var(--blue)" },
  member_removed:{ icon:"👋", label:"Usunięcie z zespołu", color:"var(--red)" },
};

async function sendNotification({ to, toName, type, subject, details, taskTitle, taskId }) {
  const payload = { to, toName, type, subject, details, taskTitle, taskId, timestamp: new Date().toISOString() };
  try {
    const res = await fetch("/api/notify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    return { success: res.ok, ...data, ...payload };
  } catch (err) {
    return { success: false, error: err.message, ...payload };
  }
}

function buildRecipients(task, team, { oldAssignee, notifyManagers = false } = {}) {
  const recipients = [];
  // Assignee
  const assignee = team.find(m => m.id === task.assignee);
  if (assignee?.email) recipients.push(assignee);
  // Old assignee (if reassigned)
  if (oldAssignee && oldAssignee !== task.assignee) {
    const old = team.find(m => m.id === oldAssignee);
    if (old?.email) recipients.push(old);
  }
  // Managers (for critical/high priority or overdue)
  if (notifyManagers) {
    team.filter(m => m.role === "Kierownik" && m.email && !recipients.find(r => r.id === m.id))
      .forEach(m => recipients.push(m));
  }
  return recipients;
}

// Toast component
function ToastContainer({ toasts, onDismiss }) {
  if (!toasts.length) return null;
  return (
    <div style={{position:"fixed",bottom:20,right:20,zIndex:2000,display:"flex",flexDirection:"column",gap:8,maxWidth:380}}>
      {toasts.map(t => (
        <div key={t.id} style={{
          background:t.success?"var(--surface2)":"#ef444430",
          border:`1px solid ${t.success?"var(--border2)":"var(--red)"}`,
          borderRadius:10, padding:"12px 16px", display:"flex", alignItems:"flex-start", gap:10,
          animation:"slideUp .25s", boxShadow:"0 8px 24px rgba(0,0,0,.4)"
        }}>
          <span style={{fontSize:16}}>{NOTIF_TYPES[t.type]?.icon||"📧"}</span>
          <div style={{flex:1}}>
            <div style={{fontSize:12,fontWeight:600,color:"#f8fafc"}}>{t.success?"Powiadomienie wysłane":"Błąd wysyłki"}</div>
            <div style={{fontSize:11,color:"var(--text2)",marginTop:2}}>{t.toName}: {t.subject}</div>
            {!t.success && <div style={{fontSize:10,color:"var(--red)",marginTop:2}}>{t.error}</div>}
          </div>
          <button className="btn-icon" onClick={()=>onDismiss(t.id)} style={{marginTop:-2}}><XIcon size={14}/></button>
        </div>
      ))}
    </div>
  );
}

// Notification log view
function NotificationLogView({ logs }) {
  if (!logs.length) return (
    <div className="empty"><div className="empty-icon">📧</div>
      <div className="empty-text">Brak wysłanych powiadomień</div>
    </div>
  );

  return (
    <div>
      <div style={{marginBottom:12,fontSize:12,color:"var(--text3)"}}>
        Łącznie: {logs.length} powiadomień · Wysłane: {logs.filter(l=>l.success).length} · Błędy: {logs.filter(l=>!l.success).length}
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Czas</th><th>Typ</th><th>Odbiorca</th><th>Temat</th><th>Status</th></tr></thead>
          <tbody>
            {[...logs].reverse().map((l,i) => {
              const meta = NOTIF_TYPES[l.type] || {};
              return (
                <tr key={i}>
                  <td style={{fontSize:11,color:"var(--text3)",whiteSpace:"nowrap"}}>
                    {new Date(l.timestamp).toLocaleString("pl-PL",{hour:"2-digit",minute:"2-digit",day:"2-digit",month:"2-digit"})}
                  </td>
                  <td><span className="chip" style={{background:(meta.color||"var(--blue)")+"18",color:meta.color||"var(--blue)",fontSize:10}}>
                    {meta.icon} {meta.label||l.type}
                  </span></td>
                  <td style={{fontSize:12}}>{l.toName} <span style={{color:"var(--text3)",fontSize:10}}>({l.to})</span></td>
                  <td style={{fontSize:12}}>{l.subject}</td>
                  <td>{l.success
                    ? <span style={{color:"var(--green)",fontSize:11}}>✓ Wysłano</span>
                    : <span style={{color:"var(--red)",fontSize:11}}>✗ {l.error||"Błąd"}</span>
                  }</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// MAIN APP
// ══════════════════════════════════════════════════════════════
export default function App() {
  const [tasks, setTasks] = useState(makeInitialTasks);
  const [team, setTeam] = useState(INITIAL_TEAM);
  const [view, setView] = useState("dashboard");

  // Task modals
  const [taskModal, setTaskModal] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [deleteTask, setDeleteTask] = useState(null);

  // Team modals
  const [memberModal, setMemberModal] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [deleteMember, setDeleteMember] = useState(null);

  // Notifications
  const [notifLogs, setNotifLogs] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [emailEnabled, setEmailEnabled] = useState(true);
  let toastIdRef = useRef(0);

  const addToast = (data) => {
    const id = ++toastIdRef.current;
    setToasts(p => [...p, { ...data, id }]);
    setTimeout(() => setToasts(p => p.filter(t => t.id !== id)), 5000);
  };

  const notify = async (recipients, type, subject, details, task = null) => {
    if (!emailEnabled) return;
    for (const r of recipients) {
      if (!r.email) continue;
      const result = await sendNotification({
        to: r.email, toName: r.name, type, subject, details,
        taskTitle: task?.title || "", taskId: task?.id || ""
      });
      setNotifLogs(p => [...p, result]);
      addToast(result);
    }
  };

  // ── TASK CRUD with notifications ──
  const handleSaveTask = async (task) => {
    const isNew = !tasks.find(t => t.id === task.id);
    const oldTask = tasks.find(t => t.id === task.id);

    setTasks(prev => {
      const idx = prev.findIndex(t => t.id === task.id);
      if (idx >= 0) { const next = [...prev]; next[idx] = task; return next; }
      return [...prev, task];
    });

    if (isNew) {
      // New task → notify assignee
      const recipients = buildRecipients(task, team, {
        notifyManagers: task.priority === "Krytyczny"
      });
      await notify(recipients, "task_created",
        `Nowe zadanie: ${task.title}`,
        `Przypisano Ci zadanie "${task.title}" [${task.id}]\nPriorytet: ${task.priority}\nTermin: ${task.dueDate || "brak"}\nKategoria: ${task.category || "—"}\nSzacowany czas: ${task.estimated}h`,
        task
      );
    } else if (oldTask) {
      // Edits — detect what changed
      const changes = [];
      if (oldTask.status !== task.status) changes.push(`Status: ${oldTask.status} → ${task.status}`);
      if (oldTask.priority !== task.priority) changes.push(`Priorytet: ${oldTask.priority} → ${task.priority}`);
      if (oldTask.dueDate !== task.dueDate) changes.push(`Termin: ${oldTask.dueDate || "brak"} → ${task.dueDate || "brak"}`);
      if (oldTask.assignee !== task.assignee) {
        const oldName = team.find(m => m.id === oldTask.assignee)?.name || "?";
        const newName = team.find(m => m.id === task.assignee)?.name || "?";
        changes.push(`Przypisany: ${oldName} → ${newName}`);
      }
      if (oldTask.progress !== task.progress) changes.push(`Postęp: ${oldTask.progress}% → ${task.progress}%`);
      if (oldTask.estimated !== task.estimated) changes.push(`Szacowane: ${oldTask.estimated}h → ${task.estimated}h`);

      if (changes.length > 0) {
        const isReassigned = oldTask.assignee !== task.assignee;
        const isDone = task.status === "Zakończone" && oldTask.status !== "Zakończone";
        const isStatusChange = oldTask.status !== task.status;
        const isDeadlineChange = oldTask.dueDate !== task.dueDate;

        const type = isDone ? "task_done" : isReassigned ? "task_assigned" : isDeadlineChange ? "deadline_change" : isStatusChange ? "task_status" : "task_updated";
        const recipients = buildRecipients(task, team, {
          oldAssignee: oldTask.assignee,
          notifyManagers: isDone || task.priority === "Krytyczny"
        });

        await notify(recipients, type,
          `${isDone ? "Zakończono" : "Zmiana w"}: ${task.title}`,
          `Zadanie "${task.title}" [${task.id}]\n\nZmiany:\n${changes.join("\n")}`,
          task
        );
      }
    }
  };

  const handleDeleteTask = async () => {
    if (deleteTask) {
      const recipients = buildRecipients(deleteTask, team);
      setTasks(prev => prev.filter(t => t.id !== deleteTask.id));
      await notify(recipients, "task_deleted",
        `Usunięto zadanie: ${deleteTask.title}`,
        `Zadanie "${deleteTask.title}" [${deleteTask.id}] zostało usunięte z systemu.`,
        deleteTask
      );
      setDeleteTask(null);
    }
  };

  const handleUpdateTask = async (task) => {
    const oldTask = tasks.find(t => t.id === task.id);
    setTasks(prev => { const next = [...prev]; const idx = next.findIndex(t => t.id === task.id); if (idx >= 0) next[idx] = task; return next; });

    // Quick status changes (drag & drop, complete button)
    if (oldTask && oldTask.status !== task.status) {
      const isDone = task.status === "Zakończone";
      const recipients = buildRecipients(task, team, {
        notifyManagers: isDone || task.priority === "Krytyczny"
      });
      await notify(recipients, isDone ? "task_done" : "task_status",
        `${isDone ? "Zakończono" : "Zmiana statusu"}: ${task.title}`,
        `Zadanie "${task.title}" [${task.id}]\nStatus: ${oldTask.status} → ${task.status}`,
        task
      );
    }
  };

  const openAddTask = () => { setEditingTask(null); setTaskModal(true); };
  const openEditTask = (task) => { setEditingTask(task); setTaskModal(true); };
  const openDeleteTask = (task) => { setDeleteTask(task); };

  // ── TEAM CRUD with notifications ──
  const handleSaveMember = async (member) => {
    const isNew = !team.find(m => m.id === member.id);

    setTeam(prev => {
      const idx = prev.findIndex(m => m.id === member.id);
      if (idx >= 0) { const next = [...prev]; next[idx] = member; return next; }
      return [...prev, member];
    });

    if (isNew && member.email) {
      await notify([member], "member_added",
        "Witamy w zespole!",
        `Cześć ${member.name}!\n\nZostałeś/aś dodany/a do zespołu w Task Manager.\nRola: ${member.role}\nPojemność: ${member.hours}h / tydzień\n\nLogowanie: dashboard dostępny pod adresem aplikacji.`
      );
    } else if (!isNew && member.email) {
      await notify([member], "member_updated",
        "Zaktualizowano Twoje dane",
        `Twoje dane w Task Manager zostały zaktualizowane.\nRola: ${member.role}\nPojemność: ${member.hours}h / tydzień`
      );
    }
  };

  const handleDeleteMember = async () => {
    if (deleteMember) {
      if (deleteMember.email) {
        await notify([deleteMember], "member_removed",
          "Usunięcie z zespołu",
          `${deleteMember.name}, Twoje konto zostało usunięte z Task Manager.`
        );
      }
      setTeam(prev => prev.filter(m => m.id !== deleteMember.id));
      setDeleteMember(null);
    }
  };

  const openAddMember = () => { setEditingMember(null); setMemberModal(true); };
  const openEditMember = (member) => { setEditingMember(member); setMemberModal(true); };
  const openDeleteMember = (member) => {
    const activeTasks = tasks.filter(t => t.assignee === member.id && t.status !== "Zakończone");
    if (activeTasks.length > 0) return;
    setDeleteMember(member);
  };

  // Active counts for sidebar
  const activeCount = tasks.filter(t => t.status !== "Zakończone").length;
  const overdueCount = tasks.filter(t => t.dueDate && new Date(t.dueDate) < today && t.status !== "Zakończone").length;
  const blockedCount = tasks.filter(t => t.status === "Zablokowane").length;

  const NAV = [
    { id:"dashboard", label:"Dashboard", icon:"📊" },
    { id:"kanban", label:"Kanban", icon:"🗂️" },
    { id:"tasks", label:"Lista zadań", icon:"📋" },
    { id:"timeline", label:"Timeline", icon:"📅" },
    { id:"workload", label:"Obciążenie", icon:"👥" },
    { id:"alerts", label:"Alerty", icon:"🔔", badge:overdueCount+blockedCount },
    { id:"team", label:"Zespół", icon:"⚙️" },
    { id:"notifications", label:"Powiadomienia", icon:"📧", badge:notifLogs.filter(l=>!l.success).length||undefined },
    { id:"scraper", label:"Web Scraper", icon:"🌐" },
    { id:"scraped-data", label:"Zebrane dane", icon:"📰" },
  ];

  const viewTitles = {
    dashboard:"Dashboard KPI", kanban:"Kanban Board", tasks:"Lista zadań",
    timeline:"Timeline / Gantt", workload:"Obciążenie zespołu", alerts:"Centrum alertów",
    team:"Zarządzanie zespołem", notifications:"Log powiadomień e-mail",
    scraper:"Web Scraper — Źródła", "scraped-data":"Zebrane dane i streszczenia"
  };

  return (
    <>
      <div className="app">
        {/* SIDEBAR */}
        <aside className="sidebar">
          <div className="sidebar-logo">
            <span style={{fontSize:18}}>⬡</span> Task Manager
          </div>
          <nav className="sidebar-nav">
            <div className="nav-section">Widoki</div>
            {NAV.map(n => (
              <div key={n.id} className={`nav-item ${view===n.id?"active":""}`} onClick={()=>setView(n.id)}>
                <span>{n.icon}</span>
                <span style={{flex:1}}>{n.label}</span>
                {n.badge > 0 && <span style={{
                  background:"var(--red)", color:"#fff", fontSize:10, fontWeight:700,
                  padding:"1px 6px", borderRadius:10, minWidth:18, textAlign:"center"
                }}>{n.badge}</span>}
              </div>
            ))}
            <div className="nav-section" style={{marginTop:12}}>Podsumowanie</div>
            <div style={{padding:"4px 12px",fontSize:11,color:"var(--text3)"}}>
              <div>Aktywnych: <strong style={{color:"var(--text)"}}>{activeCount}</strong></div>
              <div>Przeterminowanych: <strong style={{color:overdueCount?"var(--red)":"var(--text)"}}>{overdueCount}</strong></div>
              <div>Zespół: <strong style={{color:"var(--text)"}}>{team.length}</strong> osób</div>
            </div>
            <div className="nav-section" style={{marginTop:12}}>Ustawienia</div>
            <div style={{padding:"4px 12px"}}>
              <label style={{display:"flex",alignItems:"center",gap:8,fontSize:11,color:"var(--text2)",cursor:"pointer"}}>
                <input type="checkbox" checked={emailEnabled} onChange={e=>setEmailEnabled(e.target.checked)}
                  style={{accentColor:"var(--blue)"}} />
                Powiadomienia e-mail
              </label>
            </div>
          </nav>
        </aside>

        {/* MAIN */}
        <main className="main">
          <div className="topbar">
            <div className="topbar-title">{viewTitles[view]}</div>
            <div className="topbar-actions">
              {emailEnabled && (
                <span className="chip" style={{background:"var(--green)18",color:"var(--green)",fontSize:10}}>
                  📧 E-mail aktywny
                </span>
              )}
              <button className="btn btn-primary" onClick={openAddTask}>
                <PlusIcon size={14}/> Nowe zadanie
              </button>
            </div>
          </div>

          <div className="content">
            {view === "dashboard" && <DashboardView tasks={tasks} team={team} />}
            {view === "kanban" && <KanbanView tasks={tasks} team={team} onUpdateTask={handleUpdateTask} onEditTask={openEditTask} onDeleteTask={openDeleteTask} onAddTask={openAddTask} />}
            {view === "tasks" && <TaskListView tasks={tasks} team={team} onEditTask={openEditTask} onDeleteTask={openDeleteTask} onAddTask={openAddTask} onUpdateTask={handleUpdateTask} />}
            {view === "timeline" && <TimelineView tasks={tasks} team={team} onEditTask={openEditTask} />}
            {view === "workload" && <WorkloadView tasks={tasks} team={team} onEditTask={openEditTask} />}
            {view === "alerts" && <AlertsView tasks={tasks} team={team} onEditTask={openEditTask} />}
            {view === "team" && <TeamView team={team} tasks={tasks} onEditMember={openEditMember} onDeleteMember={openDeleteMember} onAddMember={openAddMember} />}
            {view === "notifications" && <NotificationLogView logs={notifLogs} />}
            {view === "scraper" && <ScraperView />}
            {view === "scraped-data" && <ScrapedDataView />}
          </div>
        </main>
      </div>

      {/* MODALS */}
      <TaskFormModal open={taskModal} onClose={()=>setTaskModal(false)} onSave={handleSaveTask}
        task={editingTask} team={team} tasks={tasks} />

      <MemberFormModal open={memberModal} onClose={()=>setMemberModal(false)} onSave={handleSaveMember}
        member={editingMember} />

      <ConfirmDialog open={!!deleteTask} onClose={()=>setDeleteTask(null)} onConfirm={handleDeleteTask}
        title="Usuń zadanie" message={`Czy na pewno chcesz usunąć zadanie "${deleteTask?.title}"? Tej operacji nie można cofnąć.`} danger />

      <ConfirmDialog open={!!deleteMember} onClose={()=>setDeleteMember(null)} onConfirm={handleDeleteMember}
        title="Usuń osobę" message={`Czy na pewno chcesz usunąć "${deleteMember?.name}" z zespołu?`} danger />

      {/* TOASTS */}
      <ToastContainer toasts={toasts} onDismiss={id => setToasts(p => p.filter(t => t.id !== id))} />
    </>
  );
}
