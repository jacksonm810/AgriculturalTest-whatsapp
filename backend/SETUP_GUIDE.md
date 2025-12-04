# Solo Vivo Backend - Complete Setup Guide

This guide will walk you through setting up the complete backend infrastructure for Solo Vivo.

## 📋 Table of Contents

1. [Prerequisites](#prerequisites)
2. [Database Setup](#database-setup)
3. [Supabase Configuration](#supabase-configuration)
4. [WhatsApp Business API Setup](#whatsapp-business-api-setup)
5. [AWS S3 Setup (Optional)](#aws-s3-setup-optional)
6. [Local Development Setup](#local-development-setup)
7. [Production Deployment](#production-deployment)
8. [Testing the Setup](#testing-the-setup)

---

## Prerequisites

### Required Software

- **Node.js 18+** - [Download](https://nodejs.org/)
- **MySQL 8.0+** - [Download](https://dev.mysql.com/downloads/)
- **Git** - [Download](https://git-scm.com/)

### Required Accounts

- **Supabase Account** - [Sign up](https://supabase.com/)
- **Meta Business Account** - [Sign up](https://business.facebook.com/)
- **AWS Account** (optional) - [Sign up](https://aws.amazon.com/)

---

## Database Setup

### 1. Create MySQL Database

```sql
CREATE DATABASE solovivo CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'solovivo_user'@'localhost' IDENTIFIED BY 'your_secure_password';
GRANT ALL PRIVILEGES ON solovivo.* TO 'solovivo_user'@'localhost';
FLUSH PRIVILEGES;
```

### 2. Update Database URL

In `.env`:

```env
DATABASE_URL=mysql://solovivo_user:your_secure_password@localhost:3306/solovivo
```

### 3. Run Migrations

```bash
npm run prisma:generate
npm run prisma:migrate
```

---

## Supabase Configuration

### 1. Create Supabase Project

1. Go to [Supabase Dashboard](https://app.supabase.com/)
2. Click "New Project"
3. Fill in project details
4. Wait for project to be created

### 2. Get API Keys

1. Go to Project Settings → API
2. Copy:
   - **Project URL** → `SUPABASE_URL`
   - **anon public** key → `SUPABASE_ANON_KEY`
   - **service_role** key → `SUPABASE_SERVICE_KEY`

### 3. Configure Authentication

The frontend already uses Supabase Auth. The backend will validate JWT tokens from Supabase.

### 4. Update Environment Variables

```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_KEY=your_service_key
```

---

## WhatsApp Business API Setup

### Option A: Meta WhatsApp Business API (Recommended)

#### 1. Create Meta Business Account

1. Go to [Meta Business](https://business.facebook.com/)
2. Create a business account
3. Verify your business

#### 2. Set Up WhatsApp Business API

1. Go to [Meta for Developers](https://developers.facebook.com/)
2. Create a new app
3. Add "WhatsApp" product
4. Complete business verification

#### 3. Get Phone Number

1. In WhatsApp product settings
2. Add phone number (or use test number)
3. Note the **Phone Number ID**

#### 4. Get Access Token

1. Go to WhatsApp → API Setup
2. Generate temporary access token (for testing)
3. For production, set up System User and get permanent token

#### 5. Configure Webhook

1. In WhatsApp → Configuration
2. Set webhook URL: `https://your-domain.com/webhook/whatsapp`
3. Set verify token (use a secure random string)
4. Subscribe to `messages` event

#### 6. Update Environment Variables

```env
WHATSAPP_API_URL=https://graph.facebook.com/v18.0
WHATSAPP_PHONE_NUMBER_ID=your_phone_number_id
WHATSAPP_ACCESS_TOKEN=your_access_token
WHATSAPP_VERIFY_TOKEN=your_verify_token
WHATSAPP_WEBHOOK_SECRET=your_webhook_secret
```

### Option B: Twilio (Alternative)

#### 1. Create Twilio Account

1. Go to [Twilio](https://www.twilio.com/)
2. Sign up for account
3. Verify phone number

#### 2. Set Up WhatsApp Sandbox

1. Go to Twilio Console → Messaging → Try it out → Send a WhatsApp message
2. Follow instructions to join sandbox
3. Note your WhatsApp number

#### 3. Get Credentials

1. Go to Twilio Console → Account → API Keys & Tokens
2. Copy:
   - **Account SID**
   - **Auth Token**

#### 4. Configure Webhook

1. Go to Twilio Console → Phone Numbers → Manage → Active Numbers
2. Configure WhatsApp webhook URL

#### 5. Update Environment Variables

```env
TWILIO_ACCOUNT_SID=your_account_sid
TWILIO_AUTH_TOKEN=your_auth_token
TWILIO_WHATSAPP_NUMBER=whatsapp:+14155238886
```

---

## AWS S3 Setup (Optional)

### 1. Create S3 Bucket

1. Go to [AWS S3 Console](https://s3.console.aws.amazon.com/)
2. Create bucket: `solovivo-media`
3. Configure CORS:

```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["GET", "PUT", "POST", "DELETE"],
    "AllowedOrigins": ["*"],
    "ExposeHeaders": []
  }
]
```

### 2. Create IAM User

1. Go to IAM → Users → Create User
2. Attach policy: `AmazonS3FullAccess` (or create custom policy)
3. Create access key
4. Save credentials securely

### 3. Update Environment Variables

```env
STORAGE_TYPE=s3
AWS_ACCESS_KEY_ID=your_access_key
AWS_SECRET_ACCESS_KEY=your_secret_key
AWS_REGION=us-east-1
AWS_S3_BUCKET=solovivo-media
```

**Note:** For MVP, you can use local storage:

```env
STORAGE_TYPE=local
STORAGE_PATH=./uploads
```

---

## Local Development Setup

### 1. Clone and Install

```bash
cd backend
npm install
```

### 2. Configure Environment

```bash
cp .env.example .env
# Edit .env with your credentials
```

### 3. Start Development Server

```bash
npm run dev
```

Server runs on `http://localhost:3000`

### 4. Test Health Endpoint

```bash
curl http://localhost:3000/health
```

Should return:

```json
{
  "status": "healthy",
  "timestamp": "2024-12-03T...",
  "database": "connected"
}
```

---

## Production Deployment

### Option A: VPS (DigitalOcean, AWS EC2, etc.)

#### 1. Server Setup

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Install MySQL
sudo apt install -y mysql-server

# Install PM2
sudo npm install -g pm2
```

#### 2. Deploy Application

```bash
# Clone repository
git clone <your-repo-url>
cd solo-vivo-backend/backend

# Install dependencies
npm install

# Build application
npm run build

# Set up environment variables
nano .env
```

#### 3. Database Setup

```bash
# Run migrations
npm run prisma:migrate:prod
```

#### 4. Start with PM2

```bash
pm2 start dist/app.js --name solo-vivo-backend
pm2 save
pm2 startup
```

#### 5. Set Up Nginx Reverse Proxy

```nginx
server {
    listen 80;
    server_name api.solovivo.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

#### 6. SSL Certificate (Let's Encrypt)

```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d api.solovivo.com
```

### Option B: Docker

#### 1. Create Dockerfile

```dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY . .
RUN npm run build

EXPOSE 3000

CMD ["node", "dist/app.js"]
```

#### 2. Build and Run

```bash
docker build -t solo-vivo-backend .
docker run -d \
  --name solo-vivo-backend \
  -p 3000:3000 \
  --env-file .env \
  solo-vivo-backend
```

---

## Testing the Setup

### 1. Test Database Connection

```bash
npm run prisma:studio
# Should open Prisma Studio in browser
```

### 2. Test API Endpoints

```bash
# Health check
curl http://localhost:3000/health

# Test authentication (requires valid JWT)
curl -H "Authorization: Bearer <token>" http://localhost:3000/api/ensaios
```

### 3. Test WhatsApp Webhook

#### Verification (GET)

```bash
curl "http://localhost:3000/webhook/whatsapp?hub.mode=subscribe&hub.verify_token=your_verify_token&hub.challenge=test123"
```

Should return: `test123`

#### Message (POST)

```bash
curl -X POST http://localhost:3000/webhook/whatsapp \
  -H "Content-Type: application/json" \
  -d '{
    "entry": [{
      "changes": [{
        "value": {
          "messages": [{
            "from": "5511999999999",
            "id": "test123",
            "type": "text",
            "text": { "body": "/ajuda" }
          }],
          "metadata": {
            "phone_number_id": "your_phone_number_id"
          }
        }
      }]
    }]
  }'
```

### 4. Test WhatsApp Commands

Send a WhatsApp message to your configured number:

```
/criar_ensaio Teste | Soja | 2024/25
```

You should receive a response with the trial ID.

---

## Troubleshooting

### Database Connection Failed

- Verify MySQL is running: `sudo systemctl status mysql`
- Check credentials in `.env`
- Test connection: `mysql -u solovivo_user -p solovivo`

### WhatsApp Webhook Not Receiving Messages

- Verify webhook URL is publicly accessible
- Check webhook configuration in Meta dashboard
- Verify `WHATSAPP_VERIFY_TOKEN` matches
- Check server logs for errors

### Authentication Errors

- Verify Supabase credentials
- Check JWT token is valid and not expired
- Ensure user profile exists in database

### PDF Generation Fails

- Verify all required data is present
- Check file permissions for uploads directory
- Review server logs for specific errors

---

## Next Steps

1. ✅ Complete setup verification
2. ✅ Test all WhatsApp commands
3. ✅ Test API endpoints with frontend
4. ✅ Configure production environment
5. ✅ Set up monitoring and logging
6. ✅ Configure backups

---

**Setup complete! 🎉**

For questions or issues, refer to the main [README.md](./README.md) or contact support.

