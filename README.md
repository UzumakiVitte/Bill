# FTTH BillPay Tracker, Supabase version

This version stores customers and payment history in Supabase instead of browser localStorage.

## One required setup

Open `config.js` and replace:

`PASTE_YOUR_SUPABASE_PUBLISHABLE_KEY_HERE`

with the Publishable key from your Supabase project.

Do not use a Secret or service_role key.

The project URL is already configured.

## Supabase setup already completed

The database should contain:

- `customers`
- `payments`

RLS policies should allow your authenticated BillPay user to access both tables.

## GitHub Pages

Upload these files to the root of the FTTH repository:

- `index.html`
- `app.js`
- `style.css`
- `config.js`

Keep your existing `manifest.json` if you already have one.

The app requires an internet connection because it loads the Supabase JavaScript library from jsDelivr.

## Existing local data

The app includes a one-time migration attempt. If the old app has customer data in localStorage on the same browser, after you sign in it will attempt to copy customers and payments into Supabase, then remove the old local copy.
