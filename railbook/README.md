# RailBook

Spring Boot backend and static HTML/CSS/JS frontend for Indian Railways lookup via `railkit-bridge` (no local database).

## Endpoints

- `GET /api/railway/stations?query=`
- `GET /api/railway/trains/between?from=&to=&date=`
- `GET /api/railway/trains/{number}`
- `GET /api/railway/trains/{number}/live?date=`
- `GET /api/railway/availability?trainNumber=&from=&to=&date=&class=&quota=`
- `GET /api/railway/pnr/{pnr}`

## Prerequisites

- **JDK 24** (`JAVA_HOME` set to JDK 24)
- **Node.js 18+** & npm (for [`railkit-bridge`](../railkit-bridge/))

Configure `RAILKIT_API_KEY`, `RAILKIT_BRIDGE_URL`, and `RAILKIT_INTERNAL_TOKEN` in [`../.env`](../.env.example).

## Run

```powershell
# 1. Start the Node.js bridge
cd ..\railkit-bridge
npm install
npm start

# 2. Start Spring Boot (in another terminal)
cd ..\railbook
.\gradlew.bat bootRun
```

Open `http://localhost:8080` (`/` and `/search`).
