import "./style.css";
import { presets } from "./data/presets.js";
import {
  optimizeFunctionality,
  optimizeLabels,
  optimizeLayout,
  optimizeMenu,
} from "./lib/optimizers.js";

const app = document.querySelector("#app");

const toolMeta = {
  functionality: {
    title: "Functionality Selection",
    short: "Feature portfolio search",
    note: "Paper Section VI-A: select a subset of functions with usefulness, satisfaction, ease-of-use, and profit tradeoffs.",
  },
  labels: {
    title: "Label Selection",
    short: "Command naming search",
    note: "Paper Section VI-B: assign labels that jointly minimize memorability cost, typing effort, and inconsistency.",
  },
  menu: {
    title: "Menu Optimization",
    short: "Linear and grid menus",
    note: "Paper Section VI-E: arrange commands to reduce access cost while keeping associated items nearby.",
  },
  layout: {
    title: "Grid Layout Optimization",
    short: "Wireframe search on a grid",
    note: "Paper Section VI-F: discretized rectangular placement with overlap constraints, proximity, and ordering goals.",
  },
};

const state = {
  activeTool: "functionality",
  selectedPreset: Object.fromEntries(
    Object.entries(presets).map(([tool, items]) => [tool, items[0].id]),
  ),
  weights: Object.fromEntries(
    Object.entries(presets).map(([tool, items]) => [tool, { ...items[0].weights }]),
  ),
  menuMode: "linear",
};

function clamp(value) {
  return Number.parseFloat(value).toFixed(2);
}

function titleCase(text) {
  return text
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, (char) => char.toUpperCase())
    .trim();
}

function currentPreset(tool) {
  return presets[tool].find((preset) => preset.id === state.selectedPreset[tool]) ?? presets[tool][0];
}

function activeResult() {
  const tool = state.activeTool;
  const preset = currentPreset(tool);
  const weights = state.weights[tool];

  if (tool === "functionality") {
    return optimizeFunctionality(preset, weights);
  }
  if (tool === "labels") {
    return optimizeLabels(preset, weights);
  }
  if (tool === "menu") {
    return optimizeMenu(preset, weights, state.menuMode);
  }
  return optimizeLayout(preset, weights);
}

function renderWeightControls(tool, preset) {
  return Object.entries(state.weights[tool])
    .map(
      ([key, value]) => `
        <label class="stat-card flex flex-col gap-3">
          <div class="flex items-center justify-between gap-4">
            <span class="text-sm font-medium text-stone-100">${titleCase(key)}</span>
            <span class="text-xs tracking-[0.18em] text-stone-400 uppercase">${clamp(value)}</span>
          </div>
          <input
            class="range-track w-full"
            type="range"
            min="0"
            max="1"
            step="0.01"
            value="${value}"
            data-action="weight"
            data-tool="${tool}"
            data-key="${key}"
            aria-label="${titleCase(key)} weight"
          />
        </label>
      `,
    )
    .join("");
}

function renderPresetSummary(tool, preset) {
  const dimensions =
    tool === "functionality"
      ? `${preset.features.length} features`
      : tool === "labels"
        ? `${preset.commands.length} commands`
        : tool === "menu"
          ? `${preset.commands.length} commands`
          : `${preset.elements.length} layout elements`;

  return `
    <div class="flex flex-wrap items-center gap-3">
      <span class="chip">${dimensions}</span>
      <span class="chip">${preset.description}</span>
    </div>
  `;
}

function renderFunctionality(result, preset) {
  const selectedIds = result.best.selectedIds;
  return `
    <div class="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
      <section class="solution-card">
        <div class="flex items-start justify-between gap-4">
          <div>
            <p class="chip mb-3">Best subset</p>
            <h3 class="text-2xl font-semibold">${clamp(result.best.score)} weighted score</h3>
            <p class="mt-2 max-w-2xl text-sm leading-6 text-stone-300">
              This scalarized solution follows the paper’s multi-objective feature selection framing, with usefulness spillovers and dependency regret folded into the utility term.
            </p>
          </div>
          <div class="stat-card text-right">
            <div class="text-xs uppercase tracking-[0.18em] text-stone-400">Search space</div>
            <div class="mt-2 text-2xl font-semibold">${result.explored}</div>
          </div>
        </div>
        <div class="mt-6 flex flex-wrap gap-3">
          ${preset.features
            .map(
              (feature) => `
                <span class="feature-pill" data-selected="${selectedIds.has(feature.id)}">
                  ${feature.name}
                </span>
              `,
            )
            .join("")}
        </div>
        <div class="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          ${Object.entries(result.best.components)
            .map(
              ([key, value]) => `
                <div class="stat-card">
                  <div class="text-xs uppercase tracking-[0.18em] text-stone-400">${titleCase(key)}</div>
                  <div class="mt-2 text-2xl font-semibold">${clamp(value)}</div>
                </div>
              `,
            )
            .join("")}
        </div>
        ${
          result.best.dependencies.length
            ? `
              <div class="mt-6 rounded-2xl border border-amber-300/20 bg-amber-400/8 p-4 text-sm text-amber-100">
                ${result.best.dependencies
                  .map(
                    (dependency) =>
                      `${dependency.featureName} is selected without ${dependency.dependsOnName} (regret ${dependency.regret}).`,
                  )
                  .join(" ")}
              </div>
            `
            : ""
        }
      </section>
      <section class="solution-card">
        <p class="chip mb-3">Near-optimal alternatives</p>
        <div class="space-y-4">
          ${result.alternatives
            .map(
              (solution) => `
                <article class="rounded-2xl border border-white/8 bg-white/3 p-4">
                  <div class="flex items-center justify-between gap-4">
                    <h4 class="font-medium text-stone-100">${clamp(solution.score)}</h4>
                    <span class="text-xs uppercase tracking-[0.18em] text-stone-400">${solution.selected.length} features</span>
                  </div>
                  <p class="mt-3 text-sm text-stone-300">${solution.selected.map((feature) => feature.name).join(", ")}</p>
                </article>
              `,
            )
            .join("")}
        </div>
      </section>
    </div>
  `;
}

function renderLabels(result) {
  return `
    <div class="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
      <section class="solution-card">
        <div class="flex items-start justify-between gap-4">
          <div>
            <p class="chip mb-3">Best naming system</p>
            <h3 class="text-2xl font-semibold">${clamp(result.best.cost)} total cost</h3>
            <p class="mt-2 max-w-2xl text-sm leading-6 text-stone-300">
              Lower is better. The browser solver exhaustively tests all label combinations and scores memorability, typing time, and cross-command consistency together.
            </p>
          </div>
          <div class="stat-card text-right">
            <div class="text-xs uppercase tracking-[0.18em] text-stone-400">Combinations</div>
            <div class="mt-2 text-2xl font-semibold">${result.explored}</div>
          </div>
        </div>
        <div class="mt-6 overflow-hidden rounded-3xl border border-white/8">
          <table class="min-w-full text-left text-sm">
            <thead class="bg-white/6 text-stone-300">
              <tr>
                <th class="px-4 py-3 font-medium">Command</th>
                <th class="px-4 py-3 font-medium">Chosen label</th>
                <th class="px-4 py-3 font-medium">Style</th>
              </tr>
            </thead>
            <tbody>
              ${result.best.assignments
                .map(
                  ({ command, label }) => `
                    <tr class="border-t border-white/8">
                      <td class="px-4 py-3 text-stone-200">${command.name}</td>
                      <td class="px-4 py-3 font-medium text-stone-100">${label.text}</td>
                      <td class="px-4 py-3 text-stone-400">${label.style}</td>
                    </tr>
                  `,
                )
                .join("")}
            </tbody>
          </table>
        </div>
        <div class="mt-6 grid gap-4 md:grid-cols-3">
          ${Object.entries(result.best.components)
            .map(
              ([key, value]) => `
                <div class="stat-card">
                  <div class="text-xs uppercase tracking-[0.18em] text-stone-400">${titleCase(key)}</div>
                  <div class="mt-2 text-2xl font-semibold">${clamp(value)}</div>
                </div>
              `,
            )
            .join("")}
        </div>
      </section>
      <section class="solution-card">
        <p class="chip mb-3">Close contenders</p>
        <div class="space-y-4">
          ${result.alternatives
            .map(
              (solution) => `
                <article class="rounded-2xl border border-white/8 bg-white/3 p-4">
                  <div class="flex items-center justify-between gap-4">
                    <h4 class="font-medium text-stone-100">${clamp(solution.cost)}</h4>
                    <span class="text-xs uppercase tracking-[0.18em] text-stone-400">${solution.assignments.length} labels</span>
                  </div>
                  <p class="mt-3 text-sm text-stone-300">
                    ${solution.assignments.map(({ label }) => label.text).join(" / ")}
                  </p>
                </article>
              `,
            )
            .join("")}
        </div>
      </section>
    </div>
  `;
}

function renderMenu(result, preset) {
  const modeLabel = state.menuMode === "linear" ? "Linear list" : `${preset.grid.cols}-column grid`;
  const bestOrdering = result.best.ordering;
  const rows =
    state.menuMode === "linear"
      ? bestOrdering.length
      : Math.ceil(bestOrdering.length / preset.grid.cols);
  const cols = state.menuMode === "linear" ? 1 : preset.grid.cols;

  return `
    <div class="grid gap-6 xl:grid-cols-[1fr_0.92fr]">
      <section class="solution-card">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p class="chip mb-3">Best ${modeLabel.toLowerCase()}</p>
            <h3 class="text-2xl font-semibold">${clamp(result.best.cost)} total cost</h3>
            <p class="mt-2 max-w-2xl text-sm leading-6 text-stone-300">
              The objective combines access cost from the entry point with a grouping penalty for semantically related commands placed far apart.
            </p>
          </div>
          <div class="flex items-center gap-3">
            <label class="text-xs uppercase tracking-[0.18em] text-stone-400" for="menu-mode">Layout mode</label>
            <select
              id="menu-mode"
              class="rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-stone-100"
              data-action="menu-mode"
            >
              <option value="linear" ${state.menuMode === "linear" ? "selected" : ""}>Linear</option>
              <option value="grid" ${state.menuMode === "grid" ? "selected" : ""}>Grid</option>
            </select>
          </div>
        </div>
        <div
          class="mt-6 grid gap-3"
          style="grid-template-columns: repeat(${cols}, minmax(0, 1fr));"
        >
          ${bestOrdering
            .map(
              (command) => `
                <div class="menu-cell">
                  <span>${command.name}</span>
                </div>
              `,
            )
            .join("")}
        </div>
        <div class="mt-6 grid gap-4 md:grid-cols-2">
          ${Object.entries(result.best.components)
            .map(
              ([key, value]) => `
                <div class="stat-card">
                  <div class="text-xs uppercase tracking-[0.18em] text-stone-400">${titleCase(key)}</div>
                  <div class="mt-2 text-2xl font-semibold">${clamp(value)}</div>
                </div>
              `,
            )
            .join("")}
        </div>
        <div class="mt-6 text-sm text-stone-400">
          Search explored <span class="font-medium text-stone-200">${result.explored}</span> full permutations.
        </div>
      </section>
      <section class="solution-card">
        <p class="chip mb-3">Alternative orderings</p>
        <div class="space-y-4">
          ${result.alternatives
            .map(
              (solution) => `
                <article class="rounded-2xl border border-white/8 bg-white/3 p-4">
                  <div class="flex items-center justify-between gap-4">
                    <h4 class="font-medium text-stone-100">${clamp(solution.cost)}</h4>
                    <span class="text-xs uppercase tracking-[0.18em] text-stone-400">${modeLabel}</span>
                  </div>
                  <p class="mt-3 text-sm text-stone-300">
                    ${solution.ordering.map((command) => command.name).join(" → ")}
                  </p>
                </article>
              `,
            )
            .join("")}
        </div>
      </section>
    </div>
  `;
}

function renderLayout(result, preset) {
  return `
    <div class="grid gap-6 xl:grid-cols-[1fr_0.95fr]">
      <section class="solution-card">
        <div class="flex items-start justify-between gap-4">
          <div>
            <p class="chip mb-3">Best wireframe</p>
            <h3 class="text-2xl font-semibold">${clamp(result.best.cost)} weighted cost</h3>
            <p class="mt-2 max-w-2xl text-sm leading-6 text-stone-300">
              This discretized search uses placement rectangles on a fixed grid, rejects overlap, and scores proximity, compactness, ordering, and alignment.
            </p>
          </div>
          <div class="stat-card text-right">
            <div class="text-xs uppercase tracking-[0.18em] text-stone-400">Feasible layouts</div>
            <div class="mt-2 text-2xl font-semibold">${result.explored}</div>
          </div>
        </div>
        <div
          class="layout-grid mt-6"
          style="grid-template-columns: repeat(${preset.grid.cols}, minmax(0, 1fr)); grid-template-rows: repeat(${preset.grid.rows}, minmax(72px, 1fr));"
        >
          ${result.best.placements
            .map(
              (placement) => `
                <div
                  class="layout-item"
                  style="grid-column: ${placement.x + 1} / span ${placement.w}; grid-row: ${placement.y + 1} / span ${placement.h};"
                >
                  <span class="layout-mini">${placement.w}×${placement.h}</span>
                  <div>
                    <div class="text-lg font-semibold">${placement.name}</div>
                    <div class="text-xs text-stone-200/80">(${placement.x + 1}, ${placement.y + 1})</div>
                  </div>
                </div>
              `,
            )
            .join("")}
        </div>
        <div class="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          ${Object.entries(result.best.components)
            .map(
              ([key, value]) => `
                <div class="stat-card">
                  <div class="text-xs uppercase tracking-[0.18em] text-stone-400">${titleCase(key)}</div>
                  <div class="mt-2 text-2xl font-semibold">${clamp(value)}</div>
                </div>
              `,
            )
            .join("")}
        </div>
      </section>
      <section class="solution-card">
        <p class="chip mb-3">Alternative layouts</p>
        <div class="space-y-4">
          ${result.alternatives
            .map(
              (solution) => `
                <article class="rounded-2xl border border-white/8 bg-white/3 p-4">
                  <div class="flex items-center justify-between gap-4">
                    <h4 class="font-medium text-stone-100">${clamp(solution.cost)}</h4>
                    <span class="text-xs uppercase tracking-[0.18em] text-stone-400">${solution.placements.length} blocks</span>
                  </div>
                  <p class="mt-3 text-sm text-stone-300">
                    ${solution.placements.map((placement) => `${placement.name}@${placement.x + 1},${placement.y + 1}`).join(" · ")}
                  </p>
                </article>
              `,
            )
            .join("")}
        </div>
      </section>
    </div>
  `;
}

function renderActivePanel(tool, preset, result) {
  if (tool === "functionality") {
    return renderFunctionality(result, preset);
  }
  if (tool === "labels") {
    return renderLabels(result);
  }
  if (tool === "menu") {
    return renderMenu(result, preset);
  }
  return renderLayout(result, preset);
}

function render() {
  const tool = state.activeTool;
  const preset = currentPreset(tool);
  const result = activeResult();

  app.innerHTML = `
    <main class="page-shell">
      <header class="glass-panel-strong rounded-[2rem] p-6 md:p-8">
        <div class="grid gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-end">
          <div>
            <span class="chip">Combinatorial Optimization Lab</span>
            <h1 class="mt-4 max-w-4xl text-4xl font-semibold tracking-tight text-stone-50 md:text-6xl">
              Browser implementations of representative GUI design algorithms from the paper.
            </h1>
            <p class="mt-5 max-w-3xl text-base leading-7 text-stone-300 md:text-lg">
              This demo translates a survey paper into a lightweight web app built with vanilla JavaScript, HTML, and Tailwind. Each module exposes one optimization problem family and solves a small instance directly in the browser.
            </p>
          </div>
          <div class="grid gap-3 md:grid-cols-2">
            <div class="stat-card">
              <div class="text-xs uppercase tracking-[0.18em] text-stone-400">Paper source</div>
              <p class="mt-3 text-sm leading-6 text-stone-200">
                Oulasvirta et al., <span class="italic">Combinatorial Optimization of Graphical User Interface Designs</span>, Proceedings of the IEEE, March 2020.
              </p>
            </div>
            <div class="stat-card">
              <div class="text-xs uppercase tracking-[0.18em] text-stone-400">Implementation stance</div>
              <p class="mt-3 text-sm leading-6 text-stone-200">
                Exact search for small instances where possible, plus scalarized multi-objective scoring for interactive exploration.
              </p>
            </div>
          </div>
        </div>
      </header>

      <section class="mt-6 grid gap-6 xl:grid-cols-[320px_1fr]">
        <aside class="glass-panel rounded-[2rem] p-4 md:p-5">
          <div class="mb-5">
            <div class="text-xs uppercase tracking-[0.18em] text-stone-400">Algorithms</div>
            <p class="mt-2 text-sm leading-6 text-stone-300">
              The paper is a survey, so this app implements four representative task families rather than every historical method it cites.
            </p>
          </div>
          <nav class="space-y-3">
            ${Object.entries(toolMeta)
              .map(
                ([key, value]) => `
                  <button class="nav-button" data-action="switch-tool" data-tool="${key}" data-active="${key === tool}">
                    <span>
                      <span class="block text-base font-medium text-stone-100">${value.title}</span>
                      <span class="mt-1 block text-sm leading-5 text-stone-400">${value.short}</span>
                    </span>
                    <span class="text-xs uppercase tracking-[0.18em] text-stone-500">${key === tool ? "live" : "open"}</span>
                  </button>
                `,
              )
              .join("")}
          </nav>
          <div class="mt-5 rounded-3xl border border-white/8 bg-white/3 p-4">
            <div class="text-xs uppercase tracking-[0.18em] text-stone-400">Reference note</div>
            <p class="mt-3 text-sm leading-6 text-stone-300">${toolMeta[tool].note}</p>
          </div>
        </aside>

        <section class="glass-panel rounded-[2rem] p-5 md:p-6">
          <div class="flex flex-col gap-6">
            <div class="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
              <div>
                <p class="chip mb-3">${toolMeta[tool].title}</p>
                <h2 class="text-3xl font-semibold tracking-tight">${preset.name}</h2>
                <div class="mt-4">${renderPresetSummary(tool, preset)}</div>
              </div>
              <div class="flex flex-wrap items-end gap-3">
                <label class="flex min-w-60 flex-col gap-2">
                  <span class="text-xs uppercase tracking-[0.18em] text-stone-400">Preset</span>
                  <select
                    class="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-stone-100"
                    data-action="preset"
                    data-tool="${tool}"
                  >
                    ${presets[tool]
                      .map(
                        (item) => `
                          <option value="${item.id}" ${item.id === preset.id ? "selected" : ""}>
                            ${item.name}
                          </option>
                        `,
                      )
                      .join("")}
                  </select>
                </label>
              </div>
            </div>

            <section>
              <div class="mb-3 text-xs uppercase tracking-[0.18em] text-stone-400">Objective weights</div>
              <div class="grid gap-4 md:grid-cols-2 2xl:grid-cols-4">
                ${renderWeightControls(tool, preset)}
              </div>
            </section>

            ${renderActivePanel(tool, preset, result)}
          </div>
        </section>
      </section>

      <footer class="mt-6 pb-4 text-sm text-stone-400">
        Source paper:
        <a class="subtle-link underline decoration-white/15 underline-offset-4" href="https://doi.org/10.1109/JPROC.2020.2969687" target="_blank" rel="noreferrer">
          DOI 10.1109/JPROC.2020.2969687
        </a>
      </footer>
    </main>
  `;

  bindEvents();
}

function bindEvents() {
  app.querySelectorAll("[data-action='switch-tool']").forEach((button) => {
    button.addEventListener("click", () => {
      state.activeTool = button.dataset.tool;
      render();
    });
  });

  app.querySelectorAll("[data-action='preset']").forEach((select) => {
    select.addEventListener("change", (event) => {
      const tool = event.currentTarget.dataset.tool;
      const preset = presets[tool].find((item) => item.id === event.currentTarget.value);
      state.selectedPreset[tool] = event.currentTarget.value;
      state.weights[tool] = { ...preset.weights };
      render();
    });
  });

  app.querySelectorAll("[data-action='weight']").forEach((input) => {
    input.addEventListener("input", (event) => {
      const tool = event.currentTarget.dataset.tool;
      const key = event.currentTarget.dataset.key;
      state.weights[tool][key] = Number(event.currentTarget.value);
      render();
    });
  });

  const menuMode = app.querySelector("[data-action='menu-mode']");
  if (menuMode) {
    menuMode.addEventListener("change", (event) => {
      state.menuMode = event.currentTarget.value;
      render();
    });
  }
}

render();
