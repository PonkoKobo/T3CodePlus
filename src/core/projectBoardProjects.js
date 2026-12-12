// Read the same project list the renderer uses for the sidebar.
let nativeProjects;

async function loadProjectsRegistry() {
  const assets = [
    ...Array.from(document.querySelectorAll('script[type="module"][src], link[rel="modulepreload"][href]'),
      (element) => element.src || element.href),
    ...performance.getEntriesByType("resource").map(({ name }) => name),
  ].map((href) => new URL(href, location.href)).filter((url) =>
    url.protocol === location.protocol && url.host === location.host);
  const moduleUrl = (chunk, fallback) => {
    const pattern = new RegExp(`^/assets/${chunk}-[\\w-]+\\.js$`);
    const shippedPath = `/assets/${fallback}`;
    return (assets.find(({ pathname }) => pathname === shippedPath) ??
      assets.find(({ pathname }) => pattern.test(pathname)) ?? new URL(shippedPath, location.href)).href;
  };
  const current = assets.some(({ pathname }) => pathname === "/assets/index-Cs_UnV4T.js" ||
    pathname === "/assets/main-BhaM5q58.js" || pathname === "/assets/collapsible-DDFZ63O2.js");
  const updated = assets.some(({ pathname }) => pathname === "/assets/issuePresentation-B5GmOMfm.js");
  let modules = [moduleUrl("entities", "entities-Cv_YurUT.js"), moduleUrl("utils", "utils-BRWZdN09.js")];
  let bindings = { registry: "Lu", runCommand: "Hf", executeQuery: "Ff" };
  if (current) {
    modules = ["/assets/collapsible-DDFZ63O2.js", "/assets/diffRendering-DymrpUg7.js"];
    bindings = { registry: "AC", runCommand: "pT", executeQuery: "sT" };
  } else if (updated) {
    modules = [moduleUrl("issuePresentation", "issuePresentation-B5GmOMfm.js"), moduleUrl("button", "button-Dbe1jNP_.js")];
    bindings = { registry: "Vd", runCommand: "Ip", executeQuery: "Op" };
  }
  // Electron can omit static imports from Resource Timing. Use the shipped filenames as fallbacks.
  const [entities, utils] = await Promise.all(modules.map((url) => import(url)));
  const projectList = Object.values(entities).find((value) =>
    value?.projectsAtom && typeof value?.projectAtom === "function");
  const registry = utils[bindings.registry];
  if (!projectList || typeof registry?.get !== "function") {
    throw new Error("Couldn’t find T3 Code’s project list.");
  }
  const getProjects = () => registry.get(projectList.projectsAtom).filter(project => !project.isScratch && !project.archivedAt);
  return {
    getProjects,
    // 0.1.15 also exports the project's native grouping function. Derive all three key variants
    // so a collapsed sidebar and clients with different grouping options can resolve the same IDs.
    shortcutGroups() {
      if (!current || typeof entities.Uf !== "function") return [];
      const projects = getProjects();
      try {
        return ["repository","repository_path","separate"].flatMap(sidebarProjectGroupingMode =>
          entities.Uf({ projects, settings:{ sidebarProjectGroupingMode } }));
      } catch { return []; } // Rendered sidebar groups remain available.
    },
    workspace({ environmentId, workspaceRoot: cwd }) {
      const files = Object.values(entities).find((value) => typeof value?.readFile === "function" &&
        typeof value?.listEntries === "function" && typeof value?.writeFile?.run === "function");
      const runCommand = utils[bindings.runCommand];
      const executeQuery = utils[bindings.executeQuery];
      if (!files || typeof runCommand !== "function" || typeof executeQuery !== "function") {
        throw new Error("This T3 Code client does not expose its workspace editor.");
      }
      const options = () => ({ signal: AbortSignal.timeout(12_000), reportFailure: false, reportDefect: false });
      async function query(atom) {
        const result = await executeQuery(registry, atom, { ...options(), refresh: true });
        if (result._tag !== "Success") throw new Error("T3 Code could not read the project folder.");
        return result.value;
      }
      return {
        read: (relativePath) => query(files.readFile({ environmentId, input: { cwd, relativePath, allowMissing: true } })),
        list: (directoryPath) => query(files.listEntries({ environmentId, input: { cwd, directoryPath } })),
        async write(relativePath, contents) {
          const result = await runCommand(registry, files.writeFile, { environmentId, input: { cwd, relativePath, contents } }, options());
          if (result._tag !== "Success") throw new Error("T3 Code could not write to the project folder.");
        },
      };
    },
  };
}

export function loadBoardProjects() {
  nativeProjects ??= loadProjectsRegistry().catch((error) => {
    nativeProjects = null;
    throw error;
  });
  return nativeProjects;
}

export async function listBoardProjects() {
  const { getProjects } = await loadBoardProjects();
  return getProjects();
}
