require("dotenv").config();

const express = require("express");
const cors = require("cors");


const authRoutes = require("./routes/auth");

const app = express();
app.use(express.json({ limit: '10mb' }));
const PORT = process.env.PORT || 4001;

app.use(
  cors({
    origin: process.env.CORS_ORIGIN && process.env.CORS_ORIGIN !== "*"
      ? process.env.CORS_ORIGIN.split(",").map((o) => o.trim())
      : true,
  })
);
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/auth", authRoutes);

// 404 fallback
app.use((req, res) => {
  res.status(404).json({ error: `No route: ${req.method} ${req.originalUrl}` });
});

// Central error handler (catches anything thrown synchronously in a route)
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Something went wrong on the server." });
});

app.listen(PORT, () => {
  console.log(`Auth backend listening on http://localhost:${PORT}`);
});
