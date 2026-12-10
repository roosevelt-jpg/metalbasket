# Access checkout — Stripe Payment Link + USDT

Subscribers on the paid path pick **Card (Stripe)** or **USDT** at onboarding checkout. Admin configures both methods in **Admin → Settings**.

## Admin setup

| Setting | What to paste |
| --- | --- |
| `PAID_PRICE_USD` | One-time access fee (default 50) |
| `STRIPE_PAYMENT_LINK` | Stripe Payment Link URL (`https://buy.stripe.com/...`) |
| `USDT_WALLET_ADDRESS` | Receiving wallet |
| `USDT_NETWORK` | e.g. `TRC20`, `ERC20`, `BEP20` |
| `USDT_WALLET_QR_URL` | Optional `/public` image path; empty → auto QR at `/api/checkout/usdt-qr` |

## Subscriber flow

1. Compatibility check → submit MT5 account (paid path).
2. Checkout: choose Stripe or USDT.
3. **Stripe:** redirect to the admin payment link (`client_reference_id` = account id). Webhook `checkout.session.completed` confirms, or staff clicks **Confirm payment & activate** on Admin → Payments.
4. **USDT:** show network, address, QR; subscriber sends exact amount and pastes tx hash → `NEEDS_REVIEW` until staff confirms (or auto-verify when enabled).
5. On confirm: account `VERIFIED` + user `ACTIVE` → redirect `/app/accounts/:id?activated=1` → setup guide + pairing code → log into MT5 / EA.

## Notes

- Dummy/sample wallet and `test_dummy` Stripe links are labelled sample data.
- No MT5 passwords in the web app. `HOSTED_PLAN_ENABLED` stays false.
