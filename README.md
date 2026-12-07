# ORGANIC. (organicmotion Juice Co.) — Square Checkout Bundle

## Quick Deploy (Vercel)
1. Upload this folder to GitHub or deploy directly via Vercel CLI (`vercel`).
2. In Vercel Project Settings -> Environment Variables, add:
   - `SQUARE_ACCESS_TOKEN`
   - `SQUARE_LOCATION_ID`
   - `SQUARE_ENVIRONMENT` (`sandbox` for testing or `production` for live)
   - `REDIRECT_URL` (optional post-payment URL)
3. Visit your live site—clicking **Review & Place Order** in the Order Bag calls `/api/create-checkout` and redirects customers straight to Square Checkout with Apple Pay, Google Pay, Cash App Pay, Afterpay, and card support.
