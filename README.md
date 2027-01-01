# Blaspi

[![Backend CI](https://github.com/OsmanEgeKaraaslan/grand-strategy/actions/workflows/backend-ci.yml/badge.svg?branch=main)](https://github.com/OsmanEgeKaraaslan/grand-strategy/actions/workflows/backend-ci.yml)
[![Frontend CI](https://github.com/OsmanEgeKaraaslan/grand-strategy/actions/workflows/frontend-ci.yml/badge.svg?branch=main)](https://github.com/OsmanEgeKaraaslan/grand-strategy/actions/workflows/frontend-ci.yml)
[![CodeQL](https://github.com/OsmanEgeKaraaslan/grand-strategy/actions/workflows/codeql.yml/badge.svg?branch=main)](https://github.com/OsmanEgeKaraaslan/grand-strategy/actions/workflows/codeql.yml)

Blaspi is a turn-based strategy game for the browser. **Two to four players** govern rival nations across **72 provinces**. Autonomous agents run the remaining nations, competing for the same territory, resources and allies under the same rules.

A campaign lasts up to 30 rounds. Each turn, a player can invest in a city, raise an army, negotiate a pact or risk a battle. Recruiting soldiers takes people out of the workforce, so raising an army today can cut the income that pays for it next round.

[AI planning](#how-the-agents-play) · [Architecture](#how-the-server-resolves-a-turn) · [Performance](#database-performance) · [Run locally](#run-locally) · [Tests](#verification)

![Grand Campaign political map showing the ten nations, provincial borders, cities and rivers](docs/images/map.png)

*The game’s SVG map with Grand Campaign starting territories. [Explore the four playable nations](docs/images/nations.gif) · [View a sample battle report](docs/images/battle.png)*

## How the agents play

Each computer nation observes the information available to its seat, chooses a strategic goal and scores possible actions. The planner is pure Java. Given the same state and ruleset, it returns the same ordered plan.

| Decision | Implementation |
| --- | --- |
| Build or save? | [Development](backend/src/main/java/com/reach/strategy/ai/rules/Development.java) weighs payback time, cash reserves and rounds remaining. |
| Which route should an army take? | [Weighted graph search](backend/src/main/java/com/reach/strategy/ai/rules/Paths.java) accounts for river crossings and mountainous terrain. Stable tie-breaking makes routes reproducible. |
| Accept peace or keep fighting? | [Diplomacy](backend/src/main/java/com/reach/strategy/ai/rules/Statecraft.java) evaluates peace terms against the war situation and occupied territory. |

After a battle or declaration of war, the agent observes the changed board before continuing. [Versioned limits](backend/src/main/resources/rulesets/v8/ai.json) bound actions, observations and failures per turn. Decision logs capture the reasons behind major choices.

Follow a decision from [planner](backend/src/main/java/com/reach/strategy/ai/rules/AiBrain.java) to [turn execution](backend/src/main/java/com/reach/strategy/ai/application/AiTurnRunner.java), or read the [AI design notes](docs/AI.md).

## How the server resolves a turn

The backend is a **Java 21 and Spring Boot modular monolith**. React and TypeScript render the map and submit orders. PostgreSQL stores the authoritative game state. The browser uses Supabase for authentication only.

```mermaid
flowchart LR
    UI[React + TypeScript] -->|JWT and order| API[Spring REST API]
    AI[Computer player] -->|Plan| Runner[Turn runner]
    API --> Commands[Game command pipeline]
    Runner --> Commands
    Commands --> Rules[Deterministic Java rules]
    Commands --> DB[(PostgreSQL)]
    Commands -->|Last seat ends turn| Round[Ordered round phases]
    Round --> Rules
    Round --> DB
```

- **Concurrent requests.** The server locks the game row, checks permissions and handles retries using idempotency keys. [Concurrency tests](backend/src/test/java/com/reach/strategy/game/TurnIT.java) verify that simultaneous requests to end the final turn advance the round exactly once.
- **Partial failures.** One computer turn runs in a single transaction. JDBC savepoints let a refused action roll back while the agent continues with other orders.
- **Reproducible simulation.** Versioned rules, integer milligold and fixed processing order keep economic and combat results consistent. The [React client](frontend/src/api/predict.ts) predicts visible outcomes and waits for the server to resolve battles.

## Database performance

The [Grand Campaign benchmark](backend/src/test/java/com/reach/strategy/ai/application/ComputerQueryBudgetIT.java) counts SQL statements across eight computer turns. Sharing reads within a turn, batching updates and removing redundant queries reduced the recorded count by **about 75%**.

| Workload | Earlier measurement | Latest documented measurement |
| --- | ---: | ---: |
| One round of eight computer turns | ~4,500 | 1,107 |

The [engineering notes](docs/ENGINE_DESIGN.md) record each optimisation. The integration test enforces a ceiling of 1,800 statements to catch regressions. The percentage refers to SQL statement count. Timing varies by environment.

## Run locally

**Status** · Playable locally with private lobbies, matchmaking and computer opponents.

To preview the [interactive campaign atlas](docs/images/campaign.png) without an account, run these commands in a POSIX shell from the repository root with Node.js 22 and npm.

```sh
cd frontend
npm ci
cp -n .env.example .env.local
npm run dev
```

Open [localhost:5173](http://localhost:5173). The example configuration is sufficient to explore the signed-out map. For multiplayer, follow the [development guide](docs/DEVELOPMENT.md) to configure Supabase Auth, start PostgreSQL 17 with Docker Compose and run Spring Boot with the Maven wrapper and JDK 21. Then try the [two-player walkthrough](docs/PLAYTESTING.md).

## Verification

| Working directory | Command | Coverage |
| --- | --- | --- |
| `backend/` | `./mvnw test` | Rules, authentication, web and module boundaries |
| `backend/` | `./mvnw verify` | Also runs PostgreSQL integration tests with Testcontainers, including [complete campaigns and coalition peace negotiations](backend/src/test/java/com/reach/strategy/ai/application/ComputerCampaignScenariosIT.java) |
| `frontend/` | `npm test` | Vitest and React Testing Library |
| `frontend/` | `npm run lint` and `npm run build` | Oxlint, TypeScript and production bundling |
| `frontend/` | `npx playwright install chromium` then `npm run test:e2e` | Browser checks for map exploration, registration consent and protected routes |

On Windows use `.\mvnw.cmd`. Backend integration tests skip locally if Docker is unavailable. Backend CI requires Docker before running verification.

## Further reading

[Architecture](docs/ARCHITECTURE.md) · [API](docs/API_DESIGN.md) · [Data model](docs/DATA_MODEL.md) · [Turn processing](docs/TURN_SYSTEM.md) · [Security review](docs/SECURITY_AUDIT.md) · [Game design](docs/GAME_DESIGN.md) · [Roadmap](docs/ROADMAP.md)
