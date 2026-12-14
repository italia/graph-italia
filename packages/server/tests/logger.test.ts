import { describe, expect, it, spyOn } from "bun:test";
import { Hono } from "hono";

// Other test files replace ../lib/logger with mock.module, and Bun keeps that
// mock for the whole run: load the real module under a distinct specifier.
const realLogger = "../lib/logger.ts?real";
const { httpLogger } = (await import(realLogger)) as typeof import("../lib/logger");

// The request log carries only the user id: the JWT `name` is the user's
// email, which must never reach the logs.
describe("httpLogger: no personal data in the request log", () => {
	it("logs the user id, never the email", async () => {
		const app = new Hono();
		app.use("*", async (c, next) => {
			c.set("user" as never, { userId: "user-123", name: "mario.rossi@comune.example.it" } as never);
			await next();
		});
		app.use("*", httpLogger);
		app.get("/charts", (c) => c.json({ ok: true }));

		const lines: string[] = [];
		const spy = spyOn(console, "log").mockImplementation((...args: unknown[]) => {
			lines.push(args.map(String).join(" "));
		});
		try {
			const res = await app.request("/charts");
			expect(res.status).toBe(200);
		} finally {
			spy.mockRestore();
		}

		const entry = lines.map((l) => JSON.parse(l)).find((e) => e.request?.path === "/charts");
		expect(entry).toBeDefined();
		expect(entry.user).toEqual({ id: "user-123" });
		expect(lines.join("\n")).not.toContain("mario.rossi");
	});
});
