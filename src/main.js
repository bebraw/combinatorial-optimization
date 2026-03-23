import "./style.css";
import { presets } from "./data/presets.js";
import {
  inferResponsiveLayout,
  optimizeFunctionality,
  optimizeForagingMenu,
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
  foragingMenu: {
    title: "Foraging Menus",
    short: "2021 hierarchical menu search",
    note: "Related paper: Dayama et al., Foraging-based Optimization of Menu Systems, July 2021. This module adds hierarchical tabs and groups guided by information-scent heuristics.",
  },
  layout: {
    title: "Grid Layout Optimization",
    short: "Wireframe search on a grid",
    note: "Paper Section VI-F: discretized rectangular placement with overlap constraints, proximity, and ordering goals.",
  },
  reverseOrc: {
    title: "ReverseORC",
    short: "2021 responsive rule inference",
    note: "Related paper: Jiang et al., ReverseORC, CHI 2021. This module infers breakpoints, wrapping, and optional elements from sampled layouts.",
  },
};

const state = {
  activeTool: "functionality",
  selectedPreset: Object.fromEntries(
    Object.entries(presets).map(([tool, items]) => [tool, items[0].id]),
  ),
  selectedSolution: Object.fromEntries(
    Object.entries(presets).map(([tool]) => [tool, 0]),
  ),
  weights: Object.fromEntries(
    Object.entries(presets).map(([tool, items]) => [tool, { ...items[0].weights }]),
  ),
  menuMode: "linear",
  previewWidth: 640,
};

let activePanelFrame = 0;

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
  if (tool === "foragingMenu") {
    return optimizeForagingMenu(preset, weights);
  }
  if (tool === "layout") {
    return optimizeLayout(preset, weights);
  }
  return inferResponsiveLayout(preset, state.previewWidth);
}

function renderWeightControls(tool, preset) {
  const entries = Object.entries(state.weights[tool]);
  if (entries.length === 0) {
    return `
      <div class="stat-card md:col-span-2 2xl:col-span-4">
        <div class="text-sm leading-6 text-stone-300">
          This module is inference-based, so there are no objective weights to tune.
        </div>
      </div>
    `;
  }

  return entries
    .map(
      ([key, value]) => `
        <label class="stat-card flex flex-col gap-3">
          <div class="flex items-center justify-between gap-4">
            <span class="text-sm font-medium text-stone-100">${titleCase(key)}</span>
            <span
              class="text-xs tracking-[0.18em] text-stone-400 uppercase"
              data-weight-display="${tool}:${key}"
            >${clamp(value)}</span>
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
          : tool === "foragingMenu"
            ? `${preset.commands.length} hierarchical commands`
            : tool === "layout"
              ? `${preset.elements.length} layout elements`
              : `${preset.samples.length} sampled widths`;

  return `
    <div class="flex flex-wrap items-center gap-3">
      <span class="chip">${dimensions}</span>
      <span class="chip">${preset.description}</span>
    </div>
  `;
}

function getSolutionSelection(tool, result) {
  const solutions = [result.best, ...result.alternatives].filter(Boolean);
  const selectedIndex = Math.min(
    state.selectedSolution[tool] ?? 0,
    Math.max(0, solutions.length - 1),
  );
  return {
    solutions,
    selected: solutions[selectedIndex],
    selectedIndex,
  };
}

function renderSelectableSolutions(tool, selection, formatter) {
  return selection.solutions
    .map((solution, index) =>
      formatter(solution, index, {
        isSelected: index === selection.selectedIndex,
        isBest: index === 0,
      }),
    )
    .join("");
}

function renderFunctionality(result, preset) {
  const selection = getSolutionSelection("functionality", result);
  const active = selection.selected;
  const selectedIds = active.selectedIds;
  return `
    <div class="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
      <section class="solution-card">
        <div class="flex items-start justify-between gap-4">
          <div>
            <p class="chip mb-3">Active subset</p>
            <h3 class="text-2xl font-semibold">${clamp(active.score)} weighted score</h3>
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
          ${Object.entries(active.components)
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
          active.dependencies.length
            ? `
              <div class="mt-6 rounded-2xl border border-amber-300/20 bg-amber-400/8 p-4 text-sm text-amber-100">
                ${active.dependencies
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
        <p class="chip mb-3">Choose candidate</p>
        <div class="space-y-4">
          ${renderSelectableSolutions(
            "functionality",
            selection,
            (solution, index, meta) => `
                <button
                  class="w-full rounded-2xl border p-4 text-left transition ${meta.isSelected ? "border-amber-300/40 bg-amber-300/10" : "border-white/8 bg-white/3 hover:border-amber-300/30 hover:bg-amber-300/6"}"
                  data-action="select-solution"
                  data-tool="functionality"
                  data-index="${index}"
                >
                  <div class="flex items-center justify-between gap-4">
                    <h4 class="font-medium text-stone-100">${clamp(solution.score)}</h4>
                    <span class="text-xs uppercase tracking-[0.18em] text-stone-400">${meta.isSelected ? "current" : meta.isBest ? "best" : `alt ${index}`}</span>
                  </div>
                  <p class="mt-3 text-sm text-stone-300">${solution.selected.map((feature) => feature.name).join(", ")}</p>
                </button>
              `,
          )}
        </div>
      </section>
    </div>
  `;
}

function renderLabels(result) {
  const selection = getSolutionSelection("labels", result);
  const active = selection.selected;
  return `
    <div class="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
      <section class="solution-card">
        <div class="flex items-start justify-between gap-4">
          <div>
            <p class="chip mb-3">Active naming system</p>
            <h3 class="text-2xl font-semibold">${clamp(active.cost)} total cost</h3>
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
              ${active.assignments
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
          ${Object.entries(active.components)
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
        <p class="chip mb-3">Choose candidate</p>
        <div class="space-y-4">
          ${renderSelectableSolutions(
            "labels",
            selection,
            (solution, index, meta) => `
                <button
                  class="w-full rounded-2xl border p-4 text-left transition ${meta.isSelected ? "border-amber-300/40 bg-amber-300/10" : "border-white/8 bg-white/3 hover:border-amber-300/30 hover:bg-amber-300/6"}"
                  data-action="select-solution"
                  data-tool="labels"
                  data-index="${index}"
                >
                  <div class="flex items-center justify-between gap-4">
                    <h4 class="font-medium text-stone-100">${clamp(solution.cost)}</h4>
                    <span class="text-xs uppercase tracking-[0.18em] text-stone-400">${meta.isSelected ? "current" : meta.isBest ? "best" : `alt ${index}`}</span>
                  </div>
                  <p class="mt-3 text-sm text-stone-300">
                    ${solution.assignments.map(({ label }) => label.text).join(" / ")}
                  </p>
                </button>
              `,
          )}
        </div>
      </section>
    </div>
  `;
}

function renderMenu(result, preset) {
  const selection = getSolutionSelection("menu", result);
  const active = selection.selected;
  const modeLabel = state.menuMode === "linear" ? "Linear list" : `${preset.grid.cols}-column grid`;
  const bestOrdering = active.ordering;
  const cols = state.menuMode === "linear" ? 1 : preset.grid.cols;

  return `
    <div class="grid gap-6 xl:grid-cols-[1fr_0.92fr]">
      <section class="solution-card">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p class="chip mb-3">Active ${modeLabel.toLowerCase()}</p>
            <h3 class="text-2xl font-semibold">${clamp(active.cost)} total cost</h3>
            <p class="mt-2 max-w-2xl text-sm leading-6 text-stone-300">
              The objective combines access cost from the entry point with a grouping penalty for semantically related commands placed far apart.
            </p>
          </div>
          <div class="stat-card text-right">
            <div class="text-xs uppercase tracking-[0.18em] text-stone-400">Mode</div>
            <div class="mt-2 text-lg font-semibold">${modeLabel}</div>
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
          ${Object.entries(active.components)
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
        <p class="chip mb-3">Choose candidate</p>
        <div class="space-y-4">
          ${renderSelectableSolutions(
            "menu",
            selection,
            (solution, index, meta) => `
                <button
                  class="w-full rounded-2xl border p-4 text-left transition ${meta.isSelected ? "border-amber-300/40 bg-amber-300/10" : "border-white/8 bg-white/3 hover:border-amber-300/30 hover:bg-amber-300/6"}"
                  data-action="select-solution"
                  data-tool="menu"
                  data-index="${index}"
                >
                  <div class="flex items-center justify-between gap-4">
                    <h4 class="font-medium text-stone-100">${clamp(solution.cost)}</h4>
                    <span class="text-xs uppercase tracking-[0.18em] text-stone-400">${meta.isSelected ? "current" : meta.isBest ? "best" : `alt ${index}`}</span>
                  </div>
                  <p class="mt-3 text-sm text-stone-300">
                    ${solution.ordering.map((command) => command.name).join(" → ")}
                  </p>
                </button>
              `,
          )}
        </div>
      </section>
    </div>
  `;
}

function renderForagingMenu(result) {
  const selection = getSolutionSelection("foragingMenu", result);
  const active = selection.selected;
  return `
    <div class="grid gap-6 xl:grid-cols-[1fr_0.92fr]">
      <section class="solution-card">
        <div class="flex items-start justify-between gap-4">
          <div>
            <p class="chip mb-3">Active hierarchical menu</p>
            <h3 class="text-2xl font-semibold">${clamp(active.cost)} total cost</h3>
            <p class="mt-2 max-w-2xl text-sm leading-6 text-stone-300">
              This post-2020 addition uses a small exhaustive search over tabs, groups, and item order. The score mixes navigation effort, information scent from lead commands, and semantic cohesion.
            </p>
          </div>
          <div class="stat-card text-right">
            <div class="text-xs uppercase tracking-[0.18em] text-stone-400">Feasible hierarchies</div>
            <div class="mt-2 text-2xl font-semibold">${result.explored}</div>
          </div>
        </div>
        <div class="mt-6 grid gap-4 lg:grid-cols-2">
          ${active.tabs
            .filter((tab) => tab.lead)
            .map(
              (tab) => `
                <article class="rounded-3xl border border-white/8 bg-white/3 p-4">
                  <div class="flex items-center justify-between gap-4">
                    <h4 class="font-medium text-stone-100">Tab ${tab.tabIndex + 1}</h4>
                    <span class="text-xs uppercase tracking-[0.18em] text-stone-400">Lead ${tab.lead.name}</span>
                  </div>
                  <div class="mt-4 space-y-3">
                    ${tab.groups
                      .filter((group) => group.commands.length)
                      .map(
                        (group) => `
                          <div class="rounded-2xl border border-white/8 bg-black/10 p-3">
                            <div class="mb-2 text-xs uppercase tracking-[0.18em] text-stone-400">Group ${group.groupIndex + 1}</div>
                            <div class="flex flex-wrap gap-2">
                              ${group.commands
                                .map(
                                  (command) => `
                                    <span class="feature-pill" data-selected="true">${command.name}</span>
                                  `,
                                )
                                .join("")}
                            </div>
                          </div>
                        `,
                      )
                      .join("")}
                  </div>
                </article>
              `,
            )
            .join("")}
        </div>
        <div class="mt-6 grid gap-4 md:grid-cols-3">
          ${Object.entries(active.components)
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
        <p class="chip mb-3">Choose candidate</p>
        <div class="space-y-4">
          ${renderSelectableSolutions(
            "foragingMenu",
            selection,
            (solution, index, meta) => `
                <button
                  class="w-full rounded-2xl border p-4 text-left transition ${meta.isSelected ? "border-amber-300/40 bg-amber-300/10" : "border-white/8 bg-white/3 hover:border-amber-300/30 hover:bg-amber-300/6"}"
                  data-action="select-solution"
                  data-tool="foragingMenu"
                  data-index="${index}"
                >
                  <div class="flex items-center justify-between gap-4">
                    <h4 class="font-medium text-stone-100">${clamp(solution.cost)}</h4>
                    <span class="text-xs uppercase tracking-[0.18em] text-stone-400">${meta.isSelected ? "current" : meta.isBest ? "best" : `alt ${index}`}</span>
                  </div>
                  <p class="mt-3 text-sm text-stone-300">
                    ${solution.tabs
                      .filter((tab) => tab.lead)
                      .map(
                        (tab) =>
                          `Tab ${tab.tabIndex + 1}: ${tab.groups
                            .filter((group) => group.commands.length)
                            .map((group) => `[${group.commands.map((command) => command.name).join(", ")}]`)
                            .join(" ")}`,
                      )
                      .join(" · ")}
                  </p>
                </button>
              `,
          )}
        </div>
      </section>
    </div>
  `;
}

function layoutPlacementStyle(placement) {
  const columnStart = Math.floor(placement.x * 2) + 1;
  const columnSpan = Math.max(2, Math.ceil(placement.w * 2));
  const rowStart = Math.floor(placement.y * 1.8) + 1;
  const rowSpan = Math.max(1, Math.ceil(placement.h));
  return `grid-column: ${columnStart} / span ${columnSpan}; grid-row: ${rowStart} / span ${rowSpan};`;
}

function renderResponsiveCanvas(placements) {
  return `
    <div class="layout-grid" style="grid-template-columns: repeat(14, minmax(0, 1fr)); grid-auto-rows: minmax(56px, auto);">
      ${placements
        .map(
          (placement) => `
            <div class="layout-item" style="${layoutPlacementStyle(placement)}">
              <span class="layout-mini">${placement.name ?? placement.id}</span>
              <div class="text-base font-semibold">${placement.name ?? placement.id}</div>
            </div>
          `,
        )
        .join("")}
    </div>
  `;
}

function renderExtraControls(tool, preset) {
  if (tool === "menu") {
    return `
      <section class="solution-card">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p class="chip mb-3">Interactive Control</p>
            <h3 class="text-xl font-semibold">Menu arrangement mode</h3>
            <p class="mt-2 text-sm leading-6 text-stone-300">
              Switch between a linear list and a compact command grid while keeping optimization live.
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
      </section>
    `;
  }

  if (tool === "reverseOrc") {
    return `
      <section class="solution-card">
        <label class="block">
          <div class="mb-4 flex items-center justify-between gap-4">
            <div>
              <p class="chip mb-3">Interactive Control</p>
              <h3 class="text-xl font-semibold">Responsive preview width</h3>
              <p class="mt-2 text-sm leading-6 text-stone-300">
                Drag the slider to update the inferred responsive regime in real time.
              </p>
            </div>
            <div class="stat-card text-right">
              <div class="text-xs uppercase tracking-[0.18em] text-stone-400">Viewport</div>
              <div class="mt-2 text-2xl font-semibold" data-preview-display>${state.previewWidth}px</div>
            </div>
          </div>
          <input
            class="range-track w-full"
            type="range"
            min="360"
            max="${preset.samples[0].width}"
            step="10"
            value="${state.previewWidth}"
            data-action="preview-width"
            aria-label="Responsive preview width"
          />
        </label>
      </section>
    `;
  }

  return "";
}

function renderLayout(result, preset) {
  const selection = getSolutionSelection("layout", result);
  const active = selection.selected;
  return `
    <div class="grid gap-6 xl:grid-cols-[1fr_0.95fr]">
      <section class="solution-card">
        <div class="flex items-start justify-between gap-4">
          <div>
            <p class="chip mb-3">Active wireframe</p>
            <h3 class="text-2xl font-semibold">${clamp(active.cost)} weighted cost</h3>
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
          ${active.placements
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
          ${Object.entries(active.components)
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
        <p class="chip mb-3">Choose candidate</p>
        <div class="space-y-4">
          ${renderSelectableSolutions(
            "layout",
            selection,
            (solution, index, meta) => `
                <button
                  class="w-full rounded-2xl border p-4 text-left transition ${meta.isSelected ? "border-amber-300/40 bg-amber-300/10" : "border-white/8 bg-white/3 hover:border-amber-300/30 hover:bg-amber-300/6"}"
                  data-action="select-solution"
                  data-tool="layout"
                  data-index="${index}"
                >
                  <div class="flex items-center justify-between gap-4">
                    <h4 class="font-medium text-stone-100">${clamp(solution.cost)}</h4>
                    <span class="text-xs uppercase tracking-[0.18em] text-stone-400">${meta.isSelected ? "current" : meta.isBest ? "best" : `alt ${index}`}</span>
                  </div>
                  <p class="mt-3 text-sm text-stone-300">
                    ${solution.placements.map((placement) => `${placement.name}@${placement.x + 1},${placement.y + 1}`).join(" · ")}
                  </p>
                </button>
              `,
          )}
        </div>
      </section>
    </div>
  `;
}

function renderReverseOrc(result, preset) {
  return `
    <div class="grid gap-6 xl:grid-cols-[1fr_0.95fr]">
      <section class="solution-card">
        <div class="flex flex-col gap-5">
          <div class="flex items-start justify-between gap-4">
            <div>
              <p class="chip mb-3">Inferred responsive specification</p>
              <h3 class="text-2xl font-semibold">${result.summary.rulesInferred} rules from ${result.summary.samplesAnalyzed} samples</h3>
              <p class="mt-2 max-w-2xl text-sm leading-6 text-stone-300">
                The inference engine compares sampled widths, detects visibility and structural changes, and reconstructs a lightweight responsive regime model.
              </p>
            </div>
            <div class="stat-card text-right">
              <div class="text-xs uppercase tracking-[0.18em] text-stone-400">Preview width</div>
              <div class="mt-2 text-2xl font-semibold">${state.previewWidth}px</div>
            </div>
          </div>
          ${renderResponsiveCanvas(result.predicted)}
          <div class="grid gap-4 md:grid-cols-3">
            <div class="stat-card">
              <div class="text-xs uppercase tracking-[0.18em] text-stone-400">Breakpoints</div>
              <div class="mt-2 text-lg font-semibold">${result.summary.breakpoints.join(", ")} px</div>
            </div>
            <div class="stat-card">
              <div class="text-xs uppercase tracking-[0.18em] text-stone-400">Base order</div>
              <div class="mt-2 text-sm leading-6 text-stone-200">${result.baseOrder.join(" → ")}</div>
            </div>
            <div class="stat-card">
              <div class="text-xs uppercase tracking-[0.18em] text-stone-400">Active regime</div>
              <div class="mt-2 text-lg font-semibold">${result.activeRegime.mode}</div>
            </div>
          </div>
        </div>
      </section>
      <section class="solution-card">
        <p class="chip mb-3">Detected transitions</p>
        <div class="space-y-4">
          ${result.rules
            .map(
              (rule) => `
                <article class="rounded-2xl border border-white/8 bg-white/3 p-4">
                  <div class="flex items-center justify-between gap-4">
                    <h4 class="font-medium text-stone-100">${titleCase(rule.type)}</h4>
                    <span class="text-xs uppercase tracking-[0.18em] text-stone-400">${rule.breakpoint}px</span>
                  </div>
                  <p class="mt-3 text-sm leading-6 text-stone-300">${rule.description}</p>
                </article>
              `,
            )
            .join("")}
        </div>
        <div class="mt-6 space-y-4">
          ${preset.samples
            .map(
              (sample) => `
                <article class="rounded-2xl border border-white/8 bg-white/3 p-4">
                  <div class="mb-3 flex items-center justify-between gap-4">
                    <h4 class="font-medium text-stone-100">${sample.width}px sample</h4>
                    <span class="text-xs uppercase tracking-[0.18em] text-stone-400">${sample.placements.length} visible</span>
                  </div>
                  ${renderResponsiveCanvas(
                    sample.placements.map((placement) => ({
                      ...placement,
                      name: preset.elements.find((element) => element.id === placement.id)?.name ?? placement.id,
                    })),
                  )}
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
  if (tool === "foragingMenu") {
    return renderForagingMenu(result, preset);
  }
  if (tool === "layout") {
    return renderLayout(result, preset);
  }
  return renderReverseOrc(result, preset);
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
              This demo translates the 2020 survey and two related 2021 papers into a lightweight web app built with vanilla JavaScript, HTML, and Tailwind. Each module exposes one optimization or inference problem family and solves a small instance directly in the browser.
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
              The 2020 paper is a survey, so the app implements representative task families from it and now also adds two newer follow-up papers with their own modules.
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

            <div id="extra-controls">
              ${renderExtraControls(tool, preset)}
            </div>

            <div id="active-panel">
              ${renderActivePanel(tool, preset, result)}
            </div>
          </div>
        </section>
      </section>

      <footer class="mt-6 pb-4 text-sm leading-7 text-stone-400">
        Sources:
        <a class="subtle-link underline decoration-white/15 underline-offset-4" href="https://doi.org/10.1109/JPROC.2020.2969687" target="_blank" rel="noreferrer">
          2020 survey
        </a>
        ·
        <a class="subtle-link underline decoration-white/15 underline-offset-4" href="https://doi.org/10.1016/j.ijhcs.2021.102624" target="_blank" rel="noreferrer">
          Foraging-based menus, July 2021
        </a>
        ·
        <a class="subtle-link underline decoration-white/15 underline-offset-4" href="https://doi.org/10.1145/3411764.3445043" target="_blank" rel="noreferrer">
          ReverseORC, May 2021
        </a>
      </footer>
    </main>
  `;

  bindEvents();
}

function refreshActivePanel() {
  const tool = state.activeTool;
  const preset = currentPreset(tool);
  const result = activeResult();
  const activePanel = app.querySelector("#active-panel");
  if (activePanel) {
    activePanel.innerHTML = renderActivePanel(tool, preset, result);
  }
  bindActivePanelEvents();
}

function scheduleActivePanelRefresh() {
  if (activePanelFrame) {
    return;
  }
  activePanelFrame = requestAnimationFrame(() => {
    activePanelFrame = 0;
    refreshActivePanel();
  });
}

function bindActivePanelEvents() {
  app.querySelectorAll("[data-action='select-solution']").forEach((button) => {
    button.addEventListener("click", () => {
      state.selectedSolution[button.dataset.tool] = Number(button.dataset.index);
      refreshActivePanel();
    });
  });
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
      state.selectedSolution[tool] = 0;
      state.weights[tool] = { ...preset.weights };
      render();
    });
  });

  app.querySelectorAll("[data-action='weight']").forEach((input) => {
    input.addEventListener("input", (event) => {
      const tool = event.currentTarget.dataset.tool;
      const key = event.currentTarget.dataset.key;
      state.weights[tool][key] = Number(event.currentTarget.value);
      const display = app.querySelector(`[data-weight-display="${tool}:${key}"]`);
      if (display) {
        display.textContent = clamp(state.weights[tool][key]);
      }
      scheduleActivePanelRefresh();
    });
  });

  const menuMode = app.querySelector("[data-action='menu-mode']");
  if (menuMode) {
    menuMode.addEventListener("change", (event) => {
      state.menuMode = event.currentTarget.value;
      state.selectedSolution.menu = 0;
      refreshActivePanel();
    });
  }

  const previewWidth = app.querySelector("[data-action='preview-width']");
  if (previewWidth) {
    previewWidth.addEventListener("input", (event) => {
      state.previewWidth = Number(event.currentTarget.value);
      const display = app.querySelector("[data-preview-display]");
      if (display) {
        display.textContent = `${state.previewWidth}px`;
      }
      scheduleActivePanelRefresh();
    });
  }

  bindActivePanelEvents();
}

render();
