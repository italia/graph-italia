import { Hono } from "hono";
import { describeRoute, resolver, validator as zValidator } from "hono-openapi";
import * as z from "zod";
import db from "../lib/db";
import { logger } from "../lib/logger";
import { copyName } from "../lib/copyName";
import { authorId, canDelete, canModify, canRead, checkAuth, requireAuth } from "../lib/middlewares";
import { isPublicPublishingEnabled, sanitizePublish } from "../lib/publishing";
import type { AppVariables } from "../types";

type Env = { Variables: AppVariables };
const router = new Hono<Env>();

router.use("*", checkAuth);

const errSchema = z.object({ error: z.string() });

const detailSchema = z.object({
	id: z.string({ error: "Id is required" }),
});

const slotSchema = z.object({
	chartId: z.string(),
	settings: z.object({}).passthrough().optional(),
	createdAt: z.string().optional(),
	updatedAt: z.string().optional(),
});

const dashboardSchema = z.object({
	id: z.string(),
	projectId: z.string(),
	name: z.string().nullable(),
	description: z.string().nullable(),
	publish: z.boolean(),
	wrapCharts: z.boolean(),
	singleColumn: z.boolean(),
	createdAt: z.string(),
	updatedAt: z.string(),
});

const createDashboardSchema = z.object({
	name: z.string().optional(),
	description: z.string().optional(),
	config: z.unknown().optional(),
	data: z.unknown().optional(),
	remoteUrl: z.string().nullable().optional(),
	isRemote: z.boolean().optional(),
	publish: z.boolean().optional(),
	wrapCharts: z.boolean().optional(),
	singleColumn: z.boolean().optional(),
	preview: z.string().nullable().optional(),
	projectId: z.string().optional(),
});

const updateDashboardSchema = z.object({
	name: z.string().optional(),
	description: z.string().optional(),
	config: z.unknown().optional(),
	data: z.unknown().optional(),
	publish: z.boolean().optional(),
	wrapCharts: z.boolean().optional(),
	singleColumn: z.boolean().optional(),
	remoteUrl: z.string().nullable().optional(),
	isRemote: z.boolean().optional(),
	id: z.string().optional(),
	preview: z.string().nullable().optional(),
	slots: z.array(slotSchema).optional(),
});

const updateSlotsSchema = z.object({
	slots: z.array(slotSchema),
});

/** Index — returns dashboards for the caller's project (user default or API key project) */
router.get(
	"/",
	describeRoute({
		description: "List all dashboards for the caller's project (resolved from API key or user session).",
		responses: {
			200: { description: "Dashboard list", content: { "application/json": { schema: resolver(z.array(dashboardSchema)) } } },
			401: { description: "Unauthorized", content: { "application/json": { schema: resolver(errSchema) } } },
			500: { description: "Internal error", content: { "application/json": { schema: resolver(errSchema) } } },
		},
	}),
	requireAuth,
	async (c) => {
		try {
			const projectId = c.get("projectId");
			if (!projectId) return c.json([]);
			return c.json(await db.findDashboardsByProjectId(projectId));
		} catch (err) {
			logger.error("Dashboard index error", err instanceof Error ? err : undefined);
			return c.json({ error: "Internal error" }, 500);
		}
	},
);

/** Get :ID */
router.get(
	"/:id",
	describeRoute({
		description: "Get a single dashboard by ID including its chart slots.",
		responses: {
			200: { description: "Dashboard detail", content: { "application/json": { schema: resolver(dashboardSchema) } } },
			401: { description: "Unauthorized", content: { "application/json": { schema: resolver(errSchema) } } },
			404: { description: "Not Found", content: { "application/json": { schema: resolver(errSchema) } } },
			500: { description: "Internal error", content: { "application/json": { schema: resolver(errSchema) } } },
		},
	}),
	requireAuth,
	zValidator("param", detailSchema),
	async (c) => {
		try {
			const { id } = c.req.valid("param");
			const result = await db.findDashboardByIdWithIncludes(id);
			// 404 on missing OR unauthorized (no cross-tenant read / id enumeration).
			// Public read is served by /show/:id (publish-gated).
			if (!result || !(await canRead(c, result.projectId))) return c.json({ error: "Not Found" }, 404);
			return c.json(result);
		} catch (err) {
			logger.error("Dashboard get error", err instanceof Error ? err : undefined);
			return c.json({ error: "Internal error" }, 500);
		}
	},
);

/** Show :ID (public) */
router.get(
	"/show/:id",
	describeRoute({
		description: "Public endpoint — returns a published dashboard. No auth required.",
		responses: {
			200: { description: "Published dashboard", content: { "application/json": { schema: resolver(dashboardSchema) } } },
			401: { description: "Dashboard is not published", content: { "application/json": { schema: resolver(errSchema) } } },
			404: { description: "Not Found", content: { "application/json": { schema: resolver(errSchema) } } },
			500: { description: "Internal error", content: { "application/json": { schema: resolver(errSchema) } } },
		},
	}),
	zValidator("param", detailSchema),
	async (c) => {
		try {
			// Istanza senza superficie pubblica: la rotta non esiste proprio.
			if (!isPublicPublishingEnabled()) return c.json({ error: "Not Found" }, 404);
			const { id } = c.req.valid("param");
			const result = await db.findDashboardByIdWithIncludes(id);
			if (!result) return c.json({ error: "Not Found" }, 404);
			if (result.publish !== true) return c.json({ error: { message: "Unauthorized" } }, 401);
			return c.json(result);
		} catch (err) {
			logger.error("Dashboard show error", err instanceof Error ? err : undefined);
			return c.json({ error: "Internal error" }, 500);
		}
	},
);

/** Create — places dashboard in the caller's project */
router.post(
	"/",
	describeRoute({
		description: "Create a new dashboard in the caller's project. Requires READWRITE API key or user session.",
		responses: {
			201: { description: "Created dashboard", content: { "application/json": { schema: resolver(dashboardSchema) } } },
			401: { description: "Unauthorized", content: { "application/json": { schema: resolver(errSchema) } } },
			403: { description: "Write access required", content: { "application/json": { schema: resolver(errSchema) } } },
			500: { description: "Internal error", content: { "application/json": { schema: resolver(errSchema) } } },
		},
	}),
	requireAuth,
	zValidator("json", createDashboardSchema),
	async (c) => {
		try {
			const { projectId: bodyProjectId, ...body } = c.req.valid("json");
			const projectId = bodyProjectId ?? c.get("projectId");
			if (!projectId) return c.json({ error: "No project found" }, 500);
			if (!(await canModify(c, projectId))) return c.json({ error: "Write access required" }, 403);

			const result = await db.dashboardDb.create(sanitizePublish({ projectId, ...body, createdById: authorId(c) }));

			logger.info("Dashboard created", { dashboardId: result.id, projectId });
			return c.json(result, 201);
		} catch (err) {
			logger.error("Dashboard create error", err instanceof Error ? err : undefined);
			return c.json({ error: "Internal error" }, 500);
		}
	},
);

const duplicateSchema = z.object({
	name: z.string().trim().min(1).max(255).optional(),
});

/** Duplicate :ID — same layout and charts, text blocks copied. */
router.post(
	"/:id/duplicate",
	describeRoute({
		description: "Duplicate a dashboard in its project: same slots and charts, text blocks copied. The copy is named after `name`, or '<title> copy <UTC timestamp>'. Requires READWRITE access.",
		responses: {
			201: { description: "Created copy", content: { "application/json": { schema: resolver(dashboardSchema) } } },
			401: { description: "Unauthorized", content: { "application/json": { schema: resolver(errSchema) } } },
			403: { description: "Write access required", content: { "application/json": { schema: resolver(errSchema) } } },
			404: { description: "Not Found", content: { "application/json": { schema: resolver(errSchema) } } },
			500: { description: "Internal error", content: { "application/json": { schema: resolver(errSchema) } } },
		},
	}),
	requireAuth,
	zValidator("param", detailSchema),
	zValidator("json", duplicateSchema),
	async (c) => {
		try {
			const { id } = c.req.valid("param");
			const { name } = c.req.valid("json");
			const source = await db.dashboardDb.findById(id);
			if (!source || !(await canRead(c, source.projectId))) return c.json({ error: "Not Found" }, 404);
			if (!(await canModify(c, source.projectId))) return c.json({ error: "Write access required" }, 403);

			const { publish } = sanitizePublish({ publish: source.publish });
			const copy = await db.duplicateDashboard(id, { name: name ?? copyName(source.name), publish, createdById: authorId(c) });
			if (!copy) return c.json({ error: "Not Found" }, 404);
			logger.info("Dashboard duplicated", { dashboardId: copy.id, sourceId: id, projectId: source.projectId });
			return c.json(copy, 201);
		} catch (err) {
			logger.error("Dashboard duplicate error", err instanceof Error ? err : undefined);
			return c.json({ error: "Internal error" }, 500);
		}
	},
);

/** Delete :ID */
router.delete(
	"/:id",
	describeRoute({
		description: "Delete a dashboard by ID. Requires READWRITE access.",
		responses: {
			204: { description: "No Content" },
			401: { description: "Unauthorized", content: { "application/json": { schema: resolver(errSchema) } } },
			403: { description: "Write access required", content: { "application/json": { schema: resolver(errSchema) } } },
			404: { description: "Not Found", content: { "application/json": { schema: resolver(errSchema) } } },
			500: { description: "Internal error", content: { "application/json": { schema: resolver(errSchema) } } },
		},
	}),
	requireAuth,
	zValidator("param", detailSchema),
	async (c) => {
		try {
			const { id: dashboardId } = c.req.valid("param");
			const dashboard = await db.dashboardDb.findById(dashboardId);
			if (!dashboard) return c.json({ message: "Not Found" }, 404);
			if (!(await canDelete(c, dashboard))) return c.json({ message: "Only the author or the project owner can delete this item" }, 403);

			await db.deleteDashboardById(dashboardId);
			logger.info("Dashboard deleted", { dashboardId });
			return c.body(null, 204);
		} catch (err) {
			logger.error("Dashboard delete error", err instanceof Error ? err : undefined);
			return c.json({ error: "Internal error" }, 500);
		}
	},
);

/** Update slots */
router.put(
	"/:id/slots",
	describeRoute({
		description: "Replace all chart slots for a dashboard. Requires READWRITE access.",
		responses: {
			200: { description: "Updated dashboard", content: { "application/json": { schema: resolver(dashboardSchema) } } },
			401: { description: "Unauthorized", content: { "application/json": { schema: resolver(errSchema) } } },
			403: { description: "Write access required", content: { "application/json": { schema: resolver(errSchema) } } },
			404: { description: "Not Found", content: { "application/json": { schema: resolver(errSchema) } } },
			500: { description: "Internal error", content: { "application/json": { schema: resolver(errSchema) } } },
		},
	}),
	requireAuth,
	zValidator("param", detailSchema),
	zValidator("json", updateSlotsSchema),
	async (c) => {
		try {
			const { id: dashboardId } = c.req.valid("param");
			const dashboardData = c.req.valid("json");

			const dashboard = await db.findSlots(dashboardId);
			if (!dashboard) return c.json({ message: "Not Found" }, 404);
			if (!(await canModify(c, dashboard.projectId))) return c.json({ message: "Write access required" }, 403);

			const { slots: storedSlots } = dashboard;
			const { slots: updatedSlots } = dashboardData;
			const { toCreate, toUpdate, toDelete } = db.separateCreateUpdateDeleteSlots(
				storedSlots,
				updatedSlots,
				(s) => s.chartId,
			);

			const result = await db.updateSlots(dashboardId, {
				toCreate: toCreate as Parameters<typeof db.updateSlots>[1]["toCreate"],
				toUpdate: toUpdate as Parameters<typeof db.updateSlots>[1]["toUpdate"],
				toDelete: toDelete as Parameters<typeof db.updateSlots>[1]["toDelete"],
			});

			logger.debug("Dashboard slots updated", {
				dashboardId,
				created: toCreate.length,
				updated: toUpdate.length,
				deleted: toDelete.length,
			});
			return c.json(result);
		} catch (err) {
			logger.error("Dashboard update slots error", err instanceof Error ? err : undefined);
			return c.json({ error: "Internal error" }, 500);
		}
	},
);

/** Update :ID */
router.put(
	"/:id",
	describeRoute({
		description: "Update dashboard metadata (name, description, publish state, wrapCharts, singleColumn). Requires READWRITE access.",
		responses: {
			200: { description: "Updated dashboard", content: { "application/json": { schema: resolver(dashboardSchema) } } },
			401: { description: "Unauthorized", content: { "application/json": { schema: resolver(errSchema) } } },
			403: { description: "Write access required", content: { "application/json": { schema: resolver(errSchema) } } },
			404: { description: "Not Found", content: { "application/json": { schema: resolver(errSchema) } } },
			500: { description: "Internal error", content: { "application/json": { schema: resolver(errSchema) } } },
		},
	}),
	requireAuth,
	zValidator("param", detailSchema),
	zValidator("json", updateDashboardSchema),
	async (c) => {
		try {
			const { id: dashboardId } = c.req.valid("param");
			const dashboardData = c.req.valid("json");

			const dashboard = await db.dashboardDb.findById(dashboardId);
			if (!dashboard) return c.json({ message: "Not Found" }, 404);
			if (!(await canModify(c, dashboard.projectId))) return c.json({ message: "Write access required" }, 403);

			const result = await db.dashboardDb.update(dashboardId, sanitizePublish(dashboardData));
			logger.debug("Dashboard updated", { dashboardId });
			return c.json(result);
		} catch (err) {
			logger.error("Dashboard update error", err instanceof Error ? err : undefined);
			return c.json({ error: "Internal error" }, 500);
		}
	},
);

export default router;
