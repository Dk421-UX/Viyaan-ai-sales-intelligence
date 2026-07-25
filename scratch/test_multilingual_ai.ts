import { AiService } from "../backend/src/modules/ai/ai.service.js";
import { supabaseAdmin } from "../backend/src/config/supabase.js";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load env configuration
dotenv.config({ path: path.join(__dirname, "../backend/.env") });

async function runTest() {
  console.log("=== STARTING MULTILINGUAL AI SERVICE TEST ===");
  
  // Fetch a valid workspace ID from the database to satisfy the foreign key constraint
  const { data: ws, error: wsError } = await supabaseAdmin.from("workspaces").select("id").limit(1);
  if (wsError || !ws || ws.length === 0) {
    console.error("No workspaces found in database. Make sure migrations are run. Error:", wsError);
    return;
  }
  
  const workspaceId = ws[0].id;
  console.log(`Using Workspace ID: ${workspaceId}`);
  
  const aiService = new AiService();

  // 1. TAMIL TRANSCRIPT
  const tamilTranscript = `
வாடிக்கையாளர்: வணக்கம், ஆர்க்கிட் ஸ்கொயர் ஃபிளாட்ஸ் பத்தி கேட்கணும்.
விற்பனை பிரதிநிதி: வணக்கம் சார்! சொல்லுங்க, உங்களுக்கு எத்தனை BHK வேணும்?
வாடிக்கையாளர்: 2 BHK வேணும். பட்ஜெட் 70 லட்சம் குள்ள இருக்கணும்.
விற்பனை பிரதிநிதி: கண்டிப்பா சார், எங்ககிட்ட 2 BHK 65 லட்சத்துல இருந்து இருக்கு.
வாடிக்கையாளர்: சரி, எனக்கு லோன் வசதி கிடைக்குமா?
விற்பனை பிரதிநிதி: ஆமா சார், எங்களோட பார்ட்னர் பேங்க்ஸ் மூலமா லோன் அரேஞ்ச் பண்ணி தரோம்.
  `.trim();

  // 2. TANGLISH TRANSCRIPT
  const tanglishTranscript = `
Rep: Hello sir, Orchid Square property site visit eppo plan பண்ணலாம்?
Client: Hello. 2BHK size normal-ah evlo square feet irukum?
Rep: 2BHK 950 sqft to 1100 sqft varaikum variant iruku sir. Budget matches within 75 Lakhs.
Client: Paravaala. Next Saturday afternoon site visit scheduled panni thanga. My wife-um kooda varuvaanga.
Rep: Sure sir! Confirmation and directions WhatsApp pannren.
  `.trim();

  // 3. ENGLISH TRANSCRIPT
  const englishTranscript = `
Customer: Hi, I'm looking for a premium 3BHK flat at Orchid Square.
Rep: Hello! We have spacious 3BHKs starting from 1.2 Crores with complete modern amenities.
Customer: That fits my budget. Is it Vaastu compliant?
Rep: Yes, all units are 100% Vaastu compliant with East and North facing entrances.
Customer: Good. Please email me the brochure and price list.
  `.trim();

  const testCases = [
    { name: "Tamil Test", transcript: tamilTranscript, lang: "ta" },
    { name: "Tanglish Test", transcript: tanglishTranscript, lang: "tanglish" },
    { name: "English Test", transcript: englishTranscript, lang: "en" }
  ];

  for (const tc of testCases) {
    console.log(`\n----------------------------------------\n[RUNNING] ${tc.name}`);
    try {
      const result = await aiService.analyzeConversation(workspaceId, tc.transcript, {
        employee: { name: "Sales Exec", position: "Sales" },
        customer: { name: "Test Client" }
      });
      console.log(`[SUCCESS] Language Detected: ${result.language}`);
      console.log(`Summary: ${result.meetingSummary}`);
      console.log(`Requirements extracted: ${result.requirements}`);
      console.log(`Objections: ${JSON.stringify(result.objections)}`);
      console.log(`Urgency: ${result.urgency}`);
      console.log(`WhatsApp Script: ${result.suggestedWhatsAppMessage}`);
    } catch (err) {
      console.error(`[FAILED] ${tc.name}:`, err);
    }
  }
  console.log("\n=== MULTILINGUAL AI SERVICE TEST COMPLETE ===");
}

runTest();
