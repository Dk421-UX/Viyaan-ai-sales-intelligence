import { config } from 'dotenv';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { createClient } from '@supabase/supabase-js';

const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, '../backend/.env') });

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseUrl || !supabaseKey) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in backend/.env');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

const BANNED = /verification|duplicate|test|demo|placeholder|synthetic|e2e|amber/i;

const OFFICIAL_PROJECTS = [
  {
    name: 'Nova Edens',
    location: 'Manapakkam, Chennai',
    status: 'active',
    structuredData: {
      projectId: 'NOVA-EDENS',
      name: 'Nova Edens',
      city: 'Chennai',
      area: 'Manapakkam',
      address: 'Manapakkam, Chennai',
      projectType: 'Plotted Development',
      status: 'Ongoing',
      logoUrl: '/nova_logo.png',
      amenities: [],
      salesPlaybook: '',
      plots: [],
      apartments: [],
      villas: [],
      commercial: [],
      units: [],
      assets: [],
      pricing: { basePrice: '', offerPrice: '' },
      documentIntelligence: { autoExtract: true, permanentStructuredStorage: true }
    }
  },
  {
    name: 'Nova Diya Garden',
    location: 'Tiruvallur',
    status: 'active',
    structuredData: {
      projectId: 'NOVA-DIYA-GARDEN',
      name: 'Nova Diya Garden',
      city: 'Tiruvallur',
      area: 'Tiruvallur',
      address: 'Tiruvallur',
      projectType: 'Plotted Development',
      status: 'Ongoing',
      logoUrl: '/nova_logo.png',
      amenities: [],
      salesPlaybook: '',
      plots: [],
      apartments: [],
      villas: [],
      commercial: [],
      units: [],
      assets: [],
      pricing: { basePrice: '', offerPrice: '' },
      documentIntelligence: { autoExtract: true, permanentStructuredStorage: true }
    }
  },
  {
    name: 'Nova Vasantham Avenue',
    location: 'Anna Nagar, Chennai',
    status: 'active',
    structuredData: {
      projectId: 'NOVA-VASANTHAM-AVENUE',
      name: 'Nova Vasantham Avenue',
      city: 'Chennai',
      area: 'Anna Nagar',
      address: 'Anna Nagar, Chennai',
      projectType: 'Plotted Development',
      status: 'Ongoing',
      logoUrl: '/nova_logo.png',
      amenities: [],
      salesPlaybook: '',
      plots: [],
      apartments: [],
      villas: [],
      commercial: [],
      units: [],
      assets: [],
      pricing: { basePrice: '', offerPrice: '' },
      documentIntelligence: { autoExtract: true, permanentStructuredStorage: true }
    }
  },
  {
    name: 'Nova Pinnacle',
    location: 'Coimbatore',
    status: 'active',
    structuredData: {
      projectId: 'NOVA-PINNACLE',
      name: 'Nova Pinnacle',
      city: 'Coimbatore',
      area: 'Coimbatore',
      address: 'Coimbatore',
      projectType: 'Apartments',
      status: 'Ongoing',
      logoUrl: '/nova_logo.png',
      amenities: [],
      salesPlaybook: '',
      plots: [],
      apartments: [],
      villas: [],
      commercial: [],
      units: [],
      assets: [],
      pricing: { basePrice: '', offerPrice: '' },
      documentIntelligence: { autoExtract: true, permanentStructuredStorage: true }
    }
  },
  {
    name: 'Nova VR Squares',
    location: 'Adyar, Chennai',
    status: 'active',
    structuredData: {
      projectId: 'NOVA-VR-SQUARES',
      name: 'Nova VR Squares',
      city: 'Chennai',
      area: 'Adyar',
      address: 'Adyar, Chennai',
      projectType: 'Commercial',
      status: 'Ongoing',
      logoUrl: '/nova_logo.png',
      amenities: [],
      salesPlaybook: '',
      plots: [],
      apartments: [],
      villas: [],
      commercial: [],
      units: [],
      assets: [],
      pricing: { basePrice: '', offerPrice: '' },
      documentIntelligence: { autoExtract: true, permanentStructuredStorage: true }
    }
  },
  {
    name: 'Nova NCR',
    location: 'Urapakkam, Chennai',
    status: 'active',
    structuredData: {
      projectId: 'NOVA-NCR',
      name: 'Nova NCR',
      city: 'Chennai',
      area: 'Urapakkam',
      address: 'Urapakkam, Chennai',
      projectType: 'Plotted Development',
      status: 'Ongoing',
      logoUrl: '/nova_logo.png',
      amenities: [],
      salesPlaybook: '',
      plots: [],
      apartments: [],
      villas: [],
      commercial: [],
      units: [],
      assets: [],
      pricing: { basePrice: '', offerPrice: '' },
      documentIntelligence: { autoExtract: true, permanentStructuredStorage: true }
    }
  },
  {
    name: 'Nova Tejas',
    location: 'Arumbakkam, Chennai',
    status: 'active',
    structuredData: {
      projectId: 'NOVA-TEJAS',
      name: 'Nova Tejas',
      city: 'Chennai',
      area: 'Arumbakkam',
      address: 'Arumbakkam, Chennai',
      projectType: 'Apartments',
      status: 'Ongoing',
      logoUrl: '/nova_logo.png',
      amenities: [],
      salesPlaybook: '',
      plots: [],
      apartments: [],
      villas: [],
      commercial: [],
      units: [],
      assets: [],
      pricing: { basePrice: '', offerPrice: '' },
      documentIntelligence: { autoExtract: true, permanentStructuredStorage: true }
    }
  },
  {
    name: 'Nova Ramala',
    location: 'Mogappair East, Chennai',
    status: 'active',
    structuredData: {
      projectId: 'NOVA-RAMALA',
      name: 'Nova Ramala',
      city: 'Chennai',
      area: 'Mogappair East',
      address: 'Mogappair East, Chennai',
      projectType: 'Apartments',
      status: 'Ongoing',
      logoUrl: '/nova_logo.png',
      amenities: [],
      salesPlaybook: '',
      plots: [],
      apartments: [],
      villas: [],
      commercial: [],
      units: [],
      assets: [],
      pricing: { basePrice: '', offerPrice: '' },
      documentIntelligence: { autoExtract: true, permanentStructuredStorage: true }
    }
  },
  {
    name: 'Nova Town Red Hills',
    location: 'Red Hills, Chennai',
    status: 'coming_soon',
    structuredData: {
      projectId: 'NOVA-TOWN-RED-HILLS',
      name: 'Nova Town Red Hills',
      city: 'Chennai',
      area: 'Red Hills',
      address: 'Red Hills, Chennai',
      projectType: 'Plotted Development',
      status: 'Coming Soon',
      logoUrl: '/nova_logo.png',
      amenities: [],
      salesPlaybook: '',
      plots: [],
      apartments: [],
      villas: [],
      commercial: [],
      units: [],
      assets: [],
      pricing: { basePrice: '', offerPrice: '' },
      documentIntelligence: { autoExtract: true, permanentStructuredStorage: true }
    }
  }
];

async function main() {
  console.log('Finding workspace...');
  const { data: workspaces, error: wsError } = await supabase
    .from('workspaces')
    .select('id')
    .is('deleted_at', null)
    .limit(1);
  if (wsError) throw wsError;
  if (!workspaces?.length) {
    console.error('No workspace found. Please run the app setup first.');
    process.exit(1);
  }
  const workspaceId = workspaces[0].id;
  console.log(`Workspace: ${workspaceId}`);

  // Purge banned projects
  console.log('Purging demo/placeholder/verification projects...');
  const { data: allProjects } = await supabase
    .from('projects')
    .select('id, name')
    .eq('workspace_id', workspaceId)
    .is('deleted_at', null);
  
  let purged = 0;
  for (const project of (allProjects || [])) {
    if (BANNED.test(project.name)) {
      await supabase.from('projects').update({ deleted_at: new Date().toISOString() }).eq('id', project.id);
      console.log(`  Purged: ${project.name}`);
      purged++;
    }
  }
  console.log(`Purged ${purged} banned projects.`);

  // Upsert official projects
  console.log('Seeding 9 official Nova projects...');
  for (const proj of OFFICIAL_PROJECTS) {
    const { data: existing } = await supabase
      .from('projects')
      .select('id, structured_data')
      .eq('workspace_id', workspaceId)
      .eq('name', proj.name)
      .is('deleted_at', null)
      .maybeSingle();

    if (existing) {
      // Merge structured_data to preserve any existing data
      const merged = { ...proj.structuredData, ...(existing.structured_data || {}), ...proj.structuredData };
      // Ensure salesPlaybook field exists
      if (!merged.salesPlaybook) merged.salesPlaybook = '';
      await supabase.from('projects').update({
        location: proj.location,
        status: proj.status,
        structured_data: merged
      }).eq('id', existing.id);
      console.log(`  Updated: ${proj.name}`);
    } else {
      await supabase.from('projects').insert({
        workspace_id: workspaceId,
        name: proj.name,
        location: proj.location,
        status: proj.status,
        structured_data: proj.structuredData
      });
      console.log(`  Created: ${proj.name}`);
    }
  }

  console.log('Done! 9 official Nova projects seeded.');
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
