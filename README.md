# HachiAi Production Repo

This repo is a production-oriented split of the HachiAi Management Tool. The codebase is separated into:

- `frontend/` - React + Vite application
- `backend/` - Express + Prisma API

## Environment files

Frontend uses build-time, non-critical variables:

- Copy `frontend/.env.example` to `frontend/.env.local` for local development
- Copy `frontend/.env.production.example` to `frontend/.env.production` for production builds

Backend uses runtime, critical variables:

- Copy `backend/.env.example` to `backend/.env`
- Put secrets like `JWT_SECRET` and `OPENROUTER_API_KEY` only in `backend/.env`

## Local development

Frontend:

```bash
cd frontend
npm install
npm run dev
```

Backend:

```bash
cd backend
npm install
npm run prisma:generate
npm run dev
```

## Docker deployment

The included `docker-compose.yml` starts:

- `postgres` - production database container
- `backend` - API container
- `frontend` - Nginx container serving the built frontend and proxying `/api` to the backend

Run:

```bash
docker compose up --build -d
```

## Notes

- This repo was created from the current `main` branch snapshot of the original project.
- Push this folder to your team's production repo remote when ready.
