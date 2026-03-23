export const presets = {
  functionality: [
    {
      id: "writing-suite",
      name: "Writing Suite Feature Set",
      description:
        "A small productivity app portfolio with directed dependencies and usefulness spillovers between features.",
      weights: {
        usefulness: 0.34,
        satisfaction: 0.22,
        ease: 0.18,
        profit: 0.26,
      },
      baseline: {
        selectedIds: [
          "save",
          "autosave",
          "cloud-sync",
          "collaboration",
          "templates",
          "export-pdf",
          "print",
          "print-setup",
        ],
      },
      story: {
        intro:
          "This scenario shows how optimization trims a bloated feature set into something that balances user value, implementation payoff, and dependency sanity.",
        steps: [
          {
            title: "Define the problem",
            body:
              "We start from a naive product plan that ships every feature. That sounds generous, but it also hides dependency problems and negative business tradeoffs.",
          },
          {
            title: "Inspect the baseline",
            body:
              "Compare the baseline against the optimized subset. The optimizer is allowed to remove features if they drag down the weighted objective.",
          },
          {
            title: "Emphasize usefulness",
            body:
              "Push usefulness up and see how dependency-enabling features stay while weak stand-alone features fall away.",
            weights: {
              usefulness: 0.5,
              satisfaction: 0.18,
              ease: 0.12,
              profit: 0.2,
            },
          },
          {
            title: "Look at the tradeoff frontier",
            body:
              "Near-optimal candidates show the space of reasonable product strategies, not just one answer. Click a nearby candidate to compare it against the best.",
          },
          {
            title: "Explain the final choice",
            body:
              "The best subset usually wins because it preserves high-utility clusters while avoiding redundant or dependency-breaking features.",
          },
        ],
      },
      features: [
        { id: "save", name: "Save", usefulness: 18, satisfaction: 9, ease: 10, profit: 8 },
        { id: "autosave", name: "Autosave", usefulness: 14, satisfaction: 8, ease: 9, profit: 7 },
        { id: "cloud-sync", name: "Cloud Sync", usefulness: 15, satisfaction: 8, ease: 7, profit: 6 },
        { id: "collaboration", name: "Collaboration", usefulness: 12, satisfaction: 9, ease: 6, profit: 9 },
        { id: "templates", name: "Templates", usefulness: 11, satisfaction: 8, ease: 7, profit: 6 },
        { id: "export-pdf", name: "Export PDF", usefulness: 10, satisfaction: 7, ease: 8, profit: 7 },
        { id: "print", name: "Print", usefulness: 8, satisfaction: 5, ease: 8, profit: 4 },
        { id: "print-setup", name: "Print Setup", usefulness: 3, satisfaction: 3, ease: 4, profit: 1 },
      ],
      pairUsefulness: [
        { from: "save", to: "autosave", presentBonus: 8, absentPenalty: -2 },
        { from: "save", to: "cloud-sync", presentBonus: 6, absentPenalty: -1 },
        { from: "cloud-sync", to: "collaboration", presentBonus: 12, absentPenalty: -8 },
        { from: "collaboration", to: "cloud-sync", presentBonus: 10, absentPenalty: -10 },
        { from: "templates", to: "save", presentBonus: 5, absentPenalty: -2 },
        { from: "export-pdf", to: "save", presentBonus: 7, absentPenalty: -3 },
        { from: "print-setup", to: "print", presentBonus: 14, absentPenalty: -12 },
      ],
      dependencies: [
        { feature: "collaboration", dependsOn: "cloud-sync", regret: 18 },
        { feature: "templates", dependsOn: "save", regret: 8 },
        { feature: "export-pdf", dependsOn: "save", regret: 10 },
        { feature: "print-setup", dependsOn: "print", regret: 20 },
      ],
    },
  ],
  labels: [
    {
      id: "workspace-labels",
      name: "Workspace Command Labels",
      description:
        "Choose command names that balance memorability, typing speed, and stylistic consistency.",
      weights: {
        memorability: 0.45,
        typing: 0.25,
        consistency: 0.3,
      },
      baseline: {
        labelIdsByCommand: {
          save: "save",
          duplicate: "duplicate",
          delete: "delete",
          archive: "archive",
          find: "find",
        },
      },
      commands: [
        {
          id: "save",
          name: "Save current work",
          labels: [
            { id: "save", text: "Save", memorability: 1.1, typingTime: 1.1, style: "plain" },
            { id: "store", text: "Store", memorability: 1.8, typingTime: 1.4, style: "formal" },
            { id: "keep", text: "Keep", memorability: 1.5, typingTime: 1.0, style: "casual" },
          ],
        },
        {
          id: "duplicate",
          name: "Duplicate selected item",
          labels: [
            { id: "duplicate", text: "Duplicate", memorability: 1.7, typingTime: 1.9, style: "plain" },
            { id: "copy", text: "Copy", memorability: 1.2, typingTime: 1.0, style: "plain" },
            { id: "clone", text: "Clone", memorability: 1.8, typingTime: 1.2, style: "developer" },
          ],
        },
        {
          id: "delete",
          name: "Delete selected item",
          labels: [
            { id: "delete", text: "Delete", memorability: 1.2, typingTime: 1.5, style: "plain" },
            { id: "remove", text: "Remove", memorability: 1.4, typingTime: 1.6, style: "formal" },
            { id: "trash", text: "Trash", memorability: 1.6, typingTime: 1.0, style: "casual" },
          ],
        },
        {
          id: "archive",
          name: "Archive completed item",
          labels: [
            { id: "archive", text: "Archive", memorability: 1.3, typingTime: 1.7, style: "formal" },
            { id: "file", text: "File", memorability: 1.9, typingTime: 0.9, style: "formal" },
            { id: "store-archive", text: "Store", memorability: 1.8, typingTime: 1.4, style: "formal" },
          ],
        },
        {
          id: "find",
          name: "Find matching content",
          labels: [
            { id: "find", text: "Find", memorability: 1.0, typingTime: 0.9, style: "plain" },
            { id: "search", text: "Search", memorability: 1.2, typingTime: 1.2, style: "plain" },
            { id: "locate", text: "Locate", memorability: 1.8, typingTime: 1.5, style: "formal" },
          ],
        },
      ],
      relations: [
        { left: "save", right: "archive", weight: 5 },
        { left: "save", right: "duplicate", weight: 3 },
        { left: "delete", right: "archive", weight: 4 },
        { left: "find", right: "delete", weight: 1 },
      ],
      styleDistances: {
        plain: { plain: 0, formal: 1.0, casual: 1.2, developer: 0.7 },
        formal: { plain: 1.0, formal: 0, casual: 1.8, developer: 1.2 },
        casual: { plain: 1.2, formal: 1.8, casual: 0, developer: 1.5 },
        developer: { plain: 0.7, formal: 1.2, casual: 1.5, developer: 0 },
      },
    },
  ],
  menu: [
    {
      id: "editor-menu",
      name: "Text Editor Command Menu",
      description:
        "Optimize a compact command palette or toolbar by combining selection cost with semantic adjacency.",
      weights: {
        selection: 0.62,
        grouping: 0.38,
      },
      baseline: {
        ordering: ["save", "undo", "open", "find", "redo", "new", "replace", "export"],
      },
      grid: { cols: 4 },
      commands: [
        { id: "new", name: "New", frequency: 8 },
        { id: "open", name: "Open", frequency: 12 },
        { id: "save", name: "Save", frequency: 16 },
        { id: "undo", name: "Undo", frequency: 14 },
        { id: "redo", name: "Redo", frequency: 10 },
        { id: "find", name: "Find", frequency: 11 },
        { id: "replace", name: "Replace", frequency: 7 },
        { id: "export", name: "Export", frequency: 5 },
      ],
      associations: [
        { left: "undo", right: "redo", weight: 8 },
        { left: "find", right: "replace", weight: 10 },
        { left: "open", right: "save", weight: 5 },
        { left: "save", right: "export", weight: 6 },
        { left: "new", right: "open", weight: 4 },
      ],
    },
  ],
  foragingMenu: [
    {
      id: "creative-suite-foraging",
      name: "Creative Suite Hierarchical Menu",
      description:
        "A small tab-and-group menu instance inspired by foraging-based hierarchical menu optimization.",
      weights: {
        navigation: 0.55,
        scent: 0.25,
        cohesion: 0.2,
      },
      baseline: {
        assignment: ["save", "undo", "open", "find", "redo", "replace", "export", "__empty__"],
      },
      story: {
        intro:
          "Hierarchical menus are harder to explain than flat ones because ordering and grouping matter together. This story makes the information-scent idea visible.",
        steps: [
          {
            title: "Start with a naive hierarchy",
            body:
              "The baseline fills groups in a simple sequential way. It ignores whether lead items actually tell the user what is inside each group.",
          },
          {
            title: "Focus on navigation time",
            body:
              "Early slots and shallow groups become more valuable when navigation dominates.",
            weights: {
              navigation: 0.7,
              scent: 0.15,
              cohesion: 0.15,
            },
          },
          {
            title: "Focus on information scent",
            body:
              "Now the optimizer tries harder to make group-leading commands representative of the rest of the group.",
            weights: {
              navigation: 0.4,
              scent: 0.4,
              cohesion: 0.2,
            },
          },
          {
            title: "Compare close hierarchies",
            body:
              "Two menus can have similar total cost but teach very different grouping strategies. Use the comparison and search map to inspect that frontier.",
          },
        ],
      },
      structure: {
        tabs: 2,
        groupsPerTab: 2,
        slotsPerGroup: 2,
      },
      commands: [
        { id: "open", name: "Open", frequency: 13 },
        { id: "save", name: "Save", frequency: 16 },
        { id: "export", name: "Export", frequency: 7 },
        { id: "undo", name: "Undo", frequency: 15 },
        { id: "redo", name: "Redo", frequency: 10 },
        { id: "replace", name: "Replace", frequency: 8 },
      ],
      associations: [
        { left: "open", right: "save", weight: 0.78 },
        { left: "save", right: "export", weight: 0.82 },
        { left: "undo", right: "redo", weight: 0.96 },
        { left: "replace", right: "open", weight: 0.34 },
        { left: "replace", right: "save", weight: 0.28 },
        { left: "replace", right: "export", weight: 0.41 },
      ],
    },
  ],
  layout: [
    {
      id: "analytics-layout",
      name: "Analytics Dashboard Wireframe",
      description:
        "Search over a discretized CSS-grid canvas with overlap constraints, pairwise proximity, and relative placement rules.",
      weights: {
        proximity: 0.38,
        compactness: 0.14,
        order: 0.16,
        alignment: 0.08,
        importance: 0.24,
      },
      baseline: {
        placements: [
          { id: "header", x: 0, y: 0, w: 4, h: 1 },
          { id: "search", x: 0, y: 1, w: 2, h: 1 },
          { id: "details", x: 2, y: 1, w: 2, h: 1 },
          { id: "filters", x: 0, y: 2, w: 1, h: 2 },
          { id: "results", x: 1, y: 2, w: 3, h: 2 },
        ],
      },
      story: {
        intro:
          "This story is useful in class because the layout module makes objective conflicts highly visible: compactness, semantic proximity, reading order, edge alignment, and element importance all pull in slightly different directions.",
        steps: [
          {
            title: "See the hand-authored baseline",
            body:
              "The baseline is plausible, but not optimized. It gives us something concrete to compare against when the algorithm starts moving blocks around.",
          },
          {
            title: "Prioritize semantic proximity",
            body:
              "When proximity matters most, elements with stronger relationships are pulled together.",
            weights: {
              proximity: 0.55,
              compactness: 0.1,
              order: 0.12,
              alignment: 0.08,
              importance: 0.15,
            },
          },
          {
            title: "Prioritize importance and order",
            body:
              "Now the most important and top-of-flow elements are rewarded for being closer to the top-left and for respecting reading structure.",
            weights: {
              proximity: 0.24,
              compactness: 0.12,
              order: 0.22,
              alignment: 0.06,
              importance: 0.36,
            },
          },
          {
            title: "Edit the problem itself",
            body:
              "Change element importance, association strength, and order penalties to see how the optimization problem definition changes the output.",
          },
          {
            title: "Read the frontier",
            body:
              "Use the search map to inspect how close candidates trade compactness against semantic grouping and ordering.",
          },
        ],
      },
      grid: { cols: 4, rows: 5 },
      elements: [
        { id: "header", name: "Header", importance: 0.72, sizes: [{ w: 4, h: 1 }] },
        { id: "search", name: "Search", importance: 0.98, sizes: [{ w: 2, h: 1 }] },
        { id: "filters", name: "Filters", importance: 0.74, sizes: [{ w: 1, h: 2 }] },
        { id: "results", name: "Results", importance: 1.0, sizes: [{ w: 3, h: 2 }] },
        { id: "details", name: "Details", importance: 0.62, sizes: [{ w: 1, h: 2 }] },
      ],
      associations: [
        { left: "header", right: "search", weight: 4 },
        { left: "search", right: "results", weight: 10 },
        { left: "filters", right: "results", weight: 8 },
        { left: "results", right: "details", weight: 8 },
      ],
      ordering: [
        { left: "header", relation: "above", right: "search", penalty: 10 },
        { left: "header", relation: "above", right: "results", penalty: 18 },
        { left: "filters", relation: "leftOf", right: "results", penalty: 18 },
        { left: "search", relation: "above", right: "results", penalty: 10 },
        { left: "results", relation: "leftOf", right: "details", penalty: 12 },
      ],
    },
  ],
  reverseOrc: [
    {
      id: "responsive-toolbar-samples",
      name: "Responsive Toolbar Samples",
      description:
        "Infer responsive layout rules from sampled toolbar states across shrinking viewport widths.",
      weights: {},
      baseline: {
        width: 960,
      },
      elements: [
        { id: "logo", name: "Logo" },
        { id: "search", name: "Search" },
        { id: "filter", name: "Filters" },
        { id: "share", name: "Share" },
        { id: "help", name: "Help" },
      ],
      samples: [
        {
          width: 960,
          placements: [
            { id: "logo", x: 0, y: 0, w: 1.1, h: 1 },
            { id: "search", x: 1.35, y: 0, w: 2.1, h: 1 },
            { id: "filter", x: 3.75, y: 0, w: 1, h: 1 },
            { id: "share", x: 5.05, y: 0, w: 1, h: 1 },
            { id: "help", x: 6.35, y: 0, w: 0.95, h: 1 },
          ],
        },
        {
          width: 720,
          placements: [
            { id: "logo", x: 0, y: 0, w: 1.1, h: 1 },
            { id: "search", x: 1.35, y: 0, w: 1.8, h: 1 },
            { id: "filter", x: 3.45, y: 0, w: 1, h: 1 },
            { id: "share", x: 4.75, y: 0, w: 1, h: 1 },
            { id: "help", x: 6.05, y: 0, w: 0.95, h: 1 },
          ],
        },
        {
          width: 560,
          placements: [
            { id: "logo", x: 0, y: 0, w: 1.1, h: 1 },
            { id: "search", x: 1.35, y: 0, w: 2.25, h: 1 },
            { id: "filter", x: 0, y: 1.2, w: 1.1, h: 1 },
            { id: "share", x: 1.35, y: 1.2, w: 1.1, h: 1 },
            { id: "help", x: 2.7, y: 1.2, w: 1.1, h: 1 },
          ],
        },
        {
          width: 420,
          placements: [
            { id: "logo", x: 0, y: 0, w: 1, h: 1 },
            { id: "search", x: 0, y: 1.2, w: 2.4, h: 1 },
            { id: "filter", x: 0, y: 2.4, w: 1.15, h: 1 },
            { id: "share", x: 1.35, y: 2.4, w: 1.15, h: 1 },
          ],
        },
      ],
    },
  ],
};
