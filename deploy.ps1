# Quick deploy script for Family (Cloudflare Workers + Static Assets + D1)
Write-Host "1/2 Building frontend..." -ForegroundColor Cyan
npm --prefix frontend run build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "2/2 Deploying to Cloudflare Workers..." -ForegroundColor Cyan
npx wrangler deploy
