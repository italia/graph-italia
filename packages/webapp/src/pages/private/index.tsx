import { useMachine } from "@xstate/react";
import { type FieldDataType } from "graph-italia-components";
import { Fragment, useEffect, useRef, useState } from "react";
import {
  FaChevronDown,
  FaChartBar,
  FaDatabase,
  FaList,
  FaMap,
  FaRegSquare,
  FaPencil,
} from "react-icons/fa6";
import Layout from "../../components/layout/index.tsx";
import { handleDropdownKeyDown } from "../../lib/dropdownKeyboard";
import Loading from "../../components/layout/Loading.tsx";
import { Helmet } from "react-helmet";
import toast from "../../lib/toast";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import ChartTable from "../../components/ChartTable.tsx";
import DashboardTable from "../../components/DashboardTable.tsx";
import DataSourceTable from "../../components/DataSourceTable.tsx";
import GenericDialog from "../../components/layout/GenericDialog.tsx";
import * as api from "../../lib/api.ts";
import { copyName } from "../../lib/copyName.ts";
import { canDeleteItem, type DeletableItem } from "../../lib/itemPermissions.ts";
import { useUserStore } from "../../lib/store/user_store.ts";
import useChartsStoreState from "../../lib/store/chartListStore.ts";
import useDashboardsStoreState from "../../lib/dashboardListStore.ts";
import useDatasourceListStore from "../../lib/store/datasourceListStore.ts";
import stepMachine from "../../lib/stepMachine.ts";
import useStoreState from "../../lib/store/storeState.ts";
import useProjectStore from "../../lib/store/projectStore.ts";
import { FaFolderPlus, FaFolderOpen } from "react-icons/fa6";
import { ROUTES } from "../../router.tsx";

function Home() {
  const { t, i18n } = useTranslation("pages", { keyPrefix: "home" });
  const [state, send] = useMachine(stepMachine);
  const { loadItem } = useStoreState((state) => state);

  const { list, setList } = useChartsStoreState((state) => state);
  const { list: dashboardList, setList: setDashboardList } =
    useDashboardsStoreState((state) => state);
  const { list: datasourceList, setList: setDatasourceList } =
    useDatasourceListStore((state) => state);

  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [datasourceLoading, setDatasourceLoading] = useState(true);
  const [pendingDeleteDatasourceId, setPendingDeleteDatasourceId] = useState<string | null>(null);
  const [isCreatingNewChart, setIsCreatingNewChart] = useState<number>(0);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [pendingDeleteDashboardId, setPendingDeleteDashboardId] = useState<string | null>(null);
  const {
    projects,
    currentProjectId,
    setProjects,
    setCurrentProjectId
  } = useProjectStore();
  // Delete buttons follow the server rule: the item's author or the owner of
  // the current project (members of a sharing organization edit, not delete).
  const { user } = useUserStore();
  const currentProject = projects.find((p) => p.id === currentProjectId);
  const canDelete = (item: DeletableItem) =>
    canDeleteItem(item, { userId: user?.userId, projectOwnerId: currentProject?.ownerId });
  const [showCreateNewDialog, setShowCreateNewDialog] = useState(false);
  // Second phase of the "Create new" dialog: title/description for the chosen type
  const [pendingCreate, setPendingCreate] = useState<{ id: number; key: ItemTypeNames } | null>(null);
  const [newItemName, setNewItemName] = useState("");
  const [newItemDescription, setNewItemDescription] = useState("");
  // Charts, maps and KPI groups use the description as their text
  // alternative: it is required for them, optional for the rest
  const needsDescription = (key: string) => key === "chart" || key === "map" || key === "kpi";
  const [showCreateProjectDialog, setShowCreateProjectDialog] = useState(false);
  const [newProjectName, setNewProjectName] = useState("");
  const [isCreatingProject, setIsCreatingProject] = useState(false);
  const [showRenameProjectDialog, setShowRenameProjectDialog] = useState(false);
  const [projectToRename, setProjectToRename] = useState<api.Project | null>(null);
  const [renameProjectName, setRenameProjectName] = useState("");
  const [isRenamingProject, setIsRenamingProject] = useState(false);
  const [projectDropdownOpen, setProjectDropdownOpen] = useState(false);
  const projectDropdownRef = useRef<HTMLDivElement>(null);
  const projectTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (projectDropdownRef.current && !projectDropdownRef.current.contains(event.target as Node)) {
        setProjectDropdownOpen(false);
      }
    }
    if (projectDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [projectDropdownOpen]);



  async function fetchDatasources() {
    setDatasourceLoading(true);
    try {
      const data = await api.getDatasources();
      setDatasourceList(data);
    } catch (error) {
      console.error(error);
    } finally {
      setDatasourceLoading(false);
    }
  }

  async function fetchDashboards() {
    setDashboardLoading(true);
    try {
      const data = await api.getDashboards();
      setDashboardList(data);
    } catch (error) {
      console.error(error);
    } finally {
      setDashboardLoading(false);
    }
  }

  async function fetchCharts() {
    setLoading(true);
    try {
      const data = await api.getCharts();
      // "text" charts are hidden backing records for dashboard text slots
      setList(data.filter((c: { chart?: string }) => c.chart !== "text"));
    } catch (error) {
      console.log(error);
    } finally {
      setLoading(false);
    }
  }

  async function fetchProjects() {
    try {
      const data = await api.getProjects();
      setProjects(data);
      if (data.length > 0) {
        const exists = data.some(p => p.id === currentProjectId);
        if (!currentProjectId || !exists) {
          setCurrentProjectId(data[0].id);
        }
      }
    } catch (error) {
      console.error("Failed to fetch projects:", error);
    }
  }

  useEffect(() => {
    fetchProjects();
    fetchCharts();
    fetchDashboards();
    fetchDatasources();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentProjectId]);

  const handleCreateProject = async () => {
    if (!newProjectName) return;
    setIsCreatingProject(true);
    try {
      const project = await api.createProject({ name: newProjectName });
      if (project) {
        await fetchProjects();
        setCurrentProjectId(project.id);
        setShowCreateProjectDialog(false);
        setNewProjectName("");
        toast.success(t("toasts.projectCreated", "Progetto creato con successo"));
      }
    } catch (error) {
      console.error("Failed to create project:", error);
      toast.error(t("toasts.projectCreateError", "Errore durante la creazione del progetto"));
    } finally {
      setIsCreatingProject(false);
    }
  };

  const handleRenameProject = async () => {
    if (!projectToRename || !renameProjectName) return;
    setIsRenamingProject(true);
    try {
      await api.updateProject(projectToRename.id, { name: renameProjectName });
      await fetchProjects();
      setShowRenameProjectDialog(false);
      setProjectToRename(null);
      setRenameProjectName("");
      toast.success(t("toasts.projectRenamed", "Progetto rinominato con successo"));
    } catch (error) {
      console.error("Failed to rename project:", error);
      toast.error(t("toasts.projectRenameError", "Errore durante la rinomina del progetto"));
    } finally {
      setIsRenamingProject(false);
    }
  };

  const handleSelectProject = (projectId: string) => {
    setCurrentProjectId(projectId);
    setProjectDropdownOpen(false);
  };

  const personalProjects = projects.filter(p => !p.orgs || p.orgs.length === 0);
  const orgsWithProjects: Record<string, { name: string; projects: api.Project[] }> = {};

  projects.forEach(p => {
    p.orgs?.forEach(o => {
      if (!orgsWithProjects[o.org.id]) {
        orgsWithProjects[o.org.id] = { name: o.org.name, projects: [] };
      }
      orgsWithProjects[o.org.id].projects.push(p);
    });
  });




  function handleLoadChart(item: FieldDataType) {
    send({ type: "CONFIG" });
    loadItem(item);
  }

  function handleDeleteChart(id?: string) {
    if (!id) return;
    setPendingDeleteId(id);
  }

  // "Duplica" in the lists opens a confirmation dialog that proposes
  // "<title> copy <local timestamp>" as the copy's title; the user can edit it.
  type PendingDuplicate = { kind: "chart" | "dashboard"; id: string; source: string; name: string };
  const [pendingDuplicate, setPendingDuplicate] = useState<PendingDuplicate | null>(null);
  const [isDuplicating, setIsDuplicating] = useState(false);

  function requestDuplicate(kind: PendingDuplicate["kind"], item: { id?: string; name?: string }) {
    if (!item.id) return;
    setPendingDuplicate({ kind, id: item.id, source: item.name ?? "", name: copyName(item.name) });
  }

  async function confirmDuplicate() {
    if (!pendingDuplicate || isDuplicating) return;
    const name = pendingDuplicate.name.trim();
    if (!name) return;
    setIsDuplicating(true);
    try {
      const copy = pendingDuplicate.kind === "chart"
        ? await api.duplicateChart(pendingDuplicate.id, name)
        : await api.duplicateDashboard(pendingDuplicate.id, name);
      if (!copy) return; // same duplicate already in flight
      await (pendingDuplicate.kind === "chart" ? fetchCharts() : fetchDashboards());
      setPendingDuplicate(null);
      toast.success(t("toasts.duplicated", { name: copy.name, defaultValue: "Creata la copia «{{name}}»" }));
    } catch (error) {
      console.error(error);
      toast.error(t("toasts.duplicateError", "Errore durante la duplicazione"));
    } finally {
      setIsDuplicating(false);
    }
  }

  function confirmDeleteChart() {
    if (!pendingDeleteId) return;
    api
      .deleteChart(pendingDeleteId)
      .then(() => fetchCharts())
      .then(() => send({ type: "IDLE" }))
      .then(() => toast.success(t("toasts.chartDeleted", "Grafico eliminato")))
      .catch((error) => {
        console.error(error);
        toast.error(t("toasts.chartDeleteError", "Errore durante l'eliminazione del grafico"));
      })
      .finally(() => setPendingDeleteId(null));
  }

  type ItemTypeNames = "chart" | "kpi" | "map" | "dash" | "datasource";

  function navigateToEdit(key: ItemTypeNames, id: string) {
    if (!id) throw new Error("Missing ID");
    switch (key) {
      case "dash":
        return navigate(ROUTES.editDashboard(id));
      case "kpi":
        return navigate(ROUTES.editKpi(id));
      case "map":
        return navigate(ROUTES.editMap(id));
      case "datasource":
        return navigate(ROUTES.editDataSource(id));
      default:
        return navigate(ROUTES.editChart(id));
    }
  }

  // Fallback when the user leaves the title empty: a readable name based on
  // the creation date ("Grafico del 17 luglio 2026", "(2)" on same-day clashes)
  function generateName(key: ItemTypeNames) {
    const date = new Date().toLocaleDateString(i18n.language, {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    const base = {
      chart: t("createDialog.defaultNames.chart", {
        defaultValue: "Grafico del {{date}}",
        date,
      }),
      kpi: t("createDialog.defaultNames.kpi", {
        defaultValue: "Gruppo KPI del {{date}}",
        date,
      }),
      map: t("createDialog.defaultNames.map", {
        defaultValue: "Mappa del {{date}}",
        date,
      }),
      dash: t("createDialog.defaultNames.dash", {
        defaultValue: "Dashboard del {{date}}",
        date,
      }),
      datasource: t("createDialog.defaultNames.datasource", {
        defaultValue: "Sorgente dati del {{date}}",
        date,
      }),
    }[key];
    const existing =
      key === "dash" ? dashboardList : key === "datasource" ? datasourceList : list;
    const names = new Set(
      existing.map((item: { name?: string }) => item.name),
    );
    if (!names.has(base)) return base;
    let n = 2;
    while (names.has(`${base} (${n})`)) n++;
    return `${base} (${n})`;
  }

  const itemTypes = [
    {
      id: 1,
      key: "chart",
      label: "Chart",
      icon: <FaChartBar size={24} aria-hidden="true" />,
    },
    {
      id: 2,
      key: "kpi",
      label: "KPI Group",
      icon: <FaList size={24} aria-hidden="true" />,
    },
    {
      id: 3,
      key: "map",
      label: "Map",
      icon: <FaMap size={24} aria-hidden="true" />,
    },
    {
      id: 4,
      key: "dash",
      label: "Dashboard",
      icon: <FaRegSquare size={24} aria-hidden="true" />,
    },
    // Voce "Sorgente dati" temporaneamente nascosta dal dialog "Crea nuovo".
    // {
    //   id: 5,
    //   key: "datasource",
    //   label: "Data Source",
    //   icon: <FaDatabase size={24} aria-hidden="true" />,
    // },
  ];

  async function handleCreateFromDialog(id: number, key: ItemTypeNames) {
    const name = newItemName.trim() || generateName(key);
    const description = newItemDescription.trim() || undefined;
    if (needsDescription(key) && !description) return;
    setIsCreatingNewChart(id);
    let response = undefined;
    try {
      switch (key) {
        case "kpi":
          response = await api.createKpiGroup({ name, description, chart: "kpi" });
          break;
        case "dash":
          response = await api.createDashboard({ name, description });
          break;
        case "datasource":
          response = await api.createDatasource({ name, description });
          break;
        default:
          response = await api.createChart({
            name,
            description,
            chart: key === "chart" ? "bar" : key === "map" ? "cmap" : key,
          });
          break;
      }
      if (!response) return;
      closeCreateNewDialog();
      navigateToEdit(key, response.id);
    } catch (error) {
      console.error(`Error creating ${key} :`, error);
      toast.error(t("toasts.createError", "Errore durante la creazione"));
      setIsCreatingNewChart(0);
    }
  }

  function closeCreateNewDialog() {
    setShowCreateNewDialog(false);
    setPendingCreate(null);
    setNewItemName("");
    setNewItemDescription("");
    setIsCreatingNewChart(0);
  }

  return (
    <Layout>
      <Helmet>
        <title>{t(`header.title`)}</title>
        <meta name="description" content={t(`head.meta.description.content`)} />
      </Helmet>
      <div className="w-full flex flex-col md:flex-row md:justify-between md:items-center gap-4 py-6 px-4 lg:px-10 mb-2">
        {/* Title + project switcher: the switcher is the page context, so it
            sits next to the title instead of floating in the middle */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4 min-w-0">
          <h1 className="text-xl font-bold shrink-0">{t(`header.title`)}</h1>
          <span
            className="hidden sm:block w-px h-6 bg-base-300 shrink-0"
            aria-hidden="true"
          ></span>
          {/* Project Switcher: a plain disclosure with a list of buttons.
              No role="menu" — the items are composite (select + rename), which
              doesn't fit the menu pattern's required children and keyboard
              contract (WCAG 4.1.2). Escape closes and restores focus. */}
          <div className="flex items-center gap-2 min-w-0">
            <div
              className="relative"
              ref={projectDropdownRef}
              onKeyDown={(e) =>
                handleDropdownKeyDown(e, projectDropdownOpen, setProjectDropdownOpen)
              }
            >
              <button
                type="button"
                ref={projectTriggerRef}
                className="btn btn-ghost btn-lg normal-case gap-2 px-1 opacity-70 hover:opacity-100"
                aria-expanded={projectDropdownOpen}
                aria-label={`${t("projectSwitcher.ariaLabel", { defaultValue: "Cambia progetto" })}: ${projects.find(p => p.id === currentProjectId)?.name || t("projectSwitcher.selectPrompt", "Select Project")}`}
                onClick={() => setProjectDropdownOpen((v) => !v)}
              >
                <FaFolderOpen className="text-secondary" aria-hidden="true" />
                <span className="max-w-[200px] truncate">
                  {projects.find(p => p.id === currentProjectId)?.name || t("projectSwitcher.selectPrompt", "Select Project")}
                </span>
                <FaChevronDown className="w-3 h-3" aria-hidden="true" />
              </button>
              <ul
                className={`${projectDropdownOpen ? "block" : "hidden"} absolute left-0 top-full z-[20] menu p-2 shadow bg-base-200 rounded-box w-64 border border-base-300 mt-1 max-h-[400px] overflow-y-auto`}
              >
                <li className="px-2 py-1 text-xs text-base-content/70 pointer-events-none">
                  {t(
                    "projectSwitcher.help",
                    "Qui trovi l'elenco dei tuoi grafici, dashboard e file sorgenti dati.",
                  )}
                </li>
                {personalProjects.length > 0 && (
                  <>
                    <li className="menu-title text-base opacity-70">{t("projectSwitcher.personal", "Progetti personali")}</li>
                    {personalProjects.map(project => (
                      <li key={project.id}>
                        <div className="flex items-center justify-between gap-1 group">
                          <button
                            type="button"
                            className={`flex-grow text-left ${currentProjectId === project.id ? "active" : ""}`}
                            aria-current={currentProjectId === project.id ? "true" : undefined}
                            onClick={() => handleSelectProject(project.id)}
                          >
                            {project.name}
                          </button>
                          <button
                            type="button"
                            aria-label={t("projectSwitcher.renameBtn", { name: project.name, defaultValue: `Rinomina progetto ${project.name}` })}
                            title={t("projectSwitcher.renameBtn", { name: project.name, defaultValue: `Rinomina progetto ${project.name}` })}
                            className="btn btn-ghost btn-xs opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 px-1"
                            onClick={(e) => {
                              e.stopPropagation();
                              setProjectToRename(project);
                              setRenameProjectName(project.name);
                              setShowRenameProjectDialog(true);
                            }}
                          >
                            <FaPencil className="w-3 h-3" aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </>
                )}

                {Object.entries(orgsWithProjects).map(([orgId, orgData]) => (
                  <Fragment key={orgId}>
                    <li className="divider my-0 opacity-20" aria-hidden="true"></li>
                    <li className="menu-title text-base opacity-70">{orgData.name}</li>
                    {orgData.projects.map(project => (
                      <li key={project.id}>
                        <div className="flex items-center justify-between gap-1 group">
                          <button
                            type="button"
                            className={`flex-grow text-left ${currentProjectId === project.id ? "active" : ""}`}
                            aria-current={currentProjectId === project.id ? "true" : undefined}
                            onClick={() => handleSelectProject(project.id)}
                          >
                            {project.name}
                          </button>
                          {/* Only allow renaming if owner (implicitly checked by server but UI feedback is good) */}
                          <button
                            type="button"
                            aria-label={t("projectSwitcher.renameBtn", { name: project.name, defaultValue: `Rinomina progetto ${project.name}` })}
                            title={t("projectSwitcher.renameBtn", { name: project.name, defaultValue: `Rinomina progetto ${project.name}` })}
                            className="btn btn-ghost btn-xs opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 px-1"
                            onClick={(e) => {
                              e.stopPropagation();
                              setProjectToRename(project);
                              setRenameProjectName(project.name);
                              setShowRenameProjectDialog(true);
                            }}
                          >
                            <FaPencil className="w-3 h-3" aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </Fragment>
                ))}

                <li className="divider my-1" aria-hidden="true"></li>
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setShowCreateProjectDialog(true);
                      setProjectDropdownOpen(false);
                    }} className="text-primary gap-2">
                    <FaFolderPlus aria-hidden="true" /> {t("projectSwitcher.newBtn", "New Project")}
                  </button>
                </li>
              </ul>

            </div>
          </div>
        </div>
        <div className="flex-shrink-0">
          <div className="flex gap-4">
            {!loading && <button
              type="button"
              className="btn btn-primary"
              onClick={() => setShowCreateNewDialog(true)}
            >
              <span aria-hidden="true">+</span> {t("body.actions.createNew.label", "Crea nuovo")}
            </button>
            }
          </div>
        </div>
      </div>



      <div className="px-4 lg:px-10 pb-8">
        {loading ? (
          <Loading />
        ) : (
          <>
            <section
              aria-labelledby="charts-section-heading"
              className="card border border-base-300 bg-base-100 shadow-md p-6 mb-6"
            >
              <h2
                id="charts-section-heading"
                className="text-lg mb-4 font-normal"
              >
                {t(`header.charts`)}
              </h2>
              <p className="text-base-content/70 -mt-3 mb-4">
                {api.isPublishingEnabled()
                  ? t("header.chartsDescription")
                  : t("header.chartsDescriptionPrivate")}
              </p>

              <div>
                <ChartTable
                  list={list as FieldDataType[]}
                  handleLoadChart={handleLoadChart}
                  handleDeleteChart={handleDeleteChart}
                  canDelete={canDelete}
                  handleDuplicateChart={(item) => requestDuplicate("chart", item)}
                />
              </div>
            </section>
            {/* Sezione nascosta finché non esiste almeno una dashboard */}
            {(dashboardLoading || (dashboardList?.length ?? 0) > 0) && (
              <section
                aria-labelledby="dashboards-section-heading"
                className="card border border-base-300 bg-base-100 shadow-md p-6 mb-6"
              >
                <div>
                  <h2
                    id="dashboards-section-heading"
                    className="text-lg mb-4 font-normal"
                  >
                    {t(`header.dashboards`)}
                  </h2>
                  <p className="text-base-content/70 -mt-3 mb-4">
                    {t(
                      "header.dashboardsDescription",
                      "Le dashboard sono un raccoglitore di più grafici e blocchi di testo in un'unica pagina.",
                    )}
                  </p>
                  {dashboardLoading ? (
                    <Loading />
                  ) : (
                    <DashboardTable
                      list={dashboardList ?? []}
                      canDelete={canDelete}
                      handleDeleteDashboard={(id) =>
                        setPendingDeleteDashboardId(id)
                      }
                      handleDuplicateDashboard={(item) => requestDuplicate("dashboard", item)}
                      handleEditDashboard={(item) =>
                        navigate(ROUTES.editDashboard(item.id ?? ""))
                      }
                      handleViewDashboard={(id) =>
                        navigate(ROUTES.viewDashboard(id))
                      }
                    />
                  )}
                </div>
              </section>
            )}

            {/* Sezione nascosta finché non esiste almeno un file sorgente dati */}
            {(datasourceLoading || datasourceList.length > 0) && (
              <section
                aria-labelledby="datasources-section-heading"
                className="card border border-base-300 bg-base-100 shadow-md p-6 mb-6"
              >
                <div>
                  <h2
                    id="datasources-section-heading"
                    className="text-lg mb-4 font-normal"
                  >
                    {t("header.datasources", "File sorgente dati")}
                  </h2>
                  <p className="text-base-content/70 -mt-3 mb-4">
                    {t(
                      "header.datasourcesDescription",
                      "Elenco dei file CSV o URL utilizzati come sorgente dati, possono essere aggiornati anche tramite API REST.",
                    )}
                  </p>
                  {datasourceLoading ? (
                    <Loading />
                  ) : (
                    <DataSourceTable
                      list={datasourceList}
                      handleDelete={(id) => setPendingDeleteDatasourceId(id)}
                      canDelete={canDelete}
                      handleEdit={(item) =>
                        navigate(ROUTES.editDataSource(item.id))
                      }
                    />
                  )}
                </div>
              </section>
            )}
          </>
        )}
      </div>

      {/* Create New dialog — phase 1: pick a type; phase 2: title and description */}
      <GenericDialog
        toggle={showCreateNewDialog}
        title={t(`modals.createNew.title`)}
        description={
          pendingCreate
            ? t(
                "modals.createNew.details.description",
                "Dai un titolo e, se vuoi, una descrizione. Potrai modificarli anche in seguito.",
              )
            : t(`modals.createNew.description`)
        }
        labels={{
          cancel: pendingCreate
            ? t("modals.createNew.details.back", "Indietro")
            : t(`modals.createNew.labels.cancel`),
          confirm: t("modals.createNew.details.create", "Crea"),
        }}
        confirmCb={
          pendingCreate
            ? () => handleCreateFromDialog(pendingCreate.id, pendingCreate.key)
            : undefined
        }
        confirmDisabled={
          isCreatingNewChart > 0 ||
          (pendingCreate ? needsDescription(pendingCreate.key) && !newItemDescription.trim() : false)
        }
        cancelCb={() => {
          if (pendingCreate && isCreatingNewChart === 0) {
            setPendingCreate(null);
            return;
          }
          closeCreateNewDialog();
        }}
      >
        {pendingCreate ? (
          <div className="flex flex-col gap-2 py-2">
            <span className="badge badge-outline badge-primary self-start">
              {t(`modals.createNew.items.${pendingCreate.key}.label`)}
            </span>
            <label htmlFor="create-item-name" className="label pb-0">
              <span className="label-text font-semibold">
                {t("modals.createNew.details.form.name.label", "Titolo")}
              </span>
            </label>
            <input
              id="create-item-name"
              type="text"
              className="input input-bordered w-full"
              placeholder={generateName(pendingCreate.key)}
              value={newItemName}
              onChange={(e) => setNewItemName(e.target.value)}
              autoFocus
            />
            <label htmlFor="create-item-description" className="label pb-0">
              <span className="label-text font-semibold">
                {needsDescription(pendingCreate.key)
                  ? `${t("modals.createNew.details.form.description.label", "Descrizione")} *`
                  : t("modals.createNew.details.form.description.optionalLabel", "Descrizione (facoltativa)")}
              </span>
            </label>
            {needsDescription(pendingCreate.key) && (
              <p id="create-item-description-hint" className="text-sm text-base-content/70">
                {t("modals.createNew.details.form.description.hint")}
              </p>
            )}
            <textarea
              id="create-item-description"
              rows={3}
              required={needsDescription(pendingCreate.key)}
              aria-required={needsDescription(pendingCreate.key)}
              aria-describedby={needsDescription(pendingCreate.key) ? "create-item-description-hint" : undefined}
              className="textarea textarea-bordered w-full"
              placeholder={t(
                "modals.createNew.details.form.description.placeholder",
                "Aggiungi una descrizione",
              )}
              value={newItemDescription}
              onChange={(e) => setNewItemDescription(e.target.value)}
            />
            {isCreatingNewChart > 0 && (
              <div className="flex justify-center mt-2">
                <span className="loading loading-spinner"></span>
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 py-2">
            {itemTypes.map(({ key, id, icon, label }) => (
              <button
                key={key}
                type="button"
                className="flex flex-col items-center justify-center gap-2 p-6 rounded-xl border-2 border-base-300 hover:border-primary hover:bg-base-200 transition-colors"
                onClick={() => {
                  setNewItemName("");
                  setNewItemDescription("");
                  setPendingCreate({ id, key: key as ItemTypeNames });
                }}
              >
                <span className="">{icon}</span>
                <span className="font-semibold">
                  {t(`modals.createNew.items.${key}.label`, label)}
                </span>
                <span className="text-xs text-base-content/70 text-center leading-snug">
                  {t(`modals.createNew.items.${key}.description`)}
                </span>
              </button>
            ))}
          </div>
        )}
      </GenericDialog>

      {/* Create Project Dialog */}
      <GenericDialog
        toggle={showCreateProjectDialog}
        title={t("modals.createProject.title", "Create New Project")}
        description={t("modals.createProject.description", "Projects help you organize your charts and dashboards.")}
        labels={{ cancel: t("modals.cancel"), confirm: t("modals.createProject.confirm", "Create Project") }}
        confirmCb={handleCreateProject}
        cancelCb={() => setShowCreateProjectDialog(false)}
      >
        <div className="form-control w-full py-2">
          <label htmlFor="create-project-input" className="label">
            <span className="label-text font-semibold">{t("modals.createProject.form.name.label", "Project Name")}</span>
          </label>
          <input
            id="create-project-input"
            type="text"
            className="input input-bordered w-full"
            placeholder={t("modals.createProject.form.name.placeholder", "E.g. Marketing Dashboard")}
            value={newProjectName}
            onChange={(e) => setNewProjectName(e.target.value)}
            autoFocus
          />

          {isCreatingProject && (
            <div className="flex justify-center mt-4">
              <span className="loading loading-spinner"></span>
            </div>
          )}
        </div>
      </GenericDialog>

      {/* Rename Project Dialog */}

      <GenericDialog
        toggle={showRenameProjectDialog}
        title={t("modals.renameProject.title", "Rename Project")}
        description={t("modals.renameProject.description", "Enter a new name for this project.")}
        labels={{ cancel: t("modals.cancel"), confirm: t("modals.renameProject.confirm", "Rename") }}
        confirmCb={handleRenameProject}
        cancelCb={() => setShowRenameProjectDialog(false)}
      >
        <div className="form-control w-full py-2">
          <label htmlFor="rename-project-input" className="label">
            <span className="label-text font-semibold">{t("modals.renameProject.form.name.label", "Project Name")}</span>
          </label>
          <input
            id="rename-project-input"
            type="text"
            className="input input-bordered w-full"
            value={renameProjectName}
            onChange={(e) => setRenameProjectName(e.target.value)}
            autoFocus
          />
          {isRenamingProject && (
            <div className="flex justify-center mt-4">
              <span className="loading loading-spinner"></span>
            </div>
          )}
        </div>
      </GenericDialog>


      {/* Duplicate chart / dashboard: confirm and choose the copy's title */}
      <GenericDialog
        toggle={!!pendingDuplicate}
        title={
          pendingDuplicate?.kind === "dashboard"
            ? t("modals.duplicate.titleDashboard", "Duplica dashboard")
            : t("modals.duplicate.titleChart", "Duplica grafico")
        }
        description={
          pendingDuplicate?.kind === "dashboard"
            ? t("modals.duplicate.descriptionDashboard", {
                name: pendingDuplicate?.source,
                defaultValue:
                  "Verrà creata una copia di «{{name}}» nello stesso progetto, con la stessa disposizione. I grafici restano quelli dell'originale, i blocchi di testo vengono copiati.",
              })
            : t("modals.duplicate.descriptionChart", {
                name: pendingDuplicate?.source,
                defaultValue: "Verrà creata una copia di «{{name}}» nello stesso progetto, con gli stessi dati e la stessa configurazione.",
              })
        }
        labels={{ cancel: t("modals.cancel"), confirm: t("modals.duplicate.confirm", "Duplica") }}
        confirmCb={confirmDuplicate}
        confirmDisabled={!pendingDuplicate?.name.trim() || isDuplicating}
        cancelCb={() => {
          if (!isDuplicating) setPendingDuplicate(null);
        }}
      >
        <form
          className="form-control w-full py-2"
          onSubmit={(e) => {
            e.preventDefault();
            confirmDuplicate();
          }}
        >
          <label htmlFor="duplicate-name-input" className="label">
            <span className="label-text font-semibold">
              {t("modals.duplicate.form.name.label", "Titolo della copia")}
            </span>
          </label>
          <input
            id="duplicate-name-input"
            type="text"
            required
            maxLength={255}
            className="input input-bordered w-full"
            value={pendingDuplicate?.name ?? ""}
            onChange={(e) =>
              setPendingDuplicate((prev) => (prev ? { ...prev, name: e.target.value } : prev))
            }
          />
          {isDuplicating && (
            <div className="flex justify-center mt-4">
              <span className="loading loading-spinner" aria-hidden="true"></span>
            </div>
          )}
        </form>
      </GenericDialog>

      <GenericDialog
        toggle={!!pendingDeleteId}
        title={t(`body.confirms.deleteChart.label`)}
        description={t("modals.irreversible", "Questa azione non può essere annullata.")}
        labels={{ cancel: t(`modals.cancel`), confirm: t(`modals.confirm`) }}
        confirmCb={confirmDeleteChart}
        cancelCb={() => setPendingDeleteId(null)}
      >
        <div></div>
      </GenericDialog>


      <GenericDialog
        toggle={!!pendingDeleteDashboardId}
        title={t("modals.deleteDashboard.title", "Elimina dashboard")}
        description={t("modals.irreversible", "Questa azione non può essere annullata.")}
        labels={{ cancel: t(`modals.cancel`), confirm: t(`modals.confirm`) }}
        confirmCb={() => {
          if (!pendingDeleteDashboardId) return;
          api
            .deleteDashaboard(pendingDeleteDashboardId)
            .then(() => fetchDashboards())
            .then(() => toast.success(t("toasts.dashboardDeleted", "Dashboard eliminata")))
            .catch((error) => {
              console.error(error);
              toast.error(t("toasts.dashboardDeleteError", "Errore durante l'eliminazione della dashboard"));
            })
            .finally(() => setPendingDeleteDashboardId(null));
        }}
        cancelCb={() => setPendingDeleteDashboardId(null)}
      >
        <div></div>
      </GenericDialog>

      <GenericDialog
        toggle={!!pendingDeleteDatasourceId}
        title={t("modals.deleteDataSource.title", "Elimina sorgente dati")}
        description={t("modals.irreversible", "Questa azione non può essere annullata.")}
        labels={{ cancel: t(`modals.cancel`), confirm: t(`modals.confirm`) }}
        confirmCb={() => {
          if (!pendingDeleteDatasourceId) return;
          api
            .deleteDatasource(pendingDeleteDatasourceId)
            .then(() => fetchDatasources())
            .then(() => toast.success(t("toasts.datasourceDeleted", "Sorgente dati eliminata")))
            .catch((error) => {
              console.error(error);
              toast.error(t("toasts.datasourceDeleteError", "Errore durante l'eliminazione della sorgente dati"));
            })
            .finally(() => setPendingDeleteDatasourceId(null));
        }}
        cancelCb={() => setPendingDeleteDatasourceId(null)}
      >
        <div></div>
      </GenericDialog>
    </Layout>
  );
}

export default Home;
