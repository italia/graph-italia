import { Hono } from "hono";
import { rateLimiter } from "hono-rate-limiter";
import { cors } from "hono/cors";
import { csrf } from "hono/csrf";
import { HTTPException } from "hono/http-exception";
// Routes
import adminRoutes from "./routes/admin.ts";
import apiKeyRoutes from "./routes/apikeys.ts";
import authRoutes from "./routes/auth.ts";
import chartRoutes from "./routes/charts.ts";
import dashRoutes from "./routes/dashboards.ts";
import dataSourceRoutes from "./routes/datasources.ts";
import suggestionsRoutes from "./routes/hints.ts";
import kpiGroupRoutes from "./routes/kpi-group.ts";
import oidcRoutes from "./routes/oidc.ts";
import orgRoutes from "./routes/orgs.ts";
import projectRoutes from "./routes/projects.ts";
import ipaRoutes from "./routes/ipa.ts";
import oscarRoutes from "./routes/oscar.ts";

// Observability
import { httpLogger, logStartup, logger } from "./lib/logger.ts";
import { isPublicPublishingEnabled } from "./lib/publishing.ts";
import { isPasswordAuthEnabled, isPasswordRecoveryEnabled } from "./lib/passwordAuth.ts";
import { metricsMiddleware, metricsRouter } from "./lib/metrics.ts";
import { apiKeyUsageLogger } from "./lib/middlewares.ts";

import { Scalar } from "@scalar/hono-api-reference";
import { openAPIRouteHandler } from "hono-openapi";

const HOST = process.env.HOST || "http://localhost";
const PORT = process.env.PORT || 3003;
const whitelist = process.env.CORS_ORIGIN?.split(",") || [HOST, `${HOST}:${PORT}`];


const ROUTES_PREFIX = process.env.ROUTES_PREFIX || "";
const isDev = process.env.NODE_ENV === "development";

// Build info for healthcheck (injected at build time)
const BUILD_SHA = process.env.BUILD_SHA || "unknown";
const BUILD_TIME = process.env.BUILD_TIME || "unknown";


// Main app with base path
const app = ROUTES_PREFIX
	? new Hono().basePath(ROUTES_PREFIX)
	: new Hono();

const allowMethods = ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"];
const allowHeaders = ["Content-Type", "Authorization", "x-project-id", "Access-Control-Allow-Credentials", "X-CSRF-Token", "X-Requested-With", "Accept", "Accept-Version", "Content-Length", "Content-MD5", "Date", "X-Api-Version"];
// ═══════════════════════════════════════════════════════════════════════════════
// 🔧 MIDDLEWARE STACK
// ═══════════════════════════════════════════════════════════════════════════════

// CORS must be first so OPTIONS preflights are answered before any other
// middleware (rate limiter, CSRF, auth) can return a response without headers.
//
// Origin is env-driven, never hardcoded: defaults to "*" so that published
// charts and dashboards stay embeddable from any site, and can be restricted
// via CORS_ORIGIN (a single origin or a comma-separated list) when reusing
// this project in a closed context. Public endpoints serve read-only data, so
// credentials are disabled — the auth cookie is same-origin only.
const corsOrigin = process.env.CORS_ORIGIN?.includes(",")
	? process.env.CORS_ORIGIN.split(",").map((o) => o.trim())
	: process.env.CORS_ORIGIN || "*";

const publicCors = cors({
	origin: corsOrigin,
	credentials: true,
	allowMethods,
	allowHeaders,
});

// When CORS is handled at the ingress (Helm: ingress.cors.enabled=true injects
// CORS_AT_INGRESS=true), the app skips its own CORS middleware so the response
// doesn't carry duplicate Access-Control-Allow-Origin headers, which browsers
// reject.
if (!process.env.CORS_AT_INGRESS) {
	app.use("*", publicCors);
}

// Prometheus metrics collection
app.use("*", metricsMiddleware);

// Structured JSON logging (skips healthchecks)
app.use("*", httpLogger);

// API key usage tracking (logs requests authenticated via API key)
app.use("*", apiKeyUsageLogger);

// Rate limiting — keyed by client IP (x-forwarded-for when behind a proxy)
const clientIp = (c: { req: { header: (name: string) => string | undefined } }) =>
	c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ??
	c.req.header("x-real-ip") ??
	"unknown";

// Global: 200 requests per minute
app.use("*", rateLimiter({
	windowMs: 60 * 1000,
	limit: 200,
	standardHeaders: "draft-6",
	keyGenerator: clientIp,
	handler: (c) => c.json({ error: "Too many requests, please try again later." }, 429),
}));

// Auth routes: 10 requests per minute (brute-force protection)
app.use("/auth/*", rateLimiter({
	windowMs: 60 * 1000,
	limit: 10,
	standardHeaders: "draft-6",
	keyGenerator: clientIp,
	handler: (c) => c.json({ error: "Too many requests, please try again later." }, 429),
}));


// // CSRF protection
app.use(
	csrf({
		origin: isDev
			? [...whitelist]
			: process.env.HOST,
	})
);

// ═══════════════════════════════════════════════════════════════════════════════
// 🛣️ ROUTES
// ═══════════════════════════════════════════════════════════════════════════════

// Health check endpoint (minimal response for k8s liveness probes)
app.get("/", (c) => c.json({
	status: "ok",
	isDev: isDev,
	version: {
		sha: BUILD_SHA,
		buildTime: BUILD_TIME
	}
}));

// Public instance configuration — read by the webapp at startup (no auth: it
// must answer before anyone logs in). The publishing and password-auth flags
// live here, on the server, so that API and UI can never disagree about them.
app.get("/config", (c) => c.json({
	publicPublishing: isPublicPublishingEnabled(),
	passwordAuth: isPasswordAuthEnabled(),
	passwordRecovery: isPasswordRecoveryEnabled(),
}));

// Deep health check for k8s readiness probes (verifies database connection)
app.get("/health/ready", async (c) => {
	try {
		// Import prisma here to test if the client works
		const { prisma } = await import("./lib/db/prisma.ts");

		// Execute a simple query to verify database connection
		await prisma.$queryRaw`SELECT 1`;

		return c.json({
			status: "ready",
			isDev: isDev,
			routes_prefix: ROUTES_PREFIX,
			database: "connected",
			version: {
				sha: BUILD_SHA,
				buildTime: BUILD_TIME
			}
		});
	} catch (error) {
		const errorMessage = error instanceof Error ? error.message : "Unknown error";
		logger.error("Health check failed: database connection error", { error: errorMessage });

		return c.json({
			status: "not_ready",
			database: "disconnected",
			error: isDev ? errorMessage : "database unavailable",
			version: {
				sha: BUILD_SHA,
				buildTime: BUILD_TIME
			}
		}, 503);
	}
});

// API routes
app.route("/admin", adminRoutes);
app.route("/auth", authRoutes);
app.route("/apikeys", apiKeyRoutes);

app.route("/charts", chartRoutes);
app.route("/charts/kpi-group", kpiGroupRoutes);
app.route("/dashboards", dashRoutes);
app.route("/datasources", dataSourceRoutes);
app.route("/hints", suggestionsRoutes);
app.route("/ipa", ipaRoutes);
app.route("/orgs", orgRoutes);
app.route("/oscar", oscarRoutes);
app.route("/projects", projectRoutes);

// ═══════════════════════════════════════════════════════════════════════════════
// ❌ ERROR HANDLING
// ═══════════════════════════════════════════════════════════════════════════════

app.notFound((c) => {
	const requestId = c.get("requestId") || "unknown";
	logger.warn(`Route not found: ${c.req.method} ${c.req.path}`, { requestId });
	return c.json(
		{
			error: "Not Found",
			path: c.req.path,
			requestId,
		},
		404,
	);
});

app.onError((err, c) => {
	const requestId = c.get("requestId") || "unknown";
	// Respect intentional HTTP errors (401/403/404/...) instead of masking every
	// error as 500. A masked 500 on a POST is retried by the ingress onto another
	// upstream and surfaces to the browser as a confusing 405.
	if (err instanceof HTTPException) {
		return err.getResponse();
	}
	logger.error(`Unhandled error: ${err.message}`, err, { requestId });
	return c.json(
		{
			error: "Internal Server Error",
			message: isDev ? err.message : "Something went wrong",
			requestId,
		},
		500,
	);
});

// ═══════════════════════════════════════════════════════════════════════════════
// 📊 METRICS ENDPOINT (outside of ROUTES_PREFIX)
// ═══════════════════════════════════════════════════════════════════════════════
let rootApp: Hono;


const oidcApp = new Hono()
// Scoped to /api/oidc/* (not '*'): oidcApp is mounted at "/" BEFORE the main app,
// so a global use('*') here would run for every route and, on OPTIONS, short-circuit
// the preflight with this restricted whitelist — stripping Access-Control-Allow-Origin
// from cross-origin preflights to /api/dashboards, /api/charts, etc. Scoping keeps the
// credentialed OIDC CORS on its own routes and lets publicCors answer everything else.
oidcApp.use('/api/oidc/*', cors({
	origin: whitelist,
	credentials: true,
}))

// Fix cookie Secure per sviluppo locale — solo per il cookie di sessione oidc-auth
// impostato da @hono/oidc-auth su /api/oidc/login e /api/oidc/callback.
oidcApp.use('/api/oidc/*', async (c, next) => {
	await next()
	if (!isDev) return

	const setCookieHeaders = c.res.headers.getSetCookie?.()
		?? [c.res.headers.get('set-cookie') ?? ''].filter(Boolean)

	if (setCookieHeaders.length === 0) return

	c.res.headers.delete('set-cookie')

	for (const cookie of setCookieHeaders) {
		const fixed = cookie
			.replace(/;\s*Secure/gi, '')
			.replace(/;\s*Path=[^;]*/gi, '; Path=/')
		// Never log the cookies: they carry the session token and the user's claims.
		c.res.headers.append('set-cookie', fixed)
	}
})
//TODO: need to be changed in IAM-Proxy-Italia config
oidcApp.route('/api/oidc', oidcRoutes) // route oidc/login, oidc/callback, oidc/logout


if (ROUTES_PREFIX) {
	// Create a separate app for metrics (no auth, no prefix)
	rootApp = new Hono();
	// Mount metrics at /metrics (outside of /api prefix)
	rootApp.route("/metrics", metricsRouter);
	// Mount oidc at /oidc (outside of /api prefix)
	rootApp.route("/", oidcApp);
	// Mount the main app
	rootApp.route("/", app);

} else {
	// If no ROUTES_PREFIX, use the main app as root
	app.route("/metrics", metricsRouter);
	app.route("/", oidcApp);
	rootApp = app;
}

// ═══════════════════════════════════════════════════════════════════════════════
// 📖 OPENAPI / DOCS
// ═══════════════════════════════════════════════════════════════════════════════
// Registered on rootApp (not app) and AFTER assembly so the generator introspects
// the fully-mounted tree: the OIDC routes live on oidcApp, a sibling of app mounted
// on rootApp, so openAPIRouteHandler(app) would never see them. hono-openapi walks
// hono.routes and unwraps nested .route() mounts, so rootApp yields every route at
// its true prefixed path. rootApp has no basePath, so the paths are prefixed manually.
rootApp.get(`${ROUTES_PREFIX}/openapi.json`, openAPIRouteHandler(rootApp, {
	documentation: {
		info: {
			title: "Graph Italia API",
			version: "1.0.0",
			description: "API documentation for the Graph Italia application"
		},
		components: {
			securitySchemes: {
				// cookieSchema: {
				// 	type: "apiKey",
				// 	in: "cookie",
				// 	name: "access_token",
				// },
				bearerAuth: {
					type: "http",
					scheme: "bearer",
					bearerFormat: "JWT",
				}
			},
		},
		security: [
			{
				bearerAuth: [],
			},
		],
		servers: [
			{
				url: "http://localhost:3000",
				description: "Local server",
			},
			{
				url: "https://graph-test.developers.italia.it",
				description: "Staging server",
			},
			{
				url: "https://graph.developers.italia.it",
				description: "Production server",
			},

		],
	}
}));

rootApp.get(
	`${ROUTES_PREFIX}/docs`,
	Scalar({
		theme: "saturn",
		url: `${ROUTES_PREFIX}/openapi.json`,
	})
);

// ═══════════════════════════════════════════════════════════════════════════════
// 🚀 SERVER STARTUP
// ═══════════════════════════════════════════════════════════════════════════════

// Log startup info
logStartup();

const server = {
	port: PORT,
	hostname: '0.0.0.0',
	fetch: rootApp.fetch,
};

export default server;
