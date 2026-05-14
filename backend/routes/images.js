const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const REFERENCE_IMAGES_PATH = path.resolve(
  process.env.REFERENCE_IMAGES_PATH || "../reference-images"
);

// Ensure reference images directory exists
if (!fs.existsSync(REFERENCE_IMAGES_PATH)) {
  fs.mkdirSync(REFERENCE_IMAGES_PATH, { recursive: true });
}

// Configure multer for file upload
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, REFERENCE_IMAGES_PATH),
  filename: (req, file, cb) => {
    // Use rollNo as filename to keep it unique
    const rollNo = req.body.rollNo || Date.now().toString();
    const ext = path.extname(file.originalname);
    cb(null, `${rollNo}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png|webp/;
    const extOk = allowed.test(path.extname(file.originalname).toLowerCase());
    const mimeOk = allowed.test(file.mimetype);
    if (extOk && mimeOk) cb(null, true);
    else cb(new Error("Only image files (jpg, png, webp) are allowed"));
  },
});

// POST /api/images/upload — upload a reference image
router.post("/upload", upload.single("referenceImage"), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No image file provided" });
    }
    res.json({
      message: "Image uploaded successfully",
      filename: req.file.filename,
      path: req.file.filename,
    });
  } catch (error) {
    console.error("Upload error:", error);
    res.status(500).json({ error: "Upload failed", details: error.message });
  }
});

// GET /api/images/:filename — serve a reference image
router.get("/:filename", (req, res) => {
  const filePath = path.join(REFERENCE_IMAGES_PATH, req.params.filename);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: "Image not found" });
  }
  res.sendFile(filePath);
});

// DELETE /api/images/:filename — delete a reference image
router.delete("/:filename", (req, res) => {
  const filePath = path.join(REFERENCE_IMAGES_PATH, req.params.filename);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: "Image not found" });
  }
  fs.unlinkSync(filePath);
  res.json({ message: "Image deleted successfully" });
});

// GET /api/images — list all reference images
router.get("/", (req, res) => {
  const files = fs.readdirSync(REFERENCE_IMAGES_PATH).filter((f) => {
    return /\.(jpg|jpeg|png|webp)$/i.test(f);
  });
  res.json({ images: files });
});

module.exports = router;
