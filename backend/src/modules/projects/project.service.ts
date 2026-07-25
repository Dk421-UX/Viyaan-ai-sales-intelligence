import { ProjectRepository } from "./project.repository.js";
import type { ProjectCreateInput, ProjectUpdateInput } from "./project.validators.js";
import { AiService } from "../ai/ai.service.js";

// Helper function to merge extracted knowledge into project structured data
function mergeProjectData(existing: any, extracted: any) {
  const merged = { ...existing };
  
  // Merge simple values
  for (const key of ['name', 'city', 'location', 'projectType', 'status', 'description', 'pricing', 'offers', 'usps', 'googleMapsLocation']) {
    if (extracted[key]) {
      merged[key] = extracted[key];
    }
  }
  
  // Merge arrays of strings
  for (const key of ['highlights', 'configurations', 'amenities', 'specifications', 'blocks', 'phases', 'towers', 'marketingMaterial', 'salesDocuments', 'competitors', 'constructionUpdates']) {
    if (extracted[key] && Array.isArray(extracted[key])) {
      const combined = [...(merged[key] || []), ...extracted[key]];
      merged[key] = Array.from(new Set(combined.map((item) => typeof item === "string" ? item : JSON.stringify(item))))
        .map((item) => {
          try { return JSON.parse(item); } catch { return item; }
        });
    }
  }

  // Merge complex arrays
  // 1. Plots
  if (extracted.plots && Array.isArray(extracted.plots)) {
    const existingPlots = [...(merged.plots || [])];
    extracted.plots.forEach((newPlot: any) => {
      const idx = existingPlots.findIndex((p: any) => String(p.plotNumber || p.number) === String(newPlot.plotNumber || newPlot.number));
      if (idx > -1) {
        existingPlots[idx] = { ...existingPlots[idx], ...newPlot };
      } else {
        existingPlots.push(newPlot);
      }
    });
    merged.plots = existingPlots;
  }

  // 2. Apartments
  if (extracted.apartments && Array.isArray(extracted.apartments)) {
    const existingApartments = [...(merged.apartments || [])];
    extracted.apartments.forEach((newFlat: any) => {
      const idx = existingApartments.findIndex((f: any) => String(f.flatNumber || f.number) === String(newFlat.flatNumber || newFlat.number));
      if (idx > -1) {
        existingApartments[idx] = { ...existingApartments[idx], ...newFlat };
      } else {
        existingApartments.push(newFlat);
      }
    });
    merged.apartments = existingApartments;
  }

  // 3. Villas
  if (extracted.villas && Array.isArray(extracted.villas)) {
    const existingVillas = [...(merged.villas || [])];
    extracted.villas.forEach((newVilla: any) => {
      const idx = existingVillas.findIndex((v: any) => String(v.villaNumber || v.number) === String(newVilla.villaNumber || newVilla.number));
      if (idx > -1) {
        existingVillas[idx] = { ...existingVillas[idx], ...newVilla };
      } else {
        existingVillas.push(newVilla);
      }
    });
    merged.villas = existingVillas;
  }

  // 4. Connectivity
  if (extracted.connectivity) {
    merged.connectivity = { ...(merged.connectivity || {}), ...extracted.connectivity };
    merged.nearby = { ...(merged.nearby || {}), ...extracted.connectivity };
  }

  if (extracted.nearby) {
    merged.nearby = { ...(merged.nearby || {}), ...extracted.nearby };
  }

  // 5. FAQs
  if (extracted.faqs && Array.isArray(extracted.faqs)) {
    const existingFaqs = [...(merged.faqs || [])];
    extracted.faqs.forEach((newFaq: any) => {
      const idx = existingFaqs.findIndex((f: any) => String(f.question).toLowerCase() === String(newFaq.question).toLowerCase());
      if (idx > -1) {
        existingFaqs[idx] = { ...existingFaqs[idx], ...newFaq };
      } else {
        existingFaqs.push(newFaq);
      }
    });
    merged.faqs = existingFaqs;
  }

  return merged;
}

function normalizeInventory(projectData: any) {
  return [
    ...((projectData.plots || []).map((item: any) => ({ ...item, inventoryType: "Plot", number: item.plotNumber || item.number }))),
    ...((projectData.apartments || []).map((item: any) => ({ ...item, inventoryType: "Apartment", number: item.flatNumber || item.number }))),
    ...((projectData.villas || []).map((item: any) => ({ ...item, inventoryType: "Villa", number: item.villaNumber || item.number }))),
    ...((projectData.units || []).map((item: any) => ({ ...item, inventoryType: item.inventoryType || "Unit", number: item.unitNumber || item.number })))
  ].filter((item: any) => item.number);
}

function isUnavailable(status: unknown) {
  return /sold|booked|reserved|blocked/i.test(String(status || ""));
}

function alternativeScore(source: any, candidate: any) {
  let score = 0;
  if (source.inventoryType === candidate.inventoryType) score += 10;
  if (source.phase && source.phase === candidate.phase) score += 30;
  if (source.block && source.block === candidate.block) score += 20;
  if (source.roadWidthFt && String(source.roadWidthFt) === String(candidate.roadWidthFt)) score += 14;
  if (source.facing && source.facing === candidate.facing) score += 18;
  const sourceArea = Number(source.area || source.sizeSqFt || source.carpetAreaSqFt || source.builtUpAreaSqFt || source.superBuiltUpAreaSqFt || 0);
  const candidateArea = Number(candidate.area || candidate.sizeSqFt || candidate.carpetAreaSqFt || candidate.builtUpAreaSqFt || candidate.superBuiltUpAreaSqFt || 0);
  if (sourceArea && candidateArea) score += Math.max(0, 25 - Math.abs(sourceArea - candidateArea) / 50);
  const sourcePrice = Number(String(source.price || "").replace(/[^0-9.]/g, ""));
  const candidatePrice = Number(String(candidate.price || "").replace(/[^0-9.]/g, ""));
  if (sourcePrice && candidatePrice) score += Math.max(0, 20 - Math.abs(sourcePrice - candidatePrice) / Math.max(sourcePrice, 1) * 20);
  return score;
}

function bucketByPeriod(items: any[], period: "week" | "month") {
  const buckets = new Map<string, number>();
  for (const item of items) {
    const date = new Date(item.occurred_at || item.created_at || Date.now());
    if (Number.isNaN(date.getTime())) continue;
    const key = period === "month"
      ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`
      : `${date.getFullYear()}-W${Math.ceil((((date.getTime() - new Date(date.getFullYear(), 0, 1).getTime()) / 86400000) + new Date(date.getFullYear(), 0, 1).getDay() + 1) / 7)}`;
    buckets.set(key, (buckets.get(key) || 0) + 1);
  }
  return Array.from(buckets.entries()).map(([periodKey, count]) => ({ period: periodKey, count }));
}

function topValue(values: unknown[]) {
  const counts = new Map<string, number>();
  for (const value of values) {
    const normalized = String(value || "").trim();
    if (!normalized) continue;
    counts.set(normalized, (counts.get(normalized) || 0) + 1);
  }
  return Array.from(counts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || "No data yet";
}

export class ProjectService {
  constructor(
    private readonly projectRepository = new ProjectRepository(),
    private readonly aiService = new AiService()
  ) {}

  createProject(workspaceId: string, input: ProjectCreateInput) {
    return this.projectRepository.create(workspaceId, input);
  }

  listProjects(workspaceId: string) {
    return this.projectRepository.list(workspaceId);
  }

  getProjectById(workspaceId: string, id: string) {
    return this.projectRepository.findById(workspaceId, id);
  }

  updateProject(workspaceId: string, id: string, input: ProjectUpdateInput) {
    return this.projectRepository.update(workspaceId, id, input);
  }

  archiveProject(workspaceId: string, id: string) {
    return this.projectRepository.archive(workspaceId, id);
  }

  activateProject(workspaceId: string, id: string) {
    return this.projectRepository.activate(workspaceId, id);
  }

  deleteProject(workspaceId: string, id: string) {
    return this.projectRepository.softDelete(workspaceId, id);
  }

  async processProjectDocument(workspaceId: string, projectId: string, documentType: string, filename: string, content: string, asset?: { url?: string; mimeType?: string; size?: number }) {
    const project = await this.projectRepository.findById(workspaceId, projectId);
    if (!project) throw new Error("Project not found");

    const extracted = content.trim()
      ? await this.aiService.analyzeProjectDocument(workspaceId, documentType, content)
      : {};
    
    const existingStructuredData = project.structured_data || {};
    const mergedStructuredData = mergeProjectData(existingStructuredData, extracted);
    const assetRecord = {
      documentType,
      filename,
      url: asset?.url,
      mimeType: asset?.mimeType,
      size: asset?.size,
      processedAt: new Date().toISOString(),
      extractedFields: Object.keys(extracted || {})
    };
    mergedStructuredData.assets = [assetRecord, ...(mergedStructuredData.assets || [])];

    const assetCollectionMap: Record<string, string> = {
      "Brochure": "brochure",
      "Layout Plan": "layoutPlans",
      "Floor Plan": "floorPlans",
      "Master Plan": "masterPlans",
      "Pricing": "pricingAssets",
      "Inventory": "inventoryAssets",
      "Sales Document": "salesDocuments",
      "Marketing Material": "marketingMaterial",
      "Image": "gallery",
      "Video": "videos",
      "Construction Update": "constructionUpdates"
    };
    const collection = assetCollectionMap[documentType];
    if (collection) {
      if (collection === "brochure") mergedStructuredData.brochure = assetRecord;
      else mergedStructuredData[collection] = [assetRecord, ...(mergedStructuredData[collection] || [])];
    }

    return this.projectRepository.update(workspaceId, projectId, {
      structuredData: mergedStructuredData
    });
  }

  async recommendInventory(workspaceId: string, projectId: string, inventoryNumber: string) {
    const project = await this.projectRepository.findById(workspaceId, projectId);
    if (!project) throw new Error("Project not found");
    const inventory = normalizeInventory(project.structured_data || {});
    const source = inventory.find((item: any) => String(item.number).toLowerCase() === String(inventoryNumber).toLowerCase());
    if (!source) return [];
    return inventory
      .filter((item: any) => String(item.number).toLowerCase() !== String(source.number).toLowerCase())
      .filter((item: any) => !isUnavailable(item.status))
      .map((item: any) => ({ ...item, recommendationScore: alternativeScore(source, item) }))
      .sort((a: any, b: any) => b.recommendationScore - a.recommendationScore)
      .slice(0, 10);
  }

  async analytics(workspaceId: string, projectId: string) {
    const [project, projects, conversations] = await Promise.all([
      this.projectRepository.findById(workspaceId, projectId),
      this.projectRepository.list(workspaceId),
      this.projectRepository.listConversationSignals(workspaceId)
    ]);
    if (!project) throw new Error("Project not found");

    const projectCounts = new Map<string, number>();
    for (const conversation of conversations as any[]) {
      const id = conversation.metadata?.projectId;
      if (id) projectCounts.set(id, (projectCounts.get(id) || 0) + 1);
    }
    const projectConversations = (conversations as any[]).filter((conversation) => conversation.metadata?.projectId === projectId || conversation.metadata?.projectName === project.name);
    const inventory = normalizeInventory(project.structured_data || {});
    const bookedInventory = inventory.filter((item: any) => /booked|sold/i.test(String(item.status || "")));
    const conversionCount = projectConversations.filter((conversation: any) => /booked|sold|converted|site visit/i.test(JSON.stringify(conversation.analysis || {}))).length;
    const projectRanking = projects.map((item: any) => ({
      id: item.id,
      name: item.name,
      views: projectCounts.get(item.id) || 0
    })).sort((a: any, b: any) => b.views - a.views);

    const propertyViews = projectConversations
      .map((conversation: any) => conversation.metadata?.propertyLabel || conversation.metadata?.propertyKey)
      .filter(Boolean);
    const requestedFacings = projectConversations.map((conversation: any) => conversation.metadata?.propertyDetails?.facing);
    const requestedBudgets = projectConversations.map((conversation: any) => conversation.analysis?.budget);
    const requestedConfigs = projectConversations.map((conversation: any) => conversation.analysis?.requirements || conversation.metadata?.propertyType);
    const requestedAmenities = projectConversations.flatMap((conversation: any) => {
      const text = JSON.stringify(conversation.analysis || {});
      return (project.structured_data?.amenities || []).filter((amenity: string) => text.toLowerCase().includes(String(amenity).toLowerCase()));
    });

    const revenue = bookedInventory.reduce((sum: number, item: any) => {
      const amount = Number(String(item.price || "").replace(/[^0-9.]/g, ""));
      return sum + (Number.isFinite(amount) ? amount : 0);
    }, 0);

    return {
      metrics: [
        { label: "Most Viewed Project", value: projectRanking[0]?.name || "No data yet" },
        { label: "Most Enquired Project", value: projectRanking[0]?.name || "No data yet" },
        { label: "Highest Conversion Project", value: conversionCount > 0 ? project.name : "No data yet" },
        { label: "Lowest Conversion Project", value: projectRanking.length ? projectRanking[projectRanking.length - 1]?.name || "No data yet" : "No data yet" },
        { label: "Most Viewed Inventory", value: topValue(propertyViews) },
        { label: "Most Booked Inventory", value: topValue(bookedInventory.map((item: any) => item.number)) },
        { label: "Most Requested Facing", value: topValue(requestedFacings) },
        { label: "Most Requested Amenities", value: topValue(requestedAmenities) },
        { label: "Most Requested Budget", value: topValue(requestedBudgets) },
        { label: "Most Requested Configuration", value: topValue(requestedConfigs) },
        { label: "Project Enquiries", value: projectConversations.length },
        { label: "Project Conversion Signals", value: conversionCount },
        { label: "Revenue Trend Total", value: revenue }
      ],
      weeklyEnquiryTrend: bucketByPeriod(projectConversations, "week"),
      monthlyEnquiryTrend: bucketByPeriod(projectConversations, "month"),
      siteVisitTrend: bucketByPeriod(projectConversations.filter((conversation: any) => /site visit/i.test(JSON.stringify(conversation.analysis || {}))), "week"),
      bookingTrend: bucketByPeriod(projectConversations.filter((conversation: any) => /booked|sold/i.test(JSON.stringify(conversation.analysis || {}))), "month"),
      revenueTrend: [{ period: "current", amount: revenue }]
    };
  }
}
