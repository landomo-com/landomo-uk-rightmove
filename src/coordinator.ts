/**
 * Rightmove UK Coordinator - Phase 1: ID Discovery
 *
 * Discovers all listing IDs and pushes them to Redis queue for workers to process.
 *
 * Usage:
 *   npm run coordinator          # Discover all UK locations
 */

import axios from 'axios';
import * as cheerio from 'cheerio';
import { config, UK_LOCATIONS, getMainLocations } from './config';
import { logger } from './logger';
import { randomDelay } from './utils';
import { RedisQueue } from './redis-queue';

export class RightmoveCoordinator {
  private queue: RedisQueue;

  constructor() {
    this.queue = new RedisQueue('rightmove');
  }

  async initialize() {
    await this.queue.initialize();
    logger.info('Coordinator initialized');
  }

  /**
   * Build Rightmove search URL
   */
  private buildSearchUrl(
    locationIdentifier: string,
    channel: 'RENT' | 'BUY',
    index: number = 0
  ): string {
    const basePath = channel === 'RENT' ? config.rentSearchBasePath : config.searchBasePath;
    const params = new URLSearchParams({
      locationIdentifier,
      index: index.toString(),
    });

    return `${config.baseUrl}${basePath}?${params.toString()}`;
  }

  /**
   * Fetch property IDs from a search results page
   */
  async fetchListingIds(
    locationIdentifier: string,
    channel: 'RENT' | 'BUY',
    page: number = 0
  ): Promise<{ ids: string[]; total: number }> {
    const index = page * config.pageSize;
    const url = this.buildSearchUrl(locationIdentifier, channel, index);

    logger.debug(`Fetching: ${url}`);

    try {
      const response = await axios.get(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-GB,en;q=0.9',
          'Accept-Encoding': 'gzip, deflate, br',
          'Connection': 'keep-alive',
          'Referer': config.baseUrl,
        },
        timeout: 30000,
      });

      const html = response.data;
      const ids: string[] = [];
      let total = 0;

      // Try to extract embedded JSON data (preferred method)
      const jsonMatch = html.match(/window\.__PRELOADED_STATE__\s*=\s*({.+?});/s);
      if (jsonMatch) {
        try {
          const data = JSON.parse(jsonMatch[1]);
          const properties = data.searchResults?.properties || data.properties?.properties || [];

          for (const prop of properties) {
            if (prop.id) {
              ids.push(String(prop.id));
            }
          }

          const resultCount = data.searchResults?.resultCount || data.properties?.resultCount || 0;
          if (typeof resultCount === 'string') {
            total = parseInt(resultCount.replace(/,/g, ''));
          } else {
            total = resultCount;
          }
        } catch (error) {
          logger.warn('Failed to parse embedded JSON, falling back to HTML parsing');
        }
      }

      // Fallback: Parse HTML with Cheerio
      if (ids.length === 0) {
        const $ = cheerio.load(html);

        // Extract property IDs from data attributes or links
        $('[data-test="property-card"]').each((_, elem) => {
          const idAttr = $(elem).attr('id');
          if (idAttr && typeof idAttr === 'string' && idAttr.includes('property-')) {
            const id = idAttr.replace('property-', '');
            if (id) {
              ids.push(id);
            }
          }
        });

        // Also try href patterns
        $('a[href*="/properties/"]').each((_, elem) => {
          const href = $(elem).attr('href');
          const match = href?.match(/\/properties\/(\d+)/);
          if (match && match[1]) {
            ids.push(match[1]);
          }
        });

        // Extract total count from HTML
        const countText = $('.searchHeader-resultCount').first().text();
        const countMatch = countText.match(/[\d,]+/);
        if (countMatch) {
          total = parseInt(countMatch[0].replace(/,/g, ''));
        }
      }

      // Deduplicate IDs
      const uniqueIds = Array.from(new Set(ids));

      return { ids: uniqueIds, total };
    } catch (error) {
      logger.error(`Failed to fetch listings:`, error);
      throw error;
    }
  }

  /**
   * Discover IDs for a single location and channel
   */
  async discoverLocation(
    locationKey: string,
    channel: 'RENT' | 'BUY'
  ): Promise<number> {
    const location = UK_LOCATIONS[locationKey];
    if (!location) {
      logger.warn(`Unknown location: ${locationKey}`);
      return 0;
    }

    logger.info(`Discovering ${channel} listings in ${location.name}`);

    let totalAdded = 0;
    let page = 0;

    try {
      // Fetch first page
      const firstPage = await this.fetchListingIds(location.identifier, channel, 0);

      if (firstPage.total === 0) {
        logger.info(`${location.name} (${channel}): No listings found`);
        return 0;
      }

      // Push IDs to queue
      const added = await this.queue.pushListingIds(firstPage.ids);
      totalAdded += added;

      logger.info(
        `${location.name} (${channel}): Found ${firstPage.total} listings, queued ${added} new IDs`
      );

      // Rightmove limits to 42 pages (1,008 listings max)
      const maxPages = Math.min(Math.ceil(firstPage.total / config.pageSize), 42);

      // Fetch remaining pages
      page = 1;
      while (page < maxPages) {
        await randomDelay(config.requestDelayMs * 0.8, config.requestDelayMs * 1.2);

        const pageData = await this.fetchListingIds(location.identifier, channel, page);
        const pageAdded = await this.queue.pushListingIds(pageData.ids);
        totalAdded += pageAdded;

        logger.debug(`${location.name} (${channel}) page ${page + 1}: ${pageAdded} new IDs`);

        page++;
      }

      logger.info(
        `${location.name} (${channel}): Completed. Queued ${totalAdded} new IDs ` +
        `(${firstPage.total - totalAdded} duplicates)`
      );

      return totalAdded;
    } catch (error) {
      logger.error(`Failed to discover ${location.name} (${channel}):`, error);
      return totalAdded;
    }
  }

  /**
   * Discover IDs for all main UK locations (both RENT and BUY)
   */
  async discoverAllLocations(): Promise<void> {
    logger.info('=== UK RIGHTMOVE DISCOVERY: Main Locations ===');

    const locations = getMainLocations();
    logger.info(`Discovering ${locations.length} locations (RENT + BUY)`);

    let totalAdded = 0;
    let locationsProcessed = 0;

    // Process each location for both RENT and BUY
    for (const locationKey of locations) {
      // Discover rentals
      const rentAdded = await this.discoverLocation(locationKey, 'RENT');
      totalAdded += rentAdded;

      await randomDelay(config.requestDelayMs, config.requestDelayMs * 1.5);

      // Discover sales
      const buyAdded = await this.discoverLocation(locationKey, 'BUY');
      totalAdded += buyAdded;

      locationsProcessed++;

      if (locationsProcessed % 5 === 0) {
        const stats = await this.queue.getStats();
        logger.info(
          `Progress: ${locationsProcessed}/${locations.length} locations | ` +
          `${stats.totalDiscovered} total IDs`
        );
      }

      await randomDelay(config.requestDelayMs, config.requestDelayMs * 2);
    }

    const finalStats = await this.queue.getStats();
    logger.info('=== DISCOVERY COMPLETE ===', {
      locationsProcessed,
      totalDiscovered: finalStats.totalDiscovered,
      newIdsQueued: totalAdded,
    });

    // Find and queue missing properties (not seen in last 12 hours)
    await this.identifyMissingProperties();
  }

  /**
   * Identify properties not seen recently and queue for verification
   */
  async identifyMissingProperties(hoursThreshold: number = 12): Promise<void> {
    logger.info(`\n=== IDENTIFYING MISSING PROPERTIES (>${hoursThreshold}h) ===`);

    const missingIds = await this.queue.findMissingProperties(hoursThreshold);

    if (missingIds.length === 0) {
      logger.info('No missing properties found');
      return;
    }

    logger.info(`Found ${missingIds.length} properties not seen in last ${hoursThreshold} hours`);

    // Push to missing verification queue
    const queued = await this.queue.pushToMissingQueue(missingIds);

    logger.info(
      `Queued ${queued} properties for verification ` +
      `(${missingIds.length - queued} already verified inactive)`
    );
  }

  async cleanup() {
    await this.queue.close();
  }
}

// Main execution
async function main() {
  logger.info('Starting Rightmove UK Coordinator');

  const coordinator = new RightmoveCoordinator();
  await coordinator.initialize();

  try {
    await coordinator.discoverAllLocations();

    const stats = await coordinator['queue'].getStats();
    logger.info('=== FINAL STATS ===', stats);

    await coordinator.cleanup();
  } catch (error) {
    logger.error('Coordinator failed:', error);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}
