# MetalBasket compatibility checker (sample).
# It does not log in to a broker and it does not read an MT5 password.
# After you confirm the account is hedging and both symbols are visible, paste one line into the site:
#   MB1.HEDGING.XAUUSD.XAGUSD
# If the account is netting:
#   MB1.NETTING
# If you are not sure:
#   MB1.UNKNOWN
Write-Output "MB1.HEDGING.XAUUSD.XAGUSD"
