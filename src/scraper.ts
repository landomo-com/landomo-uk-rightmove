/**
 * Rightmove UK Scraper - Main Entry Point
 *
 * Simple interface for running discovery and processing
 *
 * Usage:
 *   npm start                    # Run full scrape (discovery + processing)
 *   npm start -- --discovery-only # Run discovery only
 *   npm start -- --workers 5     # Process with 5 workers
 */

import { RightmoveCoordinator } from './coordinator';
import { RightmoveWorker } from './worker';
import { MissingPropertyVerifier } from './worker-verifier';
import { logger } from './logger';

async function main() {
  const args = process.argv.slice(2);
  const discoveryOnly = args.includes('--discovery-only');
  const workersArg = args.find(arg => arg.startsWith('--workers'));
  const workerCount = workersArg ? parseInt(workersArg.split('=')[1]) : 1;

  logger.info('=== RIGHTMOVE UK SCRAPER ===');
  logger.info('Phase 2 Architecture: Redis + PostgreSQL + Prometheus');

  try {
    // Phase 1: Discovery
    logger.info('\n=== PHASE 1: DISCOVERY ===');
    const coordinator = new RightmoveCoordinator();
    await coordinator.initialize();
    await coordinator.discoverAllLocations();
    await coordinator.cleanup();

    if (discoveryOnly) {
      logger.info('Discovery complete. Exiting (--discovery-only flag set)');
      return;
    }

    // Phase 2: Processing
    logger.info(`\n=== PHASE 2: PROCESSING (${workerCount} workers) ===`);
    const workers: RightmoveWorker[] = [];

    for (let i = 0; i < workerCount; i++) {
      const worker = new RightmoveWorker(`worker-${i + 1}`);
      await worker.initialize();
      workers.push(worker);
    }

    // Start all workers in parallel
    await Promise.all(workers.map(w => w.start()));

    // Show combined stats
    let totalProcessed = 0;
    let totalChanged = 0;
    let totalUnchanged = 0;
    let totalFailed = 0;

    for (const worker of workers) {
      const stats = worker.getStats();
      totalProcessed += stats.processedCount;
      totalChanged += stats.changedCount;
      totalUnchanged += stats.unchangedCount;
      totalFailed += stats.failedCount;
    }

    logger.info('\n=== COMBINED STATS ===', {
      totalProcessed,
      totalChanged,
      totalUnchanged,
      totalFailed,
      changeRate: totalProcessed > 0
        ? ((totalChanged / totalProcessed) * 100).toFixed(2) + '%'
        : '0%',
    });

    // Phase 3: Verification (optional)
    logger.info('\n=== PHASE 3: MISSING PROPERTY VERIFICATION ===');
    const verifier = new MissingPropertyVerifier();
    await verifier.initialize();
    await verifier.start();

    const verifierStats = verifier.getStats();
    logger.info('=== VERIFIER STATS ===', verifierStats);

    logger.info('\n=== SCRAPING COMPLETE ===');
  } catch (error) {
    logger.error('Scraper failed:', error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down...');
  process.exit(0);
});

process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down...');
  process.exit(0);
});

if (require.main === module) {
  main();
}
