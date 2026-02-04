/**
 * Rightmove UK Configuration
 */

import * as dotenv from 'dotenv';
dotenv.config();

export const config = {
  // Portal Information
  portal: 'rightmove',
  country: 'united-kingdom',

  // Landomo Core Service
  apiUrl: process.env.LANDOMO_API_URL || 'https://core.landomo.com/api/v1',
  apiKey: process.env.LANDOMO_API_KEY || '',

  // Scraping Configuration
  debug: process.env.DEBUG === 'true',
  pageSize: parseInt(process.env.PAGE_SIZE || '24'), // Rightmove uses 24 per page

  // Rate Limiting
  requestDelayMs: parseInt(process.env.REQUEST_DELAY_MS || '1500'),
  maxConcurrentRequests: parseInt(process.env.MAX_CONCURRENT_REQUESTS || '3'),

  // Rightmove API Endpoints
  baseUrl: 'https://www.rightmove.co.uk',
  apiBaseUrl: 'https://www.rightmove.co.uk/api',
  searchBasePath: '/property-for-sale/find.html',
  rentSearchBasePath: '/property-to-rent/find.html',
};

// UK Major Cities & Regions with Location Identifiers
export const UK_LOCATIONS: Record<string, { name: string; identifier: string; priority: 'high' | 'medium' | 'low' }> = {
  // England - Major Cities (High Priority)
  'london': { name: 'London', identifier: 'REGION^87490', priority: 'high' },
  'manchester': { name: 'Manchester', identifier: 'REGION^904', priority: 'high' },
  'birmingham': { name: 'Birmingham', identifier: 'REGION^162', priority: 'high' },
  'leeds': { name: 'Leeds', identifier: 'REGION^787', priority: 'high' },
  'liverpool': { name: 'Liverpool', identifier: 'REGION^550', priority: 'high' },
  'bristol': { name: 'Bristol', identifier: 'REGION^118', priority: 'high' },
  'sheffield': { name: 'Sheffield', identifier: 'REGION^1246', priority: 'high' },
  'nottingham': { name: 'Nottingham', identifier: 'REGION^387', priority: 'high' },

  // Scotland (High Priority)
  'edinburgh': { name: 'Edinburgh', identifier: 'REGION^475', priority: 'high' },
  'glasgow': { name: 'Glasgow', identifier: 'REGION^261', priority: 'high' },

  // England - Medium Cities (Medium Priority)
  'newcastle': { name: 'Newcastle upon Tyne', identifier: 'REGION^372', priority: 'medium' },
  'southampton': { name: 'Southampton', identifier: 'REGION^223', priority: 'medium' },
  'cambridge': { name: 'Cambridge', identifier: 'REGION^130', priority: 'medium' },
  'oxford': { name: 'Oxford', identifier: 'REGION^427', priority: 'medium' },
  'brighton': { name: 'Brighton', identifier: 'REGION^114', priority: 'medium' },
  'reading': { name: 'Reading', identifier: 'REGION^120', priority: 'medium' },
  'york': { name: 'York', identifier: 'REGION^1083', priority: 'medium' },
  'bath': { name: 'Bath', identifier: 'REGION^118', priority: 'medium' },

  // Wales (Medium Priority)
  'cardiff': { name: 'Cardiff', identifier: 'REGION^135', priority: 'medium' },

  // Northern Ireland (Medium Priority)
  'belfast': { name: 'Belfast', identifier: 'REGION^66126', priority: 'medium' },

  // London Boroughs (Low Priority - Too granular for initial discovery)
  'westminster': { name: 'Westminster', identifier: 'REGION^93929', priority: 'low' },
  'kensington': { name: 'Kensington', identifier: 'REGION^93941', priority: 'low' },
  'camden': { name: 'Camden', identifier: 'REGION^93917', priority: 'low' },
  'islington': { name: 'Islington', identifier: 'REGION^93938', priority: 'low' },
  'hackney': { name: 'Hackney', identifier: 'REGION^93932', priority: 'low' },
  'tower-hamlets': { name: 'Tower Hamlets', identifier: 'REGION^93959', priority: 'low' },
  'greenwich': { name: 'Greenwich', identifier: 'REGION^93931', priority: 'low' },
  'southwark': { name: 'Southwark', identifier: 'REGION^93957', priority: 'low' },
  'lambeth': { name: 'Lambeth', identifier: 'REGION^93944', priority: 'low' },
  'wandsworth': { name: 'Wandsworth', identifier: 'REGION^93963', priority: 'low' },
};

// Get all location keys by priority
export function getLocationsByPriority(priority: 'high' | 'medium' | 'low'): string[] {
  return Object.keys(UK_LOCATIONS).filter(key => UK_LOCATIONS[key].priority === priority);
}

// Get all high and medium priority locations (for main discovery)
export function getMainLocations(): string[] {
  return Object.keys(UK_LOCATIONS).filter(
    key => UK_LOCATIONS[key].priority === 'high' || UK_LOCATIONS[key].priority === 'medium'
  );
}
