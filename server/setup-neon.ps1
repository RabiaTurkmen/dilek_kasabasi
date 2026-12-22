param([switch]$FromClipboard)
$ErrorActionPreference = 'Stop'
$secret = $null
$previous = $env:DATABASE_URL
try {
    if ($FromClipboard) {
        $value = [string](Get-Clipboard -Raw -Format Text)
    } else {
        $secret = Read-Host 'Neon connection string (postgresql://...)' -AsSecureString
        $value = [Net.NetworkCredential]::new('', $secret).Password
    }
    # Accept the URI, a single DATABASE_URL assignment or the quoted psql command.
    $value = $value.Trim() -replace '^(?:DATABASE_URL\s*=\s*|psql\s+)', ''
    $value = $value.Trim().Trim([char]39,[char]34).Trim()
    if ($value.Length -le 1) {
        Write-Host 'Adres eksik. Neon adresini kopyala ve npm.cmd run db:setup -- -FromClipboard komutunu kullan.'
        exit 1
    }
    if ($value -notmatch '^postgres(?:ql)?://[^\s]+$') {
        Write-Host 'Neon ekraninda Connection string alanindaki postgresql:// ile baslayan adresi kopyala.'
        exit 1
    }
    $env:DATABASE_URL = $value
    node (Join-Path $PSScriptRoot 'database.js')
    if ($LASTEXITCODE -ne 0) { exit 1 }
    $folder = Join-Path $env:LOCALAPPDATA 'DilekKasabasi'
    [IO.Directory]::CreateDirectory($folder) | Out-Null
    $normalized = ConvertTo-SecureString -String $value -AsPlainText -Force
    $normalized | Export-Clixml -LiteralPath (Join-Path $folder 'neon.xml')
    Write-Host 'Neon ayarlari Windows hesabina kaydedildi.'
} finally {
    $env:DATABASE_URL = $previous
    $value = $null
    if ($secret) { $secret.Dispose() }
    if ($normalized) { $normalized.Dispose() }
}