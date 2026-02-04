# Changelog

All notable changes to the UK Rightmove scraper will be documented in this file.

## [1.0.0] - 2026-02-04

### Added
- ✅ Initial implementation with Phase 2 architecture
- ✅ Redis queue for distributed processing
- ✅ PostgreSQL Scraper DB (Tier 1) for full historical tracking
- ✅ Checksum-based change detection
- ✅ Missing property detection and verification
- ✅ Prometheus metrics and monitoring
- ✅ Adaptive scheduling based on area change rates
- ✅ UK-specific country fields (EPC rating, tenure, council tax band, etc.)
- ✅ Support for 21 main UK locations (England, Scotland, Wales, Northern Ireland)
- ✅ Both RENT and BUY transaction types
- ✅ Docker deployment with docker-compose
- ✅ Coordinator for ID discovery
- ✅ Worker for detail fetching
- ✅ Verifier worker for inactive property detection
- ✅ Metrics server for Prometheus scraping
- ✅ Complete documentation (README, Phase 2 Architecture docs)

### Technical Details
- Rightmove HTML parsing with embedded JSON extraction
- Cheerio fallback for HTML-only parsing
- User agent rotation and realistic headers
- Rate limiting (1500ms default delay)
- Graceful shutdown handling
- Queue management CLI tools

### Known Limitations
- Rightmove limits searches to 42 pages (1,008 listings) per location
- Aggressive Cloudflare bot detection requires conservative rate limiting
- Some property details may be missing if Rightmove changes HTML structure
