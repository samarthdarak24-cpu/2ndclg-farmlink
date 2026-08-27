$body = @{email='samarth@kisanexus.com';password='password123'} | ConvertTo-Json
try {
  $login = Invoke-WebRequest -Uri 'http://localhost:3001/api/auth/login' -Method POST -ContentType 'application/json' -Body $body -UseBasicParsing
  $token = ($login.Content | ConvertFrom-Json).token
  
  $r = Invoke-WebRequest -Uri 'http://localhost:3001/api/dashboard' -Headers @{"Authorization"="Bearer $token"} -UseBasicParsing
  Write-Host "Dashboard Status: $($r.StatusCode)"
  Write-Host $r.Content
} catch {
  Write-Host "Error: $($_.Exception.Message)"
}
