# ===============================================
# SETUP SSH PARA PC REMOTE CONTROL
# Execute como ADMINISTRADOR
# ===============================================

Write-Host "========================================" -ForegroundColor Cyan
Write-Host " SSH Setup para PC Remote Control" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan

# 1. Instalar OpenSSH Server
Write-Host "`n[1/5] Instalando OpenSSH Server..." -ForegroundColor Yellow
Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0

# 2. Iniciar e habilitar o serviço
Write-Host "`n[2/5] Iniciando serviço SSH..." -ForegroundColor Yellow
Start-Service sshd
Set-Service -Name sshd -StartupType 'Automatic'

# 3. Gerar chaves SSH
Write-Host "`n[3/5] Gerando chaves SSH..." -ForegroundColor Yellow
$keyPath = "$HOME\.ssh\id_rsa_netlify"
if (Test-Path $keyPath) {
    Write-Host "  Chave já existe em $keyPath" -ForegroundColor Gray
} else {
    ssh-keygen -t rsa -b 4096 -f $keyPath -N '""'
}

# 4. Adicionar chave pública aos autorizados
Write-Host "`n[4/5] Configurando chaves autorizadas..." -ForegroundColor Yellow
$authorizedFile = "C:\ProgramData\ssh\administrators_authorized_keys"
$publicKey = Get-Content "$keyPath.pub"

if (!(Test-Path $authorizedFile)) {
    New-Item -Path $authorizedFile -ItemType File -Force | Out-Null
}
Add-Content -Path $authorizedFile -Value $publicKey -ErrorAction SilentlyContinue
icacls $authorizedFile /inheritance:r /grant "Administrators:F" /grant "SYSTEM:F" | Out-Null

# 5. Gerar Base64 da chave privada
Write-Host "`n[5/5] Gerando Base64 da chave privada..." -ForegroundColor Yellow
$privateKey = Get-Content $keyPath -Raw
$base64Key = [Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes($privateKey))

Write-Host "`n========================================" -ForegroundColor Green
Write-Host " SETUP COMPLETO!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green

Write-Host "`nSua chave Base64 (COPIE PARA O NETLIFY):" -ForegroundColor Cyan
Write-Host "----------------------------------------" -ForegroundColor Gray
Write-Host $base64Key -ForegroundColor White
Write-Host "----------------------------------------" -ForegroundColor Gray

Write-Host "`nPróximos passos:" -ForegroundColor Yellow
Write-Host "1. Copie a chave Base64 acima" -ForegroundColor White
Write-Host "2. Cole no Netlify: Site Settings > Environment Variables > SSH_PRIVATE_KEY" -ForegroundColor White
Write-Host "3. Inicie o Cloudflare Tunnel: cloudflared tunnel run pc-tunnel" -ForegroundColor White

# Copiar para clipboard
$base64Key | Set-Clipboard
Write-Host "`n[COPIADO PARA A ÁREA DE TRANSFERÊNCIA!]" -ForegroundColor Green
