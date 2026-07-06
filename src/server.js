import app from "./app.js";
import "dotenv/config";

// Note: env var names are case-sensitive — was `process.env.port`, which
// is always undefined, silently falling back to 3000 every time.
const PORT = process.env.PORT || 3000;

app.listen(PORT, () =>
  console.log(`🚀 Server running on http://localhost:${PORT}`)
);