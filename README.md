# FTTH BillPay Tracker

BillPay stores customer details and payment history in Supabase.

## Features

- Add, edit, search, and delete customers.
- Store name, address, mobile number, service number, and notes.
- Record bill payments with date, amount, payment method, and reference notes.
- View each customer's payment history.
- Search by name, address, mobile number, or service number.
- Light and dark themes.
- One-time migration of older browser data from localStorage.

## Sign in

Open the app and choose **Create account**. Enter your email and a password with at least 8 characters. If email confirmation is enabled, confirm the message sent to your inbox, then sign in.

Only authenticated users can access customer and payment records. Row Level Security is enabled on both database tables. Each account can access only its own records.

## Supabase

The app is connected to the Bill Pay Supabase project. The database contains:

- `public.customers`
- `public.payments`

The browser uses the project's publishable key. Never put a Supabase secret or service_role key in frontend code.

## GitHub Pages

The app files are in the repository root:

- `index.html`
- `app.js`
- `style.css`
- `config.js`

Keep `manifest.json` if present. The app loads Supabase JavaScript from jsDelivr and requires an internet connection.
