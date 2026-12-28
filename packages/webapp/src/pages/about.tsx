import { useId, useState } from "react";
import { Highlight, type PrismTheme } from "prism-react-renderer";
import { useTranslation } from "react-i18next";
import Layout from "../components/layout";
import { isPublishingEnabled } from "../lib/api";
import { useUserStore } from "../lib/store/user_store";
import { HOME_ROUTE } from "../router";

// ── Code highlighting ─────────────────────────────────────────────────────────

// JSX colors for the snippets, on the code block's dark background
// (--color-neutral of every theme: #333333, #2a2e37, oklch 14%). Each color has
// a contrast ratio of at least 6.2:1 on all of them, above WCAG AA (4.5:1).
const CODE_THEME: PrismTheme = {
  plain: { color: "#E8EAED", backgroundColor: "transparent" },
  styles: [
    { types: ["comment", "prolog", "doctype", "cdata"], style: { color: "#AEB8C4", fontStyle: "italic" } },
    { types: ["keyword", "module"], style: { color: "#F5A3D0" } },
    { types: ["tag", "class-name"], style: { color: "#7FD0FF" } },
    { types: ["attr-name"], style: { color: "#FFCB6B" } },
    { types: ["string", "attr-value", "template-string", "char"], style: { color: "#A6E3A1" } },
    { types: ["number", "boolean", "constant"], style: { color: "#FFB27A" } },
    { types: ["punctuation", "operator"], style: { color: "#C5CDD8" } },
  ],
};

// ── Types ─────────────────────────────────────────────────────────────────────

interface FeatureItem {
  /** Bootstrap Italia icon in public/sprites.svg, e.g. "it-chart-line". */
  icon: string;
  title: string;
  description: string;
  // Shown only when this instance has the feature on (e.g. the 24h refresh of
  // remote data runs on the public show endpoint).
  requires?: "publishing";
}

interface StepItem {
  title: string;
  body: string;
}

// ── Constants ─────────────────────────────────────────────────────────────────

const CHART_SNIPPET = `import { ChartProvider } from 'graph-italia-components';

// Renders a single chart by ID — fetches config and data automatically
<ChartProvider
  apiKey="dv_your_project_key"
  endpoint="https://your-server-api.com"
  chartId="unique-chart-id-123"
/>

// With full wrapper UI (tabs, data table, download) and dark-mode detection
<ChartProvider
  apiKey="dv_your_project_key"
  endpoint="https://your-server-api.com"
  chartId="unique-chart-id-123"
  withWrapper
  detectUserPrefColorsSchema
/>`;

const DASHBOARD_SNIPPET = `import { DashboardGridProvider } from 'graph-italia-components';

// Renders a full dashboard grid by ID — all slots fetched automatically
<DashboardGridProvider
  apiKey="dv_your_project_key"
  endpoint="https://your-server-api.com"
  dashboardId="unique-dashboard-id-123"
/>

// With heading, custom row height and system colour-scheme detection
<DashboardGridProvider
  apiKey="dv_your_project_key"
  endpoint="https://your-server-api.com"
  dashboardId="unique-dashboard-id-123"
  showHeading
  rowHeight={400}
  detectUserPrefColorsSchema
/>`;

// ── Sub-components ────────────────────────────────────────────────────────────

function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.942.359.31.678.921.678 1.856 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
    </svg>
  );
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 20 20"
      fill="currentColor"
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z"
        clipRule="evenodd"
      />
    </svg>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-xs font-bold uppercase tracking-[0.15em] text-primary">
      {children}
    </span>
  );
}

function SectionHeading({
  id,
  children,
}: {
  id?: string;
  children: React.ReactNode;
}) {
  return (
    <h2
      id={id}
      className="mt-3 text-3xl font-extrabold tracking-tight text-base-content sm:text-4xl [text-wrap:balance]"
    >
      {children}
    </h2>
  );
}

function Divider() {
  return <div className="h-px w-full bg-base-content/10" aria-hidden="true" />;
}

function CodeBlock({
  title,
  code,
  copyLabel,
  copiedLabel,
  note,
}: {
  /** Heading for screen readers: it also names the snippet and its button. */
  title: string;
  code: string;
  copyLabel: string;
  copiedLabel: string;
  note: string;
}) {
  const [copied, setCopied] = useState(false);
  const titleId = useId();
  const copyId = useId();

  const copy = () => {
    navigator.clipboard.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className="relative rounded-2xl bg-neutral overflow-hidden shadow-lg">
      <h3 id={titleId} className="sr-only">
        {title}
      </h3>
      <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-content/10">
        <div className="flex gap-1.5" aria-hidden="true">
          <span className="h-3 w-3 rounded-full bg-error/50" />
          <span className="h-3 w-3 rounded-full bg-warning/50" />
          <span className="h-3 w-3 rounded-full bg-success/50" />
        </div>
        <button
          type="button"
          id={copyId}
          onClick={copy}
          className="btn btn-ghost btn-xs gap-1.5 text-neutral-content/80 hover:text-neutral-content"
          aria-label={copyLabel}
          aria-labelledby={`${copyId} ${titleId}`}
        >
          {copied ? (
            <>
              <CheckIcon className="w-4 h-4 text-success" />
              <span className="text-success">{copiedLabel}</span>
            </>
          ) : (
            <>
              <svg
                className="w-4 h-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.5}
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15.666 3.888A2.25 2.25 0 0013.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.055.194.084.4.084.612v0a.75.75 0 01-.75.75H9a.75.75 0 01-.75-.75v0c0-.212.03-.418.084-.612m7.332 0c.646.049 1.288.11 1.927.184 1.1.128 1.907 1.077 1.907 2.185V19.5a2.25 2.25 0 01-2.25 2.25H6.75A2.25 2.25 0 014.5 19.5V6.257c0-1.108.806-2.057 1.907-2.185a48.208 48.208 0 011.927-.184"
                />
              </svg>
              {copyLabel}
            </>
          )}
        </button>
        <div role="status" className="sr-only">
          {copied ? copiedLabel : ""}
        </div>
      </div>
      <Highlight code={code} language="jsx" theme={CODE_THEME}>
        {({ className, style, tokens, getLineProps, getTokenProps }) => (
          <pre
            role="region"
            aria-labelledby={titleId}
            tabIndex={0}
            className={`${className} p-5 text-[0.6875rem] leading-5 overflow-x-auto font-mono whitespace-pre focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-neutral-content`}
            style={style}
          >
            <code>
              {tokens.map((line, i) => (
                <span key={i} {...getLineProps({ line, className: "block" })}>
                  {line.map((token, key) => (
                    <span key={key} {...getTokenProps({ token })} />
                  ))}
                </span>
              ))}
            </code>
          </pre>
        )}
      </Highlight>
      <p className="px-5 pb-4 text-xs text-neutral-content/70 italic">{note}</p>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function AboutPage() {
  const { user } = useUserStore();
  const { t } = useTranslation("about");

  const features = (t("features.items", { returnObjects: true }) as FeatureItem[]).filter(
    (f) => f.requires !== "publishing" || isPublishingEnabled(),
  );
  const steps = t("integration.steps", { returnObjects: true }) as StepItem[];
  const badges = t("hero.badges", { returnObjects: true }) as string[];

  return (
    <Layout>
      <div className="relative isolate z-0 overflow-x-hidden">
        {/* Grid background */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[-1] h-full w-full stroke-base-content/10 [mask-image:radial-gradient(100%_60%_at_top_center,white,transparent)]"
        >
          <defs>
            <pattern
              id="about-grid"
              x="50%"
              y={-1}
              width={200}
              height={200}
              patternUnits="userSpaceOnUse"
            >
              <path d="M100 200V.5M.5 .5H200" fill="none" />
            </pattern>
          </defs>
          <rect
            fill="url(#about-grid)"
            width="100%"
            height="100%"
            strokeWidth={0}
          />
        </svg>

        {/* ══════════════════════════════════════════════════════════════════
            HERO
           ══════════════════════════════════════════════════════════════════ */}
        <section
          className="relative flex flex-col justify-center pt-20 pb-28 lg:pt-32 lg:pb-40"
          aria-label={t("sections.hero")}
        >
          <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 text-center">
            <p className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/5 px-4 py-1.5 text-sm font-medium text-primary mb-8">
              <span
                className="relative flex h-2 w-2 rounded-full bg-primary"
                aria-hidden="true"
              />
              {t("hero.chip")}
            </p>

            <h1 className="text-4xl font-extrabold tracking-tight text-base-content sm:text-5xl lg:text-6xl xl:text-7xl leading-tight [text-wrap:balance]">
              {t("hero.headline1")}{" "}
              <span className="bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent py-1 inline-block">
                {t("hero.headlineGradient")}
              </span>
            </h1>

            <p className="mt-6 text-lg leading-8 text-base-content/65 max-w-3xl mx-auto sm:text-xl [text-wrap:balance]">
              {t("hero.subheadline")}
            </p>

            <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
              <a
                href={user ? HOME_ROUTE : "/login"}
                className="btn btn-primary btn-lg"
              >
                {user ? t("hero.ctas.myCharts") : t("hero.ctas.login")}
              </a>
              <a
                href="https://github.com/italia/graph-italia/"
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline btn-lg gap-2"
              >
                <GitHubIcon className="w-5 h-5" />
                {t("hero.ctas.github")}
              </a>
            </div>

            <ul className="mt-12 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-sm text-base-content/70 list-none p-0">
              {badges.map((label) => (
                <li key={label} className="flex items-center gap-2">
                  <CheckIcon className="h-4 w-4 text-primary/70 shrink-0" />
                  {label}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <Divider />

        {/* ══════════════════════════════════════════════════════════════════
            FEATURES
           ══════════════════════════════════════════════════════════════════ */}
        <section className="py-16 lg:py-24" aria-labelledby="features-heading">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-12">
              <SectionLabel>{t("features.label")}</SectionLabel>
              <SectionHeading id="features-heading">
                {t("features.title")}
              </SectionHeading>
              <p className="mt-4 text-lg text-base-content/65 max-w-2xl mx-auto">
                {t("features.subtitle")}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {features.map((f) => (
                <article
                  key={f.title}
                  className="flex flex-col rounded-2xl border border-base-300 bg-base-100 p-6"
                >
                  <svg
                    className="mb-4 h-10 w-10 shrink-0 fill-current text-primary"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <use href={`${import.meta.env.BASE_URL}sprites.svg#${f.icon}`} />
                  </svg>
                  <h3 className="text-base font-semibold text-base-content">
                    {f.title}
                  </h3>
                  <p className="mt-2 flex-grow text-sm leading-relaxed text-base-content/65">
                    {f.description}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <Divider />

        {/* ══════════════════════════════════════════════════════════════════
            API INTEGRATION
           ══════════════════════════════════════════════════════════════════ */}
        <section
          className="py-16 lg:py-24 bg-base-200/60"
          aria-labelledby="integration-heading"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-12">
              <SectionLabel>{t("integration.label")}</SectionLabel>
              <SectionHeading id="integration-heading">
                {t("integration.title")}
              </SectionHeading>
              <p className="mt-4 text-lg text-base-content/65 max-w-2xl mx-auto">
                {t("integration.subtitle")}
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-start">
              <ol className="space-y-8 list-none p-0">
                {steps.map((step, i) => (
                  <li key={step.title} className="flex gap-5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-content font-bold text-sm">
                      {i + 1}
                    </span>
                    <div>
                      <h3 className="font-semibold text-base-content">
                        {step.title}
                      </h3>
                      <p className="mt-1 text-sm text-base-content/65 leading-relaxed">
                        {step.body}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>

              <div className="space-y-6">
                <CodeBlock
                  title={t("integration.codeTitle")}
                  code={CHART_SNIPPET}
                  copyLabel={t("integration.copy")}
                  copiedLabel={t("integration.copied")}
                  note="ChartProvider — single chart embed"
                />
                {/* <CodeBlock
                  code={DASHBOARD_SNIPPET}
                  copyLabel={t("integration.copy")}
                  copiedLabel={t("integration.copied")}
                  note="DashboardGridProvider — full dashboard grid embed"
                /> */}
              </div>
            </div>
          </div>
        </section>

        <Divider />

        {/* ══════════════════════════════════════════════════════════════════
            CTA BAND
           ══════════════════════════════════════════════════════════════════ */}
        <section className="py-16 lg:py-20" aria-label={t("sections.cta")}>
          <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 text-center">
            <h2 className="text-2xl font-extrabold tracking-tight text-base-content sm:text-3xl">
              {t("cta.title")}
            </h2>
            <p className="mt-4 text-lg text-base-content/65 max-w-xl mx-auto">
              {t("cta.subtitle")}
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <a href="/quickstart" className="btn btn-primary btn-lg">
                {t("cta.primary")}
              </a>
              <a
                href={user ? HOME_ROUTE : "/login"}
                className="btn btn-outline btn-lg"
              >
                {user ? t("cta.secondaryUser") : t("cta.secondaryGuest")}
              </a>
            </div>
          </div>
        </section>

      </div>
    </Layout>
  );
}
