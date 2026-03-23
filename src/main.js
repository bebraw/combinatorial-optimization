import "./style.css";
import { presets } from "./data/presets.js";
import {
  inferResponsiveLayout,
  optimizeForagingMenu,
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
    note: "Survey task family: subset selection with usefulness, satisfaction, ease, profit, and dependency regret.",
  },
  labels: {
    title: "Label Selection",
    short: "Command naming search",
    note: "Survey task family: assign labels that jointly reduce memorability, typing effort, and inconsistency.",
  },
  menu: {
    title: "Menu Optimization",
    short: "Linear and grid menus",
    note: "Survey task family: arrange commands to reduce access cost while keeping associated items close.",
  },
  foragingMenu: {
    title: "Foraging Menus",
    short: "2021 hierarchical menu search",
    note: "Related paper: Foraging-based Optimization of Menu Systems, July 2021. This view adds hierarchical grouping and information scent.",
  },
  layout: {
    title: "Grid Layout Optimization",
    short: "Wireframe search on a grid",
    note: "Survey task family: discretized rectangular placement with overlap constraints, semantic proximity, and ordering goals.",
  },
  reverseOrc: {
    title: "ReverseORC",
    short: "2021 responsive rule inference",
    note: "Related paper: ReverseORC, CHI 2021. This view infers responsive breakpoint behavior from sampled layouts instead of optimizing a ranked candidate set.",
  },
};

function cloneWeightState() {
  return Object.fromEntries(
    Object.entries(presets).map(([tool, items]) => [tool, { ...items[0].weights }]),
  );
}

function createLayoutEditor(preset) {
  return {
    importance: Object.fromEntries(
      preset.elements.map((element) => [element.id, element.importance ?? 1]),
    ),
    associations: Object.fromEntries(
      preset.associations.map((association) => [
        `${association.left}|${association.right}`,
        association.weight,
      ]),
    ),
    ordering: Object.fromEntries(
      preset.ordering.map((rule, index) => [
        `${rule.left}|${rule.relation}|${rule.right}|${index}`,
        rule.penalty,
      ]),
    ),
  };
}

const state = {
  activeTool: "functionality",
  selectedPreset: Object.fromEntries(
    Object.entries(presets).map(([tool, items]) => [tool, items[0].id]),
  ),
  selectedSolutionKey: Object.fromEntries(
    Object.entries(presets).map(([tool]) => [tool, null]),
  ),
  weights: cloneWeightState(),
  interactionMode: "explore",
  storyStep: {
    functionality: 0,
    foragingMenu: 0,
    layout: 0,
  },
  nearOptimalOnly: Object.fromEntries(
    Object.entries(presets).map(([tool]) => [tool, false]),
  ),
  menuMode: "linear",
  previewWidth: 640,
  layoutEditor: createLayoutEditor(presets.layout[0]),
  lastWeightChange: null,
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

function rawPreset(tool) {
  return presets[tool].find((preset) => preset.id === state.selectedPreset[tool]) ?? presets[tool][0];
}

function effectiveLayoutPreset() {
  const preset = rawPreset("layout");
  return {
    ...preset,
    elements: preset.elements.map((element) => ({
      ...element,
      importance: Number(state.layoutEditor.importance[element.id]),
    })),
    associations: preset.associations.map((association) => ({
      ...association,
      weight: Number(state.layoutEditor.associations[`${association.left}|${association.right}`]),
    })),
    ordering: preset.ordering.map((rule, index) => ({
      ...rule,
      penalty: Number(
        state.layoutEditor.ordering[`${rule.left}|${rule.relation}|${rule.right}|${index}`],
      ),
    })),
  };
}

function activePreset(tool) {
  return tool === "layout" ? effectiveLayoutPreset() : rawPreset(tool);
}

function activeResult() {
  const tool = state.activeTool;
  const preset = activePreset(tool);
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

function findActiveCandidate(tool, result) {
  const key = state.selectedSolutionKey[tool];
  return result.allCandidates.find((candidate) => candidate.key === key) ?? result.best;
}

function setSelectedCandidate(tool, key) {
  state.selectedSolutionKey[tool] = key;
}

function getCandidateSelection(result) {
  if (!result.allCandidates) {
    return null;
  }
  const active = findActiveCandidate(state.activeTool, result);
  return {
    active,
    baseline: result.baseline,
    best: result.best,
  };
}

function snapshotActiveCandidate() {
  const tool = state.activeTool;
  if (tool === "reverseOrc") {
    return null;
  }
  const result = activeResult();
  const active = findActiveCandidate(tool, result);
  return {
    tool,
    key: active.key,
    objective: active.objective,
    components: { ...active.components },
    summary: active.summary,
  };
}

function renderWeightControls(tool) {
  const entries = Object.entries(state.weights[tool]);
  if (entries.length === 0) {
    return `
      <div class="stat-card md:col-span-2 2xl:col-span-5">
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
            <span class="text-xs uppercase tracking-[0.18em] text-stone-400" data-weight-display="${tool}:${key}">${clamp(value)}</span>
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

function renderModeToggle() {
  return `
    <div class="inline-flex rounded-full border border-white/10 bg-white/4 p-1">
      ${["explore", "guided"]
        .map(
          (mode) => `
            <button
              class="rounded-full px-4 py-2 text-sm font-medium transition ${state.interactionMode === mode ? "bg-amber-300/15 text-amber-100" : "text-stone-300"}"
              data-action="set-mode"
              data-mode="${mode}"
            >
              ${titleCase(mode)}
            </button>
          `,
        )
        .join("")}
    </div>
  `;
}

function renderStoryPanel(tool, preset) {
  if (state.interactionMode !== "guided") {
    return "";
  }
  const story = preset.story;
  if (!story) {
    return `
      <section class="solution-card">
        <p class="chip mb-3">Guided Mode</p>
        <p class="text-sm leading-6 text-stone-300">
          This preset does not have a curated story yet. Switch to Functionality Selection, Foraging Menus, or Grid Layout Optimization for guided teaching steps.
        </p>
      </section>
    `;
  }

  const steps = story.steps;
  const index = Math.min(state.storyStep[tool] ?? 0, steps.length - 1);
  const step = steps[index];

  return `
    <section class="solution-card">
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p class="chip mb-3">Guided Story</p>
          <h3 class="text-2xl font-semibold">${step.title}</h3>
          <p class="mt-3 max-w-3xl text-sm leading-6 text-stone-300">${story.intro}</p>
          <p class="mt-3 max-w-3xl text-sm leading-6 text-stone-200">${step.body}</p>
        </div>
        <div class="stat-card text-right">
          <div class="text-xs uppercase tracking-[0.18em] text-stone-400">Step</div>
          <div class="mt-2 text-2xl font-semibold">${index + 1}/${steps.length}</div>
        </div>
      </div>
      <div class="mt-5 flex flex-wrap items-center gap-3">
        <button class="rounded-2xl border border-white/10 px-4 py-2 text-sm text-stone-200 ${index === 0 ? "opacity-50" : "hover:border-amber-300/30 hover:bg-amber-300/6"}" data-action="story-prev" data-tool="${tool}" ${index === 0 ? "disabled" : ""}>Previous</button>
        <button class="rounded-2xl border border-white/10 px-4 py-2 text-sm text-stone-200 ${index === steps.length - 1 ? "opacity-50" : "hover:border-amber-300/30 hover:bg-amber-300/6"}" data-action="story-next" data-tool="${tool}" ${index === steps.length - 1 ? "disabled" : ""}>Next</button>
        ${
          step.weights
            ? `<button class="rounded-2xl border border-amber-300/25 bg-amber-300/10 px-4 py-2 text-sm text-amber-100 hover:border-amber-300/45" data-action="apply-story-weights" data-tool="${tool}" data-step="${index}">Apply recommended weights</button>`
            : ""
        }
      </div>
    </section>
  `;
}

function renderMenuControls() {
  return `
    <section class="solution-card">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p class="chip mb-3">Interactive Control</p>
          <h3 class="text-xl font-semibold">Menu arrangement mode</h3>
          <p class="mt-2 text-sm leading-6 text-stone-300">
            Switch between a linear list and a compact grid while keeping the optimization live.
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

function renderReverseControls(preset) {
  return `
    <section class="solution-card">
      <label class="block">
        <div class="mb-4 flex items-center justify-between gap-4">
          <div>
            <p class="chip mb-3">Interactive Control</p>
            <h3 class="text-xl font-semibold">Responsive preview width</h3>
            <p class="mt-2 text-sm leading-6 text-stone-300">
              Drag the slider to see how the inferred responsive regime changes over width.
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

function renderLayoutEditor(preset) {
  return `
    <section class="solution-card">
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p class="chip mb-3">Edit the Problem</p>
          <h3 class="text-xl font-semibold">Layout inputs</h3>
          <p class="mt-2 max-w-3xl text-sm leading-6 text-stone-300">
            Change what the optimizer values: element importance, association strength, and order penalties. The layout updates live from the new problem definition.
          </p>
        </div>
        <div class="flex items-center gap-3">
          <button class="rounded-2xl border border-white/10 px-4 py-2 text-sm text-stone-200 hover:border-amber-300/30 hover:bg-amber-300/6" data-action="layout-randomize">Randomize</button>
          <button class="rounded-2xl border border-white/10 px-4 py-2 text-sm text-stone-200 hover:border-amber-300/30 hover:bg-amber-300/6" data-action="layout-reset">Reset</button>
        </div>
      </div>
      <div class="mt-6 grid gap-5 xl:grid-cols-3">
        <div class="space-y-3">
          <div class="text-xs uppercase tracking-[0.18em] text-stone-400">Element importance</div>
          ${preset.elements
            .map(
              (element) => `
                <label class="stat-card flex flex-col gap-3">
                  <div class="flex items-center justify-between gap-4">
                    <span class="text-sm font-medium text-stone-100">${element.name}</span>
                    <span class="text-xs uppercase tracking-[0.18em] text-stone-400">${clamp(state.layoutEditor.importance[element.id])}</span>
                  </div>
                  <input class="range-track w-full" type="range" min="0.1" max="1.5" step="0.01" value="${state.layoutEditor.importance[element.id]}" data-action="layout-importance" data-id="${element.id}" />
                </label>
              `,
            )
            .join("")}
        </div>
        <div class="space-y-3">
          <div class="text-xs uppercase tracking-[0.18em] text-stone-400">Association weights</div>
          ${preset.associations
            .map(
              (association) => {
                const key = `${association.left}|${association.right}`;
                return `
                  <label class="stat-card flex flex-col gap-3">
                    <div class="flex items-center justify-between gap-4">
                      <span class="text-sm font-medium text-stone-100">${association.left} ↔ ${association.right}</span>
                      <span class="text-xs uppercase tracking-[0.18em] text-stone-400">${clamp(state.layoutEditor.associations[key])}</span>
                    </div>
                    <input class="range-track w-full" type="range" min="0" max="14" step="0.1" value="${state.layoutEditor.associations[key]}" data-action="layout-association" data-id="${key}" />
                  </label>
                `;
              },
            )
            .join("")}
        </div>
        <div class="space-y-3">
          <div class="text-xs uppercase tracking-[0.18em] text-stone-400">Order penalties</div>
          ${preset.ordering
            .map(
              (rule, index) => {
                const key = `${rule.left}|${rule.relation}|${rule.right}|${index}`;
                return `
                  <label class="stat-card flex flex-col gap-3">
                    <div class="flex items-center justify-between gap-4">
                      <span class="text-sm font-medium text-stone-100">${rule.left} ${rule.relation} ${rule.right}</span>
                      <span class="text-xs uppercase tracking-[0.18em] text-stone-400">${clamp(state.layoutEditor.ordering[key])}</span>
                    </div>
                    <input class="range-track w-full" type="range" min="0" max="24" step="0.5" value="${state.layoutEditor.ordering[key]}" data-action="layout-order" data-id="${key}" />
                  </label>
                `;
              },
            )
            .join("")}
        </div>
      </div>
    </section>
  `;
}

function renderExtraControls(tool, preset) {
  const pieces = [];
  if (tool === "menu") {
    pieces.push(renderMenuControls());
  }
  if (tool === "layout") {
    pieces.push(renderLayoutEditor(preset));
  }
  if (tool === "reverseOrc") {
    pieces.push(renderReverseControls(preset));
  }
  return pieces.join("");
}

function renderFeatureArtifact(preset, candidate, baseline) {
  const candidateIds = new Set(candidate.selected.map((feature) => feature.id));
  const baselineIds = baseline ? new Set(baseline.selected.map((feature) => feature.id)) : new Set();
  return `
    <div class="flex flex-wrap gap-2">
      ${preset.features
        .map((feature) => {
          const inCandidate = candidateIds.has(feature.id);
          const inBaseline = baselineIds.has(feature.id);
          const status = !baseline ? (inCandidate ? "same" : "missing") : inCandidate && !inBaseline ? "added" : !inCandidate && inBaseline ? "removed" : inCandidate ? "same" : "missing";
          return `<span class="compare-pill" data-status="${status}">${feature.name}</span>`;
        })
        .join("")}
    </div>
  `;
}

function renderLabelArtifact(candidate, baseline) {
  const baselineLabels = baseline
    ? new Map(baseline.assignments.map((assignment) => [assignment.command.id, assignment.label.id]))
    : new Map();
  return `
    <div class="space-y-2">
      ${candidate.assignments
        .map((assignment) => {
          const status = !baseline
            ? "same"
            : baselineLabels.get(assignment.command.id) === assignment.label.id
              ? "same"
              : "replaced";
          return `
            <div class="compare-row" data-status="${status}">
              <span>${assignment.command.name}</span>
              <span class="font-medium">${assignment.label.text}</span>
            </div>
          `;
        })
        .join("")}
    </div>
  `;
}

function renderMenuArtifact(preset, candidate) {
  const cols = candidate.artifact.mode === "linear" ? 1 : preset.grid.cols;
  return `
    <div class="grid gap-2" style="grid-template-columns: repeat(${cols}, minmax(0, 1fr));">
      ${candidate.ordering
        .map((command) => `<div class="menu-cell">${command.name}</div>`)
        .join("")}
    </div>
  `;
}

function renderForagingArtifact(candidate) {
  return `
    <div class="grid gap-3 lg:grid-cols-2">
      ${candidate.tabs
        .filter((tab) => tab.lead)
        .map(
          (tab) => `
            <div class="rounded-2xl border border-white/8 bg-black/10 p-3">
              <div class="mb-2 flex items-center justify-between gap-4">
                <div class="text-sm font-medium text-stone-100">Tab ${tab.tabIndex + 1}</div>
                <div class="text-xs uppercase tracking-[0.18em] text-stone-400">Lead ${tab.lead.name}</div>
              </div>
              <div class="space-y-2">
                ${tab.groups
                  .filter((group) => group.commands.length)
                  .map(
                    (group) => `
                      <div class="rounded-xl border border-white/8 px-3 py-2 text-sm text-stone-200">
                        ${group.commands.map((command) => command.name).join(" · ")}
                      </div>
                    `,
                  )
                  .join("")}
              </div>
            </div>
          `,
        )
        .join("")}
    </div>
  `;
}

function renderLayoutArtifact(preset, candidate) {
  return `
    <div
      class="layout-grid"
      style="grid-template-columns: repeat(${preset.grid.cols}, minmax(0, 1fr)); grid-template-rows: repeat(${preset.grid.rows}, minmax(56px, 1fr));"
    >
      ${candidate.placements
        .map(
          (placement) => `
            <div
              class="layout-item"
              style="grid-column: ${placement.x + 1} / span ${placement.w}; grid-row: ${placement.y + 1} / span ${placement.h};"
            >
              <span class="layout-mini">${placement.name}</span>
            </div>
          `,
        )
        .join("")}
    </div>
  `;
}

function renderResponsiveCanvas(placements) {
  return `
    <div class="layout-grid" style="grid-template-columns: repeat(14, minmax(0, 1fr)); grid-auto-rows: minmax(52px, auto);">
      ${placements
        .map((placement) => {
          const columnStart = Math.floor(placement.x * 2) + 1;
          const columnSpan = Math.max(2, Math.ceil(placement.w * 2));
          const rowStart = Math.floor(placement.y * 1.8) + 1;
          return `
            <div
              class="layout-item"
              style="grid-column: ${columnStart} / span ${columnSpan}; grid-row: ${rowStart} / span 1;"
            >
              <span class="layout-mini">${placement.name ?? placement.id}</span>
            </div>
          `;
        })
        .join("")}
    </div>
  `;
}

function renderArtifact(tool, preset, candidate, baseline = null) {
  if (!candidate) {
    return "";
  }
  if (tool === "functionality") {
    return renderFeatureArtifact(preset, candidate, baseline);
  }
  if (tool === "labels") {
    return renderLabelArtifact(candidate, baseline);
  }
  if (tool === "menu") {
    return renderMenuArtifact(preset, candidate);
  }
  if (tool === "foragingMenu") {
    return renderForagingArtifact(candidate);
  }
  return renderLayoutArtifact(preset, candidate);
}

function renderMetricCards(result, candidate) {
  return result.primaryMetricKeys
    .map((key) => {
      const descriptor = result.componentDescriptors.find((item) => item.key === key);
      return `
        <div class="stat-card">
          <div class="text-xs uppercase tracking-[0.18em] text-stone-400">${descriptor.label}</div>
          <div class="mt-2 text-2xl font-semibold">${clamp(candidate.components[key])}</div>
        </div>
      `;
    })
    .join("");
}

function renderObjectiveBreakdown(result, candidate) {
  return `
    <div class="space-y-3">
      ${result.componentDescriptors
        .map(
          (descriptor) => `
            <div>
              <div class="mb-2 flex items-center justify-between gap-4 text-sm">
                <span class="text-stone-200">${descriptor.label}</span>
                <span class="text-stone-400">${clamp(candidate.components[descriptor.key] ?? 0)}</span>
              </div>
              <div class="bar-track">
                <div class="bar-fill" style="width: ${(candidate.normalizedComponents[descriptor.key] ?? 0) * 100}%;"></div>
              </div>
            </div>
          `,
        )
        .join("")}
    </div>
  `;
}

function renderLastAdjustment(tool, candidate) {
  const change = state.lastWeightChange;
  if (!change || change.tool !== tool || !change.previous) {
    return "";
  }
  const delta = candidate.objective - change.previous.objective;
  return `
    <div class="rounded-2xl border border-amber-300/20 bg-amber-300/8 p-4 text-sm leading-6 text-amber-100">
      Last adjustment: ${change.label} moved from ${clamp(change.from)} to ${clamp(change.to)} and the active ${change.goal === "max" ? "score" : "cost"} changed by ${Math.abs(delta).toFixed(2)}.
    </div>
  `;
}

function renderExplainability(tool, result, candidate, baseline) {
  return `
    <section class="solution-card">
      <div class="grid gap-6 xl:grid-cols-[1fr_0.95fr]">
        <div>
          <p class="chip mb-3">Why This Solution?</p>
          <h3 class="text-2xl font-semibold">${candidate.summary}</h3>
          <div class="mt-5 grid gap-4 md:grid-cols-3">
            ${renderMetricCards(result, candidate)}
          </div>
          <div class="mt-6">
            ${renderLastAdjustment(tool, candidate)}
          </div>
          <div class="mt-6 space-y-3">
            ${candidate.facts
              .map((fact) => `<div class="note-row">${fact}</div>`)
              .join("")}
          </div>
          ${
            candidate.constraints.length
              ? `
                <div class="mt-6">
                  <div class="mb-3 text-xs uppercase tracking-[0.18em] text-stone-400">Active constraints</div>
                  <div class="space-y-2">
                    ${candidate.constraints.map((constraint) => `<div class="note-row">${constraint}</div>`).join("")}
                  </div>
                </div>
              `
              : ""
          }
        </div>
        <div>
          <div class="mb-3 text-xs uppercase tracking-[0.18em] text-stone-400">Objective breakdown</div>
          ${renderObjectiveBreakdown(result, candidate)}
        </div>
      </div>
    </section>
  `;
}

function renderDeltaRows(result, candidate, baseline) {
  return result.primaryMetricKeys
    .map((key) => {
      const descriptor = result.componentDescriptors.find((item) => item.key === key);
      const delta = (candidate.components[key] ?? 0) - (baseline.components[key] ?? 0);
      return `
        <div class="compare-row">
          <span>${descriptor.label}</span>
          <span>${delta === 0 ? "0.00" : `${delta > 0 ? "+" : ""}${delta.toFixed(2)}`}</span>
        </div>
      `;
    })
    .join("");
}

function renderComparison(tool, preset, result, active, baseline, best) {
  const cards = [
    { label: "Baseline", candidate: baseline, tone: "baseline" },
    { label: "Current", candidate: active, tone: "current" },
    { label: "Best", candidate: best, tone: "best" },
  ];
  return `
    <section class="solution-card">
      <p class="chip mb-3">Baseline vs Current vs Best</p>
      <div class="grid gap-5 xl:grid-cols-3">
        ${cards
          .map(
            ({ label, candidate, tone }) => `
              <article class="comparison-card" data-tone="${tone}">
                <div class="mb-4 flex items-center justify-between gap-4">
                  <h3 class="text-lg font-semibold">${label}</h3>
                  <span class="text-xs uppercase tracking-[0.18em] text-stone-400">${result.objectiveLabel}</span>
                </div>
                <div class="text-3xl font-semibold">${clamp(candidate.objective)}</div>
                <div class="mt-5">${renderArtifact(tool, preset, candidate, baseline)}</div>
                <div class="mt-5 space-y-2">
                  <div class="compare-row">
                    <span>Objective delta</span>
                    <span>${candidate.key === baseline.key ? "baseline" : candidate.diff.objectiveDelta > 0 ? `+${candidate.diff.objectiveDelta.toFixed(2)}` : candidate.diff.objectiveDelta.toFixed(2)}</span>
                  </div>
                  ${renderDeltaRows(result, candidate, baseline)}
                </div>
              </article>
            `,
          )
          .join("")}
      </div>
    </section>
  `;
}

function sampleCandidatesForMap(result, active, baseline, best) {
  const pool = state.nearOptimalOnly[state.activeTool]
    ? result.allCandidates.filter((candidate) =>
        result.goal === "max"
          ? candidate.objective >= result.best.objective * 0.88
          : candidate.objective <= result.best.objective * 1.12,
      )
    : result.allCandidates;

  const mustHaveKeys = new Set([active.key, baseline.key, best.key]);
  const chosen = [];
  const limit = 160;
  const step = Math.max(1, Math.floor(pool.length / limit));
  for (let index = 0; index < pool.length; index += step) {
    chosen.push(pool[index]);
    if (chosen.length >= limit) {
      break;
    }
  }
  for (const candidate of [active, baseline, best]) {
    if (!chosen.find((item) => item.key === candidate.key)) {
      chosen.push(candidate);
    }
  }
  return chosen.sort((left, right) => left.rank - right.rank);
}

function renderSearchMap(result, active, baseline, best) {
  const { x, y, xLabel, yLabel } = result.searchAxes;
  const points = sampleCandidatesForMap(result, active, baseline, best);
  return `
    <section class="solution-card">
      <div class="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p class="chip mb-3">Tradeoff Map</p>
          <h3 class="text-2xl font-semibold">Search space snapshot</h3>
          <p class="mt-2 text-sm leading-6 text-stone-300">
            Each point is an explored candidate. Click a point to promote that candidate into the main view.
          </p>
        </div>
        <label class="inline-flex items-center gap-3 rounded-full border border-white/10 px-4 py-2 text-sm text-stone-200">
          <input type="checkbox" ${state.nearOptimalOnly[state.activeTool] ? "checked" : ""} data-action="toggle-near-optimal" data-tool="${state.activeTool}" />
          <span>Near-optimal band</span>
        </label>
      </div>
      <div class="search-map">
        <div class="search-axis search-axis-y">${yLabel}</div>
        <div class="search-axis search-axis-x">${xLabel}</div>
        ${points
          .map((candidate) => {
            const xPos = (candidate.normalizedComponents[x] ?? 0) * 100;
            const yPos = 100 - (candidate.normalizedComponents[y] ?? 0) * 100;
            const pointType =
              candidate.key === active.key
                ? "active"
                : candidate.key === baseline.key
                  ? "baseline"
                  : candidate.key === best.key
                    ? "best"
                    : "regular";
            return `
              <button
                class="search-point"
                data-point="${pointType}"
                data-action="select-candidate"
                data-key="${candidate.key}"
                title="Rank ${candidate.rank}: ${clamp(candidate.objective)}"
                style="left: calc(${xPos}% + 1rem); top: calc(${yPos}% + 1rem);"
              ></button>
            `;
          })
          .join("")}
      </div>
    </section>
  `;
}

function candidateChooserList(result, active, baseline, best) {
  const chosen = [baseline, active, best];
  for (const candidate of result.allCandidates.slice(0, 6)) {
    if (!chosen.find((item) => item.key === candidate.key)) {
      chosen.push(candidate);
    }
  }
  return chosen;
}

function renderCandidateChooser(result, active, baseline, best) {
  const candidates = candidateChooserList(result, active, baseline, best);
  return `
    <section class="solution-card">
      <p class="chip mb-3">Choose Candidate</p>
      <div class="grid gap-4 xl:grid-cols-2">
        ${candidates
          .map((candidate) => {
            const badge =
              candidate.key === active.key
                ? "current"
                : candidate.key === best.key
                  ? "best"
                  : candidate.key === baseline.key
                    ? "baseline"
                    : `rank ${candidate.rank}`;
            return `
              <button
                class="candidate-card ${candidate.key === active.key ? "candidate-card-active" : ""}"
                data-action="select-candidate"
                data-key="${candidate.key}"
              >
                <div class="flex items-center justify-between gap-4">
                  <h3 class="text-lg font-semibold text-stone-100">${clamp(candidate.objective)}</h3>
                  <span class="text-xs uppercase tracking-[0.18em] text-stone-400">${badge}</span>
                </div>
                <p class="mt-3 text-sm leading-6 text-stone-300">${candidate.summary}</p>
              </button>
            `;
          })
          .join("")}
      </div>
    </section>
  `;
}

function renderOptimizationTeaching(tool, preset, result) {
  const { active, baseline, best } = getCandidateSelection(result);
  return `
    ${renderCandidateChooser(result, active, baseline, best)}
    ${renderComparison(tool, preset, result, active, baseline, best)}
    ${renderExplainability(tool, result, active, baseline)}
    ${renderSearchMap(result, active, baseline, best)}
  `;
}

function renderFunctionality(result, preset) {
  const { active } = getCandidateSelection(result);
  return `
    <section class="solution-card">
      <div class="flex items-start justify-between gap-4">
        <div>
          <p class="chip mb-3">Active subset</p>
          <h3 class="text-2xl font-semibold">${clamp(active.objective)} ${result.objectiveLabel.toLowerCase()}</h3>
          <p class="mt-2 max-w-3xl text-sm leading-6 text-stone-300">
            Feature selection works by balancing direct feature utility with pairwise spillovers and dependency regret.
          </p>
        </div>
        <div class="stat-card text-right">
          <div class="text-xs uppercase tracking-[0.18em] text-stone-400">Explored subsets</div>
          <div class="mt-2 text-2xl font-semibold">${result.explored}</div>
        </div>
      </div>
      <div class="mt-6">${renderFeatureArtifact(preset, active)}</div>
    </section>
    ${renderOptimizationTeaching("functionality", preset, result)}
  `;
}

function renderLabels(result) {
  const { active } = getCandidateSelection(result);
  return `
    <section class="solution-card">
      <div class="flex items-start justify-between gap-4">
        <div>
          <p class="chip mb-3">Active naming system</p>
          <h3 class="text-2xl font-semibold">${clamp(active.objective)} ${result.objectiveLabel.toLowerCase()}</h3>
          <p class="mt-2 max-w-3xl text-sm leading-6 text-stone-300">
            Label optimization explores naming systems, not isolated labels. A good set is consistent together.
          </p>
        </div>
        <div class="stat-card text-right">
          <div class="text-xs uppercase tracking-[0.18em] text-stone-400">Combinations</div>
          <div class="mt-2 text-2xl font-semibold">${result.explored}</div>
        </div>
      </div>
      <div class="mt-6">${renderLabelArtifact(active)}</div>
    </section>
    ${renderOptimizationTeaching("labels", rawPreset("labels"), result)}
  `;
}

function renderMenu(result, preset) {
  const { active } = getCandidateSelection(result);
  return `
    <section class="solution-card">
      <div class="flex items-start justify-between gap-4">
        <div>
          <p class="chip mb-3">Active menu</p>
          <h3 class="text-2xl font-semibold">${clamp(active.objective)} ${result.objectiveLabel.toLowerCase()}</h3>
          <p class="mt-2 max-w-3xl text-sm leading-6 text-stone-300">
            Menu optimization trades off direct access cost against semantic grouping.
          </p>
        </div>
        <div class="stat-card text-right">
          <div class="text-xs uppercase tracking-[0.18em] text-stone-400">Explored permutations</div>
          <div class="mt-2 text-2xl font-semibold">${result.explored}</div>
        </div>
      </div>
      <div class="mt-6">${renderMenuArtifact(preset, active)}</div>
    </section>
    ${renderOptimizationTeaching("menu", preset, result)}
  `;
}

function renderForagingMenu(result) {
  const { active } = getCandidateSelection(result);
  return `
    <section class="solution-card">
      <div class="flex items-start justify-between gap-4">
        <div>
          <p class="chip mb-3">Active hierarchy</p>
          <h3 class="text-2xl font-semibold">${clamp(active.objective)} ${result.objectiveLabel.toLowerCase()}</h3>
          <p class="mt-2 max-w-3xl text-sm leading-6 text-stone-300">
            This view makes hierarchical menu optimization more teachable by exposing tab leads, group structure, and information scent.
          </p>
        </div>
        <div class="stat-card text-right">
          <div class="text-xs uppercase tracking-[0.18em] text-stone-400">Feasible hierarchies</div>
          <div class="mt-2 text-2xl font-semibold">${result.explored}</div>
        </div>
      </div>
      <div class="mt-6">${renderForagingArtifact(active)}</div>
    </section>
    ${renderOptimizationTeaching("foragingMenu", rawPreset("foragingMenu"), result)}
  `;
}

function renderLayout(result, preset) {
  const { active } = getCandidateSelection(result);
  return `
    <section class="solution-card">
      <div class="flex items-start justify-between gap-4">
        <div>
          <p class="chip mb-3">Active wireframe</p>
          <h3 class="text-2xl font-semibold">${clamp(active.objective)} ${result.objectiveLabel.toLowerCase()}</h3>
          <p class="mt-2 max-w-3xl text-sm leading-6 text-stone-300">
            This module is now the best teaching surface for “edit the optimization problem and watch the UI change.”
          </p>
        </div>
        <div class="stat-card text-right">
          <div class="text-xs uppercase tracking-[0.18em] text-stone-400">Feasible layouts</div>
          <div class="mt-2 text-2xl font-semibold">${result.explored}</div>
        </div>
      </div>
      <div class="mt-6">${renderLayoutArtifact(preset, active)}</div>
    </section>
    ${renderOptimizationTeaching("layout", preset, result)}
  `;
}

function renderReverseOrc(result, preset) {
  return `
    <section class="solution-card">
      <div class="flex items-start justify-between gap-4">
        <div>
          <p class="chip mb-3">Responsive rule inference</p>
          <h3 class="text-2xl font-semibold">${result.summary.rulesInferred} inferred rules</h3>
          <p class="mt-2 max-w-3xl text-sm leading-6 text-stone-300">
            Instead of ranking candidates, this module teaches how observed layouts can be reverse-engineered into a responsive specification.
          </p>
        </div>
        <div class="stat-card text-right">
          <div class="text-xs uppercase tracking-[0.18em] text-stone-400">Active regime</div>
          <div class="mt-2 text-2xl font-semibold">${result.activeRegime.mode}</div>
        </div>
      </div>
    </section>
    <section class="solution-card">
      <p class="chip mb-3">Reference vs Current vs Narrowest</p>
      <div class="grid gap-5 xl:grid-cols-3">
        <article class="comparison-card" data-tone="baseline">
          <div class="mb-4 flex items-center justify-between gap-4">
            <h3 class="text-lg font-semibold">Reference</h3>
            <span class="text-xs uppercase tracking-[0.18em] text-stone-400">${result.baselineSample.width}px</span>
          </div>
          ${renderResponsiveCanvas(
            result.baselineSample.placements.map((placement) => ({
              ...placement,
              name: preset.elements.find((element) => element.id === placement.id)?.name ?? placement.id,
            })),
          )}
        </article>
        <article class="comparison-card" data-tone="current">
          <div class="mb-4 flex items-center justify-between gap-4">
            <h3 class="text-lg font-semibold">Current preview</h3>
            <span class="text-xs uppercase tracking-[0.18em] text-stone-400">${state.previewWidth}px</span>
          </div>
          ${renderResponsiveCanvas(result.activeRegime.placements)}
        </article>
        <article class="comparison-card" data-tone="best">
          <div class="mb-4 flex items-center justify-between gap-4">
            <h3 class="text-lg font-semibold">Narrowest sample</h3>
            <span class="text-xs uppercase tracking-[0.18em] text-stone-400">${result.narrowestSample.width}px</span>
          </div>
          ${renderResponsiveCanvas(
            result.narrowestSample.placements.map((placement) => ({
              ...placement,
              name: preset.elements.find((element) => element.id === placement.id)?.name ?? placement.id,
            })),
          )}
        </article>
      </div>
    </section>
    <section class="solution-card">
      <div class="grid gap-6 xl:grid-cols-[1fr_0.95fr]">
        <div>
          <p class="chip mb-3">Why This Inference?</p>
          <div class="space-y-3">
            ${result.facts.map((fact) => `<div class="note-row">${fact}</div>`).join("")}
          </div>
        </div>
        <div>
          <p class="chip mb-3">Breakpoint timeline</p>
          <div class="space-y-3">
            ${result.timeline
              .map(
                (item) => `
                  <div class="timeline-row">
                    <div class="timeline-badge">${item.breakpoint}px</div>
                    <div class="text-sm leading-6 text-stone-200">${item.description}</div>
                  </div>
                `,
              )
              .join("")}
          </div>
        </div>
      </div>
    </section>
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
    return renderForagingMenu(result);
  }
  if (tool === "layout") {
    return renderLayout(result, preset);
  }
  return renderReverseOrc(result, preset);
}

function render() {
  const tool = state.activeTool;
  const preset = activePreset(tool);
  const result = activeResult();
  if (result.best) {
    const active = findActiveCandidate(tool, result);
    setSelectedCandidate(tool, active.key);
  }

  app.innerHTML = `
    <main class="page-shell">
      <header class="glass-panel-strong rounded-[2rem] p-6 md:p-8">
        <div class="grid gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-end">
          <div>
            <span class="chip">Combinatorial Optimization Lab</span>
            <h1 class="mt-4 max-w-4xl text-4xl font-semibold tracking-tight text-stone-50 md:text-6xl">
              Teaching-first browser demos for understanding how UI optimization works.
            </h1>
            <p class="mt-5 max-w-3xl text-base leading-7 text-stone-300 md:text-lg">
              This version is designed to explain optimization, not just display an answer. It shows baselines, tradeoffs, close alternatives, and guided stories on top of the original browser-based solvers.
            </p>
          </div>
          <div class="grid gap-3 md:grid-cols-2">
            <div class="stat-card">
              <div class="text-xs uppercase tracking-[0.18em] text-stone-400">Teaching goal</div>
              <p class="mt-3 text-sm leading-6 text-stone-200">
                Make users understand what is optimized, why a candidate wins, and how changing weights or constraints reshapes the frontier.
              </p>
            </div>
            <div class="stat-card">
              <div class="text-xs uppercase tracking-[0.18em] text-stone-400">Implementation stance</div>
              <p class="mt-3 text-sm leading-6 text-stone-200">
                Exact search for small instances where practical, plus reusable explanation and comparison layers for teaching.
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
              Use Explore mode for free play and Guided mode for classroom-style walkthroughs on curated presets.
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
                ${renderModeToggle()}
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
                          <option value="${item.id}" ${item.id === rawPreset(tool).id ? "selected" : ""}>
                            ${item.name}
                          </option>
                        `,
                      )
                      .join("")}
                  </select>
                </label>
              </div>
            </div>

            ${renderStoryPanel(tool, rawPreset(tool))}

            <section>
              <div class="mb-3 text-xs uppercase tracking-[0.18em] text-stone-400">Objective weights</div>
              <div class="grid gap-4 md:grid-cols-2 2xl:grid-cols-5">
                ${renderWeightControls(tool)}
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
        <a class="subtle-link underline decoration-white/15 underline-offset-4" href="https://doi.org/10.1109/JPROC.2020.2969687" target="_blank" rel="noreferrer">2020 survey</a>
        ·
        <a class="subtle-link underline decoration-white/15 underline-offset-4" href="https://doi.org/10.1016/j.ijhcs.2021.102624" target="_blank" rel="noreferrer">Foraging-based menus, July 2021</a>
        ·
        <a class="subtle-link underline decoration-white/15 underline-offset-4" href="https://doi.org/10.1145/3411764.3445043" target="_blank" rel="noreferrer">ReverseORC, May 2021</a>
      </footer>
    </main>
  `;

  bindEvents();
}

function refreshActivePanel() {
  const tool = state.activeTool;
  const preset = activePreset(tool);
  const result = activeResult();
  if (result.best) {
    const active = findActiveCandidate(tool, result);
    setSelectedCandidate(tool, active.key);
  }
  const activePanel = app.querySelector("#active-panel");
  if (activePanel) {
    activePanel.innerHTML = renderActivePanel(tool, preset, result);
  }
  bindDynamicEvents();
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

function bindDynamicEvents() {
  app.querySelectorAll("[data-action='select-candidate']").forEach((button) => {
    button.addEventListener("click", () => {
      setSelectedCandidate(state.activeTool, button.dataset.key);
      refreshActivePanel();
    });
  });

  app.querySelectorAll("[data-action='toggle-near-optimal']").forEach((input) => {
    input.addEventListener("change", (event) => {
      state.nearOptimalOnly[event.currentTarget.dataset.tool] = event.currentTarget.checked;
      refreshActivePanel();
    });
  });
}

function applyStoryWeights(tool, stepIndex) {
  const story = rawPreset(tool).story;
  if (!story) {
    return;
  }
  const step = story.steps[stepIndex];
  if (!step?.weights) {
    return;
  }
  state.weights[tool] = { ...step.weights };
  state.selectedSolutionKey[tool] = null;
  render();
}

function randomizeLayoutEditor() {
  const preset = rawPreset("layout");
  preset.elements.forEach((element) => {
    state.layoutEditor.importance[element.id] = Number((0.2 + Math.random() * 1.25).toFixed(2));
  });
  preset.associations.forEach((association) => {
    state.layoutEditor.associations[`${association.left}|${association.right}`] = Number(
      (1 + Math.random() * 13).toFixed(1),
    );
  });
  preset.ordering.forEach((rule, index) => {
    state.layoutEditor.ordering[`${rule.left}|${rule.relation}|${rule.right}|${index}`] = Number(
      (4 + Math.random() * 20).toFixed(1),
    );
  });
}

function bindEvents() {
  app.querySelectorAll("[data-action='switch-tool']").forEach((button) => {
    button.addEventListener("click", () => {
      state.activeTool = button.dataset.tool;
      render();
    });
  });

  app.querySelectorAll("[data-action='set-mode']").forEach((button) => {
    button.addEventListener("click", () => {
      state.interactionMode = button.dataset.mode;
      render();
    });
  });

  app.querySelectorAll("[data-action='preset']").forEach((select) => {
    select.addEventListener("change", (event) => {
      const tool = event.currentTarget.dataset.tool;
      state.selectedPreset[tool] = event.currentTarget.value;
      state.selectedSolutionKey[tool] = null;
      state.weights[tool] = { ...rawPreset(tool).weights };
      if (tool === "layout") {
        state.layoutEditor = createLayoutEditor(rawPreset("layout"));
      }
      render();
    });
  });

  app.querySelectorAll("[data-action='weight']").forEach((input) => {
    input.addEventListener("input", (event) => {
      const tool = event.currentTarget.dataset.tool;
      const key = event.currentTarget.dataset.key;
      const previous = snapshotActiveCandidate();
      state.lastWeightChange = {
        tool,
        label: titleCase(key),
        from: state.weights[tool][key],
        to: Number(event.currentTarget.value),
        previous,
        goal: activeResult().goal ?? "max",
      };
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
      state.selectedSolutionKey.menu = null;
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

  app.querySelectorAll("[data-action='story-prev']").forEach((button) => {
    button.addEventListener("click", () => {
      const tool = button.dataset.tool;
      state.storyStep[tool] = Math.max(0, (state.storyStep[tool] ?? 0) - 1);
      render();
    });
  });

  app.querySelectorAll("[data-action='story-next']").forEach((button) => {
    button.addEventListener("click", () => {
      const tool = button.dataset.tool;
      const steps = rawPreset(tool).story?.steps.length ?? 1;
      state.storyStep[tool] = Math.min(steps - 1, (state.storyStep[tool] ?? 0) + 1);
      render();
    });
  });

  app.querySelectorAll("[data-action='apply-story-weights']").forEach((button) => {
    button.addEventListener("click", () => {
      applyStoryWeights(button.dataset.tool, Number(button.dataset.step));
    });
  });

  app.querySelectorAll("[data-action='layout-importance']").forEach((input) => {
    input.addEventListener("input", (event) => {
      state.layoutEditor.importance[event.currentTarget.dataset.id] = Number(
        event.currentTarget.value,
      );
      state.selectedSolutionKey.layout = null;
      scheduleActivePanelRefresh();
    });
  });

  app.querySelectorAll("[data-action='layout-association']").forEach((input) => {
    input.addEventListener("input", (event) => {
      state.layoutEditor.associations[event.currentTarget.dataset.id] = Number(
        event.currentTarget.value,
      );
      state.selectedSolutionKey.layout = null;
      scheduleActivePanelRefresh();
    });
  });

  app.querySelectorAll("[data-action='layout-order']").forEach((input) => {
    input.addEventListener("input", (event) => {
      state.layoutEditor.ordering[event.currentTarget.dataset.id] = Number(
        event.currentTarget.value,
      );
      state.selectedSolutionKey.layout = null;
      scheduleActivePanelRefresh();
    });
  });

  app.querySelectorAll("[data-action='layout-reset']").forEach((button) => {
    button.addEventListener("click", () => {
      state.layoutEditor = createLayoutEditor(rawPreset("layout"));
      state.selectedSolutionKey.layout = null;
      render();
    });
  });

  app.querySelectorAll("[data-action='layout-randomize']").forEach((button) => {
    button.addEventListener("click", () => {
      randomizeLayoutEditor();
      state.selectedSolutionKey.layout = null;
      render();
    });
  });

  bindDynamicEvents();
}

render();
