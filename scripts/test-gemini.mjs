import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "../backend/.env") });

const apiKey = process.env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";

console.log("Testing Gemini API key:", apiKey ? `${apiKey.substring(0, 10)}...` : "None");
console.log("Using model:", model);

async function testGemini() {
  if (!apiKey) {
    console.error("No GEMINI_API_KEY set!");
    process.exit(1);
  }

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    console.log("Sending request to:", url);
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: "Hello, are you functional? Answer in exactly 3 words." }] }]
      })
    });

    const raw = await response.json();
    console.log("Response Status:", response.status);
    console.log("Response Body:", JSON.stringify(raw, null, 2));
  } catch (error) {
    console.error("Fetch error:", error);
  }
}

testGemini();
