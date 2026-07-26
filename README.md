# Kavach Intelligence Portal

A Catalyst-native investigation analytics platform for Karnataka State Police. Identifies crime hotspots, detects unusual patterns, analyses suspect links, and prioritises investigative action.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React + Vite + Tailwind CSS |
| Backend | Python FastAPI on AppSail |
| Data | Official NCRB district IPC archive + local demo records |
| ML | Catalyst QuickML random-forest risk classification |
| Auth | Zoho OAuth 2.0 with refresh-token rotation |

## Getting Started

### Frontend

```bash
cd frontend
npm install
npm run dev
```

### Backend

```bash
cd backend
pip install -r requirements.txt
cp .env.example .env
uvicorn main:app --reload --port 8000
```

Fill `backend/.env` with the QuickML endpoint and Zoho server-app credentials, then visit:

```text
http://127.0.0.1:8000/oauth/start
```

Approve the `QuickML.deployment.READ` permission once. The backend stores the resulting access and refresh tokens in the ignored local environment file and refreshes access automatically. Use AppSail environment variables instead of a file when deploying. Never expose these values in the frontend.

## Features

- State and district dashboards with KPI cards
- Annual district IPC trend charts
- Latest-year offence mix
- Leakage-free Catalyst QuickML retrospective risk forecast
- Relative district load classification
- Exportable summary reports
- Responsive mobile-first design

## Demo

Live deployment:

- Frontend: https://kavach-frontend-production.up.railway.app
- Backend API: https://kavach-backend-production-4905.up.railway.app

The ML endpoint is provided by Zoho Catalyst QuickML. Keep QuickML and Zoho credentials in server-side environment variables only.

## Submission Checklist

- Public GitHub repository
- Public demo video
- Deployed Catalyst app link
- Prototype deck with final team name and links
- Official NCRB data attribution in the README or deck

## License

MIT
