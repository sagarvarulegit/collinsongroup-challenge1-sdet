# `.agents/` — Agentic SDET Workspace (Personas & Skills)

This folder makes `collinsongroup-challenge1-sdet` natively navigable by modern AI coding agents and agentic IDEs (**Gemini CLI / Google Antigravity, Claude Code, OpenAI Codex, Cursor, Windsurf, and GitHub Copilot Coding Agent**).

Instead of loading the entire codebase into context on every prompt, agents read [`/AGENTS.md`](../AGENTS.md) at the repository root and pull only the specific **Agent Persona** or **Skill (`SKILL.md`)** needed for the task.

---

## Directory Layout

```text
.agents/
├── README.md                                          # Workspace index & agent tool compatibility guide
├── agents/                                            # Role-specialized SDET & Backend agent definitions
│   ├── bdd-spec-architect.md                          # Gherkin Rule/Scenario & UX boundary specialist
│   ├── contract-and-chaos-engineer.md                 # Zod v4 schemas, dual HTTP transports & Open-Meteo faults
│   └── sut-implementation-agent.md                    # Backend builder guide to turn all 33 red specs green
└── skills/                                            # Open Agent Skills standard (YAML frontmatter + playbooks)
    ├── author-bdd-scenario/
    │   └── SKILL.md                                   # Reusable step catalog & declarative Gherkin rules
    ├── extend-open-meteo-simulator/
    │   └── SKILL.md                                   # Adding cities, 7-day weather/marine profiles & fault spies
    ├── evolve-api-contract-and-transports/
    │   └── SKILL.md                                   # Updating Zod v4 invariants & Fetch/Playwright parity
    └── verify-sut-red-to-green/
        └── SKILL.md                                   # Wiring SUT (:3000) -> Simulator (:4010) & triaging traces
```

---

## Task-to-Skill Routing Matrix

| What You Want an AI Agent to Do | Persona to Adopt | Skill(s) to Load |
| :--- | :--- | :--- |
| Add a new BDD edge case (e.g., coastal gale warning or new city punctuation) | `bdd-spec-architect` | `author-bdd-scenario`, `extend-open-meteo-simulator` |
| Add a 5th activity (e.g., `Cycling`) or new query param (`units=imperial`) | `contract-and-chaos-engineer` | `evolve-api-contract-and-transports`, `author-bdd-scenario` |
| Inject a new Open-Meteo upstream failure (e.g., partial marine outage) | `contract-and-chaos-engineer` | `extend-open-meteo-simulator`, `author-bdd-scenario` |
| Implement the actual Activity Ranking API service and pass all 33 scenarios | `sut-implementation-agent` | `verify-sut-red-to-green` |

---

## Sample Prompts for AI Coding Agents

- **Extend BDD Coverage:** *"Read `AGENTS.md` and use the `author-bdd-scenario` and `extend-open-meteo-simulator` skills to add a scenario testing freezing coastal fog in Reykjavik."*
- **Evolve Contract Safely:** *"Using `evolve-api-contract-and-transports`, add optional `units=metric|imperial` support across the Zod contract and both Fetch and Playwright HTTP transports."*
- **Build a Compliant Backend Microservice:** *"Adopt `.agents/agents/sut-implementation-agent.md` and `verify-sut-red-to-green` to build an Express/Fastify Activity Ranking API on port 3000 that passes both `npm run test:fetch` and `npm run test:playwright`."*
