import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

dotenv.config({ path: path.join(rootDir, "backend/.env") });

const skipEmbeddings = process.argv.includes("--skip-embeddings");
const required = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", ...(skipEmbeddings ? [] : ["GEMINI_API_KEY"])];
for (const key of required) {
  if (!process.env[key]) throw new Error(`${key} is required`);
}

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false }
});

async function main() {
  const workspaceId = process.argv.find((arg, index) => index > 1 && !arg.startsWith("--"));
  if (!workspaceId) {
    throw new Error("Usage: node scripts/index-workspace-knowledge.mjs <workspace-id> [--skip-embeddings]");
  }

  const sourcePath = path.join(rootDir, "src/data/extracted-knowledge.json");
  const raw = JSON.parse(await fs.readFile(sourcePath, "utf8"));
  const objects = buildKnowledgeObjects(workspaceId, raw);

  for (const object of objects) {
    const embedding = skipEmbeddings
      ? undefined
      : await embed(`Title: ${object.title}\nSummary: ${object.summary}\nContent: ${object.content}`);
    const { error } = await supabase
      .from("knowledge_objects")
      .upsert(embedding ? { ...object, embedding } : object, { onConflict: "workspace_id,source_url,title,version" });
    if (error) throw error;
  }

  console.log(JSON.stringify({ workspaceId, indexedObjects: objects.length, embeddings: !skipEmbeddings }, null, 2));
}

function buildKnowledgeObjects(workspaceId, raw) {
  const now = new Date().toISOString();
  const projects = raw.entities?.projects ?? [];
  const units = raw.entities?.units ?? [];
  const relationships = raw.relationships ?? [];

  const projectObjects = projects.flatMap((project) => {
    const specs = Object.values(project.specifications ?? {});
    const price = project.price_range
      ? `Price range: ${formatCurrency(project.price_range.min_price)} to ${formatCurrency(project.price_range.max_price)}.`
      : "";
    const baseContent = [
      project.description,
      price,
      `Status: ${project.status}. Location: ${project.location_name}. Type: ${project.type}.`,
      `Highlights: ${(project.highlights ?? []).join("; ")}.`,
      `Amenities: ${(project.amenities ?? []).join("; ")}.`
    ].filter(Boolean).join("\n");

    const objects = [{
      workspace_id: workspaceId,
      category: "project",
      title: project.name,
      summary: project.description,
      content: baseContent,
      keywords: compact([project.name, project.type, project.status, project.location_name, ...(project.highlights ?? [])]),
      tags: compact(["project", project.type, project.status]),
      entities: project,
      source_url: `repo://extracted-knowledge/projects/${project.id}`,
      language: "en",
      version: 1,
      confidence: 0.95,
      last_updated: now,
      relationships: [],
      search_tokens: compact([project.name, project.slug, project.location_name, project.type])
    }];

    for (const spec of specs) {
      objects.push({
        workspace_id: workspaceId,
        category: "specification",
        title: `${project.name} - ${spec.title}`,
        summary: spec.details,
        content: `${project.name} ${spec.title}: ${spec.details}`,
        keywords: compact([project.name, spec.title]),
        tags: compact(["specification", project.type]),
        entities: { projectId: project.id, ...spec },
        source_url: `repo://extracted-knowledge/projects/${project.id}/specifications/${slug(spec.title)}`,
        language: "en",
        version: 1,
        confidence: 0.95,
        last_updated: now,
        relationships: [],
        search_tokens: compact([project.name, spec.title])
      });
    }

    return objects;
  });

  const unitObjects = units.map((unit) => ({
    workspace_id: workspaceId,
    category: "unit",
    title: unit.name ?? unit.id,
    summary: unit.description ?? `Unit ${unit.name ?? unit.id}`,
    content: JSON.stringify(unit),
    keywords: compact([unit.name, unit.type, unit.project_id]),
    tags: compact(["unit", unit.type]),
    entities: unit,
    source_url: `repo://extracted-knowledge/units/${unit.id}`,
    language: "en",
    version: 1,
    confidence: 0.9,
    last_updated: now,
    relationships: [],
    search_tokens: compact([unit.name, unit.type, unit.project_id])
  }));

  const relationshipObjects = relationships.map((relationship, index) => ({
    workspace_id: workspaceId,
    category: "relationship",
    title: relationship.title ?? `Knowledge Relationship ${index + 1}`,
    summary: relationship.description ?? JSON.stringify(relationship),
    content: JSON.stringify(relationship),
    keywords: compact([relationship.title, relationship.type, relationship.source, relationship.target]),
    tags: compact(["relationship", relationship.type]),
    entities: relationship,
    source_url: `repo://extracted-knowledge/relationships/${index + 1}`,
    language: "en",
    version: 1,
    confidence: 0.85,
    last_updated: now,
    relationships: [],
    search_tokens: compact([relationship.title, relationship.type, relationship.source, relationship.target])
  }));

  return [...projectObjects, ...unitObjects, ...relationshipObjects];
}

async function embed(text) {
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-goog-api-key": process.env.GEMINI_API_KEY
    },
    body: JSON.stringify({
      model: "models/gemini-embedding-001",
      content: { parts: [{ text }] },
      taskType: "RETRIEVAL_DOCUMENT",
      outputDimensionality: 768
    })
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data?.error?.message || "Gemini embedding request failed");
  }
  if (!Array.isArray(data?.embedding?.values)) {
    throw new Error("Gemini embedding response was missing values");
  }
  return data.embedding.values;
}

function compact(values) {
  return values.filter((value) => typeof value === "string" && value.trim()).map((value) => value.trim());
}

function slug(value) {
  return String(value).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function formatCurrency(value) {
  if (typeof value !== "number") return "";
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
