import { afterAll, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test";
import { Hono } from "hono";
import { tmpdir } from "node:os";

// ─── Constants ────────────────────────────────────────────────────────────────

const JWT_SECRET = "test-secret";
process.env["JWT_SECRET"] = JWT_SECRET;
// bun test loads the local .env: start from the default (password auth on)
// whatever the developer is trying out; the SPID/CIE-only suites set it themselves.
delete process.env["ENABLE_PASSWORD_AUTH"];
delete process.env["ADMIN_EMAILS"];
process.env["APP_URL"] = "http://localhost:3000";

const LINKED_SUB = "sub-linked"; // already linked to LINKED_USER
const NEW_SUB = "sub-new"; // not linked to anything
const LINKED_EMAIL = "linked@test.com";
const PASSWORD_EMAIL = "password-user@test.com"; // email/password account, no identity yet
const FREE_EMAIL = "new@test.com"; // no account
// The personal email SPID may send: never used, whatever account it matches.
const SPID_EMAIL = "mario.rossi@personal.example";
const STRONG_PASSWORD = "P@ssw0rd1!";
const PIN = "123456";

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const LINKED_USER = {
	id: "user-1",
	email: LINKED_EMAIL,
	password: "hashed",
	verified: true,
	role: "USER",
	createdAt: new Date(),
	updatedAt: new Date(),
};
const PASSWORD_USER = { ...LINKED_USER, id: "user-2", email: PASSWORD_EMAIL, verified: false };
const CREATED_USER = { ...LINKED_USER, id: "user-3", email: FREE_EMAIL };

// The OIDC session getAuth() returns; mutated per-test.
let currentAuth: Record<string, unknown> | null = null;

// ─── Mocks ────────────────────────────────────────────────────────────────────

const loggerStub = {
	debug: mock(() => {}),
	info: mock(() => {}),
	warn: mock(() => {}),
	error: mock(() => {}),
};
mock.module("../lib/logger", () => ({
	default: loggerStub, // oidc.ts imports the logger as default
	logger: loggerStub,
	httpLogger: mock(async (_c: unknown, next: () => Promise<void>) => next()),
	logStartup: mock(() => {}),
}));

// Runtime stub for @hono/oidc-auth: getAuth returns the per-test session, the
// middleware is a passthrough (no provider redirect in tests).
mock.module("@hono/oidc-auth", () => ({
	getAuth: mock(async () => currentAuth),
	oidcAuthMiddleware: mock(() => async (_c: unknown, next: () => Promise<void>) => next()),
	processOAuthCallback: mock(async (c: { redirect: (u: string) => unknown }) => c.redirect("/")),
	revokeSession: mock(async () => {}),
}));

const sendOidcEmailCode = mock(async (_email: string, _pin: string) => ({}));
// bun applies mock.module process-wide: export every function of lib/email,
// or the files that run after this one (auth, orgs, admin) fail to load.
mock.module("../lib/email", () => ({
	sendOidcEmailCode,
	sendActivationEmail: mock(async () => {}),
	sendResetPasswordEmail: mock(async () => {}),
}));
mock.module("../lib/pin", () => ({ default: () => PIN }));

const linkOidcIdentity = mock(async (_userId: string, _sub: string) => ({}));
const createUserMock = mock(async (_args: Record<string, unknown>) => CREATED_USER);
const setVerified = mock(async (id: string) => ({ ...(id === PASSWORD_USER.id ? PASSWORD_USER : CREATED_USER), verified: true }));

const setPaVerified = mock(async (_id: string, _state: number | null) => ({}));

mock.module("../lib/db", () => ({
	default: {
		findUserByOidcSub: mock(async (sub: string) => (sub === LINKED_SUB ? LINKED_USER : null)),
		findUserByEmail: mock(async (email: string) => {
			const e = email.toLowerCase();
			if (e === LINKED_EMAIL) return LINKED_USER;
			if (e === PASSWORD_EMAIL) return PASSWORD_USER;
			return null;
		}),
		linkOidcIdentity,
		createUserByEmailAndPassword: createUserMock,
		setVerified,
		setPaVerified,
		clearPendingPaVerification: mock(async () => ({ count: 0 })),
	},
}));

// ─── App builder ─────────────────────────────────────────────────────────────

// One-ente IndicePA file for the signup tests.
const PA_VALUE = "c_a944#Comune di Bologna";

async function buildApp() {
	const { serializeIpaFile, toIpaFile } = await import("../lib/ipa");
	process.env.IPA_ENTI_FILE = `${tmpdir()}/ipa-enti-oidc-test.json`;
	await Bun.write(
		process.env.IPA_ENTI_FILE,
		serializeIpaFile(toIpaFile([{ code: "c_a944", name: "Comune di Bologna", type: "Pubbliche Amministrazioni" }], "2026-10-26")),
	);
	const { default: oidcRouter } = await import("../routes/oidc");
	const app = new Hono();
	app.route("/oidc", oidcRouter);
	return app;
}

function withJson(body: object, cookie?: string) {
	return {
		method: "POST",
		headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
		body: JSON.stringify(body),
	};
}

// The `oidc-email` cookie a response sets, as a request Cookie header.
function emailCookie(res: Response) {
	const raw = res.headers.getSetCookie().find((c) => c.startsWith("oidc-email="));
	return raw?.split(";")[0];
}

// Runs the send-code step for the current session and returns the pending cookie.
async function sendCode(email: string) {
	const res = await app.request("/oidc/signup/email/send", withJson({ email }));
	expect(res.status).toBe(200);
	return emailCookie(res)!;
}

// Sending a code is rate-limited per sub (5 an hour): tests that send one use
// their own unknown sub.
let subCount = 0;
const freshSub = () => `sub-fresh-${++subCount}`;

// Sends and confirms the code for the current session; returns the cookie that
// carries the verified email.
async function verifiedEmail(email: string) {
	const pending = await sendCode(email);
	const res = await app.request("/oidc/signup/email/verify", withJson({ code: PIN }, pending));
	expect(res.status).toBe(200);
	return emailCookie(res)!;
}

let app: Hono;
beforeAll(async () => { app = await buildApp(); });
beforeEach(() => {
	linkOidcIdentity.mockClear();
	createUserMock.mockClear();
	sendOidcEmailCode.mockClear();
	setVerified.mockClear();
});

// ─── /oidc/login ───────────────────────────────────────────────────────────────

describe("GET /oidc/login", () => {
	test("linked sub, no email from IdP → 302 to APP_URL, sets access_token cookie", async () => {
		currentAuth = { sub: LINKED_SUB };
		const res = await app.request("/oidc/login");
		expect(res.status).toBe(302);
		expect(res.headers.get("location")).toBe("http://localhost:3000");
		expect(res.headers.get("set-cookie")).toContain("access_token");
	});

	test("SPID email matching an account is ignored: unknown sub → 302 to signup, nothing linked", async () => {
		currentAuth = { sub: NEW_SUB, email: "Password-User@Test.com" };
		const res = await app.request("/oidc/login");
		expect(res.status).toBe(302);
		expect(res.headers.get("location")).toBe("http://localhost:3000/oidc/signup?t=sub-new");
		expect(res.headers.get("set-cookie") ?? "").not.toContain("access_token");
		expect(linkOidcIdentity).not.toHaveBeenCalled();
	});

	test("IdP email with no account, unknown sub → 302 to signup, no session cookie", async () => {
		currentAuth = { sub: NEW_SUB, email: FREE_EMAIL };
		const res = await app.request("/oidc/login");
		expect(res.status).toBe(302);
		expect(res.headers.get("location")).toBe("http://localhost:3000/oidc/signup?t=sub-new");
		expect(res.headers.get("set-cookie") ?? "").not.toContain("access_token");
	});

	test("no email from IdP, unknown sub → 302 to signup", async () => {
		currentAuth = { sub: NEW_SUB };
		const res = await app.request("/oidc/login");
		expect(res.status).toBe(302);
		expect(res.headers.get("location")).toBe("http://localhost:3000/oidc/signup?t=sub-new");
	});

	test("no sub in session → 401", async () => {
		currentAuth = { email: FREE_EMAIL };
		const res = await app.request("/oidc/login");
		expect(res.status).toBe(401);
	});
});

// ─── /oidc/signup/status ─────────────────────────────────────────────────────

describe("GET /oidc/signup/status", () => {
	test("SPID email is not used: the email must be asked and verified, names prefilled", async () => {
		currentAuth = { sub: NEW_SUB, email: SPID_EMAIL, given_name: "Ada", family_name: "Lovelace" };
		const res = await app.request("/oidc/signup/status");
		expect(res.status).toBe(200);
		const body = (await res.json()) as Record<string, unknown>;
		expect(body).toMatchObject({ registered: false, email: "", emailVerified: false, given_name: "Ada", family_name: "Lovelace" });
		expect(body).not.toHaveProperty("emailFromIdp");
	});

	test("no email from IdP → must be asked and verified", async () => {
		currentAuth = { sub: NEW_SUB };
		const res = await app.request("/oidc/signup/status");
		const body = (await res.json()) as Record<string, unknown>;
		expect(body).toMatchObject({ registered: false, email: "", emailVerified: false });
	});

	test("linked sub → registered", async () => {
		currentAuth = { sub: LINKED_SUB };
		const res = await app.request("/oidc/signup/status");
		const body = (await res.json()) as Record<string, unknown>;
		expect(body.registered).toBe(true);
	});

	test("no OIDC session → 401", async () => {
		currentAuth = null;
		const res = await app.request("/oidc/signup/status");
		expect(res.status).toBe(401);
	});
});

// ─── /oidc/signup/email/* ────────────────────────────────────────────────────

describe("email verification", () => {
	test("send → mails the code and sets the pending cookie", async () => {
		currentAuth = { sub: freshSub() };
		const cookie = await sendCode(FREE_EMAIL);
		expect(cookie).toBeDefined();
		expect(sendOidcEmailCode).toHaveBeenCalledWith(FREE_EMAIL, PIN);
	});

	test("SPID sent an email: the code still goes to the address the user typed", async () => {
		currentAuth = { sub: freshSub(), email: SPID_EMAIL };
		await sendCode(FREE_EMAIL);
		expect(sendOidcEmailCode).toHaveBeenCalledTimes(1);
		expect(sendOidcEmailCode).toHaveBeenCalledWith(FREE_EMAIL, PIN);
	});

	test("send with an invalid email → 400", async () => {
		currentAuth = { sub: freshSub() };
		const res = await app.request("/oidc/signup/email/send", withJson({ email: "nope" }));
		expect(res.status).toBe(400);
	});

	test("verify with a wrong code → 400", async () => {
		currentAuth = { sub: freshSub() };
		const cookie = await sendCode(FREE_EMAIL);
		const res = await app.request("/oidc/signup/email/verify", withJson({ code: "000000" }, cookie));
		expect(res.status).toBe(400);
	});

	test("verify without the pending cookie → 400", async () => {
		currentAuth = { sub: NEW_SUB };
		const res = await app.request("/oidc/signup/email/verify", withJson({ code: PIN }));
		expect(res.status).toBe(400);
	});

	test("pending cookie bound to another sub → 400", async () => {
		currentAuth = { sub: freshSub() };
		const cookie = await sendCode(FREE_EMAIL);
		currentAuth = { sub: freshSub() };
		const res = await app.request("/oidc/signup/email/verify", withJson({ code: PIN }, cookie));
		expect(res.status).toBe(400);
	});

	test("verified email of an existing account → links sub and logs in", async () => {
		const sub = freshSub();
		currentAuth = { sub };
		const cookie = await sendCode(PASSWORD_EMAIL);
		const res = await app.request("/oidc/signup/email/verify", withJson({ code: PIN }, cookie));
		expect(res.status).toBe(200);
		expect(await res.json()).toMatchObject({ auth: true });
		expect(res.headers.get("set-cookie")).toContain("access_token");
		expect(linkOidcIdentity).toHaveBeenCalledWith(PASSWORD_USER.id, sub);
	});

	test("verified new email → { auth:false }, then signup creates the account with it", async () => {
		const sub = freshSub();
		currentAuth = { sub };
		const pending = await sendCode(FREE_EMAIL);
		const verifyRes = await app.request("/oidc/signup/email/verify", withJson({ code: PIN }, pending));
		expect(verifyRes.status).toBe(200);
		expect(await verifyRes.json()).toMatchObject({ auth: false, email: FREE_EMAIL });
		const verified = emailCookie(verifyRes)!;

		const statusRes = await app.request("/oidc/signup/status", { headers: { Cookie: verified } });
		expect(await statusRes.json()).toMatchObject({ email: FREE_EMAIL, emailVerified: true });

		const res = await app.request("/oidc/signup", withJson({ pa: PA_VALUE, password: STRONG_PASSWORD }, verified));
		expect(res.status).toBe(200);
		expect(createUserMock.mock.calls[0]![0]).toMatchObject({ email: FREE_EMAIL, sub, pa: PA_VALUE });
	});
});

// ─── /oidc/signup ────────────────────────────────────────────────────────────

describe("POST /oidc/signup", () => {
	test("SPID email alone is not enough → 400, nothing created", async () => {
		currentAuth = { sub: NEW_SUB, email: SPID_EMAIL };
		const res = await app.request("/oidc/signup", withJson({ password: STRONG_PASSWORD }));
		expect(res.status).toBe(400);
		expect(createUserMock).not.toHaveBeenCalled();
	});

	test("verified email + password → 200, account created with the verified email, not SPID's", async () => {
		const sub = freshSub();
		currentAuth = { sub, email: SPID_EMAIL };
		const verified = await verifiedEmail(FREE_EMAIL);
		// A body email is ignored too: the address comes from the verification only.
		const res = await app.request("/oidc/signup", withJson({ email: "other@test.com", password: STRONG_PASSWORD }, verified));
		expect(res.status).toBe(200);
		expect(await res.json()).toMatchObject({ auth: true });
		expect(res.headers.get("set-cookie")).toContain("access_token");
		expect(createUserMock.mock.calls[0]![0]).toMatchObject({ email: FREE_EMAIL, sub });
	});

	test("no email from IdP and none verified → 400", async () => {
		currentAuth = { sub: NEW_SUB };
		const res = await app.request("/oidc/signup", withJson({ email: FREE_EMAIL, password: STRONG_PASSWORD }));
		expect(res.status).toBe(400);
		expect(createUserMock).not.toHaveBeenCalled();
	});

	test("a pending (not yet verified) code is not enough → 400", async () => {
		currentAuth = { sub: freshSub() };
		const pending = await sendCode(FREE_EMAIL);
		const res = await app.request("/oidc/signup", withJson({ password: STRONG_PASSWORD }, pending));
		expect(res.status).toBe(400);
	});

	test("missing password while password auth is on → 400", async () => {
		currentAuth = { sub: freshSub() };
		const verified = await verifiedEmail(FREE_EMAIL);
		const res = await app.request("/oidc/signup", withJson({}, verified));
		expect(res.status).toBe(400);
		expect(createUserMock).not.toHaveBeenCalled();
	});

	test("already registered (double submit) → 200 { auth:true }, nothing created", async () => {
		currentAuth = { sub: LINKED_SUB };
		const res = await app.request("/oidc/signup", withJson({}));
		expect(res.status).toBe(200);
		expect(await res.json()).toMatchObject({ auth: true });
		expect(createUserMock).not.toHaveBeenCalled();
	});

	test("no OIDC session → 401", async () => {
		currentAuth = null;
		const res = await app.request("/oidc/signup", withJson({ password: STRONG_PASSWORD }));
		expect(res.status).toBe(401);
	});
});

describe("POST /oidc/signup with ENABLE_PASSWORD_AUTH=false", () => {
	beforeAll(() => { process.env["ENABLE_PASSWORD_AUTH"] = "false"; });
	afterAll(() => { delete process.env["ENABLE_PASSWORD_AUTH"]; });

	test("no password needed; account created without one even if sent", async () => {
		currentAuth = { sub: freshSub() };
		const verified = await verifiedEmail(FREE_EMAIL);
		const res = await app.request("/oidc/signup", withJson({ pa: PA_VALUE, password: STRONG_PASSWORD }, verified));
		expect(res.status).toBe(200);
		expect(res.headers.get("set-cookie")).toContain("access_token");
		expect(createUserMock).toHaveBeenCalledTimes(1);
		expect(createUserMock.mock.calls[0]![0].password).toBeUndefined();
	});
});

describe("POST /oidc/signup → Oscar PA verification", () => {
	const fetchMock = mock(async (_url: string | URL, _init?: RequestInit) => new Response(null, { status: 202 }));
	const originalFetch = globalThis.fetch;
	beforeAll(() => {
		globalThis.fetch = fetchMock as unknown as typeof fetch;
		process.env["ENABLE_PASSWORD_AUTH"] = "false";
		process.env["OSCAR_URL"] = "https://oscar.test/verifications";
		process.env["OSCAR_KEY"] = "oscar-test-key";
	});
	beforeEach(() => {
		process.env["ENABLE_OSCAR_PA_VERIFICATION"] = "true";
		fetchMock.mockClear();
		setPaVerified.mockClear();
	});
	afterAll(() => {
		globalThis.fetch = originalFetch;
		for (const k of ["ENABLE_PASSWORD_AUTH", "ENABLE_OSCAR_PA_VERIFICATION", "OSCAR_URL", "OSCAR_KEY"]) delete process.env[k];
	});

	test("new account → user id, SPID/CIE names, verified email (not SPID's) and PA sent to Oscar", async () => {
		currentAuth = { sub: freshSub(), email: SPID_EMAIL, given_name: "Mario", family_name: "Rossi" };
		const verified = await verifiedEmail(FREE_EMAIL);
		const res = await app.request("/oidc/signup", withJson({ pa: PA_VALUE }, verified));
		expect(res.status).toBe(200);
		await Bun.sleep(0); // the request to Oscar runs in the background
		expect(setPaVerified).toHaveBeenCalledWith(CREATED_USER.id, 0);
		const [url, init] = fetchMock.mock.calls[0]!;
		expect(String(url)).toBe("https://oscar.test/verifications");
		expect(JSON.parse(String(init?.body))).toEqual({
			userId: CREATED_USER.id,
			firstName: "Mario",
			lastName: "Rossi",
			email: CREATED_USER.email,
			pa: { code: "c_a944", name: "Comune di Bologna" },
		});
		expect(String(init?.body)).not.toContain(SPID_EMAIL);
	});

	test("feature off → nothing sent", async () => {
		process.env["ENABLE_OSCAR_PA_VERIFICATION"] = "false";
		currentAuth = { sub: freshSub(), given_name: "Mario", family_name: "Rossi" };
		const verified = await verifiedEmail(FREE_EMAIL);
		expect((await app.request("/oidc/signup", withJson({ pa: PA_VALUE }, verified))).status).toBe(200);
		await Bun.sleep(0);
		expect(fetchMock).not.toHaveBeenCalled();
	});

	test("existing account linked instead of created → nothing sent", async () => {
		currentAuth = { sub: freshSub(), given_name: "Mario", family_name: "Rossi" };
		// Confirming the email of an existing account links it straight away.
		const pending = await sendCode(PASSWORD_EMAIL);
		const res = await app.request("/oidc/signup/email/verify", withJson({ code: PIN }, pending));
		expect(await res.json()).toMatchObject({ auth: true });
		await Bun.sleep(0);
		expect(fetchMock).not.toHaveBeenCalled();
	});
});

// ─── Data minimisation: SPID/CIE attributes ───────────────────────────────────

describe("OIDC claims: only what the app uses, never in the logs", () => {
	// What IAM Proxy Italia may return on userinfo when every scope is requested.
	const SPID_USERINFO = {
		sub: "sub-spid",
		email: "mario.rossi@comune.example.it",
		given_name: "Mario",
		family_name: "Rossi",
		name: "Mario Rossi",
		fiscal_number: "TINIT-RSSMRA80A01H501U",
		birthdate: "1980-01-01",
		gender: "M",
		place_of_birth: "H501",
	};
	const PERSONAL_VALUES = ["mario.rossi@comune.example.it", "RSSMRA80A01H501U", "1980-01-01", "Mario", "Rossi"];

	/** Every argument the logger and console received, as one string. */
	function everythingLogged(consoleCalls: unknown[][]) {
		const loggerCalls = Object.values(loggerStub).flatMap((fn) => (fn as ReturnType<typeof mock>).mock.calls);
		return JSON.stringify([...loggerCalls, ...consoleCalls]);
	}

	async function runHook(userinfo: unknown) {
		const fetchMock = mock(async () => new Response(JSON.stringify(userinfo)));
		const originalFetch = globalThis.fetch;
		const originalLog = console.log;
		const consoleCalls: unknown[][] = [];
		globalThis.fetch = fetchMock as unknown as typeof fetch;
		console.log = (...args: unknown[]) => { consoleCalls.push(args); };
		try {
			const { createOidcClaimsHook } = await import("../routes/oidc");
			const c = {
				get: (key: string) => (key === "oidcAuthorizationServer" ? { userinfo_endpoint: "https://idp.example/userinfo" } : undefined),
			};
			const claims = await createOidcClaimsHook(c as never)(undefined, { sub: "sub-spid" } as never, { access_token: "at" } as never);
			return { claims, fetchMock, consoleCalls };
		} finally {
			globalThis.fetch = originalFetch;
			console.log = originalLog;
		}
	}

	beforeEach(() => {
		for (const fn of Object.values(loggerStub)) (fn as ReturnType<typeof mock>).mockClear();
	});

	test("keeps only sub, given and family name: no email, fiscal code, birth date, gender", async () => {
		const { claims, fetchMock } = await runHook(SPID_USERINFO);
		expect(fetchMock).toHaveBeenCalledWith("https://idp.example/userinfo", { headers: { Authorization: "Bearer at" } });
		expect(claims).toEqual({
			sub: "sub-spid",
			given_name: "Mario",
			family_name: "Rossi",
		});
	});

	test("logs none of the userinfo values", async () => {
		const { consoleCalls } = await runHook(SPID_USERINFO);
		const logged = everythingLogged(consoleCalls);
		for (const value of PERSONAL_VALUES) expect(logged).not.toContain(value);
	});

	test("/oidc/login does not log the session claims", async () => {
		currentAuth = { sub: LINKED_SUB, email: "mario.rossi@comune.example.it", given_name: "Mario", family_name: "Rossi" };
		await app.request("/oidc/login");
		const logged = everythingLogged([]);
		for (const value of PERSONAL_VALUES) expect(logged).not.toContain(value);
	});
});
