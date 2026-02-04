import { StandardProperty } from './core';
import { config } from './config';

/**
 * Transform Rightmove data to StandardProperty format
 */
export function transformToStandard(parsed: any): StandardProperty {
  // Determine transaction type
  const transactionType = parsed.channel === 'RENT' || parsed.forRent ? 'rent' : 'sale';

  // Get price data
  const priceData = parsed.price || parsed.prices?.primaryPrice || {};
  const price = priceData.amount || parsed.priceAmount;
  const displayPrice = priceData.displayPrice || parsed.displayPrice;
  const priceFrequency = priceData.frequency; // 'monthly', 'weekly', 'annually' for rentals

  // Normalize property type
  const propertyType = normalizePropertyType(
    parsed.propertySubType || parsed.propertyType || parsed.type
  );

  // Get location data
  const addressData = parsed.address || {};
  const address = addressData.displayAddress || parsed.displayAddress || '';
  const postcode = addressData.outcode || parsed.postcode;

  // Get coordinates
  const locationData = parsed.location || parsed.propertyLocation || {};
  const lat = locationData.latitude;
  const lon = locationData.longitude;

  // Get images
  const images: string[] = [];
  const imageData = parsed.propertyImages || parsed.images || [];
  if (Array.isArray(imageData)) {
    for (const img of imageData.slice(0, 20)) { // Limit to 20 images
      if (typeof img === 'object' && img.srcUrl) {
        images.push(img.srcUrl);
      } else if (typeof img === 'object' && img.url) {
        images.push(img.url);
      } else if (typeof img === 'string') {
        images.push(img);
      }
    }
  }

  // Get features/key features
  const features: string[] = [];
  const keyFeatures = parsed.keyFeatures || parsed.features || [];
  for (const feature of keyFeatures) {
    if (typeof feature === 'string') {
      features.push(feature);
    } else if (feature && feature.text) {
      features.push(feature.text);
    }
  }

  // Get agent data
  const agentData = parsed.customer || parsed.agent || {};

  // Build title
  const title = parsed.propertyTypeFullDescription ||
    parsed.title ||
    parsed.header ||
    `${propertyType} in ${addressData.displayAddress || ''}`;

  // UK-specific: EPC rating, tenure, council tax
  const epcRating = parsed.epc?.currentEnergyRating || parsed.epcRating;
  const tenure = parsed.tenure?.tenureType || parsed.tenure;
  const councilTaxBand = parsed.councilTaxBand;

  // UK-specific: Furnishing (for rentals)
  const furnishing = parsed.furnishType || parsed.furnishing;

  // UK-specific: Station distances (nearby transport)
  const stationDistances = parsed.nearestStations || parsed.stationDistances || [];

  // Build standard property object
  const standardProperty: StandardProperty = {
    // Basic Information
    title: title.trim(),
    price: price ? Number(price) : undefined,
    currency: 'GBP',
    property_type: propertyType,
    transaction_type: transactionType,

    // Location
    location: {
      address: address,
      city: extractCity(address, postcode),
      country: config.country,
      postal_code: postcode,
      coordinates: lat && lon ? { lat: Number(lat), lon: Number(lon) } : undefined,
    },

    // Details
    details: {
      bedrooms: parsed.bedrooms ? Number(parsed.bedrooms) : undefined,
      bathrooms: parsed.bathrooms ? Number(parsed.bathrooms) : undefined,
      sqm: parsed.sizeSqm || (parsed.sizeSqft ? Number(parsed.sizeSqft) * 0.0929 : undefined),
      rooms: parsed.bedrooms, // Rightmove doesn't provide total rooms, use bedrooms
    },

    // Features & Amenities
    features: features,
    amenities: {
      has_parking: features.some(f =>
        f.toLowerCase().includes('parking') ||
        f.toLowerCase().includes('garage')
      ),
      has_balcony: features.some(f =>
        f.toLowerCase().includes('balcony') ||
        f.toLowerCase().includes('terrace')
      ),
      has_garden: features.some(f =>
        f.toLowerCase().includes('garden')
      ),
      has_pool: features.some(f =>
        f.toLowerCase().includes('pool') ||
        f.toLowerCase().includes('swimming')
      ),
    },

    // Country-Specific Fields for UK
    country_specific: {
      // Property characteristics
      property_style: parsed.propertySubType, // e.g., 'terraced', 'semi-detached', 'detached'
      property_type_uk: parsed.propertyTypeFullDescription,

      // Legal & Ownership
      tenure: tenure, // 'Freehold', 'Leasehold'
      council_tax_band: councilTaxBand, // A-H

      // Energy & Regulations
      epc_rating: epcRating, // A-G
      epc_potential_rating: parsed.epc?.potentialEnergyRating,

      // For Rentals
      furnishing: furnishing, // 'Furnished', 'Unfurnished', 'Part-furnished'
      deposit: parsed.deposit ? Number(parsed.deposit) : undefined,
      let_available_date: parsed.letAvailableDate,
      price_frequency: priceFrequency, // 'monthly', 'weekly', 'annually'

      // Size measurements
      size_sqft: parsed.sizeSqft ? Number(parsed.sizeSqft) : undefined,
      reception_rooms: parsed.receptionRooms ? Number(parsed.receptionRooms) : undefined,

      // Transport links
      nearest_stations: stationDistances.slice(0, 5).map((station: any) => ({
        name: station.name,
        distance: station.distance,
        transport_type: station.transportType,
      })),

      // Agent information
      agent_name: agentData.companyName || agentData.brandName,
      agent_branch: agentData.branchName || agentData.branchDisplayName,
      agent_phone: agentData.contactTelephone || agentData.phone,

      // Listing metadata
      first_visible_date: parsed.firstVisibleDate || parsed.addedDate,
      reduced_date: parsed.reducedDate,
      is_featured: parsed.featuredProperty || false,
      is_premium: parsed.premium || false,

      // Floorplan
      floorplan_url: parsed.floorplans?.[0]?.url || parsed.floorplanUrl,
    },

    // Media
    images,
    description: parsed.description || parsed.text?.description || parsed.summary,

    // Metadata
    url: parsed.url || parsed.propertyUrl || (parsed.id ? `/properties/${parsed.id}` : undefined),
    status: 'active',
  };

  return standardProperty;
}

/**
 * Normalize UK property types to standard types
 */
function normalizePropertyType(ukType: string | undefined): string {
  if (!ukType) return 'other';

  const typeMap: Record<string, string> = {
    // Houses
    'detached': 'house',
    'semi-detached': 'house',
    'terraced': 'house',
    'end of terrace': 'house',
    'town house': 'house',
    'cottage': 'house',
    'bungalow': 'house',
    'villa': 'house',

    // Apartments/Flats
    'flat': 'apartment',
    'apartment': 'apartment',
    'maisonette': 'apartment',
    'penthouse': 'apartment',
    'studio': 'apartment',
    'ground flat': 'apartment',

    // Land
    'land': 'land',
    'plot': 'land',

    // Commercial
    'commercial': 'commercial',
    'office': 'commercial',
    'retail': 'commercial',
    'warehouse': 'commercial',

    // Other
    'farm': 'land',
    'barn conversion': 'house',
    'park home': 'house',
    'mobile/park home': 'house',
  };

  const normalized = typeMap[ukType.toLowerCase()];
  return normalized || 'other';
}

/**
 * Extract city from address or postcode
 */
function extractCity(address: string, postcode?: string): string {
  // Rightmove addresses typically end with city name before postcode
  // Example: "High Street, Oxford, OX1"
  // Example: "Baker Street, London, W1"

  if (!address) return '';

  const parts = address.split(',').map(p => p.trim());

  // City is usually second-to-last part (before postcode area)
  if (parts.length >= 2) {
    const cityPart = parts[parts.length - 2];
    // Filter out postcode patterns
    if (cityPart && !/^[A-Z]{1,2}\d/.test(cityPart)) {
      return cityPart;
    }
  }

  // Fallback to last part if not a postcode
  const lastPart = parts[parts.length - 1];
  if (lastPart && !/^[A-Z]{1,2}\d/.test(lastPart)) {
    return lastPart;
  }

  return '';
}
