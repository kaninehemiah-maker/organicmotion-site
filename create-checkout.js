const crypto = require("crypto");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const accessToken = process.env.SQUARE_ACCESS_TOKEN;
  const locationId = process.env.SQUARE_LOCATION_ID;
  if (!accessToken || !locationId) {
    return res.status(500).json({ error: "Missing SQUARE_ACCESS_TOKEN or SQUARE_LOCATION_ID in Vercel" });
  }

  const { items = [], batchDay = "Tuesday (9 AM - 3 PM)", orderFrequency = "one-time" } = req.body || {};
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: "Cart is empty" });
  }

  const isSandbox = (process.env.SQUARE_ENVIRONMENT || "").toLowerCase() === "sandbox";
  const baseUrl = isSandbox
    ? "https://connect.squareupsandbox.com"
    : "https://connect.squareup.com";

  const lineItems = items.map((item) => ({
    name: `${item.title} (${item.variantLabel})`,
    quantity: String(Math.max(1, Number(item.qty) || 1)),
    base_price_money: {
      amount: Math.round(Number(item.price) * 100),
      currency: "USD"
    }
  }));

  const isSubscription = orderFrequency !== "one-time";
  const order = {
    location_id: locationId,
    line_items: lineItems,
    ...(isSubscription
      ? {
          discounts: [
            {
              name: "Subscriber Savings (10%)",
              percentage: "10",
              scope: "ORDER"
            }
          ]
        }
      : {})
  };

  const payload = {
    idempotency_key: crypto.randomUUID(),
    order,
    payment_note: `ORGANIC. | Batch: ${batchDay} | Frequency: ${orderFrequency}`,
    checkout_options: {
      allow_tipping: true,
      ask_for_shipping_address: true,
      accepted_payment_methods: {
        apple_pay: true,
        google_pay: true,
        cash_app_pay: true,
        afterpay_clearpay: true
      },
      ...(process.env.REDIRECT_URL ? { redirect_url: process.env.REDIRECT_URL } : {})
    }
  };

  try {
    const sqRes = await fetch(`${baseUrl}/v2/online-checkout/payment-links`, {
      method: "POST",
      headers: {
        "Square-Version": "2025-10-16",
        "Authorization": `Bearer ${accessToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    const data = await sqRes.json();
    if (!sqRes.ok) {
      return res.status(sqRes.status).json({ error: data.errors || "Square checkout error" });
    }

    return res.status(200).json({ url: data.payment_link && data.payment_link.url });
  } catch (err) {
    return res.status(500).json({ error: "Failed to reach Square API" });
  }
};
