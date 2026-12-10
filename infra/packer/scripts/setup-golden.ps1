#Requires -Version 5.1
<#
.SYNOPSIS
  Prepares the MetalBasket golden MT5 portable template on a Windows host image.

.NOTES
  Scaffold only. Do not embed MT5 master passwords. HOSTED_PLAN_ENABLED stays false
  until legal sign-off. Run via Packer after installing MT5 /portable.
#>

$ErrorActionPreference = "Stop"

$Golden = "D:\mb\golden"
$Instances = "D:\mb\instances"
$AgentDir = "C:\MetalBasket\host-agent"

New-Item -ItemType Directory -Force -Path $Golden, $Instances, $AgentDir | Out-Null

# Expected after manual / scripted MT5 portable install into $Golden:
#   terminal64.exe
#   MQL5\Experts\MetalBasket.ex5
#   MQL5\Experts\MetalLink.ex5
#   MQL5\Presets\*.set
# Max bars in chart = 5000; disable news UI noise and auto-update where possible.

@"
MetalBasket golden template marker
Built: $(Get-Date -Format o)
Do not store credentials in this folder.
"@ | Set-Content -Path (Join-Path $Golden "GOLDEN_TEMPLATE") -Encoding UTF8

# Low-privilege terminal account is created by the host bootstrap (not in this scaffold).
# Host agent installs as a Windows service and connects outbound to the orchestrator over mTLS.

Write-Host "Golden scaffold folders ready at $Golden"
