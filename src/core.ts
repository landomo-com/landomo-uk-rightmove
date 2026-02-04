/**
 * Core Service Client - Send data to Landomo Core API
 */

import axios from 'axios';
import { config } from './config';
import { logger } from './logger';

export interface StandardProperty {
  title: string;
  price?: number;
  currency: string;
  property_type: string;
  transaction_type: string;
  location: {
    address?: string;
    city?: string;
    country: string;
    state?: string;
    postal_code?: string;
    coordinates?: { lat: number; lon: number };
  };
  details: {
    bedrooms?: number;
    bathrooms?: number;
    sqm?: number;
    rooms?: number;
  };
  features?: string[];
  amenities?: {
    has_parking?: boolean;
    has_balcony?: boolean;
    has_garden?: boolean;
    has_pool?: boolean;
  };
  country_specific?: any;
  images?: string[];
  description?: string;
  url?: string;
  status?: string;
}

export interface IngestionPayload {
  portal: string;
  portal_id: string;
  country: string;
  data: StandardProperty;
  raw_data: any;
  status?: string;
}

/**
 * Send property to Core Service for ingestion
 */
export async function sendToCoreService(payload: IngestionPayload): Promise<void> {
  if (!config.apiKey) {
    logger.warn('LANDOMO_API_KEY not set, skipping Core Service ingestion');
    return;
  }

  try {
    const response = await axios.post(
      `${config.apiUrl}/properties/ingest`,
      payload,
      {
        headers: {
          'Authorization': `Bearer ${config.apiKey}`,
          'Content-Type': 'application/json',
        },
        timeout: 30000,
      }
    );

    logger.debug(`Sent ${payload.portal_id} to Core Service: ${response.status}`);
  } catch (error) {
    if (axios.isAxiosError(error)) {
      logger.error(`Failed to send to Core Service: ${error.response?.status} - ${error.message}`);
    } else {
      logger.error('Failed to send to Core Service:', error);
    }
    throw error;
  }
}

/**
 * Mark property as inactive in Core Service
 */
export async function markPropertyInactive(
  portal: string,
  portalId: string,
  country: string,
  reason: string
): Promise<void> {
  if (!config.apiKey) {
    logger.warn('LANDOMO_API_KEY not set, skipping inactive status update');
    return;
  }

  try {
    const response = await axios.post(
      `${config.apiUrl}/properties/inactive`,
      {
        portal,
        portal_id: portalId,
        country,
        reason,
      },
      {
        headers: {
          'Authorization': `Bearer ${config.apiKey}`,
          'Content-Type': 'application/json',
        },
        timeout: 30000,
      }
    );

    logger.debug(`Marked ${portalId} as inactive: ${response.status}`);
  } catch (error) {
    logger.error('Failed to mark property inactive:', error);
    throw error;
  }
}
