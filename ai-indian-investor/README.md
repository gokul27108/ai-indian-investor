# AI Indian Investor — Complete Platform

> Intelligence layer that turns NSE/BSE market data into actionable, money-making decisions for Indian retail investors.

## Architecture

```
Frontend (Next.js 14)
    ↓
Nginx (Reverse Proxy + Rate Limiting)
    ↓
Spring Boot API Gateway (Port 8080)
    ├── JWT Auth
    ├── WebSocket (STOMP)
    └── Route to microservices
         ├── Opportunity Radar (8081)    ← NSE filings + AI signals
         ├── Chart Intelligence (8082)   ← Pattern detection + back-test
         ├── Market ChatGPT (8083)       ← Portfolio-aware AI chat
         └── Video Engine (8084)         ← FFmpeg auto-video generation
                ↓
    Apache Kafka (Event Bus)
    Redis (Cache + Sessions)
    MySQL 8.2 (Primary DB)
    MinIO (Video + File Storage)
```

## Four Modules

| Module | What it does |
|--------|-------------|
| **Opportunity Radar** | Scans NSE filings, bulk deals, insider trades every 30 min. AI scores each filing with a signal (-100 to +100). Pushes real-time alerts via WebSocket. |
| **Chart Intelligence** | Detects 20+ patterns (H&S, Flags, Breakouts, MACD, RSI) across NSE universe. Historical back-test success rates per stock per pattern. |
| **Market ChatGPT** | Portfolio-aware AI chat. Every data claim source-cited. Streaming SSE responses. Multi-step analysis for complex queries. Full conversation memory. |
| **Video Engine** | Auto-generates 30–90 second market update videos via FFmpeg. Daily Market Wrap, FII/DII Flow, IPO Tracker, Sector Rotation. Zero human editing. |

---

## Quick Start

### Prerequisites
- Docker & Docker Compose
- Java 21 (for local dev)
- Node.js 20 (for local dev)
- FFmpeg (auto-installed in Docker)

### 1. Clone and configure

```bash
git clone https://github.com/your-org/ai-indian-investor.git
cd ai-indian-investor
cp .env.example .env
# Edit .env with your API keys
```

### 2. Start all services

```bash
cd infrastructure
docker compose up -d
```

Services will start at:
- **Frontend**: http://localhost:3000
- **API Gateway**: http://localhost:8080
- **Kafka UI**: http://localhost:8090
- **MinIO Console**: http://localhost:9001

### 3. Local development

**Backend:**
```bash
cd backend
mvn clean install -DskipTests
# Run API Gateway
cd api-gateway
mvn spring-boot:run -Dspring-boot.run.profiles=local
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
# Opens at http://localhost:3000
```

---

## Project Structure

```
ai-indian-investor/
├── backend/
│   ├── pom.xml                    # Parent POM (multi-module)
│   ├── common/                    # Shared: JWT, entities, Kafka topics
│   ├── api-gateway/               # Auth, WebSocket, Portfolio, User management
│   │   ├── src/main/java/
│   │   │   └── com/aiinvestor/gateway/
│   │   │       ├── controller/    # AuthController, PortfolioController
│   │   │       ├── entity/        # User, Portfolio, PortfolioHolding
│   │   │       ├── config/        # SecurityConfig, WebSocketConfig
│   │   │       └── service/       # UserService, PortfolioService
│   │   └── src/main/resources/
│   │       ├── application.yml
│   │       └── db/migration/      # Flyway SQL migrations
│   ├── opportunity-radar/         # Filing scanner + AI signal analyzer
│   │   └── src/main/java/
│   │       └── com/aiinvestor/radar/
│   │           ├── service/
│   │           │   ├── OpportunityRadarService.java   # Scheduled scanner
│   │           │   ├── FilingFetcherService.java      # NSE/SEBI API fetcher
│   │           │   └── AiSignalAnalyzer.java          # Claude AI scoring
│   │           └── controller/OpportunityRadarController.java
│   ├── chart-intelligence/        # Technical pattern detection
│   │   └── src/main/java/
│   │       └── com/aiinvestor/chart/
│   │           ├── service/
│   │           │   ├── ChartPatternDetector.java      # 20+ pattern algorithms
│   │           │   ├── MarketDataService.java          # OHLCV + indicators
│   │           │   └── BacktestService.java            # Historical success rates
│   │           └── controller/ChartIntelligenceController.java
│   ├── market-chatgpt/            # AI market chat
│   │   └── src/main/java/
│   │       └── com/aiinvestor/chat/
│   │           ├── service/
│   │           │   ├── MarketChatService.java          # Session + Claude integration
│   │           │   ├── PortfolioContextBuilder.java    # Portfolio injection
│   │           │   └── MarketDataContextBuilder.java   # Live data context
│   │           └── controller/MarketChatController.java  # REST + SSE streaming
│   └── video-engine/              # FFmpeg video generation
│       └── src/main/java/
│           └── com/aiinvestor/video/
│               ├── service/
│               │   ├── VideoEngineService.java         # Orchestrator + Kafka consumer
│               │   ├── ScriptGeneratorService.java     # Claude AI script writer
│               │   ├── FrameRendererService.java       # Chart → PNG frames
│               │   └── FfmpegService.java              # Video assembly
│               └── controller/VideoController.java
├── frontend/
│   ├── app/
│   │   ├── layout.tsx             # Root layout with providers
│   │   ├── dashboard/page.tsx     # Main dashboard
│   │   └── globals.css
│   ├── components/
│   │   ├── OpportunityRadar.tsx   # Signal cards + live alerts
│   │   ├── ChartIntelligence.tsx  # Lightweight Charts + pattern overlay
│   │   ├── MarketChat.tsx         # SSE streaming chat + source citations
│   │   ├── VideoFeed.tsx          # Video grid + player
│   │   ├── LiveMarketBar.tsx      # Top ticker bar (WebSocket)
│   │   ├── AlertCenter.tsx        # Real-time alert sidebar
│   │   └── Sidebar.tsx            # Navigation
│   ├── providers/
│   │   ├── WebSocketProvider.tsx  # STOMP WebSocket context
│   │   ├── QueryProvider.tsx      # React Query
│   │   └── AuthProvider.tsx       # Auth guard
│   ├── stores/
│   │   └── authStore.ts           # Zustand auth store
│   └── lib/
│       └── api.ts                 # Axios with interceptors
└── infrastructure/
    ├── docker-compose.yml         # Full stack (MySQL, Redis, Kafka, MinIO, Nginx)
    ├── nginx/nginx.conf           # Reverse proxy + WebSocket + SSE config
    └── .env.example               # Environment template
```

---

## Key API Endpoints

### Auth
```
POST /api/v1/auth/register
POST /api/v1/auth/login
POST /api/v1/auth/refresh
```

### Opportunity Radar
```
GET  /api/v1/radar/signals              # AI-scored signals (paginated)
GET  /api/v1/radar/signals/today        # Today's alert digest
GET  /api/v1/radar/bulk-deals?from=&to= # Bulk/block deal data
GET  /api/v1/radar/insider-trades       # SAST insider trade disclosures
GET  /api/v1/radar/watchlist-alerts     # Signals for user's watchlist
POST /api/v1/radar/scan/trigger         # Manual scan (admin)
```

### Chart Intelligence
```
GET  /api/v1/charts/patterns/{symbol}        # Real-time pattern detection
GET  /api/v1/charts/screener?patternType=    # NSE-wide pattern screener
GET  /api/v1/charts/{symbol}/indicators      # RSI, MACD, Bollinger Bands
GET  /api/v1/charts/{symbol}/support-resistance
GET  /api/v1/charts/ohlcv/{symbol}           # OHLCV chart data
GET  /api/v1/charts/backtest/{symbol}/{pattern}
```

### Market Chat
```
POST /api/v1/chat/sessions               # Create session
GET  /api/v1/chat/sessions               # List sessions
POST /api/v1/chat/sessions/{id}/message  # Send message (sync)
GET  /api/v1/chat/sessions/{id}/stream   # SSE streaming (async)
GET  /api/v1/chat/sessions/{id}/history  # Conversation history
POST /api/v1/chat/quick?question=        # One-shot query
```

### Portfolio
```
GET  /api/v1/portfolios                      # List portfolios
POST /api/v1/portfolios                      # Create portfolio
POST /api/v1/portfolios/{id}/holdings        # Add holding
DELETE /api/v1/portfolios/{id}/holdings/{hid}
GET  /api/v1/portfolios/{id}/analysis        # AI portfolio analysis
```

### Video Engine
```
GET  /api/v1/videos                          # List generated videos
POST /api/v1/videos/generate                 # Submit generation job
GET  /api/v1/videos/{id}                     # Get job status + URL
```

---

## WebSocket Topics

Connect via STOMP at `ws://localhost:8080/ws`

| Topic | Description |
|-------|-------------|
| `/topic/market` | Live market quotes (symbols you subscribed to) |
| `/topic/alerts` | Real-time opportunity signals |
| `/topic/patterns` | New chart pattern detections |
| `/topic/video` | Video generation completion events |
| `/user/topic/portfolio` | Personal portfolio value updates |

---

## Production Deployment

### Recommended: AWS / GCP

1. **Database**: RDS MySQL 8.x (db.t3.medium minimum)
2. **Cache**: ElastiCache Redis 7.x
3. **Kafka**: MSK (Managed Streaming for Kafka)
4. **Storage**: S3 bucket for videos
5. **Compute**: ECS Fargate or EKS for containers
6. **CDN**: CloudFront for video delivery
7. **DNS**: Route 53 with SSL certificate

### Environment checklist
- [ ] Set strong `JWT_SECRET` (min 256-bit)
- [ ] Set `ANTHROPIC_API_KEY`
- [ ] Configure NSE API cookie session (NSE requires session cookies)
- [ ] Set up Google TTS or AWS Polly for video narration
- [ ] Configure S3 bucket and IAM credentials
- [ ] Enable SSL in Nginx with Let's Encrypt

---

## Adding NSE Data (Important)

NSE's public API requires a session cookie. In production, implement a session refresher:

```java
// In FilingFetcherService — add session management
@Scheduled(fixedDelay = 300_000) // Every 5 minutes
public void refreshNseSession() {
    // 1. Hit https://www.nseindia.com/ to get session cookies
    // 2. Store cookies in Redis with TTL
    // 3. Use stored cookies in all subsequent API calls
}
```

For a more reliable data feed, consider paid alternatives:
- **Zerodha Kite Connect API** — Real-time NSE data
- **Upstox API** — Historical + real-time data  
- **Alpha Vantage** — Global data including Indian markets
- **Polygon.io** — Professional-grade market data

---

## Technology Stack

| Layer | Technology |
|-------|-----------|
| Backend Framework | Spring Boot 3.2 (Java 21) |
| ORM | Hibernate / Spring Data JPA |
| Database | MySQL 8.2 |
| Cache | Redis 7.x |
| Message Bus | Apache Kafka |
| AI | Anthropic Claude (claude-opus-4-5) |
| Video | FFmpeg + Festival TTS |
| Object Storage | MinIO (S3-compatible) |
| Frontend | Next.js 14 + React 18 |
| State Management | Zustand + React Query |
| Charts | Lightweight Charts (TradingView) |
| Styling | Tailwind CSS |
| Real-time | WebSocket (STOMP) + SSE |
| Reverse Proxy | Nginx |
| Containerization | Docker + Docker Compose |

---

## License

MIT — Build something great for Indian investors.
