# Solo Vivo Backend API

Backend API for Solo Vivo agricultural trial management system. Enables complete trial management via WhatsApp and provides REST API for web dashboard.

## 🚀 Features

- ✅ WhatsApp webhook integration (Meta Business API / Twilio)
- ✅ Command-based trial management via WhatsApp
- ✅ REST API for frontend dashboard
- ✅ Automatic KPI calculations (productivity, ROI)
- ✅ PDF report generation
- ✅ Complete trial history tracking
- ✅ Secure authentication (Supabase JWT)
- ✅ Media handling (photos, PDFs, locations)

## 📋 Prerequisites

- Node.js 18+ (LTS)
- MySQL 8.0+
- Supabase account (for authentication)
- WhatsApp Business API account (Meta) or Twilio account
- AWS S3 account (optional, for media storage)

## 🛠️ Installation

### 1. Clone and Install Dependencies

```bash
cd backend
npm install
```

### 2. Environment Configuration

Copy `.env.example` to `.env` and fill in all required variables:

```bash
cp .env.example .env
```

Required environment variables:

```env
# Database
DATABASE_URL=mysql://user:password@localhost:3306/solovivo

# Supabase
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_KEY=your_service_key

# WhatsApp
WHATSAPP_API_URL=https://graph.facebook.com/v18.0
WHATSAPP_PHONE_NUMBER_ID=your_phone_number_id
WHATSAPP_ACCESS_TOKEN=your_access_token
WHATSAPP_VERIFY_TOKEN=your_verify_token
WHATSAPP_WEBHOOK_SECRET=your_webhook_secret
```

### 3. Database Setup

```bash
# Generate Prisma client
npm run prisma:generate

# Run migrations
npm run prisma:migrate

# (Optional) Open Prisma Studio to view data
npm run prisma:studio
```

### 4. Start Development Server

```bash
npm run dev
```

The server will start on `http://localhost:3000`

## 📚 API Documentation

### Base URL

- Development: `http://localhost:3000`
- Production: `https://api.solovivo.com`

### Authentication

All API endpoints (except `/health` and `/webhook/whatsapp`) require authentication.

Include the Supabase JWT token in the Authorization header:

```
Authorization: Bearer <supabase_jwt_token>
```

### Endpoints

#### Health Check

```
GET /health
```

Returns server health status.

#### List Trials

```
GET /api/ensaios?status=EM_ANDAMENTO&cultura=Soja&search=teste
```

Query Parameters:
- `status` - Filter by status (EM_ANDAMENTO, CONCLUIDO, CANCELADO, RASCUNHO)
- `cultura` - Filter by culture
- `safra` - Filter by season
- `search` - Search in nome and cultura

#### Get Trial Details

```
GET /api/ensaios/:id
```

Returns complete trial data including:
- Basic information
- Treatment protocol
- Productivity data
- Soil analysis
- Location
- Events/history

#### Get Trial KPIs

```
GET /api/ensaios/:id/kpis
```

Returns calculated KPIs:
- Productivity comparison
- ROI analysis
- Soil analysis variations

#### Get Trial Events

```
GET /api/ensaios/:id/eventos?limit=50&offset=0
```

Returns trial history/events.

#### Generate PDF Report

```
GET /api/ensaios/:id/relatorio
```

Generates and downloads PDF report for the trial.

### WhatsApp Webhook

```
POST /webhook/whatsapp
```

Receives WhatsApp messages and processes commands.

See [WhatsApp Commands Documentation](./src/whatsapp/commands.md) for available commands.

## 📱 WhatsApp Commands

### Create Trial

```
/criar_ensaio Teste Biofertilizante | Soja | 2024/25 | Fazenda Santa Rita
```

### Add Treatment

```
/adicionar_tratamento <ensaio_id> | Biofertilizante Premium | 5 | L/ha | 15/11/2024
```

### Add Productivity

```
/adicionar_produtividade <ensaio_id> | 3850 | 3420 | kg/ha
```

### Add Soil Analysis

```
/adicionar_solo <ensaio_id> | pH=5.8 | MO=2.9 | P=18 | K=110
```

### Get Status

```
/status <ensaio_id>
```

### Generate Report

```
/relatorio <ensaio_id>
```

### List My Trials

```
/meus_ensaios
```

### Help

```
/ajuda
```

See [Commands Reference](./src/whatsapp/commands.md) for complete documentation.

## 🔧 Configuration

### WhatsApp Setup

#### Meta WhatsApp Business API

1. Create a Meta Business account
2. Set up WhatsApp Business API
3. Get Phone Number ID and Access Token
4. Configure webhook URL: `https://your-domain.com/webhook/whatsapp`
5. Set verify token in environment variables

#### Twilio (Alternative)

1. Create Twilio account
2. Set up WhatsApp Sandbox or Business account
3. Configure webhook URL
4. Set credentials in environment variables

### Database

The application uses Prisma ORM with MySQL. All migrations are in `prisma/migrations/`.

### File Storage

By default, media files are stored locally in `./uploads`. For production, configure AWS S3:

```env
STORAGE_TYPE=s3
AWS_ACCESS_KEY_ID=your_key
AWS_SECRET_ACCESS_KEY=your_secret
AWS_REGION=us-east-1
AWS_S3_BUCKET=solovivo-media
```

## 🏗️ Project Structure

```
backend/
├── src/
│   ├── config/          # Configuration files
│   ├── controllers/      # Route controllers
│   ├── services/         # Business logic
│   │   ├── kpiService.ts
│   │   └── pdfService.ts
│   ├── middleware/       # Express middleware
│   │   ├── auth.ts
│   │   └── errorHandler.ts
│   ├── routes/           # API routes
│   ├── whatsapp/         # WhatsApp integration
│   │   ├── webhook.ts
│   │   ├── parser.ts
│   │   ├── service.ts
│   │   └── sender.ts
│   ├── utils/            # Utility functions
│   └── app.ts            # Express app
├── prisma/
│   ├── schema.prisma     # Database schema
│   └── migrations/       # Database migrations
├── tests/                # Test files
└── docs/                  # Documentation
```

## 🧪 Testing

```bash
# Run tests
npm test

# Run tests in watch mode
npm run test:watch
```

## 📦 Production Deployment

### Build

```bash
npm run build
```

### Start Production Server

```bash
npm run start:prod
```

### Using PM2

```bash
pm2 start dist/app.js --name solo-vivo-backend
```

### Environment Variables

Ensure all production environment variables are set:
- Database connection string
- Supabase credentials
- WhatsApp API credentials
- AWS S3 credentials (if using)
- JWT secret

### Database Migrations

```bash
npm run prisma:migrate:prod
```

## 🔒 Security

- All API routes require JWT authentication
- WhatsApp webhook signature verification
- SQL injection prevention via Prisma
- Input validation with Zod
- Rate limiting on API endpoints
- CORS configuration
- Helmet.js for security headers

## 📊 Database Schema

See [Prisma Schema](./prisma/schema.prisma) for complete database structure.

Key tables:
- `ensaios` - Trials
- `tratamentos` - Treatment protocols
- `produtividade` - Productivity measurements
- `analise_solo` - Soil analysis
- `localizacoes` - Geographic data
- `whatsapp_messages` - WhatsApp message history
- `roi_calculos` - Cached ROI calculations

## 🐛 Troubleshooting

### Database Connection Issues

- Verify `DATABASE_URL` is correct
- Ensure MySQL server is running
- Check database user permissions

### WhatsApp Webhook Not Working

- Verify webhook URL is accessible
- Check `WHATSAPP_VERIFY_TOKEN` matches
- Verify webhook signature in production
- Check WhatsApp API credentials

### Authentication Errors

- Verify Supabase credentials
- Check JWT token expiration
- Ensure user profile exists in database

## 📝 License

ISC

## 🤝 Support

For issues and questions, please contact the development team.

---

**Built with ❤️ for Solo Vivo**

