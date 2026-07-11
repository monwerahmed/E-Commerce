import app from "./app.js";
import "dotenv/config";
//import cartService from "./app/modules/cart/cart.service.js";

// Note: env var names are case-sensitive — was `process.env.port`, which
// is always undefined, silently falling back to 3000 every time.
const PORT = process.env.PORT || 3000;

app.listen(PORT, () =>
  console.log(`🚀 Server running on http://localhost:${PORT}`)
);

// Releases stock reservations held by abandoned carts — see
// cart.service.js's sweepExpiredCarts() doc comment for why this exists.
// A simple in-process interval rather than an external cron job, since
// this app has no separate worker process; if you scale to multiple
// server instances, move this to a single dedicated worker/cron entry
// point instead of running it once per instance.
// const CART_SWEEP_INTERVAL_MS = Number(process.env.CART_SWEEP_INTERVAL_MS) || 60 * 60 * 1000; // hourly
// setInterval(async () => {
//   try {
//     const swept = await cartService.sweepExpiredCarts();
//     if (swept > 0) console.log(`🧹 Released reservations for ${swept} expired cart(s)`);
//   } catch (error) {
//     console.error("Cart sweep failed:", error.message);
//   }
// }, CART_SWEEP_INTERVAL_MS);