# Local performance baseline

Environment: local Windows, Node 24, MySQL QA database.
Added 1,000 synthetic published papers.
See performance-results.json for exact measurements and timestamp.

| Scenario | Requests | Concurrent workers | p95 | Outcome |
|---|---:|---:|---:|---|
| Mixed reads | 100 | 1 | 43 ms | All successful |
| Mixed reads | 150 | 5 | 43 ms | All successful |
| Mixed reads | 150 | 10 | 59 ms | All successful |
| Different PDF previews, cold | 6 | 6 | 197 ms | 2 successful; 4 busy responses |
| PDF preview retries | 30 | 1 | 229 ms | All successful |
| Cached PDF previews | 60 | 10 | 46 ms | All successful |
| Reads after PDF load | 50 | 5 | 51 ms | All successful |

Mixed reads included search, filtered paging, publication details, personal publications and audit history.
p95 means 95% of measured requests finished within that time.
Cold-preview latency includes fast busy responses, so it is not a successful-render latency measure.

## Findings

- Normal reads stayed responsive in this short run.
- PDF rendering allows two concurrent processes. Extra cold requests return 503 with a retry message.
- All PDF pages worked on a later sequential retry.
- Node RSS grew from 97 MB to 202 MB during the run. This includes the load client and API.
  A longer run is needed to judge memory stability. MySQL and renderer memory were not measured.

## Still pending

- CDRD workload and response-time targets.
- Sustained load and larger real-world PDFs.
- Login/write/upload performance and concurrent human sessions.
- Production hosting/network and least-privilege database connection.
- Frontend page-load metrics, image sizes and mobile performance.
- Browser handling of busy PDF responses.

This is a local baseline. Production performance acceptance remains open.
