const EPSILON = 1e-9;

function sum(values) {
  return values.reduce((total, value) => total + value, 0);
}

function round(value) {
  return Number.parseFloat(value.toFixed(3));
}

function sortCandidates(candidates, goal) {
  return [...candidates].sort((left, right) =>
    goal === "max" ? right.objective - left.objective : left.objective - right.objective,
  );
}

function desirability(value, min, max, direction) {
  if (Math.abs(max - min) < EPSILON) {
    return 1;
  }
  const scaled = (value - min) / (max - min);
  return direction === "max" ? scaled : 1 - scaled;
}

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

function formatDelta(delta, goal) {
  if (Math.abs(delta) < 0.001) {
    return "no change";
  }

  const direction =
    goal === "max" ? (delta >= 0 ? "up" : "down") : delta <= 0 ? "down" : "up";
  return `${direction} ${Math.abs(delta).toFixed(2)}`;
}

function topMetrics(descriptors, weights = {}) {
  return [...descriptors]
    .filter((descriptor) => descriptor.weightKey && weights[descriptor.weightKey] !== undefined)
    .sort((left, right) => (weights[right.weightKey] ?? 0) - (weights[left.weightKey] ?? 0))
    .slice(0, 3)
    .map((descriptor) => descriptor.key);
}

function annotateCandidates(candidates, options) {
  const {
    goal,
    descriptors,
    baselineKey,
    summaryBuilder,
    factsBuilder,
    diffBuilder,
    searchAxes,
    weights,
    objectiveLabel,
  } = options;

  const sorted = sortCandidates(candidates, goal);
  const rawBaseline = sorted.find((candidate) => candidate.key === baselineKey) ?? sorted[0];
  const ranges = Object.fromEntries(
    descriptors.map((descriptor) => [
      descriptor.key,
      {
        min: Math.min(...sorted.map((candidate) => candidate.components[descriptor.key] ?? 0)),
        max: Math.max(...sorted.map((candidate) => candidate.components[descriptor.key] ?? 0)),
      },
    ]),
  );
  const objectiveMin = Math.min(...sorted.map((candidate) => candidate.objective));
  const objectiveMax = Math.max(...sorted.map((candidate) => candidate.objective));

  const annotated = sorted.map((candidate, index) => {
    const normalizedComponents = Object.fromEntries(
      descriptors.map((descriptor) => [
        descriptor.key,
        clamp01(
          desirability(
            candidate.components[descriptor.key] ?? 0,
            ranges[descriptor.key].min,
            ranges[descriptor.key].max,
            descriptor.direction,
          ),
        ),
      ]),
    );
    return {
      ...candidate,
      rank: index + 1,
      normalizedObjective: clamp01(
        desirability(candidate.objective, objectiveMin, objectiveMax, goal),
      ),
      normalizedComponents,
    };
  });

  const baseline = annotated.find((candidate) => candidate.key === rawBaseline.key) ?? annotated[0];
  const finalCandidates = annotated.map((candidate) => {
    const diff = diffBuilder(candidate, baseline);
    const facts = factsBuilder(candidate, baseline, diff).slice(0, 3);
    return {
      ...candidate,
      diff,
      facts,
      summary: summaryBuilder(candidate, baseline, diff),
    };
  });

  const best = finalCandidates[0];
  return {
    goal,
    objectiveLabel,
    componentDescriptors: descriptors,
    primaryMetricKeys: topMetrics(descriptors, weights),
    searchAxes,
    allCandidates: finalCandidates,
    best,
    baseline:
      finalCandidates.find((candidate) => candidate.key === baseline.key) ?? finalCandidates[0],
    alternatives: finalCandidates.filter((candidate) => candidate.key !== best.key).slice(0, 5),
    explored: candidates.length,
  };
}

function featureSetDiff(candidate, baseline) {
  const baselineIds = new Set(baseline.selected.map((feature) => feature.id));
  const candidateIds = new Set(candidate.selected.map((feature) => feature.id));
  return {
    added: candidate.selected.filter((feature) => !baselineIds.has(feature.id)),
    removed: baseline.selected.filter((feature) => !candidateIds.has(feature.id)),
    objectiveDelta: round(candidate.objective - baseline.objective),
  };
}

export function optimizeFunctionality(preset, weights) {
  const features = preset.features;
  const featureById = new Map(features.map((feature) => [feature.id, feature]));
  const baselineIds = new Set(preset.baseline.selectedIds);
  const candidates = [];

  for (let mask = 1; mask < 1 << features.length; mask += 1) {
    const selected = features.filter((_, index) => (mask >> index) & 1);
    const selectedIds = new Set(selected.map((feature) => feature.id));
    const usefulnessBase = sum(selected.map((feature) => feature.usefulness));
    const usefulnessLinks = sum(
      preset.pairUsefulness.map((pair) => {
        if (!selectedIds.has(pair.from)) {
          return 0;
        }
        return selectedIds.has(pair.to) ? pair.presentBonus : pair.absentPenalty;
      }),
    );
    const satisfaction = sum(selected.map((feature) => feature.satisfaction));
    const ease = sum(selected.map((feature) => feature.ease));
    const profit = sum(selected.map((feature) => feature.profit));
    const regretDependencies = preset.dependencies
      .filter((dependency) => selectedIds.has(dependency.feature) && !selectedIds.has(dependency.dependsOn))
      .map((dependency) => ({
        ...dependency,
        featureName: featureById.get(dependency.feature)?.name ?? dependency.feature,
        dependsOnName: featureById.get(dependency.dependsOn)?.name ?? dependency.dependsOn,
      }));
    const regret = sum(regretDependencies.map((dependency) => dependency.regret));
    const usefulness = usefulnessBase + usefulnessLinks - regret;
    const objective =
      weights.usefulness * usefulness +
      weights.satisfaction * satisfaction +
      weights.ease * ease +
      weights.profit * profit;
    const key = selected
      .map((feature) => feature.id)
      .sort()
      .join("|");

    candidates.push({
      key,
      objective,
      selected,
      selectedIds,
      components: {
        usefulness,
        satisfaction,
        ease,
        profit,
        regret,
      },
      constraints: regretDependencies.map(
        (dependency) =>
          `${dependency.featureName} is selected without ${dependency.dependsOnName}.`,
      ),
      artifact: {
        selectedIds: selected.map((feature) => feature.id),
      },
    });
  }

  const baselineKey = [...baselineIds].sort().join("|");
  return annotateCandidates(candidates, {
    goal: "max",
    objectiveLabel: "Weighted score",
    weights,
    searchAxes: {
      x: "usefulness",
      y: "profit",
      xLabel: "Usefulness",
      yLabel: "Profitability",
    },
    descriptors: [
      { key: "usefulness", label: "Usefulness", direction: "max", weightKey: "usefulness" },
      { key: "satisfaction", label: "Satisfaction", direction: "max", weightKey: "satisfaction" },
      { key: "ease", label: "Ease of use", direction: "max", weightKey: "ease" },
      { key: "profit", label: "Profit", direction: "max", weightKey: "profit" },
      { key: "regret", label: "Dependency regret", direction: "min" },
    ],
    baselineKey,
    diffBuilder: featureSetDiff,
    factsBuilder: (candidate, baseline, diff) => {
      const facts = [];
      if (diff.added.length > 0) {
        facts.push(`Adds ${diff.added.map((feature) => feature.name).join(", ")} over the baseline.`);
      }
      if (diff.removed.length > 0) {
        facts.push(
          `Removes ${diff.removed.map((feature) => feature.name).join(", ")} to simplify the set.`,
        );
      }
      if (candidate.components.regret > 0) {
        facts.push(`Carries ${candidate.components.regret.toFixed(1)} points of dependency regret.`);
      } else {
        facts.push("Avoids all dependency regret in this scenario.");
      }
      return facts;
    },
    summaryBuilder: (candidate, baseline, diff) =>
      `${candidate.selected.length} features with ${formatDelta(diff.objectiveDelta, "max")} versus the naive all-features baseline.`,
  });
}

function labelDistance(leftLabel, rightLabel, preset) {
  if (leftLabel.text === rightLabel.text) {
    return 0;
  }
  const byStyle = preset.styleDistances[leftLabel.style]?.[rightLabel.style];
  const styleGap = byStyle ?? 1.4;
  const lengthGap = Math.abs(leftLabel.text.length - rightLabel.text.length) * 0.08;
  return styleGap + lengthGap;
}

function labelAssignmentDiff(candidate, baseline) {
  const changes = candidate.assignments
    .map((assignment) => {
      const baselineAssignment = baseline.assignments.find(
        (entry) => entry.command.id === assignment.command.id,
      );
      return {
        command: assignment.command,
        from: baselineAssignment?.label,
        to: assignment.label,
      };
    })
    .filter((change) => change.from?.id !== change.to.id);

  return {
    changed: changes,
    objectiveDelta: round(candidate.objective - baseline.objective),
  };
}

export function optimizeLabels(preset, weights) {
  const candidates = [];
  const commands = preset.commands;
  const choice = [];

  function explore(index) {
    if (index === commands.length) {
      const memorability = sum(choice.map((entry) => entry.label.memorability));
      const typing = sum(choice.map((entry) => entry.label.typingTime));
      const consistency = sum(
        preset.relations.map((relation) => {
          const left = choice.find((entry) => entry.command.id === relation.left);
          const right = choice.find((entry) => entry.command.id === relation.right);
          if (!left || !right) {
            return 0;
          }
          return relation.weight * labelDistance(left.label, right.label, preset);
        }),
      );
      const objective =
        weights.memorability * memorability +
        weights.typing * typing +
        weights.consistency * consistency;

      candidates.push({
        key: choice.map((entry) => `${entry.command.id}:${entry.label.id}`).join("|"),
        objective,
        assignments: choice.map((entry) => ({ ...entry })),
        components: {
          memorability,
          typing,
          consistency,
        },
        constraints: [],
        artifact: {
          labelsByCommand: Object.fromEntries(
            choice.map((entry) => [entry.command.id, entry.label.id]),
          ),
        },
      });
      return;
    }

    const command = commands[index];
    for (const label of command.labels) {
      choice.push({ command, label });
      explore(index + 1);
      choice.pop();
    }
  }

  explore(0);

  const baselineKey = commands
    .map((command) => `${command.id}:${preset.baseline.labelIdsByCommand[command.id]}`)
    .join("|");

  return annotateCandidates(candidates, {
    goal: "min",
    objectiveLabel: "Total cost",
    weights,
    searchAxes: {
      x: "memorability",
      y: "consistency",
      xLabel: "Memorability cost",
      yLabel: "Consistency cost",
    },
    descriptors: [
      { key: "memorability", label: "Memorability", direction: "min", weightKey: "memorability" },
      { key: "typing", label: "Typing effort", direction: "min", weightKey: "typing" },
      { key: "consistency", label: "Consistency cost", direction: "min", weightKey: "consistency" },
    ],
    baselineKey,
    diffBuilder: labelAssignmentDiff,
    factsBuilder: (candidate, baseline, diff) => {
      const facts = [];
      if (diff.changed.length > 0) {
        facts.push(
          `Changes ${diff.changed
            .slice(0, 3)
            .map((change) => `${change.command.name} from ${change.from?.text ?? "?"} to ${change.to.text}`)
            .join("; ")}.`,
        );
      }
      facts.push(`Typing cost: ${candidate.components.typing.toFixed(2)}.`);
      facts.push(`Consistency cost: ${candidate.components.consistency.toFixed(2)}.`);
      return facts;
    },
    summaryBuilder: (candidate, baseline, diff) =>
      `${diff.changed.length} label changes with ${formatDelta(diff.objectiveDelta, "min")} versus the first-choice baseline.`,
  });
}

function permute(items) {
  const results = [];
  const used = Array(items.length).fill(false);
  const current = [];

  function explore() {
    if (current.length === items.length) {
      results.push([...current]);
      return;
    }
    for (let index = 0; index < items.length; index += 1) {
      if (used[index]) {
        continue;
      }
      used[index] = true;
      current.push(items[index]);
      explore();
      current.pop();
      used[index] = false;
    }
  }

  explore();
  return results;
}

function menuSlot(index, mode, preset) {
  if (mode === "linear") {
    return { row: index, col: 0 };
  }
  return {
    row: Math.floor(index / preset.grid.cols),
    col: index % preset.grid.cols,
  };
}

function menuSelectionCost(command, slot, mode) {
  if (mode === "linear") {
    return command.frequency * (1 + slot.row + 1);
  }
  const distance = Math.sqrt((slot.col + 0.75) ** 2 + (slot.row + 0.75) ** 2);
  return command.frequency * (1 + Math.log2(distance + 1.2) + 0.25 * (slot.col + 1));
}

function orderingDiff(candidate, baseline) {
  const baselineOrder = new Map(baseline.ordering.map((command, index) => [command.id, index]));
  const moved = candidate.ordering
    .map((command, index) => ({
      command,
      from: baselineOrder.get(command.id),
      to: index,
    }))
    .filter((entry) => entry.from !== entry.to);
  return {
    moved,
    objectiveDelta: round(candidate.objective - baseline.objective),
  };
}

export function optimizeMenu(preset, weights, mode = "linear") {
  const associationMap = new Map(
    preset.associations.map((association) => [
      [association.left, association.right].sort().join("|"),
      association.weight,
    ]),
  );

  const candidates = permute(preset.commands).map((ordering) => {
    const positions = new Map(
      ordering.map((command, index) => [command.id, menuSlot(index, mode, preset)]),
    );
    const selection = sum(
      ordering.map((command, index) => menuSelectionCost(command, menuSlot(index, mode, preset), mode)),
    );
    let grouping = 0;
    for (let i = 0; i < ordering.length; i += 1) {
      for (let j = i + 1; j < ordering.length; j += 1) {
        const left = ordering[i];
        const right = ordering[j];
        const weight = associationMap.get([left.id, right.id].sort().join("|")) ?? 0;
        if (weight < EPSILON) {
          continue;
        }
        const leftPos = positions.get(left.id);
        const rightPos = positions.get(right.id);
        grouping +=
          weight *
          (Math.abs(leftPos.row - rightPos.row) + Math.abs(leftPos.col - rightPos.col));
      }
    }
    return {
      key: ordering.map((command) => command.id).join("|"),
      objective: weights.selection * selection + weights.grouping * grouping,
      ordering,
      positions,
      components: {
        selection,
        grouping,
      },
      constraints: [],
      artifact: {
        orderingIds: ordering.map((command) => command.id),
        mode,
      },
    };
  });

  const baselineKey = preset.baseline.ordering.join("|");
  return annotateCandidates(candidates, {
    goal: "min",
    objectiveLabel: "Total cost",
    weights,
    searchAxes: {
      x: "selection",
      y: "grouping",
      xLabel: "Selection cost",
      yLabel: "Grouping cost",
    },
    descriptors: [
      { key: "selection", label: "Selection cost", direction: "min", weightKey: "selection" },
      { key: "grouping", label: "Grouping cost", direction: "min", weightKey: "grouping" },
    ],
    baselineKey,
    diffBuilder: orderingDiff,
    factsBuilder: (candidate, baseline, diff) => {
      const facts = [];
      if (diff.moved.length > 0) {
        facts.push(
          `Moves ${diff.moved
            .slice(0, 3)
            .map((entry) => `${entry.command.name} to slot ${entry.to + 1}`)
            .join(", ")}.`,
        );
      }
      facts.push(`Selection cost: ${candidate.components.selection.toFixed(2)}.`);
      facts.push(`Grouping cost: ${candidate.components.grouping.toFixed(2)}.`);
      return facts;
    },
    summaryBuilder: (candidate, baseline, diff) =>
      `${diff.moved.length} moved commands with ${formatDelta(diff.objectiveDelta, "min")} versus the frequency-sorted baseline.`,
  });
}

function associationLookup(associations) {
  return new Map(
    associations.map((association) => [
      [association.left, association.right].sort().join("|"),
      association.weight,
    ]),
  );
}

function similarityBetween(associationMap, leftId, rightId) {
  if (leftId === rightId) {
    return 1;
  }
  return associationMap.get([leftId, rightId].sort().join("|")) ?? 0.1;
}

function buildSlotDescriptors(structure) {
  const slots = [];
  for (let tab = 0; tab < structure.tabs; tab += 1) {
    for (let group = 0; group < structure.groupsPerTab; group += 1) {
      for (let position = 0; position < structure.slotsPerGroup; position += 1) {
        slots.push({ tab, group, position });
      }
    }
  }
  return slots;
}

function buildForagingHierarchy(assignment, slotDescriptors, commandById, structure) {
  const tabs = Array.from({ length: structure.tabs }, (_, tabIndex) => ({
    tabIndex,
    groups: Array.from({ length: structure.groupsPerTab }, (_, groupIndex) => ({
      tabIndex,
      groupIndex,
      commands: [],
    })),
  }));
  const positions = new Map();
  assignment.forEach((itemId, index) => {
    if (itemId === "__empty__") {
      return;
    }
    const slot = slotDescriptors[index];
    const command = commandById.get(itemId);
    tabs[slot.tab].groups[slot.group].commands.push(command);
    positions.set(itemId, slot);
  });
  return { tabs, positions };
}

function isValidForagingHierarchy(tabs) {
  let seenEmptyTab = false;
  for (const tab of tabs) {
    const nonEmptyGroups = tab.groups.filter((group) => group.commands.length > 0);
    if (nonEmptyGroups.length === 0) {
      seenEmptyTab = true;
      continue;
    }
    if (seenEmptyTab) {
      return false;
    }
    let seenEmptyGroup = false;
    for (const group of tab.groups) {
      if (group.commands.length === 0) {
        seenEmptyGroup = true;
        continue;
      }
      if (seenEmptyGroup) {
        return false;
      }
    }
  }
  return true;
}

function firstCommandInTab(tab) {
  for (const group of tab.groups) {
    if (group.commands.length > 0) {
      return group.commands[0];
    }
  }
  return null;
}

function tabSignature(tab) {
  return tab.groups
    .filter((group) => group.commands.length > 0)
    .map((group) => group.commands.map((command) => command.id).join(","))
    .join("|");
}

function foragingDiff(candidate, baseline) {
  const changedTabs = candidate.tabs
    .map((tab, index) => ({
      index,
      changed: tabSignature(tab) !== tabSignature(baseline.tabs[index]),
    }))
    .filter((entry) => entry.changed);
  return {
    changedTabs,
    objectiveDelta: round(candidate.objective - baseline.objective),
  };
}

export function optimizeForagingMenu(preset, weights) {
  const structure = preset.structure;
  const slotDescriptors = buildSlotDescriptors(structure);
  const commandById = new Map(preset.commands.map((command) => [command.id, command]));
  const associationMap = associationLookup(preset.associations);
  const counts = new Map(preset.commands.map((command) => [command.id, 1]));
  counts.set("__empty__", slotDescriptors.length - preset.commands.length);
  const candidates = [];

  function evaluateAssignment(assignment) {
    const hierarchy = buildForagingHierarchy(assignment, slotDescriptors, commandById, structure);
    if (!isValidForagingHierarchy(hierarchy.tabs)) {
      return;
    }
    let navigation = 0;
    let scent = 0;
    hierarchy.tabs.forEach((tab) => {
      const tabLead = firstCommandInTab(tab);
      if (!tabLead) {
        return;
      }
      tab.groups.forEach((group) => {
        if (group.commands.length === 0) {
          return;
        }
        const groupLead = group.commands[0];
        group.commands.forEach((command, positionIndex) => {
          navigation +=
            command.frequency *
            (0.85 + tab.tabIndex * 1.05 + group.groupIndex * 0.75 + positionIndex * 0.45);
          scent +=
            command.frequency *
            ((1 - similarityBetween(associationMap, command.id, tabLead.id)) * 1.8 +
              (1 - similarityBetween(associationMap, command.id, groupLead.id)) * 1.2);
        });
      });
    });

    let cohesion = 0;
    for (const association of preset.associations) {
      const left = hierarchy.positions.get(association.left);
      const right = hierarchy.positions.get(association.right);
      if (!left || !right) {
        continue;
      }
      cohesion +=
        association.weight *
        (Math.abs(left.tab - right.tab) * 3 +
          Math.abs(left.group - right.group) * 1.6 +
          Math.abs(left.position - right.position) * 0.6);
    }

    candidates.push({
      key: assignment.join("|"),
      objective:
        weights.navigation * navigation +
        weights.scent * scent +
        weights.cohesion * cohesion,
      tabs: hierarchy.tabs.map((tab) => ({
        ...tab,
        lead: firstCommandInTab(tab),
      })),
      assignment,
      components: {
        navigation,
        scent,
        cohesion,
      },
      constraints: [],
      artifact: {
        assignment,
      },
    });
  }

  function explore(depth, assignment) {
    if (depth === slotDescriptors.length) {
      evaluateAssignment([...assignment]);
      return;
    }
    for (const [itemId, remaining] of counts.entries()) {
      if (remaining === 0) {
        continue;
      }
      counts.set(itemId, remaining - 1);
      assignment.push(itemId);
      explore(depth + 1, assignment);
      assignment.pop();
      counts.set(itemId, remaining);
    }
  }

  explore(0, []);

  return annotateCandidates(candidates, {
    goal: "min",
    objectiveLabel: "Total cost",
    weights,
    searchAxes: {
      x: "navigation",
      y: "scent",
      xLabel: "Navigation cost",
      yLabel: "Information scent cost",
    },
    descriptors: [
      { key: "navigation", label: "Navigation cost", direction: "min", weightKey: "navigation" },
      { key: "scent", label: "Information scent cost", direction: "min", weightKey: "scent" },
      { key: "cohesion", label: "Cohesion cost", direction: "min", weightKey: "cohesion" },
    ],
    baselineKey: preset.baseline.assignment.join("|"),
    diffBuilder: foragingDiff,
    factsBuilder: (candidate, baseline, diff) => {
      const facts = [];
      facts.push(`${diff.changedTabs.length} tab/group regions change relative to the baseline.`);
      facts.push(`Navigation cost: ${candidate.components.navigation.toFixed(2)}.`);
      facts.push(`Information scent cost: ${candidate.components.scent.toFixed(2)}.`);
      return facts;
    },
    summaryBuilder: (candidate, baseline, diff) =>
      `${diff.changedTabs.length} structural changes with ${formatDelta(diff.objectiveDelta, "min")} versus the sequential hierarchy baseline.`,
  });
}

function area(rect) {
  return rect.w * rect.h;
}

function overlaps(left, right) {
  return !(
    left.x + left.w <= right.x ||
    right.x + right.w <= left.x ||
    left.y + left.h <= right.y ||
    right.y + right.h <= left.y
  );
}

function center(rect) {
  return {
    x: rect.x + rect.w / 2,
    y: rect.y + rect.h / 2,
  };
}

function generatePlacements(element, grid) {
  const placements = [];
  for (const size of element.sizes) {
    for (let y = 0; y <= grid.rows - size.h; y += 1) {
      for (let x = 0; x <= grid.cols - size.w; x += 1) {
        placements.push({
          id: element.id,
          name: element.name,
          importance: element.importance ?? 1,
          x,
          y,
          w: size.w,
          h: size.h,
        });
      }
    }
  }
  return placements;
}

function alignmentScore(placements, grid) {
  let score = 0;
  for (const placement of placements) {
    if (placement.x === 0) {
      score += 1;
    }
    if (placement.y === 0) {
      score += 1;
    }
    if (placement.x + placement.w === grid.cols) {
      score += 1;
    }
    if (placement.y + placement.h === grid.rows) {
      score += 1;
    }
  }
  for (let i = 0; i < placements.length; i += 1) {
    for (let j = i + 1; j < placements.length; j += 1) {
      const left = placements[i];
      const right = placements[j];
      score += Number(left.x === right.x);
      score += Number(left.y === right.y);
      score += Number(left.x + left.w === right.x + right.w);
      score += Number(left.y + left.h === right.y + right.h);
    }
  }
  return score;
}

function orderingPenalty(ordering, placementsById) {
  const violations = [];
  for (const rule of ordering) {
    const left = placementsById.get(rule.left);
    const right = placementsById.get(rule.right);
    if (!left || !right) {
      continue;
    }
    let isSatisfied = true;
    if (rule.relation === "above") {
      isSatisfied = left.y + left.h <= right.y;
    }
    if (rule.relation === "leftOf") {
      isSatisfied = left.x + left.w <= right.x;
    }
    if (!isSatisfied) {
      violations.push(rule);
    }
  }
  return {
    penalty: sum(violations.map((rule) => rule.penalty)),
    violations,
  };
}

function compactnessPenalty(placements) {
  const minX = Math.min(...placements.map((placement) => placement.x));
  const minY = Math.min(...placements.map((placement) => placement.y));
  const maxX = Math.max(...placements.map((placement) => placement.x + placement.w));
  const maxY = Math.max(...placements.map((placement) => placement.y + placement.h));
  const used = sum(placements.map(area));
  return (maxX - minX) * (maxY - minY) - used;
}

function proximityPenalty(associations, placementsById) {
  let penalty = 0;
  for (const association of associations) {
    const left = placementsById.get(association.left);
    const right = placementsById.get(association.right);
    if (!left || !right) {
      continue;
    }
    const leftCenter = center(left);
    const rightCenter = center(right);
    penalty +=
      association.weight *
      (Math.abs(leftCenter.x - rightCenter.x) + Math.abs(leftCenter.y - rightCenter.y));
  }
  return penalty;
}

function importancePenalty(placements) {
  return sum(
    placements.map((placement) => {
      const midpoint = center(placement);
      return placement.importance * (midpoint.x + midpoint.y);
    }),
  );
}

function scoreLayoutCandidate(preset, placements, weights) {
  const placementsById = new Map(placements.map((placement) => [placement.id, placement]));
  const proximity = proximityPenalty(preset.associations, placementsById);
  const compactness = compactnessPenalty(placements);
  const orderState = orderingPenalty(preset.ordering, placementsById);
  const alignment = alignmentScore(placements, preset.grid);
  const importance = importancePenalty(placements);
  const objective =
    weights.proximity * proximity +
    weights.compactness * compactness +
    weights.order * orderState.penalty +
    weights.importance * importance -
    weights.alignment * alignment;

  return {
    key: placements
      .slice()
      .sort((left, right) => left.id.localeCompare(right.id))
      .map((placement) => `${placement.id}:${placement.x},${placement.y},${placement.w},${placement.h}`)
      .join("|"),
    objective,
    placements: placements.slice().sort((left, right) => left.id.localeCompare(right.id)),
    components: {
      proximity,
      compactness,
      order: orderState.penalty,
      alignment,
      importance,
    },
    constraints: orderState.violations.map(
      (rule) => `${rule.left} should be ${rule.relation} ${rule.right}.`,
    ),
    artifact: {
      placements: placements.map((placement) => ({ ...placement })),
    },
  };
}

function layoutDiff(candidate, baseline) {
  const baselineById = new Map(baseline.placements.map((placement) => [placement.id, placement]));
  const moved = candidate.placements
    .map((placement) => ({
      id: placement.id,
      from: baselineById.get(placement.id),
      to: placement,
    }))
    .filter(
      (entry) =>
        entry.from &&
        (entry.from.x !== entry.to.x ||
          entry.from.y !== entry.to.y ||
          entry.from.w !== entry.to.w ||
          entry.from.h !== entry.to.h),
    );
  return {
    moved,
    objectiveDelta: round(candidate.objective - baseline.objective),
  };
}

export function optimizeLayout(preset, weights) {
  const placementsByElement = new Map(
    preset.elements.map((element) => [element.id, generatePlacements(element, preset.grid)]),
  );
  const elements = [...preset.elements].sort((left, right) => {
    const leftArea = Math.max(...left.sizes.map(area));
    const rightArea = Math.max(...right.sizes.map(area));
    return rightArea - leftArea;
  });
  const candidates = [];

  function explore(index, placements) {
    if (index === elements.length) {
      candidates.push(scoreLayoutCandidate(preset, placements, weights));
      return;
    }
    const element = elements[index];
    for (const candidate of placementsByElement.get(element.id) ?? []) {
      if (placements.some((placement) => overlaps(placement, candidate))) {
        continue;
      }
      placements.push(candidate);
      explore(index + 1, placements);
      placements.pop();
    }
  }

  explore(0, []);
  const baselinePlacements = preset.baseline.placements.map((placement) => ({
    ...placement,
    name: preset.elements.find((element) => element.id === placement.id)?.name ?? placement.id,
    importance: preset.elements.find((element) => element.id === placement.id)?.importance ?? 1,
  }));
  const baselineCandidate = scoreLayoutCandidate(preset, baselinePlacements, weights);
  if (!candidates.find((candidate) => candidate.key === baselineCandidate.key)) {
    candidates.push(baselineCandidate);
  }

  return annotateCandidates(candidates, {
    goal: "min",
    objectiveLabel: "Weighted cost",
    weights,
    searchAxes: {
      x: "proximity",
      y: "importance",
      xLabel: "Proximity cost",
      yLabel: "Importance cost",
    },
    descriptors: [
      { key: "proximity", label: "Proximity cost", direction: "min", weightKey: "proximity" },
      { key: "compactness", label: "Compactness cost", direction: "min", weightKey: "compactness" },
      { key: "order", label: "Order penalty", direction: "min", weightKey: "order" },
      { key: "alignment", label: "Alignment reward", direction: "max", weightKey: "alignment" },
      { key: "importance", label: "Importance cost", direction: "min", weightKey: "importance" },
    ],
    baselineKey: baselineCandidate.key,
    diffBuilder: layoutDiff,
    factsBuilder: (candidate, baseline, diff) => {
      const facts = [];
      facts.push(`${diff.moved.length} blocks move relative to the hand-authored baseline.`);
      facts.push(`Order penalties: ${candidate.components.order.toFixed(2)}.`);
      facts.push(`Importance cost: ${candidate.components.importance.toFixed(2)}.`);
      return facts;
    },
    summaryBuilder: (candidate, baseline, diff) =>
      `${diff.moved.length} moved elements with ${formatDelta(diff.objectiveDelta, "min")} versus the baseline wireframe.`,
  });
}

function rowBands(placements) {
  const sorted = [...placements].sort((left, right) => left.y - right.y);
  const rows = [];
  for (const placement of sorted) {
    const row = rows.find((candidate) => Math.abs(candidate.anchor - placement.y) < 0.35);
    if (row) {
      row.items.push(placement);
    } else {
      rows.push({ anchor: placement.y, items: [placement] });
    }
  }
  return rows.map((row) => row.items.sort((left, right) => left.x - right.x));
}

function classifyResponsiveMode(placements) {
  const rows = rowBands(placements);
  if (rows.length <= 1) {
    return "row";
  }
  if (rows.every((row) => row.length === 1)) {
    return "column";
  }
  return "flow";
}

function visualOrder(placements) {
  return rowBands(placements).flat().map((placement) => placement.id);
}

function chooseResponsiveRegime(regimes, width) {
  const sorted = [...regimes].sort((left, right) => right.breakpoint - left.breakpoint);
  let active = sorted[0];
  for (const regime of sorted) {
    if (width <= regime.breakpoint) {
      active = regime;
    }
  }
  return active;
}

export function inferResponsiveLayout(preset, width) {
  const samples = [...preset.samples].sort((left, right) => right.width - left.width);
  const elementById = new Map(preset.elements.map((element) => [element.id, element]));
  const baselineSample = samples.find((sample) => sample.width === preset.baseline.width) ?? samples[0];
  const narrowestSample = samples[samples.length - 1];
  const rules = [];

  for (let index = 1; index < samples.length; index += 1) {
    const previous = samples[index - 1];
    const current = samples[index];
    const previousIds = new Set(previous.placements.map((placement) => placement.id));
    const currentIds = new Set(current.placements.map((placement) => placement.id));
    const hidden = [...previousIds].filter((id) => !currentIds.has(id));
    if (hidden.length > 0) {
      rules.push({
        type: "optional",
        breakpoint: current.width,
        description: `${hidden
          .map((id) => elementById.get(id)?.name ?? id)
          .join(", ")} becomes optional at ${current.width}px and below.`,
      });
    }
    const previousMode = classifyResponsiveMode(previous.placements);
    const currentMode = classifyResponsiveMode(current.placements);
    if (previousMode !== currentMode) {
      rules.push({
        type: "mode",
        breakpoint: current.width,
        description: `Layout changes from ${previousMode} to ${currentMode} at ${current.width}px.`,
      });
    } else if (previousMode === "flow") {
      rules.push({
        type: "wrap",
        breakpoint: current.width,
        description: `Elements wrap differently at ${current.width}px while preserving visual order.`,
      });
    }
  }

  const regimes = samples.map((sample) => ({
    breakpoint: sample.width,
    sample,
    mode: classifyResponsiveMode(sample.placements),
    visibleIds: visualOrder(sample.placements),
  }));
  const activeRegime = chooseResponsiveRegime(regimes, width);

  return {
    baselineSample: {
      ...baselineSample,
      mode: classifyResponsiveMode(baselineSample.placements),
    },
    activeRegime: {
      ...activeRegime,
      placements: activeRegime.sample.placements.map((placement) => ({
        ...placement,
        name: elementById.get(placement.id)?.name ?? placement.id,
      })),
    },
    narrowestSample: {
      ...narrowestSample,
      mode: classifyResponsiveMode(narrowestSample.placements),
    },
    rules,
    timeline: rules.map((rule, index) => ({
      ...rule,
      key: `${rule.type}-${rule.breakpoint}-${index}`,
    })),
    summary: {
      samplesAnalyzed: samples.length,
      rulesInferred: rules.length,
      breakpoints: samples.slice(1).map((sample) => sample.width),
    },
    facts: [
      `Base order: ${visualOrder(baselineSample.placements)
        .map((id) => elementById.get(id)?.name ?? id)
        .join(" → ")}.`,
      `Current regime at ${width}px is ${activeRegime.mode}.`,
      `${rules.length} transition rules inferred from sampled sizes.`,
    ],
  };
}
