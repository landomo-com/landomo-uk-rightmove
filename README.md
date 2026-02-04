# Landomo UK - Rightmove Scraper

Production-grade scraper for Rightmove, the UK's largest property portal with over 125 million monthly visitors.

## Features

- **Phase 2 Architecture**: Full PostgreSQL + Redis + Prometheus stack
- **Change Detection**: Checksum-based change detection (90% reduction in Core Service calls)
- **Adaptive Scheduling**: Automatic scrape intervals based on area change rates (50% less scraping)
- **Missing Property Detection**: Automatic verification and deactivation
- **Distributed Processing**: Multiple workers with Redis queue
- **Observability**: Prometheus metrics + Grafana dashboards

## Quick Start

### Prerequisites

- Node.js 20+
- Redis 7+
- PostgreSQL 15+
- Docker (optional)

### Installation

```bash
# Install dependencies
npm install

# Copy environment file
cp .env.example .env
# Edit .env with your configuration

# Create database
createdb scraper_uk_rightmove
psql -U landomo -d scraper_uk_rightmove -f database/schema.sql
```

### Running

```bash
# Discovery phase - find all listing IDs
npm run coordinator

# Processing phase - fetch details and send to Core Service
npm run worker

# Missing property verification
npm run worker:verifier

# Metrics server (for Prometheus)
npm run metrics
```

### Docker Deployment

```bash
# Build and run all services
docker-compose up -d

# Scale workers
docker-compose up -d --scale worker=5
```

## Architecture

### Phase 1: Discovery (Coordinator)

Discovers listing IDs from all UK locations:
- 21 major cities/regions (London, Manchester, Birmingham, etc.)
- Both RENT and BUY listings
- Pushes IDs to Redis queue

### Phase 2: Processing (Workers)

Workers consume IDs from queue:
- Fetch property details
- Checksum-based change detection (skip unchanged properties)
- Transform to StandardProperty format
- Send changed properties to Core Service
- Store snapshots in PostgreSQL

### Phase 3: Verification (Verifier Workers)

Verify missing properties:
- Identify properties not seen in last 12 hours
- Verify if truly inactive
- Mark as inactive in Core Service

## UK-Specific Fields

Properties include UK-specific data:

```typescript
country_specific: {
  // Property characteristics
  property_style: 'terraced' | 'semi-detached' | 'detached',

  // Legal & Ownership
  tenure: 'Freehold' | 'Leasehold',
  council_tax_band: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H',

  // Energy & Regulations
  epc_rating: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G',

  // For Rentals
  furnishing: 'Furnished' | 'Unfurnished' | 'Part-furnished',
  deposit: number,
  price_frequency: 'monthly' | 'weekly' | 'annually',

  // Transport links
  nearest_stations: Array<{ name, distance, transport_type }>,

  // Agent information
  agent_name: string,
  agent_branch: string,
}
```

## Data Coverage

**Total Locations**: 21 main UK locations
- England: 16 cities (London, Manchester, Birmingham, Leeds, Liverpool, etc.)
- Scotland: 2 cities (Edinburgh, Glasgow)
- Wales: 1 city (Cardiff)
- Northern Ireland: 1 city (Belfast)
- London Boroughs: 10 (optional, for granular coverage)

**Property Types**:
- Residential: Houses, flats, apartments, bungalows, etc.
- Commercial: Offices, retail, warehouses
- Land: Plots, farms

**Transaction Types**:
- Sales
- Rentals (monthly, weekly, annually)

## Monitoring

### Prometheus Metrics

Access metrics at `http://localhost:9090/metrics`:

- `scraper_properties_processed_total` - Total processed
- `scraper_change_rate` - Current change rate
- `scraper_queue_depth` - Queue depth
- `scraper_api_call_duration_seconds` - API latency
- `scraper_area_change_rate` - Per-area change rates

### Queue Statistics

```bash
# View queue stats
npm run queue:stats

# Retry failed listings
npm run queue:retry-failed

# Clear queue (caution!)
npm run queue:clear
```

### Database Queries

```sql
-- Recent price changes
SELECT * FROM recent_changes
WHERE change_type = 'price'
AND changed_at > NOW() - INTERVAL '24 hours';

-- High-change properties
SELECT * FROM high_change_properties
LIMIT 100;

-- Area scheduling priorities
SELECT * FROM area_scheduling_priorities
WHERE next_scrape <= NOW();
```

## Configuration

Key environment variables:

```env
# Landomo Core Service
LANDOMO_API_URL=https://core.landomo.com/api/v1
LANDOMO_API_KEY=your_api_key

# Scraper Database (Tier 1)
SCRAPER_DB_HOST=localhost
SCRAPER_DB_NAME=scraper_uk_rightmove
SCRAPER_DB_USER=landomo
SCRAPER_DB_PASSWORD=your_password

# Redis Queue
REDIS_URL=redis://localhost:6379

# Rate Limiting
REQUEST_DELAY_MS=1500
```

## Rightmove Limitations

- **Page Limit**: 42 pages maximum per search (~1,008 listings)
- **Rate Limiting**: Aggressive bot detection (use conservative delays)
- **Cloudflare Protection**: Rotate user agents and use realistic headers

## Performance

**Expected Throughput**:
- Discovery: ~50,000 IDs/hour
- Processing: ~500-1,000 properties/hour (with 3 workers)
- Change Rate: ~5-10% (typical for UK market)

**Resource Usage**:
- Memory: ~200-300MB per worker
- CPU: Low (I/O bound)
- Disk: ~1KB per property snapshot

## Troubleshooting

### Bot Detection

If encountering Cloudflare blocks:
- Increase `REQUEST_DELAY_MS` to 2000-3000ms
- Use residential proxies (optional)
- Rotate user agents

### Empty Queue

If workers report empty queue:
- Check coordinator ran successfully: `npm run coordinator`
- Check queue stats: `npm run queue:stats`
- Verify Redis connection

### Missing Data

If properties missing fields:
- Rightmove HTML structure may have changed
- Check extraction logic in `coordinator.ts` and `worker.ts`
- Enable debug logging: `DEBUG=true npm run worker`

## Documentation

- [Phase 2 Architecture](./docs/PHASE-2-ARCHITECTURE.md)
- [CLAUDE.md](../CLAUDE.md) - Developer guide

## License

UNLICENSED - Proprietary
