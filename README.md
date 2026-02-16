# Task Manager Dashboard

Interaktywne narzędzie do zarządzania zadaniami w zespole z powiadomieniami e-mail.

## Stack

- **Frontend:** React 18 + Recharts (Vite)
- **Backend:** Vercel Serverless Functions
- **E-mail:** Resend API
- **Hosting:** Vercel

## Funkcjonalności

- 📊 Dashboard KPI (6 widgetów)
- 🗂️ Kanban board (drag & drop, WIP limity)
- 📋 Lista zadań (sortowanie, filtry, wyszukiwanie)
- 📅 Timeline / Gantt
- 👥 Obciążenie zespołu (progi RAG)
- 🔔 Centrum alertów (5 typów)
- ⚙️ Zarządzanie zespołem (CRUD)
- 📧 Powiadomienia e-mail (Resend)

## Powiadomienia e-mail

Każda zmiana w systemie generuje automatyczny e-mail do zainteresowanych osób:

| Akcja | Odbiorcy |
|-------|----------|
| Nowe zadanie | Przypisany + kierownicy (jeśli krytyczny) |
| Zmiana statusu | Przypisany |
| Zmiana przypisania | Nowy + stary przypisany |
| Zmiana terminu | Przypisany |
| Zakończenie | Przypisany + kierownicy |
| Usunięcie | Przypisany |
| Nowy członek zespołu | Nowa osoba |
| Edycja danych osoby | Edytowana osoba |
| Usunięcie z zespołu | Usuwana osoba |

## Wdrożenie na Vercel

### 1. Przygotuj Resend

1. Załóż konto na [resend.com](https://resend.com)
2. Dodaj i zweryfikuj domenę (DNS → MX + DKIM)
3. Wygeneruj API key: Dashboard → API Keys → Create

### 2. Deploy na Vercel

```bash
# Zainstaluj Vercel CLI
npm i -g vercel

# W katalogu projektu:
vercel

# Lub połącz z GitHub repo:
# 1. Push do GitHub
# 2. vercel.com → New Project → Import repo
```

### 3. Skonfiguruj zmienne środowiskowe

W Vercel Dashboard → Settings → Environment Variables:

| Zmienna | Wartość | Wymagane |
|---------|---------|----------|
| `RESEND_API_KEY` | `re_xxxxxxxxx` | ✅ |
| `EMAIL_FROM` | `Task Manager <noreply@twojadomena.pl>` | ✅ |

> **Testowanie bez domeny:** użyj `EMAIL_FROM="Task Manager <onboarding@resend.dev>"` — maile dojdą tylko na adres zarejestrowany w Resend.

### 4. Gotowe

Aplikacja dostępna pod `https://twoj-projekt.vercel.app`

## Rozwój lokalny

```bash
npm install
npm run dev        # → http://localhost:5173
```

Dla testów API lokalnie skopiuj `.env.example` → `.env.local` i uzupełnij klucze.

## Struktura projektu

```
task-manager/
├── api/
│   └── notify.js          # Serverless: wysyłka e-mail (Resend)
├── src/
│   ├── main.jsx           # Entry point React
│   ├── App.jsx            # Cała aplikacja (komponenty + logika)
│   └── App.css            # Style (dark theme)
├── index.html
├── package.json
├── vite.config.js
├── vercel.json            # Konfiguracja Vercel
├── .env.example
└── .gitignore
```
