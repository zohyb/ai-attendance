const express = require("express");
const router = express.Router();
const Groq = require("groq-sdk");
const fs = require("fs");
const path = require("path");

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

const REFERENCE_IMAGES_PATH = path.resolve(
  process.env.REFERENCE_IMAGES_PATH || "../reference-images"
);

// Helper: read image as base64 with mime type
function readImageAsBase64(filename) {
  const fullPath = path.join(REFERENCE_IMAGES_PATH, filename);
  if (!fs.existsSync(fullPath)) return null;
  const buffer = fs.readFileSync(fullPath);
  const ext = path.extname(filename).toLowerCase();
  const mimeMap = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };
  const mimeType = mimeMap[ext] || "image/jpeg";
  return { base64: buffer.toString("base64"), mimeType };
}

// POST /api/groq/verify  (legacy 1:1 verification - kept for compatibility)
router.post("/verify", async (req, res) => {
  try {
    const { capturedImage, referenceImagePath } = req.body;
    if (!capturedImage || !referenceImagePath) {
      return res.status(400).json({ error: "capturedImage and referenceImagePath are required" });
    }

    const refImage = readImageAsBase64(referenceImagePath);
    if (!refImage) return res.status(404).json({ error: "Reference image not found on disk" });

    const cleanCaptured = capturedImage.replace(/^data:image\/\w+;base64,/, "");

    const chatCompletion = await groq.chat.completions.create({
      model: "meta-llama/llama-4-scout-17b-16e-instruct",
      messages: [{
        role: "user",
        content: [
          { type: "text", text: `You are a facial verification system. Compare these two face images.\nImage 1 is the REFERENCE photo. Image 2 is the LIVE CAPTURE from a webcam.\nDetermine if both images show the SAME person.\nRespond ONLY in this exact JSON format, no extra text:\n{"match": true, "confidence": 85, "reason": "brief explanation"}` },
          { type: "image_url", image_url: { url: `data:${refImage.mimeType};base64,${refImage.base64}` } },
          { type: "image_url", image_url: { url: `data:image/jpeg;base64,${cleanCaptured}` } },
        ],
      }],
      temperature: 0.1,
      max_tokens: 200,
    });

    const responseText = chatCompletion.choices[0]?.message?.content || "";
    let result;
    try {
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      result = jsonMatch ? JSON.parse(jsonMatch[0]) : { match: false, confidence: 0, reason: "Could not parse response" };
    } catch {
      result = { match: false, confidence: 0, reason: "Failed to parse AI response: " + responseText };
    }
    res.json(result);
  } catch (error) {
    console.error("Groq verification error:", error);
    res.status(500).json({ error: "Verification failed", details: error.message });
  }
});

// POST /api/groq/identify
// New simplified flow: send captured image + batch of students, AI identifies who it is
// Body: { capturedImage: "base64", students: [{ id, name, rollNo, referenceImagePath }, ...] }
router.post("/identify", async (req, res) => {
  try {
    const { capturedImage, students } = req.body;

    if (!capturedImage || !students || students.length === 0) {
      return res.status(400).json({ error: "capturedImage and students array are required" });
    }

    const cleanCaptured = capturedImage.replace(/^data:image\/\w+;base64,/, "");

    // Process students in batches of 4 (captured image + 4 reference = 5 images per request)
    const BATCH_SIZE = 4;
    const batches = [];
    for (let i = 0; i < students.length; i += BATCH_SIZE) {
      batches.push(students.slice(i, i + BATCH_SIZE));
    }

    for (let batchIndex = 0; batchIndex < batches.length; batchIndex++) {
      const batch = batches[batchIndex];

      // Build reference image entries, skip students without images
      const validStudents = [];
      const imageContents = [];

      for (const student of batch) {
        if (!student.referenceImagePath) continue;
        const refImage = readImageAsBase64(student.referenceImagePath);
        if (!refImage) continue;

        validStudents.push(student);
        imageContents.push({
          type: "image_url",
          image_url: { url: `data:${refImage.mimeType};base64,${refImage.base64}` },
        });
      }

      if (validStudents.length === 0) continue;

      // Build the label list for the prompt
      const labelList = validStudents
        .map((s, i) => `Image ${i + 2}: "${s.name}" (Roll: ${s.rollNo})`)
        .join("\n");

      const prompt = `You are a facial identification system. I will provide multiple images.

Image 1 is a LIVE WEBCAM CAPTURE of a person.
The remaining images are REFERENCE PHOTOS of registered students:
${labelList}

Your task: Determine which reference photo (if any) matches the person in Image 1 (the webcam capture).
Consider that lighting, angle, and image quality may differ.

Respond ONLY in this exact JSON format, no extra text:
If a match is found: {"matched": true, "name": "student name", "rollNo": "roll number", "confidence": 85, "reason": "brief explanation"}
If NO match found: {"matched": false, "confidence": 0, "reason": "no matching face found"}`;

      try {
        const chatCompletion = await groq.chat.completions.create({
          model: "meta-llama/llama-4-scout-17b-16e-instruct",
          messages: [{
            role: "user",
            content: [
              { type: "text", text: prompt },
              { type: "image_url", image_url: { url: `data:image/jpeg;base64,${cleanCaptured}` } },
              ...imageContents,
            ],
          }],
          temperature: 0.1,
          max_tokens: 250,
        });

        const responseText = chatCompletion.choices[0]?.message?.content || "";
        let result;
        try {
          const jsonMatch = responseText.match(/\{[\s\S]*\}/);
          result = jsonMatch ? JSON.parse(jsonMatch[0]) : null;
        } catch {
          result = null;
        }

        if (result && result.matched) {
          // Find the matching student object to return full data
          const matchedStudent = validStudents.find(
            s => s.rollNo === result.rollNo || s.name.toLowerCase() === result.name?.toLowerCase()
          );

          return res.json({
            identified: true,
            student: matchedStudent || { name: result.name, rollNo: result.rollNo },
            confidence: result.confidence || 0,
            reason: result.reason || "",
            batchesChecked: batchIndex + 1,
            totalBatches: batches.length,
          });
        }
      } catch (batchError) {
        console.error(`Batch ${batchIndex + 1} error:`, batchError.message);
        // Continue to next batch on error
      }
    }

    // No match found in any batch
    res.json({
      identified: false,
      student: null,
      confidence: 0,
      reason: "Face not recognized. Student may not be registered.",
      batchesChecked: batches.length,
      totalBatches: batches.length,
    });
  } catch (error) {
    console.error("Groq identification error:", error);
    res.status(500).json({ error: "Identification failed", details: error.message });
  }
});

module.exports = router;
