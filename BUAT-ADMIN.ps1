param([switch]$Replace)

$ErrorActionPreference = 'Stop'
$yearbookPreviousLocation = Get-Location
$yearbookPreviousUsername = [Environment]::GetEnvironmentVariable('ADMIN_USERNAME', 'Process')
$yearbookPreviousPassword = [Environment]::GetEnvironmentVariable('ADMIN_PASSWORD', 'Process')
try {
    Set-Location -LiteralPath $PSScriptRoot
    $yearbookUsername = Read-Host 'Username admin (3-80 karakter)'
    $yearbookSecret = Read-Host 'Password admin (minimal 12 karakter)' -AsSecureString
    $yearbookCredential = [System.Net.NetworkCredential]::new('', $yearbookSecret)
    $env:ADMIN_USERNAME = $yearbookUsername
    $env:ADMIN_PASSWORD = $yearbookCredential.Password
    if ($Replace) {
        npm run admin:create -- --replace
    } else {
        npm run admin:create
    }
    if ($LASTEXITCODE -ne 0) {
        throw "Pembuatan akun admin gagal (kode keluar $LASTEXITCODE)."
    }
} finally {
    [Environment]::SetEnvironmentVariable('ADMIN_USERNAME', $yearbookPreviousUsername, 'Process')
    [Environment]::SetEnvironmentVariable('ADMIN_PASSWORD', $yearbookPreviousPassword, 'Process')
    Set-Location -LiteralPath $yearbookPreviousLocation.Path
    Remove-Variable yearbookCredential,yearbookSecret,yearbookUsername,yearbookPreviousUsername,yearbookPreviousPassword -ErrorAction SilentlyContinue
}
