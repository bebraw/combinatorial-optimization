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
  layout: [
    {
      id: "analytics-layout",
      name: "Analytics Dashboard Wireframe",
      description:
        "Search over a discretized CSS-grid canvas with overlap constraints, pairwise proximity, and relative placement rules.",
      weights: {
        proximity: 0.5,
        compactness: 0.2,
        order: 0.2,
        alignment: 0.1,
      },
      grid: { cols: 4, rows: 5 },
      elements: [
        { id: "header", name: "Header", sizes: [{ w: 4, h: 1 }] },
        { id: "search", name: "Search", sizes: [{ w: 2, h: 1 }] },
        { id: "filters", name: "Filters", sizes: [{ w: 1, h: 2 }] },
        { id: "results", name: "Results", sizes: [{ w: 3, h: 2 }] },
        { id: "details", name: "Details", sizes: [{ w: 1, h: 2 }] },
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
};
