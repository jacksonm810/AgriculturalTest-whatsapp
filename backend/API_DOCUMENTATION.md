# Solo Vivo Backend API Documentation

## Base URL

- **Development:** `http://localhost:3000`
- **Production:** `https://api.solovivo.com`

## Authentication

All API endpoints (except `/health` and `/webhook/whatsapp`) require authentication using Supabase JWT tokens.

### Headers

```
Authorization: Bearer <supabase_jwt_token>
Content-Type: application/json
```

---

## Endpoints

### Health Check

#### GET /health

Check server health and database connection.

**Response:**

```json
{
  "status": "healthy",
  "timestamp": "2024-12-03T10:00:00.000Z",
  "uptime": 3600,
  "environment": "production",
  "database": "connected"
}
```

---

### Trials

#### GET /api/ensaios

List all trials for authenticated user.

**Query Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `status` | string | Filter by status (EM_ANDAMENTO, CONCLUIDO, CANCELADO, RASCUNHO) |
| `cultura` | string | Filter by culture |
| `safra` | string | Filter by season |
| `search` | string | Search in nome and cultura |

**Example Request:**

```
GET /api/ensaios?status=EM_ANDAMENTO&cultura=Soja&search=teste
```

**Response:**

```json
{
  "data": [
    {
      "id": "uuid",
      "nome": "Teste Biofertilizante Soja",
      "cultura": "Soja",
      "safra": "2024/25",
      "status": "EM_ANDAMENTO",
      "fazenda": {
        "id": "uuid",
        "nome": "Fazenda Santa Rita"
      },
      "tratamento": {
        "produto": "Biofertilizante Premium",
        "dose": 5
      },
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

#### GET /api/ensaios/:id

Get complete trial details.

**Response:**

```json
{
  "data": {
    "id": "uuid",
    "nome": "Teste Biofertilizante Soja",
    "cultura": "Soja",
    "safra": "2024/25",
    "responsavel": "João Silva",
    "status": "CONCLUIDO",
    "fazenda": {
      "id": "uuid",
      "nome": "Fazenda Santa Rita",
      "logoUrl": "https://...",
      "endereco": "...",
      "cidade": "...",
      "estado": "..."
    },
    "tratamento": {
      "id": "uuid",
      "produto": "Biofertilizante Premium",
      "lote": "BF-2024-001",
      "dose": 5,
      "unidade": "L/ha",
      "metodo": "Aplicação foliar",
      "equipamento": "Pulverizador autopropelido",
      "dataAplicacao": "2024-11-15T00:00:00.000Z"
    },
    "produtividade": {
      "id": "uuid",
      "tratamentoMedia": 3850,
      "controleMedia": 3420,
      "unidade": "kg/ha",
      "delta": 430,
      "deltaPct": 12.6,
      "ic95Low": 380,
      "ic95High": 480,
      "fonte": "Colhedora com sensor Trimble",
      "dataColeta": "2024-12-01T00:00:00.000Z"
    },
    "analiseSolo": {
      "id": "uuid",
      "phBaseline": 5.2,
      "phPos": 5.8,
      "moBaseline": 2.3,
      "moPos": 2.9,
      "pBaseline": 12,
      "pPos": 18,
      "kBaseline": 85,
      "kPos": 110,
      "caBaseline": 3.2,
      "caPos": 3.8,
      "mgBaseline": 1.1,
      "mgPos": 1.4,
      "dataAnalise": "2024-11-20T00:00:00.000Z"
    },
    "localizacao": {
      "id": "uuid",
      "latitude": -23.5505,
      "longitude": -46.6333,
      "areaHectares": 50,
      "altitude": 760,
      "tipoSolo": "Latossolo Vermelho-Amarelo"
    },
    "parcelas": [
      {
        "id": "uuid",
        "tipo": "TRATAMENTO",
        "areaHectares": 25
      },
      {
        "id": "uuid",
        "tipo": "CONTROLE",
        "areaHectares": 25
      }
    ],
    "eventos": [
      {
        "id": "uuid",
        "tipo": "CRIADO",
        "titulo": "Ensaio criado",
        "descricao": "Ensaio criado via WhatsApp",
        "createdAt": "2024-11-15T10:00:00.000Z"
      }
    ],
    "createdAt": "2024-11-15T10:00:00.000Z",
    "updatedAt": "2024-12-03T10:00:00.000Z"
  }
}
```

---

#### GET /api/ensaios/:id/kpis

Get calculated KPIs for a trial.

**Response:**

```json
{
  "data": {
    "produtividade": {
      "tratamento": 3850,
      "controle": 3420,
      "delta": 430,
      "deltaPct": 12.6,
      "ic95": {
        "low": 380,
        "high": 480
      }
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

#### GET /api/ensaios/:id/eventos

Get trial events/history.

**Query Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `limit` | number | Number of events to return (default: 50) |
| `offset` | number | Number of events to skip (default: 0) |

**Response:**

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

#### GET /api/ensaios/:id/relatorio

Generate and download PDF report.

**Response:**

- Content-Type: `application/pdf`
- Content-Disposition: `attachment; filename="ensaio-...pdf"`
- Body: PDF file binary data

---

## Error Responses

All errors follow this format:

```json
{
  "error": "Error Type",
  "message": "Human-readable error message"
}
```

### Status Codes

- `200` - Success
- `400` - Bad Request (validation error)
- `401` - Unauthorized (missing or invalid token)
- `403` - Forbidden (insufficient permissions)
- `404` - Not Found
- `409` - Conflict (duplicate record)
- `500` - Internal Server Error

### Example Error Response

```json
{
  "error": "Validation Error",
  "message": "Invalid request data",
  "details": [
    {
      "path": "nome",
      "message": "Nome is required"
    }
  ]
}
```

---

## Rate Limiting

API endpoints are rate-limited to prevent abuse:

- **Window:** 15 minutes
- **Max Requests:** 100 per window
- **Headers:** Rate limit info included in response headers

---

## Webhooks

### WhatsApp Webhook

#### GET /webhook/whatsapp

Webhook verification (called by WhatsApp).

**Query Parameters:**

- `hub.mode` - Must be "subscribe"
- `hub.verify_token` - Must match `WHATSAPP_VERIFY_TOKEN`
- `hub.challenge` - Challenge string to return

**Response:**

Returns `hub.challenge` if verification succeeds.

#### POST /webhook/whatsapp

Receive WhatsApp messages.

**Request Body:** (Meta WhatsApp Business API format)

```json
{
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
}
```

**Response:**

```json
{
  "status": "received"
}
```

---

## Data Models

### Ensaio (Trial)

```typescript
{
  id: string;
  userId: string;
  fazendaId?: string;
  nome: string;
  cultura: string;
  safra: string;
  responsavel?: string;
  status: "EM_ANDAMENTO" | "CONCLUIDO" | "CANCELADO" | "RASCUNHO";
  createdAt: Date;
  updatedAt: Date;
}
```

### Tratamento (Treatment)

```typescript
{
  id: string;
  ensaioId: string;
  produto: string;
  lote?: string;
  dose: number;
  unidade: string;
  metodo?: string;
  equipamento?: string;
  dataAplicacao: Date;
}
```

### Produtividade (Productivity)

```typescript
{
  id: string;
  ensaioId: string;
  tratamentoMedia: number;
  controleMedia: number;
  unidade: string;
  delta: number;
  deltaPct: number;
  ic95Low?: number;
  ic95High?: number;
  fonte?: string;
  dataColeta: Date;
}
```

---

## Examples

### cURL Examples

#### List Trials

```bash
curl -X GET \
  'http://localhost:3000/api/ensaios?status=EM_ANDAMENTO' \
  -H 'Authorization: Bearer <token>'
```

#### Get Trial Details

```bash
curl -X GET \
  'http://localhost:3000/api/ensaios/uuid' \
  -H 'Authorization: Bearer <token>'
```

#### Get KPIs

```bash
curl -X GET \
  'http://localhost:3000/api/ensaios/uuid/kpis' \
  -H 'Authorization: Bearer <token>'
```

#### Generate PDF

```bash
curl -X GET \
  'http://localhost:3000/api/ensaios/uuid/relatorio' \
  -H 'Authorization: Bearer <token>' \
  --output relatorio.pdf
```

---

## Support

For API support, contact the development team.

---

**Last Updated:** December 3, 2025

