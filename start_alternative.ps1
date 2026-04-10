# Alternative Startup Script using Localtunnel
# Use this if ngrok (expo --tunnel) keeps timing out.

Write-Host "Starting Expo on Localhost..." -ForegroundColor Cyan
# Start expo in background
Start-Process -FilePath "npx" -ArgumentList "expo", "start", "--localhost"

Write-Host "Waiting for Expo to start (10 seconds)..." -ForegroundColor Yellow
Start-Sleep -Seconds 10

Write-Host "Creating Localtunnel..." -ForegroundColor Green
Write-Host "--------------------------------------------------"
Write-Host "Asagidaki linki telefonda acabilirsiniz." -ForegroundColor Cyan
Write-Host "--------------------------------------------------"
npx -y localtunnel --port 8081
