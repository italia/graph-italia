import { Hono } from "hono";
import * as z from "zod";
import { validator as zValidator, resolver, describeRoute } from "hono-openapi";
import db from "../lib/db";
import { logger } from "../lib/logger";
import { authorId, canDelete, checkAuth, requireAuth, canModify, canRead } from "../lib/middlewares";
import { sanitizePublish } from "../lib/publishing";
import type { AppVariables } from "../types";

type Env = { Variables: AppVariables };
const router = new Hono<Env>();
router.use("*", checkAuth);

const detailSchema = z.object({ id: z.string({ error: "Id is required" }) });

const createSchema = z.object({
  name: z.string().optional(),
  description: z.string().optional(),
  data: z.unknown(),
  rules: z.unknown().optional(),
  publish: z.boolean().optional(),
  isTrasposed: z.boolean().optional(),
  remoteUrl: z.string().nullable().optional(),
  isRemote: z.boolean().optional(),
  projectId: z.string().optional(),
});


const updateSchema = createSchema.partial();
const linkSchema = z.object({ chartId: z.string(), config: z.unknown().optional() });

const errSchema = z.object({ error: z.string() });
const dataSourceSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  name: z.string().nullable(),
  description: z.string().nullable(),
  data: z.unknown(),
  rules: z.unknown().nullable(),
  publish: z.boolean(),
  isTrasposed: z.boolean(),
  remoteUrl: z.string().nullable(),
  isRemote: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
const dataSourceListSchema = z.array(dataSourceSchema);
const sourceLinkSchema = z.object({
  dataSourceId: z.string(),
  chartId: z.string(),
  config: z.unknown().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
const sourceLinkListSchema = z.array(sourceLinkSchema);

const R = {
  200: (desc: string, schema: z.ZodTypeAny) => ({ "200": { description: desc, content: { "application/json": { schema: resolver(schema) } } } }),
  201: (desc: string, schema: z.ZodTypeAny) => ({ "201": { description: desc, content: { "application/json": { schema: resolver(schema) } } } }),
  204: { description: "No Content" },
  401: { description: "Unauthorized", content: { "application/json": { schema: resolver(errSchema) } } },
  403: { description: "Forbidden", content: { "application/json": { schema: resolver(errSchema) } } },
  404: { description: "Not Found", content: { "application/json": { schema: resolver(errSchema) } } },
  500: { description: "Internal error", content: { "application/json": { schema: resolver(errSchema) } } },
};

// ─── Index ────────────────────────────────────────────────────────────────────

router.get(
  "/",
  describeRoute({
    description: "List all data sources for the caller's project",
    responses: { ...R[200]("Data source list", dataSourceListSchema), 401: R[401], 500: R[500] },
  }),
  requireAuth,
  async (c) => {
    try {
      const projectId = c.get("projectId");
      if (!projectId) return c.json([]);
      return c.json(await db.findDataSourcesByProjectId(projectId));
    } catch (err) {
      logger.error("DataSources index error", err instanceof Error ? err : undefined);
      return c.json({ error: "Internal error" }, 500);
    }
  },
);

// ─── Get :id ─────────────────────────────────────────────────────────────────

router.get(
  "/:id",
  describeRoute({
    description: "Get a single data source by id",
    responses: { ...R[200]("Data source", dataSourceSchema), 401: R[401], 404: R[404], 500: R[500] },
  }),
  requireAuth,
  zValidator("param", detailSchema),
  async (c) => {
    try {
      const { id } = c.req.valid("param");
      const result = await db.findDataSourceById(id);
      // 404 on both missing and unauthorized to avoid cross-tenant id enumeration.
      if (!result || !(await canRead(c, result.projectId))) return c.json({ error: "Not Found" }, 404);
      return c.json(result);
    } catch (e) {
      logger.error("DataSource get error", e instanceof Error ? e : undefined);
      return c.json({ error: "Internal error" }, 500);
    }
  },
);

// ─── Create ───────────────────────────────────────────────────────────────────

router.post(
  "/",
  describeRoute({
    description: "Create a new data source in the caller's project",
    responses: { ...R[201]("Created data source", dataSourceSchema), 401: R[401], 403: R[403], 500: R[500] },
  }),
  requireAuth,
  zValidator("json", createSchema),
  async (c) => {
    try {
      const { projectId: bodyProjectId, ...body } = c.req.valid("json");
      const projectId = bodyProjectId ?? c.get("projectId");
      if (!projectId) return c.json({ error: "No project found" }, 500);
      if (!(await canModify(c, projectId))) return c.json({ error: "Write access required" }, 403);

      const result = await db.createDataSource(sanitizePublish({ projectId, ...(body as any), createdById: authorId(c) }));



      logger.info("DataSource created", { id: result.id, projectId });
      return c.json(result, 201);
    } catch (e) {
      logger.error("DataSource create error", e instanceof Error ? e : undefined);
      return c.json({ error: "Internal error" }, 500);
    }
  },
);

// ─── Update :id ───────────────────────────────────────────────────────────────

router.put(
  "/:id",
  describeRoute({
    description: "Update a data source",
    responses: { ...R[200]("Updated data source", dataSourceSchema), 401: R[401], 403: R[403], 404: R[404], 500: R[500] },
  }),
  requireAuth,
  zValidator("param", detailSchema),
  zValidator("json", updateSchema),
  async (c) => {
    try {
      const { id } = c.req.valid("param");
      const body = c.req.valid("json");
      const ds = await db.findDataSourceById(id);
      if (!ds) return c.json({ error: "Not Found" }, 404);
      if (!(await canModify(c, ds.projectId))) return c.json({ error: "Write access required" }, 403);
      return c.json(await db.updateDataSource(id, sanitizePublish(body as any)));

    } catch (e) {
      logger.error("DataSource update error", e instanceof Error ? e : undefined);
      return c.json({ error: "Internal error" }, 500);
    }
  },
);

// ─── Delete :id ───────────────────────────────────────────────────────────────

router.delete(
  "/:id",
  describeRoute({
    description: "Delete a data source",
    responses: { 204: R[204], 401: R[401], 403: R[403], 404: R[404], 500: R[500] },
  }),
  requireAuth,
  zValidator("param", detailSchema),
  async (c) => {
    try {
      const { id } = c.req.valid("param");
      const ds = await db.findDataSourceById(id);
      if (!ds) return c.json({ error: "Not Found" }, 404);
      if (!(await canDelete(c, ds))) return c.json({ error: "Only the author or the project owner can delete this item" }, 403);
      await db.deleteDataSource(id);
      logger.info("DataSource deleted", { id });
      return c.body(null, 204);
    } catch (e) {
      logger.error("DataSource delete error", e instanceof Error ? e : undefined);
      return c.json({ error: "Internal error" }, 500);
    }
  },
);

// ─── SourceLinks ──────────────────────────────────────────────────────────────

router.get(
  "/:id/links",
  describeRoute({
    description: "List all charts linked to a data source",
    responses: { ...R[200]("Source link list", sourceLinkListSchema), 404: R[404], 500: R[500] },
  }),
  requireAuth,
  zValidator("param", detailSchema),
  async (c) => {
    try {
      const { id } = c.req.valid("param");
      const ds = await db.findDataSourceById(id);
      if (!ds || !(await canRead(c, ds.projectId))) return c.json({ error: "Not Found" }, 404);
      return c.json(await db.findSourceLinksByDataSource(id));
    } catch (e) {
      logger.error("SourceLinks list error", e instanceof Error ? e : undefined);
      return c.json({ error: "Internal error" }, 500);
    }
  },
);

router.post(
  "/:id/links",
  describeRoute({
    description: "Link a chart to a data source",
    responses: { ...R[201]("Created source link", sourceLinkSchema), 403: R[403], 404: R[404], 500: R[500] },
  }),
  requireAuth,
  zValidator("param", detailSchema),
  zValidator("json", linkSchema),
  async (c) => {
    try {
      const { id: dataSourceId } = c.req.valid("param");
      const { chartId, config } = c.req.valid("json");
      const ds = await db.findDataSourceById(dataSourceId);
      if (!ds) return c.json({ error: "Not Found" }, 404);
      if (!(await canModify(c, ds.projectId))) return c.json({ error: "Write access required" }, 403);
      const result = await db.createSourceLink(dataSourceId, chartId, config);
      return c.json(result, 201);
    } catch (e) {
      logger.error("SourceLink create error", e instanceof Error ? e : undefined);
      return c.json({ error: "Internal error" }, 500);
    }
  },
);

router.delete(
  "/:id/links/:chartId",
  describeRoute({
    description: "Remove a chart-datasource link",
    responses: { 204: R[204], 403: R[403], 404: R[404], 500: R[500] },
  }),
  requireAuth,
  async (c) => {
    try {
      const dataSourceId = c.req.param("id");
      const chartId = c.req.param("chartId");
      const ds = await db.findDataSourceById(dataSourceId);
      if (!ds) return c.json({ error: "Not Found" }, 404);
      if (!(await canModify(c, ds.projectId))) return c.json({ error: "Write access required" }, 403);
      await db.deleteSourceLink(dataSourceId, chartId);
      return c.body(null, 204);
    } catch (e) {
      logger.error("SourceLink delete error", e instanceof Error ? e : undefined);
      return c.json({ error: "Internal error" }, 500);
    }
  },
);

export default router;
