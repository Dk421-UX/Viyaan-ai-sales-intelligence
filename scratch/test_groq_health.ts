import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { GroqProvider } from "../backend/src/modules/ai/providers/groq.provider.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load env configuration
dotenv.config({ path: path.join(__dirname, "../backend/.env") });

async function testGroqHealth() {
  console.log("=== CHECKING GROQ AI HEALTH ===");
  const provider = new GroqProvider();
  console.log("Checking API Key:", process.env.GROQ_API_KEY ? "Present" : "Missing");
  console.log("Checking Model Name:", process.env.GROQ_MODEL);
  const health = await provider.checkHealth();
  console.log("Health Check Result:", JSON.stringify(health));
  
  if (!health.ok) {
    console.log("Trying with fallback model llama-3.1-8b-instant...");
    try {
      const response = await provider.generate({
        promptName: "test",
        promptVersion: "v1",
        system: "You are a helpful assistant.",
        user: "Say hi!",
        metadata: {}
      });
      console.log("Generate succeeded:", response.text);
    } catch (err: any) {
      console.error("Generate failed:", err);
    }
  }
}

testGroqHealth();
