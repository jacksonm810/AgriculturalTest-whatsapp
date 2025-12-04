# Solo Vivo Backend API Test Script (PowerShell)
# Usage: .\test-all-apis.ps1 -Token "YOUR_SUPABASE_JWT_TOKEN" -EnsaioId "ENSAIO_ID"

param(
    [Parameter(Mandatory=$false)]
    [string]$Token = "YOUR_SUPABASE_JWT_TOKEN",
    
    [Parameter(Mandatory=$false)]
    [string]$EnsaioId = "ENSAIO_ID"
)

$BaseUrl = "http://localhost:3300"

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "Solo Vivo Backend API Tests" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "Base URL: $BaseUrl" -ForegroundColor Gray
Write-Host ""

# 1. Health Check (No Auth)
Write-Host "1. Testing Health Check (GET /health)..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "$BaseUrl/health" -Method GET -ContentType "application/json" -UseBasicParsing
    Write-Host "Status: $($response.StatusCode)" -ForegroundColor Green
    $response.Content | ConvertFrom-Json | ConvertTo-Json -Depth 5
} catch {
    Write-Host "Error: $($_.Exception.Message)" -ForegroundColor Red
}
Write-Host ""

# 2. List Ensaios (Auth Required)
Write-Host "2. Testing List Ensaios (GET /api/ensaios)..." -ForegroundColor Yellow
if ($Token -eq "YOUR_SUPABASE_JWT_TOKEN") {
    Write-Host "⚠️  Skipping - Token not provided" -ForegroundColor Yellow
} else {
    try {
        $headers = @{
            "Authorization" = "Bearer $Token"
            "Content-Type" = "application/json"
        }
        $response = Invoke-WebRequest -Uri "$BaseUrl/api/ensaios" -Method GET -Headers $headers -UseBasicParsing
        Write-Host "Status: $($response.StatusCode)" -ForegroundColor Green
        $json = $response.Content | ConvertFrom-Json
        Write-Host "Found $($json.count) ensaio(s)" -ForegroundColor Cyan
        $json | ConvertTo-Json -Depth 3
    } catch {
        Write-Host "Error: $($_.Exception.Message)" -ForegroundColor Red
        if ($_.Exception.Response) {
            $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
            $responseBody = $reader.ReadToEnd()
            Write-Host "Response: $responseBody" -ForegroundColor Red
        }
    }
}
Write-Host ""

# 3. List Ensaios with Filters
Write-Host "3. Testing List Ensaios with Filters (GET /api/ensaios?status=EM_ANDAMENTO)..." -ForegroundColor Yellow
if ($Token -eq "YOUR_SUPABASE_JWT_TOKEN") {
    Write-Host "⚠️  Skipping - Token not provided" -ForegroundColor Yellow
} else {
    try {
        $headers = @{
            "Authorization" = "Bearer $Token"
            "Content-Type" = "application/json"
        }
        $response = Invoke-WebRequest -Uri "$BaseUrl/api/ensaios?status=EM_ANDAMENTO&cultura=Soja" -Method GET -Headers $headers -UseBasicParsing
        Write-Host "Status: $($response.StatusCode)" -ForegroundColor Green
        $response.Content | ConvertFrom-Json | ConvertTo-Json -Depth 3
    } catch {
        Write-Host "Error: $($_.Exception.Message)" -ForegroundColor Red
    }
}
Write-Host ""

# 4. Get Ensaio Details (Auth Required)
Write-Host "4. Testing Get Ensaio Details (GET /api/ensaios/:id)..." -ForegroundColor Yellow
if ($Token -eq "YOUR_SUPABASE_JWT_TOKEN" -or $EnsaioId -eq "ENSAIO_ID") {
    Write-Host "⚠️  Skipping - Token or EnsaioId not provided" -ForegroundColor Yellow
} else {
    try {
        $headers = @{
            "Authorization" = "Bearer $Token"
            "Content-Type" = "application/json"
        }
        $response = Invoke-WebRequest -Uri "$BaseUrl/api/ensaios/$EnsaioId" -Method GET -Headers $headers -UseBasicParsing
        Write-Host "Status: $($response.StatusCode)" -ForegroundColor Green
        $response.Content | ConvertFrom-Json | ConvertTo-Json -Depth 5
    } catch {
        Write-Host "Error: $($_.Exception.Message)" -ForegroundColor Red
    }
}
Write-Host ""

# 5. Get Ensaio KPIs (Auth Required)
Write-Host "5. Testing Get Ensaio KPIs (GET /api/ensaios/:id/kpis)..." -ForegroundColor Yellow
if ($Token -eq "YOUR_SUPABASE_JWT_TOKEN" -or $EnsaioId -eq "ENSAIO_ID") {
    Write-Host "⚠️  Skipping - Token or EnsaioId not provided" -ForegroundColor Yellow
} else {
    try {
        $headers = @{
            "Authorization" = "Bearer $Token"
            "Content-Type" = "application/json"
        }
        $response = Invoke-WebRequest -Uri "$BaseUrl/api/ensaios/$EnsaioId/kpis" -Method GET -Headers $headers -UseBasicParsing
        Write-Host "Status: $($response.StatusCode)" -ForegroundColor Green
        $response.Content | ConvertFrom-Json | ConvertTo-Json -Depth 5
    } catch {
        Write-Host "Error: $($_.Exception.Message)" -ForegroundColor Red
    }
}
Write-Host ""

# 6. Get Ensaio Eventos (Auth Required)
Write-Host "6. Testing Get Ensaio Eventos (GET /api/ensaios/:id/eventos)..." -ForegroundColor Yellow
if ($Token -eq "YOUR_SUPABASE_JWT_TOKEN" -or $EnsaioId -eq "ENSAIO_ID") {
    Write-Host "⚠️  Skipping - Token or EnsaioId not provided" -ForegroundColor Yellow
} else {
    try {
        $headers = @{
            "Authorization" = "Bearer $Token"
            "Content-Type" = "application/json"
        }
        $response = Invoke-WebRequest -Uri "$BaseUrl/api/ensaios/$EnsaioId/eventos?limit=10&offset=0" -Method GET -Headers $headers -UseBasicParsing
        Write-Host "Status: $($response.StatusCode)" -ForegroundColor Green
        $response.Content | ConvertFrom-Json | ConvertTo-Json -Depth 3
    } catch {
        Write-Host "Error: $($_.Exception.Message)" -ForegroundColor Red
    }
}
Write-Host ""

# 7. Test CORS Preflight (OPTIONS)
Write-Host "7. Testing CORS Preflight (OPTIONS /api/ensaios)..." -ForegroundColor Yellow
try {
    $headers = @{
        "Origin" = "http://localhost:3000"
        "Access-Control-Request-Method" = "GET"
        "Access-Control-Request-Headers" = "authorization,content-type"
    }
    $response = Invoke-WebRequest -Uri "$BaseUrl/api/ensaios" -Method OPTIONS -Headers $headers -UseBasicParsing
    Write-Host "Status: $($response.StatusCode)" -ForegroundColor Green
    Write-Host "CORS Headers:" -ForegroundColor Cyan
    if ($response.Headers['Access-Control-Allow-Origin']) {
        Write-Host "  Access-Control-Allow-Origin: $($response.Headers['Access-Control-Allow-Origin'])" -ForegroundColor Green
    }
    if ($response.Headers['Access-Control-Allow-Methods']) {
        Write-Host "  Access-Control-Allow-Methods: $($response.Headers['Access-Control-Allow-Methods'])" -ForegroundColor Green
    }
} catch {
    Write-Host "Error: $($_.Exception.Message)" -ForegroundColor Red
}
Write-Host ""

# 8. WhatsApp Webhook Verification (GET)
Write-Host "8. Testing WhatsApp Webhook Verification (GET /webhook/whatsapp)..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "$BaseUrl/webhook/whatsapp?hub.mode=subscribe&hub.verify_token=YOUR_VERIFY_TOKEN&hub.challenge=123456" -Method GET -UseBasicParsing
    Write-Host "Status: $($response.StatusCode)" -ForegroundColor Green
    Write-Host "Response: $($response.Content)" -ForegroundColor Cyan
} catch {
    Write-Host "Error: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "Note: This will fail if WHATSAPP_VERIFY_TOKEN doesn't match" -ForegroundColor Yellow
}
Write-Host ""

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "All API tests completed!" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "To test with real data:" -ForegroundColor Yellow
Write-Host "  .\test-all-apis.ps1 -Token 'your_supabase_token' -EnsaioId 'your_ensaio_uuid'" -ForegroundColor Gray

