# Vercel deployment

Import MannyMX/TeachBack from GitHub on Vercel Hobby for personal, non-commercial use. Select Other as the framework, keep the repository root and use the settings in vercel.json. Enable system environment variables. Only the four files copied into public/ are static assets. The Python WSGI function serves the classroom API.

## Production settings

- Add SARVAM_API_KEY as a sensitive production variable. GROQ_API_KEY is optional.
- Connect a free Upstash Redis database in the Vercel Marketplace for production. Use UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN, or the KV_REST_API_URL and KV_REST_API_TOKEN aliases. Use the write token. Do not expose these variables to the browser or commit them.
- The canonical hostname defaults to VERCEL_PROJECT_PRODUCTION_URL. If using a different production domain, set TEACHBACK_HOST to its exact lowercase hostname without protocol or path.
- Redeploy after changing variables. Do not share a deployment-specific URL. Preview deployments require separate credentials and use VERCEL_URL.

## Verification

Check /healthz for an HTTP 200 and /config for a session. Health checks verify configuration and Redis connectivity. To verify the model, run a lesson, test the student on a new example and open a review. Check /demo.mp4, spoken input and a document up to 4 MB. Confirm the production URL opens without a Vercel login before changing public links.

Redis holds random session identifiers and request timestamps. Sessions expire after two hours. Each session allows 15 requests per minute and two documents per hour. The shared pool allows 300 requests and ten documents per hour. If storage fails, model requests stop until storage recovers. Browser history remains on its original domain.
