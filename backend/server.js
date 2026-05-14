const express = require("express");
const cors = require("cors");
const path = require("path");
const dotenv = require("dotenv");

dotenv.config();

const groqRoutes = require("./routes/groq");
const imageRoutes = require("./routes/images");

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

// Serve reference images statically
const refImagesPath = path.resolve(
  process.env.REFERENCE_IMAGES_PATH || "../reference-images"
);
app.use("/reference-images", express.static(refImagesPath));

// Routes
app.use("/api/groq", groqRoutes);
app.use("/api/images", imageRoutes);

// Health check
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`Backend server running on http://localhost:${PORT}`);
});
