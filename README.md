# Sentinel

Sentinel is a browser-based, agentic security platform designed to make defensive security assessments more accessible, transparent, and collaborative. The project explores how independently hosted AI agent networks can work together through open standards, allowing users to obtain security configuration reviews, exchange structured findings, and request independent verification with explicit authorization.

## The Problem

Security misconfigurations and incomplete security documentation can introduce risks into software systems and digital infrastructure.

Organizations and developers may struggle to:

- Identify weaknesses in security configurations.
- Understand whether security controls are correctly documented.
- Distinguish verified security concerns from assumptions.
- Obtain independent reviews of security findings.
- Share security assessment information between different tools and platforms.

## Our Solution

Sentinel introduces an interoperable network of defensive AI agents that can assess user-provided security information and collaborate with independently hosted agent networks.

## How Sentinel Works

The intended assessment workflow is:

1. **Assessment submission:** A user supplies security configuration information or relevant documentation.
2. **Initial analysis:** Sentinel's Coordinator interprets the request and determines which specialist should handle it.
3. **Configuration assessment:** The specialist reviews the supplied information and produces structured findings.
4. **Evidence review:** Available evidence is examined, with missing information and limitations clearly identified.
5. **Optional peer verification:** Sentinel offers to request an independent review from an external network, such as Sentinel Verify.
6. **User authorization:** The user reviews the destination and information proposed for sharing before approving the request.
7. **Report generation:** Sentinel presents findings, supporting evidence, verification status, disagreements, and limitations.

## Flow charts

### Configured agent flow

![Configured Sentinel agent flow](docs/agent-flow.svg)

The network requests structured output in its instructions; the browser runtime does not enforce that output against the finding schema.

### Local interoperability test

![Sentinel Verify public-network test](docs/interoperability-flow.svg)

### Screen shots
![alt text](vv2.PNG)
![alt text](vv1.PNG)
![alt text](sent1-1.PNG)
![alt text](se3-1.PNG)

## Run locally

```powershell
npm install
npm run dev
```

Useful checks:

```powershell
npm test
npm run lint
npm run build
```

## Simulation mode (development and end-to-end testing)

Sentinel can run the complete coordinator -> specialist workflow without live model requests.

- **SIMULATION** uses deterministic fixture responses for the Configuration Assessment Specialist. It makes no AI provider requests and consumes no credits. It is the default for development.
- **LIVE** uses the configured provider and actual AI agents and may consume credits. It never silently falls back to SIMULATION. A failed live run returns a failed live result and is not retried in simulation.

Both modes invoke the same coordinator orchestration path: the coordinator accepts the assessment request, delegates to the Configuration Assessment Specialist, collects the response, validates it against the shared contract, and returns structured findings. The frontend does not generate the final report directly.

The shared assessment contract requires `assessment_id`, `status`, `findings`, `missingEvidence`, `limitations`, and `execution_mode`, and is validated for both successful and failed responses. Simulated responses must also set `simulated: true`; live responses must set `simulated: false`. Invalid specialist or coordinator responses fail the run instead of being fabricated.

The activity dashboard is driven by orchestration events (`pending`, `running`, `completed`, `failed`) for the coordinator, specialist, and Sentinel Verify activities. Simulated and live executions are labeled in the UI, storage, logs, and exports. Storage keeps the last result with its `execution_mode` and `simulated` flags; exports include those flags alongside the result.

### Sentinel Verify simulated exchange

The Sentinel Verify fixture also exposes a deterministic verification workflow:

1. Start the Verify fixture: `npm run dev:verify` (http://127.0.0.1:5174).
2. In Sentinel, choose SIMULATION and run a successful assessment with at least one finding.
3. Select **Request Sentinel Verify (simulated)**. Sentinel POSTs the finding to `http://127.0.0.1:5174/api/verify`; Verify runs its own workflow and returns its own simulated response.

You can also call the endpoint directly:

```powershell
Invoke-WebRequest -Uri 'http://127.0.0.1:5174/api/verify' -Method Post `
  -ContentType 'application/json' `
  -Body (Get-Content -Raw 'verify-submission.json')
```

Verify responses are labeled `execution_mode: "simulation"`, `simulated: true`, `verifier: "sentinel-verify-simulation"`, and include a `simulation_notice` stating that the result is not independent AI verification. Sentinel Verify simulation does not treat a claimed `verified` status as independent verification and does not contact a live system.

### Tests

`npm test` covers successful and failed simulated assessments, invalid specialist responses, mode-contract mismatches, live provider failures (402/429/401/403/network), dashboard event transitions, the Sentinel Verify HTTP exchange, and prevention of accidental live/simulation fallback.

## Agent Architecture

Sentinel follows a coordinated agent architecture in which each agent has a defined responsibility.

1. **Sentinel Coordinator**

   The primary user-facing agent.

   Responsibilities:

   - Understand user assessment requests.
   - Coordinate the assessment workflow.
   - Delegate relevant tasks to specialist agents.
   - Interpret structured specialist responses.
   - Present the final assessment report.

2. **Configuration Assessment Specialist**

   A specialized agent responsible for defensive configuration analysis.

   Responsibilities:

   - Review user-provided configuration information.
   - Identify potential misconfigurations.
   - Reference available supporting evidence.
   - Identify missing information.
   - Return structured findings with appropriate limitations.

3. **Sentinel Verify**

   A separately hosted peer agent network intended to provide independent reviews.

   Responsibilities:

   - Receive authorized assessment information.
   - Independently review submitted findings.
   - Return structured verification results.
   - Identify disagreements and missing evidence.

The architecture is intentionally modular. Additional agents should only be introduced when they provide a distinct capability or workflow.

## Interoperability

Interoperability is Sentinel's primary differentiator.

Most AI applications operate within their own isolated environments. Sentinel explores how agentic websites can publish their agent-network definitions and allow other compatible websites to discover and use them.

The project follows the Open Agentic Web approach, including:

- **Neuro SAN:** Agent-network definitions and orchestration conventions.
- **HOCON:** Human-readable configuration format for authoring agent networks.
- **Agent manifests:** Public metadata describing available agent networks.
- **Resolved network JSON:** Generated network definitions consumed by the browser runtime.
- **`links.json`:** Mapping of named external network references to their published locations.
- **Browser runtime:** Loads, validates, and executes compatible agent networks.

### Interoperability model

Sentinel and Sentinel Verify are independently hosted websites.

Their public network definitions can be retrieved and evaluated by a compatible browser runtime. Under the initial browser-first approach, the calling browser executes the retrieved peer network using the caller's configured model and execution policy.

This is different from automatically granting one website access to another website's private database or credentials.

External network communication must be controlled, authorized, and observable.

## Security and Privacy

Security is a foundational requirement, not an optional feature.

Sentinel is designed around the following safeguards:

| Area | Design principle |
| --- | --- |
| User authorization | Obtain approval before contacting external networks or sharing information. |
| Credentials | Never publish API keys or private credentials in public agent definitions. |
| Private information | Do not forward private assessment context by default. |
| Network definitions | Treat externally published agent definitions as untrusted input. |
| Validation | Validate network definitions and structured agent responses. |
| Execution | Apply bounded execution and error handling. |
| Transparency | Show users the assessment process and its limitations. |
| Evidence | Distinguish verified information from assumptions and incomplete evidence. |

Sentinel is intended for defensive assessment of information voluntarily supplied by users.

It is not designed to scan arbitrary third-party websites, exploit vulnerabilities, generate offensive security instructions, or automatically modify production systems.

## Technology Stack

The following technologies form the planned technical foundation. Specific versions and dependencies should be documented as implementation progresses.

| Technology | Purpose |
| --- | --- |
| TypeScript | Type safety and maintainable application logic |
| JavaScript | Application and asynchronous execution |
| React | User interface and component architecture |
| JSON | Structured assessment information |
| JSON Schema | Validation of structured findings and data contracts |
| Neuro SAN | Agent-network definitions and orchestration |
| HOCON | Human-readable network configuration |
| MCP | Standardized integration with tools and data |
| Browser runtime | Loading and executing agent networks |
| Git and GitHub | Version control and collaboration |

## Architecture philosophy

Sentinel follows a browser-first architecture.

The initial implementation prioritizes the official browser runtime and publicly accessible agent-network artifacts.

A dedicated backend may be introduced later if requirements emerge for authentication, persistent assessment history, or private server-side services.

## Test cross-origin loading

Use two terminals. Build before starting the preview:

```powershell
npm run build
npm run preview
```

In the second terminal:

```powershell
npm run dev:verify
```

Open Sentinel at `http://localhost:4173`. The Verify fixture is at `http://127.0.0.1:5174`; it serves public JSON files and also provides the local Verify simulation UI and `/api/verify` endpoint. In Sentinel, check the consent box and click **Fetch public network files** to run the metadata test. The separate simulation exchange is described under [Simulation mode](#simulation-mode-development-and-end-to-end-testing).

### Local test security and privacy

- The test fetches only the public manifest and the network file it names.
- It runs only after explicit user approval, sends no request body, and omits cookies and other browser credentials.
- CORS controls whether browser code can read a cross-origin response; it does not authorize access to private data. Sentinel Verify must protect private data with its own authentication and authorization.
- The official runtime stores BYOK profiles in browser storage. Do not enter a real provider key for this local fixture test.
- The local test uses HTTP on loopback. A deployed Sentinel and Sentinel Verify must use HTTPS and a narrowly scoped CORS allow-origin.
- The fixture does not scan websites, expose private data, or call an MCP server.

## Project Structure

The repository is expected to follow a modular structure similar to the following:

```text
sentinel/
│
├── apps/
│   ├── sentinel-web/
│   │   ├── public/
│   │   │   ├── agent-manifest.json
│   │   │   ├── links.json
│   │   │   └── sentinel.network.json
│   │   │
│   │   └── src/
│   │       ├── agents/
│   │       ├── components/
│   │       ├── pages/
│   │       ├── runtime/
│   │       ├── services/
│   │       └── types/
│   │
│   └── sentinel-verify/
│       ├── public/
│       └── src/
│
├── packages/
│   ├── shared-schemas/
│   ├── security-rules/
│   └── report-contracts/
│
├── docs/
├── scripts/
└── README.md
```

This is the proposed organizational structure, not a claim that all directories and files have already been implemented.

Canonical HOCON source files and the official runtime should also be maintained according to the conventions of the official Agentify Website skill.

## Project Scope and Limitations

Sentinel is an experimental project exploring defensive AI security assessment and open agent interoperability.

Its findings should not be interpreted as proof that a system is secure.

The platform is not intended to replace:

- Professional security audits.
- Penetration testing conducted with appropriate authorization.
- Established vulnerability management processes.
- Security engineering review.
- Production monitoring and incident response.

AI-generated findings may be incomplete or inaccurate. Users should be able to inspect supporting evidence, understand limitations, and seek qualified review where appropriate.

## Contributing

Contributions, suggestions, and technical discussions are welcome.

Potential areas for contribution include:

- Agent-network interoperability.
- Structured security assessment schemas.
- Evidence provenance.
- Browser security.
- Agent orchestration.
- Testing and validation.
- Documentation and developer experience.

Before contributing, please review the project's development guidelines and ensure that proposed changes preserve the project's defensive security and privacy principles.

## Open Standards and References

Sentinel builds on the wider Open Agentic Web ecosystem.

Useful references:

- [Open Agentic Web — Official Repository](https://github.com/cognizant-ai-labs/agentic-web)
- [Agentify Website Skill](https://github.com/cognizant-ai-labs/agentic-web/blob/main/skills/agentify-website/SKILL.md)
- [Network Design Reference](https://github.com/cognizant-ai-labs/agentic-web/blob/main/skills/agentify-website/references/network_design.md)
- [Linking Reference](https://github.com/cognizant-ai-labs/agentic-web/blob/main/skills/agentify-website/references/linking.md)
- [Model Context Protocol](https://modelcontextprotocol.io/)
- [JSON Schema](https://json-schema.org/)