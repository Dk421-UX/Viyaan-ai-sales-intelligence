import { supabaseAdmin } from "../config/supabase.js";
import { logger } from "../config/logger.js";

const BROCHURE_ASSET = { documentType: "Brochure", filename: "All Projects Brochure CTC 2026.pdf", source: "uploaded-brochure" };
const BANNED_PROJECT_NAMES = [
  "Verification Projects",
  "Duplicate Projects",
  "Test Projects",
  "Demo Projects",
  "Placeholder Projects",
  "Synthetic Projects",
  "E2E Verification Project"
];

function pricing(basePrice: string) {
  return {
    basePrice,
    offerPrice: "",
    launchOffer: "",
    festivalOffer: "",
    bankOffer: "",
    registrationOffer: "",
    emiScheme: "",
    paymentPlans: ""
  };
}

function plot(projectId: string, plotNumber: string, area?: number, roadWidth?: string, price?: string) {
  return {
    uniqueId: `${projectId}-PLOT-${plotNumber.padStart(3, "0")}`,
    plotNumber,
    ...(area ? { area } : {}),
    ...(roadWidth ? { roadWidth } : {}),
    status: "Available",
    ...(price ? { price } : {})
  };
}

function flat(projectId: string, flatNumber: string, floor: number, area: number, price: string) {
  return {
    uniqueId: `${projectId}-FLAT-${flatNumber}`,
    flatNumber,
    configuration: "Apartment",
    floor,
    area,
    status: "Available",
    price
  };
}

const NOVA_PROJECT_WORKSPACES = [
  {
    name: "Nova Edens",
    location: "Manapakkam",
    description: "RERA registered plotted development in Manapakkam with 5.5 acres, 133 plots, and plots from 885 sq.ft onwards.",
    structured_data: {
      projectId: "NOVA-EDENS-MANAPAKKAM",
      name: "Nova Edens",
      logoUrl: "/nova_logo.png",
      city: "Chennai",
      area: "Manapakkam",
      location: "Manapakkam",
      address: "Manapakkam, Chennai",
      projectType: "Plots",
      status: "Ongoing",
      availability: "Available",
      description: "Nova Edens is a 5.5 acre plotted development in Manapakkam with 133 plots, phase-wise layout, Sangamam Main Road references, plug-and-play infrastructure, underground EB, drainage, and metro water provisions.",
      reraNumber: "TN/29/Layout/243/2024",
      landArea: "5.5 acres",
      numberOfUnits: "133 plots",
      plotSizeRange: "885 sq.ft onwards",
      approvalDetails: "RERA registered. Within corporation limits.",
      usp: "Manapakkam plotted community with civic utility provisions and corporation-limit access.",
      pricing: pricing("Rs. 9,499 per sq.ft onwards"),
      amenities: ["Plug and Play", "Within Corporation Limits", "Underground EB", "Drainage", "Metro Water"],
      phases: ["Phase I", "Phase II", "Phase III", "Phase IV"],
      plots: ["1", "2", "8", "14", "20", "25", "33"].map((number) => plot("NOVA-EDENS-MANAPAKKAM", number, undefined, "20 ft", "Rs. 9,499 per sq.ft onwards"))
        .concat(["52", "60", "70"].map((number) => plot("NOVA-EDENS-MANAPAKKAM", number, undefined, "30 ft", "Rs. 9,499 per sq.ft onwards"))),
      nearby: { landmarks: ["Sangamam Main Road", "Manapakkam"], distance: [], travelTime: [] },
      layoutPlans: [{ documentType: "Layout Plan", filename: "MANAPAKKAM - NOVA EDENS - LAYOUT PLAN.pdf", source: "uploaded-layout" }],
      marketing: {
        projectHighlights: ["5.5 acres", "885 sq.ft onwards", "133 plots", "Plug and Play", "Within Corporation Limits"],
        usp: "Manapakkam plotted community with underground EB, drainage, and metro water provisions.",
        campaignText: "Nova Edens Manapakkam - 133 plots from 885 sq.ft onwards.",
        seoDescription: "Nova Edens Manapakkam plotted development with RERA TN/29/Layout/243/2024.",
        metaDescription: "Plots in Manapakkam from Nova Lifespace with civic utility provisions.",
        keywords: ["Nova Edens", "Manapakkam plots", "Nova plots Chennai"],
        socialMediaContent: "Own a Nova plot at Manapakkam with plug-and-play infrastructure.",
        whatsappTemplates: ["Nova Edens Manapakkam has plots from 885 sq.ft onwards at Rs. 9,499 per sq.ft onwards."],
        emailTemplates: []
      },
      sales: {
        salesPitch: "Nova Edens gives customers Manapakkam land ownership with civic infrastructure already planned.",
        customerQuestions: ["What is the starting plot size?", "Is the project RERA registered?"],
        objections: ["Budget", "Plot availability", "Road width preference"],
        negotiationNotes: "",
        bankPartners: [],
        loanInformation: ""
      },
      faqs: [{ question: "What is the starting plot size in Nova Edens?", answer: "The brochure references 885 sq.ft onwards." }],
      assets: [BROCHURE_ASSET, { documentType: "Layout Plan", filename: "MANAPAKKAM - NOVA EDENS - LAYOUT PLAN.pdf", source: "uploaded-layout" }]
    }
  },
  {
    name: "Nova Diya Garden",
    location: "Tiruvallur",
    description: "RERA registered Tiruvallur plotted development with 9 acres, 219 plots, and plots from 600 sq.ft onwards.",
    structured_data: {
      projectId: "NOVA-DIYA-GARDEN-TIRUVALLUR",
      name: "Nova Diya Garden",
      logoUrl: "/nova_logo.png",
      city: "Tiruvallur",
      area: "Tiruvallur",
      location: "Tiruvallur",
      projectType: "Plots",
      status: "Ongoing",
      availability: "Available",
      description: "Nova Diya Garden is a Tiruvallur plotted community with boundary wall, surveillance, solar powered street lights, kids play area, blacktop roads, and clubhouse.",
      reraNumber: "TN/2/Layout/3521/2024",
      landArea: "9 acres",
      numberOfUnits: "219 plots",
      plotSizeRange: "600 sq.ft onwards",
      pricing: pricing("Rs. 1,999 per sq.ft onwards"),
      amenities: ["Boundary Wall", "24x7 Surveillance", "Solar Powered Street Lights", "Children Park", "Black Top Roads", "Clubhouse"],
      plots: ["1", "8", "31", "50", "92", "118", "170"].map((number) => plot("NOVA-DIYA-GARDEN-TIRUVALLUR", number, undefined, ["31", "50"].includes(number) ? "40 ft" : "20 ft", "Rs. 1,999 per sq.ft onwards")),
      marketing: { projectHighlights: ["9 acres", "600 sq.ft onwards", "219 plots"], keywords: ["Nova Diya Garden", "Tiruvallur plots"], whatsappTemplates: ["Nova Diya Garden Tiruvallur plots start from 600 sq.ft at Rs. 1,999 per sq.ft onwards."] },
      assets: [BROCHURE_ASSET, { documentType: "Layout Plan", filename: "NOVA DIYA GARDEN & EXT I-30.09.2025.pdf", source: "seed-reference" }]
    }
  },
  {
    name: "Nova Vasantham Avenue",
    location: "Anna Nagar",
    description: "Anna Nagar plotted project with 1.2 acres, 21 plots, layout plan intelligence, and plots from 1150 sq.ft onwards.",
    structured_data: {
      projectId: "NOVA-VASANTHAM-AVENUE-ANNA-NAGAR",
      name: "Nova Vasantham Avenue",
      logoUrl: "/nova_logo.png",
      city: "Chennai",
      area: "Anna Nagar",
      location: "Anna Nagar",
      address: "Anna Nagar, Chennai",
      projectType: "Plots",
      status: "Ongoing",
      availability: "Available",
      description: "Nova Vasantham Avenue is an Anna Nagar plotted project with automatic shutters, concrete stamped road, plug-and-play infrastructure, underground EB, drainage, and metro water provisions.",
      reraNumber: "TN/29/Layout/3196/2025",
      launchDate: "2025-08-22",
      landArea: "1.2 acres",
      numberOfUnits: "21 plots",
      plotSizeRange: "1150 sq.ft onwards",
      pricing: pricing("Rs. 25,999 per sq.ft onwards"),
      amenities: ["Automatic Shutters", "Concrete Stamped Road", "Plug and Play", "Within Corporation Limits", "Underground EB", "Drainage", "Metro Water"],
      plots: [
        plot("NOVA-VASANTHAM-AVENUE-ANNA-NAGAR", "8", 1212, "20 ft", "Rs. 25,999 per sq.ft onwards"),
        plot("NOVA-VASANTHAM-AVENUE-ANNA-NAGAR", "9", 1354, "20 ft", "Rs. 25,999 per sq.ft onwards"),
        plot("NOVA-VASANTHAM-AVENUE-ANNA-NAGAR", "10", 1748, "20 ft", "Rs. 25,999 per sq.ft onwards"),
        plot("NOVA-VASANTHAM-AVENUE-ANNA-NAGAR", "11", 1812, "20 ft", "Rs. 25,999 per sq.ft onwards"),
        plot("NOVA-VASANTHAM-AVENUE-ANNA-NAGAR", "12", 1375, "20 ft", "Rs. 25,999 per sq.ft onwards"),
        plot("NOVA-VASANTHAM-AVENUE-ANNA-NAGAR", "13", 1345, "24 ft", "Rs. 25,999 per sq.ft onwards"),
        plot("NOVA-VASANTHAM-AVENUE-ANNA-NAGAR", "14", 1088, "24 ft", "Rs. 25,999 per sq.ft onwards"),
        plot("NOVA-VASANTHAM-AVENUE-ANNA-NAGAR", "15", 1029, "24 ft", "Rs. 25,999 per sq.ft onwards"),
        plot("NOVA-VASANTHAM-AVENUE-ANNA-NAGAR", "16", 2220, "24 ft", "Rs. 25,999 per sq.ft onwards"),
        plot("NOVA-VASANTHAM-AVENUE-ANNA-NAGAR", "17", 2043, "24 ft", "Rs. 25,999 per sq.ft onwards"),
        plot("NOVA-VASANTHAM-AVENUE-ANNA-NAGAR", "18", 2054, "24 ft", "Rs. 25,999 per sq.ft onwards"),
        plot("NOVA-VASANTHAM-AVENUE-ANNA-NAGAR", "19", 1736, "24 ft", "Rs. 25,999 per sq.ft onwards")
      ],
      layoutPlans: [{ documentType: "Layout Plan", filename: "NOVA VASANTHAM AVENUE - LAYOUT PLAN -01.pdf", source: "uploaded-layout" }],
      assets: [BROCHURE_ASSET, { documentType: "Layout Plan", filename: "NOVA VASANTHAM AVENUE - LAYOUT PLAN -01.pdf", source: "uploaded-layout" }]
    }
  },
  {
    name: "Nova Pinnacle",
    location: "Coimbatore",
    description: "Coimbatore plotted project with 8.8 acres, 124 plots, and 1.5 cents onwards.",
    structured_data: {
      projectId: "NOVA-PINNACLE-COIMBATORE",
      name: "Nova Pinnacle",
      logoUrl: "/nova_logo.png",
      city: "Coimbatore",
      area: "Coimbatore",
      location: "Coimbatore",
      projectType: "Plots",
      status: "Upcoming",
      availability: "Coming Soon",
      description: "Nova Pinnacle is a plotted project in Coimbatore with 8.8 acres, 124 plots, boundary wall, surveillance, solar powered street lights, kids play area, black top roads, and avenue trees.",
      reraNumber: "TN/11/Layout/2392/2025",
      landArea: "8.8 acres",
      numberOfUnits: "124 plots",
      plotSizeRange: "1.5 cents onwards",
      pricing: pricing("Rs. 19 lakhs per cent"),
      amenities: ["Boundary Wall", "24x7 Surveillance", "Solar Powered Street Lights", "Children Park", "Black Top Roads", "Avenue Trees"],
      nearby: { schools: ["Adhira International School", "Vel International School"], landmarks: ["Thadagam to Anaikatti Main Road"] },
      marketing: { projectHighlights: ["8.8 acres", "1.5 cents onwards", "124 plots"], keywords: ["Nova Pinnacle", "Coimbatore plots"], whatsappTemplates: ["Nova Pinnacle Coimbatore offers plotted land from 1.5 cents onwards at Rs. 19 lakhs per cent."] },
      assets: [BROCHURE_ASSET]
    }
  },
  {
    name: "Nova VR Squares",
    location: "Adyar",
    description: "Adyar apartment project with 3 floors, 6 units, and 1600 sq.ft onwards.",
    structured_data: {
      projectId: "NOVA-VR-SQUARES-ADYAR",
      name: "Nova VR Squares",
      logoUrl: "/nova_logo.png",
      city: "Chennai",
      area: "Adyar",
      location: "Adyar",
      projectType: "Apartments",
      status: "Ongoing",
      availability: "Available",
      description: "Nova VR Squares is a boutique Adyar apartment project with 3 floors, 6 units, video door phone, 24x7 surveillance, biometric main door lock, fully automatic lift, solar power for common areas, and car parking.",
      numberOfUnits: "6 units",
      apartmentConfigurations: "1600 sq.ft onwards",
      pricing: pricing("Rs. 16,500 per sq.ft onwards"),
      apartments: ["1A", "1B", "2A", "2B", "3A", "3B"].map((number) => flat("NOVA-VR-SQUARES-ADYAR", number, Number(number[0]), 1600, "Rs. 16,500 per sq.ft onwards")),
      amenities: ["Video Door Phone", "24x7 Surveillance", "Biometric Lock", "Fully Automatic Lift", "Solar Power", "Car Parking"],
      assets: [BROCHURE_ASSET]
    }
  },
  {
    name: "Nova NCR",
    location: "Urapakkam",
    description: "New Chennai Residency plotted project in Urapakkam with 9 acres, 153 plots, and plots from 1017 sq.ft onwards.",
    structured_data: {
      projectId: "NOVA-NCR-URAPAKKAM",
      name: "Nova NCR",
      logoUrl: "/nova_logo.png",
      city: "Chennai",
      area: "Urapakkam",
      location: "Urapakkam",
      projectType: "Plots",
      status: "Ongoing",
      availability: "Available",
      description: "Nova NCR New Chennai Residency is a Urapakkam plotted project with 9 acres, 153 plots, boundary wall, surveillance, solar powered street lights, clear documents, black top roads, and avenue trees.",
      reraNumber: "TN/01/Layout/0156/2019",
      landArea: "9 acres",
      numberOfUnits: "153 plots",
      plotSizeRange: "1017 sq.ft onwards",
      pricing: pricing("Rs. 4,499 per sq.ft onwards"),
      amenities: ["Boundary Wall", "24x7 Surveillance", "Solar Powered Street Lights", "Clear Documents", "Black Top Roads", "Avenue Trees"],
      assets: [BROCHURE_ASSET]
    }
  },
  {
    name: "Nova Tejas",
    location: "Arumbakkam",
    description: "Upcoming Arumbakkam apartment project with 5 floors, 10 units, and 1641 sq.ft residences.",
    structured_data: {
      projectId: "NOVA-TEJAS-ARUMBAKKAM",
      name: "Nova Tejas",
      logoUrl: "/nova_logo.png",
      city: "Chennai",
      area: "Arumbakkam",
      location: "Arumbakkam",
      projectType: "Apartments",
      status: "Upcoming",
      availability: "Coming Soon",
      description: "Nova Tejas is an upcoming apartment project in Arumbakkam with 5 floors, 10 units, video door phone, 24x7 surveillance, biometric main door lock, solar power for common areas, fully automatic lifts, and hydraulic car parking.",
      numberOfUnits: "10 units",
      apartmentConfigurations: "1641 sq.ft",
      pricing: pricing("Coming Soon"),
      amenities: ["Video Door Phone", "24x7 Surveillance", "Biometric Lock", "Solar Power", "Fully Automatic Lifts", "Hydraulic Car Parking"],
      assets: [BROCHURE_ASSET]
    }
  },
  {
    name: "Nova Ramala",
    location: "Mogappair",
    description: "Boutique apartment project in Mogappair with 6 residences across 3 floors and 1265 sq.ft onwards.",
    structured_data: {
      projectId: "NOVA-RAMALA-MOGAPPAIR",
      name: "Nova Ramala",
      logoUrl: "/nova_logo.png",
      city: "Chennai",
      area: "Mogappair",
      location: "Mogappair",
      address: "Mogappair, Chennai",
      projectType: "Apartments",
      status: "Ongoing",
      availability: "Available",
      description: "Nova Ramala is a low-density Mogappair apartment project with 3 floors, 6 units, 1265 sq.ft onwards, video door phone, surveillance, solar power for common areas, biometric lock, automatic lifts, and EV charging point.",
      numberOfUnits: "6 units",
      apartmentConfigurations: "1265 sq.ft onwards",
      pricing: pricing("Rs. 13,500 per sq.ft onwards"),
      apartments: ["1A", "1B", "2A", "2B", "3A", "3B"].map((number) => flat("NOVA-RAMALA-MOGAPPAIR", number, Number(number[0]), 1265, "Rs. 13,500 per sq.ft onwards")),
      amenities: ["Video Door Phone", "24x7 Surveillance", "Solar Power", "Biometric Lock", "Fully Automatic Lifts", "EV Charging"],
      specifications: ["CMDA Approved", "Solar-powered common areas", "Access-controlled lobbies"],
      nearby: {
        schools: ["Maharishi Vidya Mandir A/C Campus", "SBOA", "Velammal", "DAV Boys & Girls", "Spartan International"],
        hospitals: ["Ravin Hospital", "MMM", "Apollo Hospitals"],
        metro: ["Thirumangalam Metro Station"],
        busStand: ["Koyambedu CMBT"],
        shoppingMall: ["VR Chennai Mall", "Ampa Skywalk"],
        landmarks: ["200ft Inner Ring Road", "Anna Nagar", "Ambattur corridor"]
      },
      faqs: [
        { question: "How many units are there in Nova Ramala?", answer: "Nova Ramala has only 6 units across 3 floors." },
        { question: "What is the typical unit size?", answer: "The brochure references 1265 sq.ft onwards." }
      ],
      competitors: ["Anna Nagar apartments", "Mogappair boutique residences"],
      assets: [BROCHURE_ASSET]
    }
  },
  {
    name: "Nova Town Red Hills",
    location: "Red Hills",
    description: "Upcoming Red Hills plotted township with 25 acres and plots starting from 600 sq.ft.",
    structured_data: {
      projectId: "NOVA-TOWN-RED-HILLS",
      name: "Nova Town Red Hills",
      logoUrl: "/nova_logo.png",
      city: "Chennai",
      area: "Red Hills",
      location: "Red Hills",
      projectType: "Plots",
      status: "Upcoming",
      availability: "Coming Soon",
      description: "Nova Town Red Hills is an upcoming nature-first plotted township with 25 acres and plots starting from 600 sq.ft.",
      landArea: "25 acres",
      plotSizeRange: "600 sq.ft onwards",
      pricing: pricing("Coming Soon"),
      marketing: { projectHighlights: ["25 acres", "Starting from 600 sq.ft", "Coming Soon"], campaignText: "Nova Town Red Hills - 25 acre plotted township coming soon.", keywords: ["Nova Town Red Hills", "Red Hills plots"] },
      assets: [BROCHURE_ASSET]
    }
  }
];

async function removeNonNovaProjects(workspaceId: string) {
  for (const name of BANNED_PROJECT_NAMES) {
    const { error } = await supabaseAdmin
      .from("projects")
      .update({ deleted_at: new Date().toISOString(), status: "archived" })
      .eq("workspace_id", workspaceId)
      .ilike("name", name)
      .is("deleted_at", null);
    if (error) logger.warn(`Could not remove ${name}: ${error.message}`);
  }
}

async function seedProjectWorkspaces(workspaceId: string) {
  await removeNonNovaProjects(workspaceId);

  for (const project of NOVA_PROJECT_WORKSPACES) {
    const { data: existingRows, error: lookupError } = await supabaseAdmin
      .from("projects")
      .select("id")
      .eq("workspace_id", workspaceId)
      .ilike("name", project.name)
      .is("deleted_at", null)
      .order("created_at", { ascending: true });
    if (lookupError) {
      logger.warn(`Could not check project ${project.name}: ${lookupError.message}`);
      continue;
    }

    const [existing, ...duplicates] = existingRows ?? [];
    for (const duplicate of duplicates) {
      const { error } = await supabaseAdmin
        .from("projects")
        .update({ deleted_at: new Date().toISOString(), status: "archived" })
        .eq("id", duplicate.id);
      if (error) logger.warn(`Could not archive duplicate ${project.name}: ${error.message}`);
    }

    if (existing) {
      const { error } = await supabaseAdmin
        .from("projects")
        .update({
          location: project.location,
          status: "active",
          description: project.description,
          structured_data: project.structured_data,
          metadata: { source: "nova_project_workspace_seed", projectId: project.structured_data.projectId }
        })
        .eq("id", existing.id);
      if (error) logger.warn(`Could not update project ${project.name}: ${error.message}`);
      continue;
    }

    const { error } = await supabaseAdmin.from("projects").insert({
      workspace_id: workspaceId,
      name: project.name,
      location: project.location,
      status: "active",
      description: project.description,
      structured_data: project.structured_data,
      metadata: { source: "nova_project_workspace_seed", projectId: project.structured_data.projectId }
    });
    if (error) logger.warn(`Could not seed project ${project.name}: ${error.message}`);
  }
}

export async function seedDefaultUser() {
  try {
    logger.info("Checking for default agent user in database...");
    
    // List users to see if agent@novalifespace.in is already configured
    const { data: usersData, error: usersError } = await supabaseAdmin.auth.admin.listUsers();
    if (usersError) {
      logger.warn(`Could not list Supabase users (Supabase credentials may be missing or invalid): ${usersError.message}`);
      return;
    }

    const existingUser = (usersData?.users || []).find(u => u.email?.toLowerCase() === "agent@novalifespace.in");
    
    let userId = existingUser?.id;

    if (!existingUser) {
      logger.info("Default agent user not found. Seeding agent@novalifespace.in...");
      const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
        email: "agent@novalifespace.in",
        password: "password123",
        email_confirm: true,
        user_metadata: { full_name: "Aditya Krishnan" }
      });

      if (createError || !newUser.user) {
        logger.error(`Failed to seed user in Supabase auth directory: ${createError?.message}`);
        return;
      }
      userId = newUser.user.id;
      logger.info({ userId }, "Auth directory seeded successfully.");
    } else {
      logger.info({ userId }, "Default agent user already exists in auth directory.");
    }

    // Now verify workspaces, employees, and roles
    const { data: existingRoles, error: rolesError } = await supabaseAdmin
      .from("employee_workspace_roles")
      .select("*")
      .eq("user_id", userId!);

    if (rolesError) {
      logger.error(`Could not query employee_workspace_roles: ${rolesError.message}`);
      return;
    }

    if (existingRoles && existingRoles.length > 0) {
      logger.info("Workspace mapping roles already exist for agent user.");
      const workspaceId = existingRoles[0]?.workspace_id;
      if (workspaceId) await seedProjectWorkspaces(workspaceId);
      return;
    }

    logger.info("Creating default workspace and employee profiles...");
    
    // Create default workspace
    const { data: workspace, error: wsError } = await supabaseAdmin
      .from("workspaces")
      .insert({
        name: "Nova Lifespace Workspace",
        slug: "nova-lifespace",
        status: "active"
      })
      .select("*")
      .single();

    if (wsError || !workspace) {
      logger.error(`Failed to seed default workspace: ${wsError?.message}`);
      return;
    }

    // Create employee profile
    const { data: employee, error: empError } = await supabaseAdmin
      .from("employees")
      .insert({
        workspace_id: workspace.id,
        user_id: userId,
        full_name: "Aditya Krishnan",
        email: "agent@novalifespace.in",
        status: "active"
      })
      .select("*")
      .single();

    if (empError || !employee) {
      logger.error(`Failed to seed default employee profile: ${empError?.message}`);
      return;
    }

    // Map role
    const { error: roleError } = await supabaseAdmin
      .from("employee_workspace_roles")
      .insert({
        workspace_id: workspace.id,
        employee_id: employee.id,
        user_id: userId,
        role_code: "owner",
        permissions: ["*"]
      });

    if (roleError) {
      logger.error(`Failed to map owner role to default agent: ${roleError.message}`);
      return;
    }

    logger.info("All default workspace credentials and role maps seeded successfully.");
    await seedProjectWorkspaces(workspace.id);
  } catch (err: any) {
    logger.error(`Error seeding default workspace credentials: ${err.message}`);
  }
}
