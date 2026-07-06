import express from "express";
import routes from "./app/routes/index.js";
import { notFound, errorHandler } from "./app/middlewares/error.middleware.js";

const app = express();

app.use(express.json());

app.get("/health", (_req, res) => res.status(200).json({ status: "ok" }));

app.use("/api/v1", routes);

// Must be registered last: 404 handler, then the central error handler
app.use(notFound);
app.use(errorHandler);

export default app;