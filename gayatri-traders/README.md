# Gayatri Traders account

This React app provides email/password sign-in, email OTP registration, OTP verification, and code resending. It uses the existing Express auth routes and saves the issued JWT as `userToken`, which the storefront uses at checkout.

The storefront also includes product search, a device-saved wishlist, order tracking by order reference and checkout email, and an accessible mobile navigation menu.

## Run the complete website

1. Install dependencies once if needed:

```powershell
npm install --prefix Backend
npm install --prefix gayatri-traders
```

2. Configure `Backend/.env` with `MONGO_URI`, `JWT_SECRET`, `EMAIL_USER`, and `EMAIL_PASS`. For Gmail, use an app password. `ADMIN_EMAIL` and `ADMIN_PASSWORD` are optional; set both only if startup should provision an admin account.
3. From the repository root, run:

   ```powershell
   npm start
   ```

The root `prestart` script builds the React account app, then starts Express. Open **http://localhost:3000** for the storefront. The same server connects the storefront, React account pages, auth/order APIs, and admin pages; the storefront **Sign in** link opens `/account`. The server does not overwrite an admin password unless both optional admin values are configured.

Storefront navigation opens `/products`, `/wishlist`, `/process`, `/about`, `/contact`, and `/track-order` as separate pages. Account navigation uses `/account` for sign-in, `/account/register` for sign-up, `/account/verify` for the email code, and `/account/welcome` after sign-in. Browser back/forward navigation is supported.
