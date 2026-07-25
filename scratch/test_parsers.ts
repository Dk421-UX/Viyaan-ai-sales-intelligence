import { createRequire } from "module";
const require = createRequire(import.meta.url);
const pdf = require("pdf-parse");
import mammoth from "mammoth";

async function testParsers() {
  console.log("=== TESTING PARSERS IMPORT ===");
  console.log("pdf-parse:", typeof pdf);
  console.log("mammoth:", typeof mammoth);
}

testParsers();
