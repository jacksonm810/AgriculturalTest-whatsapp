# Solo Vivo Backend Architecture

## System Overview

The Solo Vivo backend is a Node.js application that processes WhatsApp messages to manage agricultural field trials, calculates KPIs, generates reports, and serves data via REST API to the frontend dashboard.

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                         WhatsApp Business API                    │
│                      (Meta / Twilio / Direct)                   │
└────────────────────────────┬──────────────────────────────────┘
                              │
                              │ Webhook (POST)
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                    WhatsApp Webhook Handler                      │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  • Receive messages (text, media, location)              │  │
│  │  • Parse commands                                         │  │
│  │  • Extract structured data                               │  │
│  │  • Link to trials                                        │  │
│  └──────────────────────────────────────────────────────────┘  │
└────────────────────────────┬──────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                      Command Processor                           │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  • /criar_ensaio - Create trial                          │  │
│  │  • /atualizar_ensaio - Update trial                      │  │
│  │  • /adicionar_tratamento - Add treatment                 │  │
│  │  • /adicionar_produtividade - Add productivity           │  │
│  │  • /adicionar_solo - Add soil analysis                   │  │
│  │  • /status - Get trial status                            │  │
│  │  • /relatorio - Generate PDF report                      │  │
│  └──────────────────────────────────────────────────────────┘  │
└────────────────────────────┬──────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                      Business Logic Layer                        │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  • Trial Management Service                              │  │
│  │  • KPI Calculation Service                                │  │
│  │  • Media Processing Service                              │  │
│  │  • PDF Generation Service                                 │  │
│  │  • Notification Service                                   │  │
│  └──────────────────────────────────────────────────────────┘  │
└────────────────────────────┬──────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                         Data Access Layer                        │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  • MySQL Database (via Prisma ORM)                       │  │
│  │  • File Storage (AWS S3 / Local)                        │  │
│  │  • Cache Layer (Redis - optional)                         │  │
│  └──────────────────────────────────────────────────────────┘  │
└────────────────────────────┬──────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                         REST API Layer                           │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  GET  /api/ensaios              - List trials             │  │
│  │  GET  /api/ensaios/:id          - Trial details           │  │
│  │  GET  /api/ensaios/:id/kpis     - Trial KPIs              │  │
│  │  GET  /api/ensaios/:id/relatorio - Generate PDF           │  │
│  │  GET  /api/ensaios/:id/eventos  - Trial events/history    │  │
│  │  POST /api/auth/login           - Authentication          │  │
│  └──────────────────────────────────────────────────────────┘  │
└────────────────────────────┬──────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                      Frontend Dashboard                          │
│                    (Existing React App)                         │
└─────────────────────────────────────────────────────────────────┘
```

## Technology Stack

### Core
- **Runtime:** Node.js 18+ (LTS)
- **Framework:** Express.js
- **Language:** TypeScript
- **ORM:** Prisma (MySQL)
- **Validation:** Zod

### WhatsApp Integration
- **Provider:** Meta WhatsApp Business API (or Twilio as fallback)
- **SDK:** whatsapp-web.js or official Meta SDK

### Storage
- **Database:** MySQL 8.0+
- **File Storage:** AWS S3 (or local filesystem for MVP)
- **Cache:** Redis (optional, for production)

### PDF Generation
- **Library:** PDFKit or Puppeteer

### Authentication
- **Strategy:** JWT tokens
- **Integration:** Supabase Auth (to match frontend)

### Media Processing
- **Images:** Sharp
- **PDFs:** pdf-parse

## Data Flow

### 1. WhatsApp Message Flow
```
User sends WhatsApp message
  ↓
Webhook receives message
  ↓
Command Parser extracts intent
  ↓
Business Logic processes command
  ↓
Database updated
  ↓
Response sent back to user via WhatsApp
```

### 2. API Request Flow
```
Frontend makes API request
  ↓
Authentication middleware validates token
  ↓
Route handler processes request
  ↓
Service layer fetches/calculates data
  ↓
Response sent to frontend
```

### 3. PDF Generation Flow
```
API request for PDF
  ↓
Fetch trial data from database
  ↓
Calculate KPIs
  ↓
Generate PDF with PDFKit
  ↓
Upload to S3 (or return directly)
  ↓
Return PDF URL or stream
```

## Security Architecture

1. **Authentication:**
   - JWT tokens issued by Supabase
   - Token validation on all protected routes
   - WhatsApp webhook signature verification

2. **Authorization:**
   - User can only access their own trials
   - Role-based access control (admin, tecnico, produtor)

3. **Data Validation:**
   - Zod schemas for all inputs
   - SQL injection prevention via Prisma
   - File upload validation

4. **Rate Limiting:**
   - Express rate limiter
   - WhatsApp API rate limits

## Deployment Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Production Server                      │
│  ┌───────────────────────────────────────────────────┐  │
│  │  PM2 / Docker Container                           │  │
│  │  ┌─────────────────────────────────────────────┐  │  │
│  │  │  Node.js Backend                            │  │  │
│  │  │  • Express Server                           │  │  │
│  │  │  • WhatsApp Webhook Handler                 │  │  │
│  │  │  • REST API                                 │  │  │
│  │  └─────────────────────────────────────────────┘  │  │
│  └───────────────────────────────────────────────────┘  │
│                                                           │
│  ┌───────────────────────────────────────────────────┐  │
│  │  MySQL Database                                    │  │
│  └───────────────────────────────────────────────────┘  │
│                                                           │
│  ┌───────────────────────────────────────────────────┐  │
│  │  File Storage (S3 / Local)                        │  │
│  └───────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────┘
```

## Environment Variables

```env
# Server
NODE_ENV=production
PORT=3000
API_URL=https://api.solovivo.com

# Database
DATABASE_URL=mysql://user:password@localhost:3306/solovivo

# WhatsApp
WHATSAPP_API_URL=https://graph.facebook.com/v18.0
WHATSAPP_PHONE_NUMBER_ID=your_phone_number_id
WHATSAPP_ACCESS_TOKEN=your_access_token
WHATSAPP_VERIFY_TOKEN=your_verify_token
WHATSAPP_WEBHOOK_SECRET=your_webhook_secret

# Supabase (for auth)
SUPABASE_URL=your_supabase_url
SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_KEY=your_supabase_service_key

# AWS S3 (optional)
AWS_ACCESS_KEY_ID=your_access_key
AWS_SECRET_ACCESS_KEY=your_secret_key
AWS_REGION=us-east-1
AWS_S3_BUCKET=solovivo-media

# JWT
JWT_SECRET=your_jwt_secret

# Redis (optional)
REDIS_URL=redis://localhost:6379
```

## Project Structure

```
backend/
├── src/
│   ├── config/              # Configuration files
│   ├── controllers/         # Route controllers
│   ├── services/            # Business logic
│   ├── models/              # Prisma models (auto-generated)
│   ├── middleware/          # Express middleware
│   ├── routes/              # API routes
│   ├── utils/               # Utility functions
│   ├── types/               # TypeScript types
│   ├── whatsapp/            # WhatsApp integration
│   │   ├── webhook.ts       # Webhook handler
│   │   ├── parser.ts        # Command parser
│   │   └── sender.ts        # Message sender
│   ├── kpis/                # KPI calculations
│   ├── pdf/                 # PDF generation
│   └── app.ts               # Express app setup
├── prisma/
│   ├── schema.prisma        # Database schema
│   └── migrations/          # Database migrations
├── tests/                   # Test files
├── docs/                    # Documentation
├── .env.example            # Environment template
├── package.json
├── tsconfig.json
└── README.md
```

