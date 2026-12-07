const crypto = require("crypto");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const accessToken = (process.env.SQUARE_ACCESS_TOKEN || "").trim();
  const locationId = (process.env.SQUARE_LOCATION_ID || "").trim();
  const envSetting = (process.env.SQUARE_ENVIRONMENT || "unset").trim();

  if (!accessToken || !locationId) {
    return res.status(500).json({ error: `Missing env vars (hasToken=${!!accessToken}, hasLoc=${!!locationId})` });
  }

  const { items = [], batchDay = "Tuesday (9 AM - 3 PM)", orderFrequency = "one-time" } = req.body || {};
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: "Cart is empty" });
  }

  const lineItems = items.map((item) => ({
    name: `${item.title} (${item.variantLabel})`,
    quantity: String(Math.max(1, Number(item.qty) || 1)),
    base_price_money: { amount: Math.round(Number(item.price) * 100), currency: "USD" }
  }));

  const isSubscription = orderFrequency !== "one-time";
  const payload = {
    idempotency_key: crypto.randomUUID(),
    order: {
      location_id: locationId,
      line_items: lineItems,
      ...(isSubscription
        ? { discounts: [{ name: "Subscriber Savings (10%)", percentage: "10", scope: "ORDER" }] }
        : {})
    },
    payment_note: `ORGANIC. | Batch: ${batchDay} | Frequency: ${orderFrequency}`,
    checkout_options: {
      allow_tipping: true,
      ask_for_shipping_address: true,
      accepted_payment_methods: { apple_pay: true, google_pay: true, cash_app_pay: true, afterpay_clearpay: true },
      ...(process.env.REDIRECT_URL ? { redirect_url: process.env.REDIRECT_URL } : {})
    }
  };

  const endpoints = ["https://connect.squareup.com", "https://connect.squareupsandbox.com"];
  const diag = [];

  try {
    for (const baseUrl of endpoints) {
      const sqRes = await fetch(`${baseUrl}/v2/online-checkout/payment-links`, {
        method: "POST",
        headers: {
          "Square-Version": "2024-12-18",
          "Authorization": `Bearer ${accessToken}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });
      const data = await sqRes.json();
      if (sqRes.ok && data.payment_link?.url) {
        return res.status(200).json({ url: data.payment_link.url });
      }
      diag.push(`${baseUrl.includes("sandbox") ? "sandbox" : "prod"}:${sqRes.status}:${data.errors?.[0]?.code || "err"}`);
    }

    return res.status(401).json({
      error: `Auth failed [${diag.join(", ")}] | token=${accessToken.slice(0, 6)}...(len ${accessToken.length}) | loc=${locationId.slice(0, 5)}... | env=${envSetting}`
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to reach Square API" });
  }
};
