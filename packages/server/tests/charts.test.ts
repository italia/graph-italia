import { beforeAll, describe, expect, mock, test } from "bun:test";
import { Hono } from "hono";
import { sign } from "jsonwebtoken";
import type { IAccessTokenPayload } from "../lib/jwt";
import type { ApiKeyModel } from "../lib/db/prisma/models/ApiKey";

// ─── Types ────────────────────────────────────────────────────────────────────

type TestVariables = {
	user: IAccessTokenPayload | null;
	token: string | undefined;
	apiKey: ApiKeyModel | null;
	projectId: string | null;
};

// ─── Constants ────────────────────────────────────────────────────────────────

const JWT_SECRET = "test-secret";
process.env["JWT_SECRET"] = JWT_SECRET;

const READONLY_KEY = `dv_aaaaaaaa_${"a".repeat(64)}`;
const READWRITE_KEY = `dv_bbbbbbbb_${"b".repeat(64)}`;

const PROJECT_ID = "proj-1";
const USER_ID = "user-1";
const CHART_ID = "chart-1";

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const CHART = {
	id: CHART_ID,
	projectId: PROJECT_ID,
	name: "Test Chart",
	description: null,
	chart: "bar",
	dataSource: null,
	config: null,
	data: null,
	isRemote: false,
	remoteUrl: null,
	publish: false,
	createdAt: new Date().toISOString(),
	updatedAt: new Date().toISOString(),
};

// ─── Mocks ────────────────────────────────────────────────────────────────────

mock.module("../lib/logger", () => ({
	logger: {
		debug: mock(() => { }),
		info: mock(() => { }),
		warn: mock(() => { }),
		error: mock(() => { }),
	},
	httpLogger: mock(async (_c: unknown, next: () => Promise<void>) => next()),
	logStartup: mock(() => { }),
}));

mock.module("../lib/db/apiKeyDb", () => ({
	findApiKeyByRawKey: mock(async (key: string) => {
		if (key === READONLY_KEY) {
			return { id: "key-ro", prefix: "aaaaaaaa", keyHash: "hash_ro", role: "READONLY", expire: 60, revokedAt: null, projectId: PROJECT_ID, createdAt: new Date(), updatedAt: new Date() };
		}
		if (key === READWRITE_KEY) {
			return { id: "key-rw", prefix: "bbbbbbbb", keyHash: "hash_rw", role: "READWRITE", expire: 60, revokedAt: null, projectId: PROJECT_ID, createdAt: new Date(), updatedAt: new Date() };
		}
		return null;
	}),
	revokeApiKey: mock(async () => undefined),
	reinstateApiKey: mock(async () => undefined),
	createApiLog: mock(async () => undefined),
}));

const canUserDeleteItemMock = mock(async (userId: string, projectId: string, _createdById?: string | null) =>
	userId === USER_ID && projectId === PROJECT_ID,
);

mock.module("../lib/db/projectDb", () => ({
	getDefaultProjectId: mock(async (userId: string) => userId === USER_ID ? PROJECT_ID : null),
	canUserModifyProject: mock(async (userId: string, projectId: string) =>
		userId === USER_ID && projectId === PROJECT_ID,
	),
	// USER_ID owns PROJECT_ID in this suite, so it may delete any of its items.
	canUserDeleteItem: canUserDeleteItemMock,
}));

const duplicateChartMock = mock(async (id: string, opts: { name: string; publish: boolean }) =>
	id === CHART_ID ? { ...CHART, id: "chart-copy", ...opts } : null,
);

mock.module("../lib/db", () => ({
	default: {
		// List
		findChartsByProjectId: mock(async () => [CHART]),
		// Single
		findChartById: mock(async (id: string) => id === CHART_ID ? CHART : null),
		// Create
		createChart: mock(async (data: object) => ({ ...CHART, ...data })),
		// Update
		updateChart: mock(async (id: string, data: object) => ({ ...CHART, id, ...data })),
		// Delete
		deleteChart: mock(async () => CHART),
		// Publish
		publishChart: mock(async (_id: string, publish: boolean) => ({ ...CHART, publish })),
		// Duplicate
		duplicateChart: duplicateChartMock,
		// Needed by canUserModifyProject path via db (not used since we mock projectDb directly)
		canUserModifyProject: mock(async () => true),
	},
}));

// ─── App builder ─────────────────────────────────────────────────────────────

async function buildApp() {
	const { default: chartsRouter } = await import("../routes/charts");

	// Mirror index.ts: just mount the router, no outer middleware.
	// The charts router owns its own checkAuth + requireAuth internally.
	const app = new Hono<{ Variables: TestVariables }>();
	app.route("/charts", chartsRouter);
	return app;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function userHeaders(userId = USER_ID) {
	const token = sign({ userId, name: "test@example.com" }, JWT_SECRET, { expiresIn: "1h" });
	return { Authorization: `Bearer ${token}` };
}

function apiKeyHeaders(key: string) {
	return { Authorization: `Bearer ${key}` };
}

function withJson(authHeaders: Record<string, string>, body: object) {
	return {
		headers: { ...authHeaders, "Content-Type": "application/json" },
		body: JSON.stringify(body),
	};
}

// ─── Tests ────────────────────────────────────────────────────────────────────

let app: Hono<{ Variables: TestVariables }>;

beforeAll(async () => {
	app = await buildApp();
});

// ── GET / ─────────────────────────────────────────────────────────────────────

describe("GET /charts — list", () => {
	test("user JWT returns chart list for their default project", async () => {
		const res = await app.request("/charts", { headers: userHeaders() });
		expect(res.status).toBe(200);
		const body = await res.json() as typeof CHART[];
		expect(body).toHaveLength(1);
		expect(body[0]?.id).toBe(CHART_ID);
	});

	test("READONLY API key returns chart list", async () => {
		const res = await app.request("/charts", { headers: apiKeyHeaders(READONLY_KEY) });
		expect(res.status).toBe(200);
		const body = await res.json() as typeof CHART[];
		expect(body).toHaveLength(1);
	});

	test("READWRITE API key returns chart list", async () => {
		const res = await app.request("/charts", { headers: apiKeyHeaders(READWRITE_KEY) });
		expect(res.status).toBe(200);
	});

	test("no credentials returns 401", async () => {
		const res = await app.request("/charts");
		expect(res.status).toBe(401);
	});
});

// ── GET /:id ──────────────────────────────────────────────────────────────────

describe("GET /charts/:id — single", () => {
	test("owner (user JWT) returns the chart", async () => {
		const res = await app.request(`/charts/${CHART_ID}`, { headers: userHeaders() });
		expect(res.status).toBe(200);
		const body = await res.json() as typeof CHART;
		expect(body.id).toBe(CHART_ID);
	});

	test("READONLY API key scoped to the project can read", async () => {
		const res = await app.request(`/charts/${CHART_ID}`, { headers: apiKeyHeaders(READONLY_KEY) });
		expect(res.status).toBe(200);
	});

	test("no credentials → 401 (unpublished charts are not anonymously readable)", async () => {
		const res = await app.request(`/charts/${CHART_ID}`);
		expect(res.status).toBe(401);
	});

	test("returns 404 when chart does not exist", async () => {
		const res = await app.request("/charts/nonexistent", { headers: userHeaders() });
		expect(res.status).toBe(404);
	});
});

// ── POST / ────────────────────────────────────────────────────────────────────

describe("POST /charts — create", () => {
	const payload = { chart: "bar", name: "New Chart", description: "Vendite mensili per regione" };

	test("user JWT creates a chart (201)", async () => {
		const res = await app.request("/charts", { method: "POST", ...withJson(userHeaders(), payload) });
		expect(res.status).toBe(201);
		const body = await res.json() as typeof CHART;
		expect(body.chart).toBe("bar");
		expect(body.projectId).toBe(PROJECT_ID);
	});

	test("READWRITE API key creates a chart (201)", async () => {
		const res = await app.request("/charts", { method: "POST", ...withJson(apiKeyHeaders(READWRITE_KEY), payload) });
		expect(res.status).toBe(201);
	});

	test("READONLY API key is rejected (403)", async () => {
		const res = await app.request("/charts", { method: "POST", ...withJson(apiKeyHeaders(READONLY_KEY), payload) });
		expect(res.status).toBe(403);
	});

	test("no credentials returns 401", async () => {
		const res = await app.request("/charts", { method: "POST", ...withJson({}, payload) });
		expect(res.status).toBe(401);
	});

	test("missing required field 'chart' returns 400", async () => {
		const res = await app.request("/charts", { method: "POST", ...withJson(userHeaders(), { name: "No type" }) });
		expect(res.status).toBe(400);
	});

	test("missing description returns 400: it is the chart's text alternative", async () => {
		const res = await app.request("/charts", { method: "POST", ...withJson(userHeaders(), { chart: "bar", name: "No description" }) });
		expect(res.status).toBe(400);
	});

	test("blank description returns 400", async () => {
		const res = await app.request("/charts", { method: "POST", ...withJson(userHeaders(), { chart: "bar", name: "Blank", description: "   " }) });
		expect(res.status).toBe(400);
	});

	test("dashboard text blocks (chart 'text') need no description", async () => {
		const res = await app.request("/charts", { method: "POST", ...withJson(userHeaders(), { chart: "text", name: "dashboard-text-1", config: { content: "# Titolo" } }) });
		expect(res.status).toBe(201);
	});

	test("an empty text block is fine", async () => {
		const res = await app.request("/charts", { method: "POST", ...withJson(userHeaders(), { chart: "text", name: "dashboard-text-2", config: { content: "" } }) });
		expect(res.status).toBe(201);
	});

	test.each([
		["no config", {}],
		["no content", { config: {} }],
		["a content that is not a string", { config: { content: 42 } }],
		["a content over 50,000 characters", { config: { content: "x".repeat(50_001) } }],
	])("a text block with %s returns 400", async (_label, extra) => {
		const res = await app.request("/charts", { method: "POST", ...withJson(userHeaders(), { chart: "text", name: "t", ...extra }) });
		expect(res.status).toBe(400);
	});

	test("update of a text block: content checked only when config is sent", async () => {
		const rename = await app.request(`/charts/${CHART_ID}`, { method: "PUT", ...withJson(userHeaders(), { chart: "text", name: "renamed" }) });
		expect(rename.status).toBe(200);
		const bad = await app.request(`/charts/${CHART_ID}`, { method: "PUT", ...withJson(userHeaders(), { chart: "text", config: { content: null } }) });
		expect(bad.status).toBe(400);
	});
});

// ── PUT /:id ──────────────────────────────────────────────────────────────────

describe("PUT /charts/:id — update", () => {
	const payload = { name: "Updated Chart" };

	test("user JWT updates chart (200)", async () => {
		const res = await app.request(`/charts/${CHART_ID}`, { method: "PUT", ...withJson(userHeaders(), payload) });
		expect(res.status).toBe(200);
		const body = await res.json() as typeof CHART;
		expect(body.id).toBe(CHART_ID);
	});

	test("READWRITE API key updates chart (200)", async () => {
		const res = await app.request(`/charts/${CHART_ID}`, { method: "PUT", ...withJson(apiKeyHeaders(READWRITE_KEY), payload) });
		expect(res.status).toBe(200);
	});

	test("READONLY API key is rejected (403)", async () => {
		const res = await app.request(`/charts/${CHART_ID}`, { method: "PUT", ...withJson(apiKeyHeaders(READONLY_KEY), payload) });
		expect(res.status).toBe(403);
	});

	test("no credentials returns 401", async () => {
		const res = await app.request(`/charts/${CHART_ID}`, { method: "PUT", ...withJson({}, payload) });
		expect(res.status).toBe(401);
	});

	test("explicit empty description returns 400", async () => {
		const res = await app.request(`/charts/${CHART_ID}`, { method: "PUT", ...withJson(userHeaders(), { description: "" }) });
		expect(res.status).toBe(400);
	});

	test("nonexistent chart returns 404", async () => {
		const res = await app.request("/charts/nonexistent", { method: "PUT", ...withJson(userHeaders(), payload) });
		expect(res.status).toBe(404);
	});
});

// ── wrapper ───────────────────────────────────────────────────────────────────

describe("chart wrapper settings", () => {
	const wrapper = {
		enabled: true,
		title: "",
		text: "**Nota** metodologica",
		sourceTextInfo: "[ISTAT](https://www.istat.it)",
		enableDownloadData: true,
		enableDownloadImage: false,
		enableShare: true,
	};
	const createPayload = { chart: "bar", name: "Con wrapper", description: "Vendite per regione", wrapper };

	test("saved on create and on update", async () => {
		const created = await app.request("/charts", { method: "POST", ...withJson(userHeaders(), createPayload) });
		expect(created.status).toBe(201);
		expect(((await created.json()) as { wrapper: unknown }).wrapper).toEqual(wrapper);

		const off = { ...wrapper, enabled: false };
		const updated = await app.request(`/charts/${CHART_ID}`, { method: "PUT", ...withJson(userHeaders(), { wrapper: off }) });
		expect(updated.status).toBe(200);
		expect(((await updated.json()) as { wrapper: unknown }).wrapper).toEqual(off);
	});

	test("unknown keys are dropped", async () => {
		const res = await app.request(`/charts/${CHART_ID}`, {
			method: "PUT",
			...withJson(userHeaders(), { wrapper: { enabled: true, labelShare: "Share", foo: 1 } }),
		});
		expect(res.status).toBe(200);
		expect(((await res.json()) as { wrapper: unknown }).wrapper).toEqual({ enabled: true });
	});

	test.each([
		["no enabled flag", { title: "x" }],
		["a flag that is not a boolean", { enabled: true, enableShare: "yes" }],
		["a text over 10,000 characters", { enabled: true, text: "x".repeat(10_001) }],
		["null", null],
	])("rejects %s with 400", async (_label, bad) => {
		const res = await app.request(`/charts/${CHART_ID}`, { method: "PUT", ...withJson(userHeaders(), { wrapper: bad }) });
		expect(res.status).toBe(400);
	});
});

// ── DELETE /:id ───────────────────────────────────────────────────────────────

describe("DELETE /charts/:id — delete", () => {
	test("user JWT deletes chart (200)", async () => {
		const res = await app.request(`/charts/${CHART_ID}`, {
			method: "DELETE",
			headers: userHeaders(),
		});
		expect(res.status).toBe(200);
		const body = await res.json() as typeof CHART;
		expect(body.id).toBe(CHART_ID);
	});

	test("READWRITE API key deletes chart (200)", async () => {
		const res = await app.request(`/charts/${CHART_ID}`, {
			method: "DELETE",
			headers: apiKeyHeaders(READWRITE_KEY),
		});
		expect(res.status).toBe(200);
	});

	test("READONLY API key is rejected (403)", async () => {
		const res = await app.request(`/charts/${CHART_ID}`, {
			method: "DELETE",
			headers: apiKeyHeaders(READONLY_KEY),
		});
		expect(res.status).toBe(403);
	});

	test("no credentials returns 401", async () => {
		const res = await app.request(`/charts/${CHART_ID}`, { method: "DELETE" });
		expect(res.status).toBe(401);
	});

	test("nonexistent chart returns 404", async () => {
		const res = await app.request("/charts/nonexistent", {
			method: "DELETE",
			headers: userHeaders(),
		});
		expect(res.status).toBe(404);
	});
});

// ── POST /publish/:id ─────────────────────────────────────────────────────────

describe("POST /charts/publish/:id — toggle publish", () => {
	test("user JWT toggles publish state (200)", async () => {
		const res = await app.request(`/charts/publish/${CHART_ID}`, {
			method: "POST",
			headers: userHeaders(),
		});
		expect(res.status).toBe(200);
		const body = await res.json() as { published: boolean };
		expect(typeof body.published).toBe("boolean");
	});

	test("READWRITE API key can toggle publish (200)", async () => {
		const res = await app.request(`/charts/publish/${CHART_ID}`, {
			method: "POST",
			headers: apiKeyHeaders(READWRITE_KEY),
		});
		expect(res.status).toBe(200);
	});

	test("READONLY API key is rejected (403)", async () => {
		const res = await app.request(`/charts/publish/${CHART_ID}`, {
			method: "POST",
			headers: apiKeyHeaders(READONLY_KEY),
		});
		expect(res.status).toBe(403);
	});

	test("no credentials returns 401", async () => {
		const res = await app.request(`/charts/publish/${CHART_ID}`, { method: "POST" });
		expect(res.status).toBe(401);
	});

	test("nonexistent chart returns 404", async () => {
		const res = await app.request("/charts/publish/nonexistent", {
			method: "POST",
			headers: userHeaders(),
		});
		expect(res.status).toBe(404);
	});
});

describe("POST /charts/:id/duplicate", () => {
	test("user session → 201, copy named as requested", async () => {
		duplicateChartMock.mockClear();
		const res = await app.request(`/charts/${CHART_ID}/duplicate`, {
			method: "POST",
			...withJson(userHeaders(), { name: "Test Chart copy 2026-11-23 16:10:05" }),
		});
		expect(res.status).toBe(201);
		const body = await res.json() as Record<string, unknown>;
		expect(body.id).toBe("chart-copy");
		expect(duplicateChartMock).toHaveBeenCalledWith(CHART_ID, {
			name: "Test Chart copy 2026-11-23 16:10:05",
			publish: false,
			createdById: USER_ID, // the copy belongs to who made it
		});
	});

	test("no name → '<title> copy <UTC timestamp>'", async () => {
		duplicateChartMock.mockClear();
		const res = await app.request(`/charts/${CHART_ID}/duplicate`, {
			method: "POST",
			...withJson(apiKeyHeaders(READWRITE_KEY), {}),
		});
		expect(res.status).toBe(201);
		const [, opts] = duplicateChartMock.mock.calls[0]!;
		expect(opts.name).toMatch(/^Test Chart copy \d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
	});

	test("READONLY API key → 403", async () => {
		const res = await app.request(`/charts/${CHART_ID}/duplicate`, {
			method: "POST",
			...withJson(apiKeyHeaders(READONLY_KEY), {}),
		});
		expect(res.status).toBe(403);
	});

	test("no credentials → 401", async () => {
		const res = await app.request(`/charts/${CHART_ID}/duplicate`, { method: "POST", ...withJson({}, {}) });
		expect(res.status).toBe(401);
	});

	test("unknown chart → 404", async () => {
		const res = await app.request("/charts/nonexistent/duplicate", {
			method: "POST",
			...withJson(userHeaders(), {}),
		});
		expect(res.status).toBe(404);
	});
});

describe("DELETE — only the author or the project owner", () => {
	test("a member who is neither the author nor the owner → 403", async () => {
		canUserDeleteItemMock.mockImplementationOnce(async () => false);
		const res = await app.request(`/charts/${CHART_ID}`, { method: "DELETE", headers: userHeaders() });
		expect(res.status).toBe(403);
	});

	test("the decision gets the item's author", async () => {
		canUserDeleteItemMock.mockClear();
		await app.request(`/charts/${CHART_ID}`, { method: "DELETE", headers: userHeaders() });
		expect(canUserDeleteItemMock).toHaveBeenCalledWith(USER_ID, PROJECT_ID, undefined);
	});
});
