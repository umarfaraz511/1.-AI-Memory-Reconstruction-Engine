## 🎥 Project Demo

https://github.com/user-attachments/assets/58d9afbf-74ec-40e6-a0e5-9f525e0a0d3d
# 🧠 AI Memory Reconstruction Engine
<img width="957" height="440" alt="p1" src="https://github.com/user-attachments/assets/166e30c7-b7c4-4597-bf6f-e768040aa0d4" />
<img width="955" height="443" alt="p2" src="https://github.com/user-attachments/assets/5e97736e-d9c7-4d1a-9c91-43785481d875" />
<img width="960" height="442" alt="p3" src="https://github.com/user-attachments/assets/584902ab-4487-4c15-8cf1-47ab8f450f17" />

<img width="957" height="443" alt="p4" src="https://github.com/user-attachments/assets/489a18b0-c6c3-4856-9f1c-75ab9bebe5bd" />
<img width="953" height="441" alt="p5" src="https://github.com/user-attachments/assets/883615a8-9b96-4a70-9429-28aa5ad0e125" />
<img width="956" height="439" alt="p6" src="https://github.com/user-attachments/assets/fe5e0b80-aba7-467e-ae2e-c255e1ddab4f" />



> Enterprise-grade AI-powered missing data reconstruction platform — built with FastAPI, React, and Groq LLM.

[![Python](https://img.shields.io/badge/Python-3.11-blue)](https://python.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.111-green)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/React-18-61DAFB)](https://react.dev)
[![Groq](https://img.shields.io/badge/AI-Groq%20LLaMA%203.3-orange)](https://groq.com)

**Developer:** [Umar Faraz](https://github.com/umarfaraz511) · [LinkedIn](https://www.linkedin.com/in/umar-faraz-700457280)

---

## ✨ Features

- 📊 **8 Reconstruction Methods** — Mean/Median, Mode, KNN, MICE, Random Forest, Forward Fill, Interpolation, Constant
- 🤖 **Groq AI Insights** — LLaMA 3.3-70b analyzes datasets and explains reconstruction results
- 📁 **Multi-format Upload** — CSV, Excel (.xlsx/.xls), JSON
- 📤 **Export Results** — CSV, Excel, branded PDF reports
- 📈 **Analytics Dashboard** — Job trends, method distribution, quality tracking
- 🔐 **JWT Auth + RBAC** — Secure with role-based access (admin/analyst/viewer)
- 🐳 **Docker Ready** — Full compose with PostgreSQL + Redis

---

## 🚀 Quick Start (Local Dev)

### 1. Backend

```bash
cd backend
python -m venv venv && source venv/bin/activate   # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
# Edit .env — add your GROQ_API_KEY
python seed.py          # Creates demo@amre.ai / Demo1234!
uvicorn app.main:app --reload
```

API runs at: http://localhost:8000  
Docs: http://localhost:8000/api/docs

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

App runs at: http://localhost:5173

---

## 🐳 Docker Deployment

```bash
cd docker
cp ../backend/.env.example .env
# Set GROQ_API_KEY and SECRET_KEY in .env
docker compose up --build
```

App at: http://localhost:80 · API at: http://localhost:8000

---

## 🔑 Demo Credentials

| Email | Password | Role |
|-------|----------|------|
| demo@amre.ai | Demo1234! | Admin |

---

## 🏗️ Architecture

```
amre/
├── backend/
│   ├── app/
│   │   ├── api/v1/endpoints/   # auth, datasets, jobs, analytics, ai_chat
│   │   ├── core/               # config, security (JWT/bcrypt)
│   │   ├── db/                 # SQLAlchemy (SQLite dev / PostgreSQL prod)
│   │   ├── models/             # User, Dataset, ReconstructionJob, AuditLog
│   │   ├── schemas/            # Pydantic validators
│   │   ├── services/           # reconstruction, ai (Groq), export
│   │   └── main.py
│   ├── seed.py
│   └── requirements.txt
├── frontend/
│   └── src/
│       ├── pages/              # Dashboard, Datasets, Jobs, Analytics, Profile
│       ├── components/         # Layout, Sidebar, UI atoms
│       ├── store/              # Zustand auth state
│       └── utils/              # Axios + JWT interceptor
├── docker/
│   └── docker-compose.yml
└── .github/workflows/ci.yml
```

---

## 🤖 AI Stack

All AI features use **Groq API** (`llama-3.3-70b-versatile`):
- Dataset quality analysis
- Post-reconstruction insights
- Natural language Q&A about your data
- Method recommendation

Set `GROQ_API_KEY` in `.env` — app works without it (rule-based fallbacks).

---

## 📡 API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/auth/register` | Register |
| POST | `/api/v1/auth/login` | Login → JWT |
| POST | `/api/v1/datasets/upload` | Upload CSV/Excel/JSON |
| GET | `/api/v1/jobs/methods` | List 8 reconstruction methods |
| POST | `/api/v1/jobs` | Create & launch job |
| GET | `/api/v1/jobs/{id}` | Poll job status + results |
| GET | `/api/v1/jobs/{id}/export/csv` | Download CSV |
| GET | `/api/v1/jobs/{id}/export/excel` | Download Excel |
| GET | `/api/v1/jobs/{id}/export/pdf` | Download PDF report |
| GET | `/api/v1/analytics/dashboard` | KPI stats |
| POST | `/api/v1/ai/ask` | Ask AI about your dataset |

Full interactive docs: `/api/docs`

---

## 👨‍💻 Developer

Built by **Umar Faraz** — AI/ML Engineer at AIVONEX

- 🐙 GitHub: [github.com/umarfaraz511](https://github.com/umarfaraz511)
- 💼 LinkedIn: [linkedin.com/in/umar-faraz-700457280](https://www.linkedin.com/in/umar-faraz-700457280)

---

*AMRE — Rebuilding data, one cell at a time.*
