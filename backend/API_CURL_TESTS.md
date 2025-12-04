# Solo Vivo Backend API - cURL Test Commands

## Setup

**Base URL:** `http://localhost:3300`

**Authentication:** All `/api/*` endpoints require a Supabase JWT token.

**How to get your token:**
1. Login via frontend at `http://localhost:3000`
2. Open browser DevTools → Console
3. Run: `(await supabase.auth.getSession()).data.session?.access_token`
4. Copy the token and replace `YOUR_SUPABASE_JWT_TOKEN` below

**Replace these placeholders:**
- `YOUR_SUPABASE_JWT_TOKEN` - Your Supabase access token
- `ENSAIO_ID` - A real ensaio UUID from your database
- `YOUR_VERIFY_TOKEN` - WhatsApp webhook verify token from `.env`

---

## 1. Health Check (No Auth Required)

### GET /health
Check server and database status.

```powershell
curl.exe -X GET "http://localhost:3300/health" -H "Content-Type: application/json"
```

**Expected Response:**
```json
{
  "status": "healthy",
  "timestamp": "2025-12-03T...",
  "uptime": 1234.56,
  "environment": "development",
  "database": "connected"
}
```

---

## 2. Ensaios (Trials) API

### 2.1 GET /api/ensaios
List all trials for authenticated user.

```powershell
curl.exe -X GET "http://localhost:3300/api/ensaios" `
  -H "Authorization: Bearer YOUR_SUPABASE_JWT_TOKEN" `
  -H "Content-Type: application/json"
```

**With Filters:**
```powershell
curl.exe -X GET "http://localhost:3300/api/ensaios?status=EM_ANDAMENTO&cultura=Soja&search=teste" `
  -H "Authorization: Bearer YOUR_SUPABASE_JWT_TOKEN" `
  -H "Content-Type: application/json"
```

**Query Parameters:**
- `status` - Filter by status: `EM_ANDAMENTO`, `CONCLUIDO`, `CANCELADO`, `RASCUNHO`
- `cultura` - Filter by culture (e.g., "Soja", "Milho")
- `safra` - Filter by season (e.g., "2024/25")
- `search` - Search in nome and cultura fields

**Expected Response:**
```json
{
  "data": [
    {
      "id": "uuid",
      "nome": "Teste Biofertilizante Soja",
      "cultura": "Soja",
      "safra": "2024/25",
      "status": "EM_ANDAMENTO",
      "fazenda": { "id": "uuid", "nome": "Fazenda Santa Rita" },
      "tratamento": { "produto": "Biofertilizante Premium", "dose": 5 },
      "produtividade": {
        "tratamentoMedia": 3850,
        "controleMedia": 3420,
        "delta": 430,
        "deltaPct": 12.6
      },
      "createdAt": "2024-11-15T10:00:00.000Z",
      "updatedAt": "2024-12-03T10:00:00.000Z"
    }
  ],
  "count": 1
}
```

---

### 2.2 GET /api/ensaios/:id
Get complete trial details.

```powershell
curl.exe -X GET "http://localhost:3300/api/ensaios/ENSAIO_ID" `
  -H "Authorization: Bearer YOUR_SUPABASE_JWT_TOKEN" `
  -H "Content-Type: application/json"
```

**Expected Response:**
```json
{
  "data": {
    "id": "uuid",
    "nome": "Teste Biofertilizante Soja",
    "cultura": "Soja",
    "safra": "2024/25",
    "responsavel": "João Silva",
    "status": "CONCLUIDO",
    "fazenda": { ... },
    "tratamento": { ... },
    "produtividade": { ... },
    "analiseSolo": { ... },
    "localizacao": { ... },
    "parcelas": [ ... ],
    "eventos": [ ... ],
    "createdAt": "2024-11-15T10:00:00.000Z",
    "updatedAt": "2024-12-03T10:00:00.000Z"
  }
}
```

---

### 2.3 GET /api/ensaios/:id/kpis
Get calculated KPIs for a trial.

```powershell
curl.exe -X GET "http://localhost:3300/api/ensaios/ENSAIO_ID/kpis" `
  -H "Authorization: Bearer YOUR_SUPABASE_JWT_TOKEN" `
  -H "Content-Type: application/json"
```

**Expected Response:**
```json
{
  "data": {
    "produtividade": {
      "tratamento": 3850,
      "controle": 3420,
      "delta": 430,
      "deltaPct": 12.6,
      "ic95": { "low": 380, "high": 480 }
    },
    "roi": {
      "precoSaca": 120,
      "custoTratamento": 180,
      "retornoBruto": 516,
      "lucroLiquido": 336,
      "roiPercentual": 186.7
    },
    "solo": {
      "phVariacao": 11.5,
      "moVariacao": 26.1,
      "pVariacao": 50,
      "kVariacao": 29.4,
      "caVariacao": 18.8,
      "mgVariacao": 27.3
    }
  }
}
```

---

### 2.4 GET /api/ensaios/:id/eventos
Get trial events/history.

```powershell
curl.exe -X GET "http://localhost:3300/api/ensaios/ENSAIO_ID/eventos?limit=50&offset=0" `
  -H "Authorization: Bearer YOUR_SUPABASE_JWT_TOKEN" `
  -H "Content-Type: application/json"
```

**Query Parameters:**
- `limit` - Number of events to return (default: 50)
- `offset` - Number of events to skip (default: 0)

**Expected Response:**
```json
{
  "data": [
    {
      "id": "uuid",
      "tipo": "CRIADO",
      "titulo": "Ensaio criado",
      "descricao": "Ensaio criado via WhatsApp",
      "dados": {},
      "createdAt": "2024-11-15T10:00:00.000Z"
    },
    {
      "id": "uuid",
      "tipo": "TRATAMENTO_ADICIONADO",
      "titulo": "Protocolo de tratamento adicionado",
      "descricao": "Produto: Biofertilizante Premium, Dose: 5 L/ha",
      "createdAt": "2024-11-15T11:00:00.000Z"
    }
  ],
  "count": 2
}
```

---

### 2.5 GET /api/ensaios/:id/relatorio
Generate and download PDF report.

```powershell
curl.exe -X GET "http://localhost:3300/api/ensaios/ENSAIO_ID/relatorio" `
  -H "Authorization: Bearer YOUR_SUPABASE_JWT_TOKEN" `
  --output "relatorio-ENSAIO_ID.pdf"
```

**Response:**
- Content-Type: `application/pdf`
- Content-Disposition: `attachment; filename="ensaio-...pdf"`
- Body: PDF file binary data

---

## 3. WhatsApp Webhook API

### 3.1 GET /webhook/whatsapp
Webhook verification (called by WhatsApp/Meta during setup).

```powershell
curl.exe -X GET "http://localhost:3300/webhook/whatsapp?hub.mode=subscribe&hub.verify_token=YOUR_VERIFY_TOKEN&hub.challenge=123456"
```

**Query Parameters:**
- `hub.mode` - Must be "subscribe"
- `hub.verify_token` - Must match `WHATSAPP_VERIFY_TOKEN` from `.env`
- `hub.challenge` - Challenge string to return

**Expected Response:**
- Status: `200 OK`
- Body: The `hub.challenge` value (e.g., "123456")

---

### 3.2 POST /webhook/whatsapp
Receive incoming WhatsApp messages.

**Meta WhatsApp Business API Format:**
```powershell
curl.exe -X POST "http://localhost:3300/webhook/whatsapp" `
  -H "Content-Type: application/json" `
  -d '{
    "entry": [
      {
        "changes": [
          {
            "value": {
              "messages": [
                {
                  "from": "5511999999999",
                  "id": "wamid.xxx",
                  "type": "text",
                  "text": {
                    "body": "/ajuda"
                  }
                }
              ],
              "metadata": {
                "phone_number_id": "xxx"
              }
            }
          }
        ]
      }
    ]
  }'
```

**Expected Response:**
```json
{
  "status": "received"
}
```

**Twilio Format:**
```powershell
curl.exe -X POST "http://localhost:3300/webhook/whatsapp" `
  -H "Content-Type: application/json" `
  -d '{
    "From": "whatsapp:+5511999999999",
    "To": "whatsapp:+5511888888888",
    "Body": "/ajuda",
    "MessageSid": "SM123456789"
  }'
```

---

## 4. CORS Preflight Test

### OPTIONS /api/ensaios
Test CORS configuration.

```powershell
curl.exe -X OPTIONS "http://localhost:3300/api/ensaios" `
  -H "Origin: http://localhost:3000" `
  -H "Access-Control-Request-Method: GET" `
  -H "Access-Control-Request-Headers: authorization,content-type" `
  -v
```

**Expected Headers in Response:**
```
Access-Control-Allow-Origin: http://localhost:3000
Access-Control-Allow-Credentials: true
Access-Control-Allow-Methods: GET,HEAD,PUT,PATCH,POST,DELETE
Access-Control-Allow-Headers: authorization,content-type
```

---

## Error Responses

All errors follow this format:

```json
{
  "error": "Error Type",
  "message": "Human-readable error message"
}
```

### Common Status Codes:
- `200` - Success
- `400` - Bad Request (validation error)
- `401` - Unauthorized (missing or invalid token)
- `403` - Forbidden (insufficient permissions)
- `404` - Not Found
- `409` - Conflict (duplicate record)
- `500` - Internal Server Error
- `503` - Service Unavailable (database disconnected)

### Example Error Response:
```json
{
  "error": "Unauthorized",
  "message": "No token provided"
}
```

---

## Quick Test Script (PowerShell)

Save this as `test-all-apis.ps1`:

```powershell
param(
    [string]$Token = "YOUR_SUPABASE_JWT_TOKEN",
    [string]$EnsaioId = "ENSAIO_ID"
)

$BaseUrl = "http://localhost:3300"

Write-Host "Testing Health Check..." -ForegroundColor Yellow
curl.exe -X GET "$BaseUrl/health"

Write-Host "`nTesting List Ensaios..." -ForegroundColor Yellow
curl.exe -X GET "$BaseUrl/api/ensaios" -H "Authorization: Bearer $Token"

Write-Host "`nTesting Get Ensaio Details..." -ForegroundColor Yellow
curl.exe -X GET "$BaseUrl/api/ensaios/$EnsaioId" -H "Authorization: Bearer $Token"

Write-Host "`nTesting Get KPIs..." -ForegroundColor Yellow
curl.exe -X GET "$BaseUrl/api/ensaios/$EnsaioId/kpis" -H "Authorization: Bearer $Token"

Write-Host "`nTesting Get Eventos..." -ForegroundColor Yellow
curl.exe -X GET "$BaseUrl/api/ensaios/$EnsaioId/eventos?limit=10" -H "Authorization: Bearer $Token"

Write-Host "`nAll tests completed!" -ForegroundColor Green
```

**Usage:**
```powershell
.\test-all-apis.ps1 -Token "your_token_here" -EnsaioId "your_ensaio_id"
```

---

## Notes

1. **Windows PowerShell:** Use `curl.exe` instead of `curl` to avoid PowerShell alias issues
2. **Token Expiration:** Supabase tokens expire. Get a fresh token if you get 401 errors
3. **Database:** Ensure MySQL is running and `DATABASE_URL` is correct in `.env`
4. **CORS:** Backend must have `CORS_ORIGIN=http://localhost:3000` in `.env` for frontend requests
5. **Port:** Default backend port is `3300` (check your `.env` `PORT` variable)

---

**Last Updated:** December 3, 2025

