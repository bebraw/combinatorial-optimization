const EPSILON = 1e-9;

function sum(values) {
  return values.reduce((total, value) => total + value, 0);
}

function sortSolutionsDescending(results, key = "score", limit = 5) {
  return [...results].sort((left, right) => right[key] - left[key]).slice(0, limit);
}

function sortSolutionsAscending(results, key = "cost", limit = 5) {
  return [...results].sort((left, right) => left[key] - right[key]).slice(0, limit);
}

export function optimizeFunctionality(preset, weights) {
  const features = preset.features;
  const featureById = new Map(features.map((feature) => [feature.id, feature]));
  const n = features.length;
  const solutions = [];

  for (let mask = 1; mask < 1 << n; mask += 1) {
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

    const regret = sum(
      preset.dependencies.map((dependency) => {
        if (!selectedIds.has(dependency.feature)) {
          return 0;
        }
        return selectedIds.has(dependency.dependsOn) ? 0 : dependency.regret;
      }),
    );

    const usefulness = usefulnessBase + usefulnessLinks - regret;
    const score =
      weights.usefulness * usefulness +
      weights.satisfaction * satisfaction +
      weights.ease * ease +
      weights.profit * profit;

    solutions.push({
      score,
      selected,
      selectedIds,
      components: {
        usefulness,
        satisfaction,
        ease,
        profit,
        regret,
      },
      dependencies: preset.dependencies
        .filter((dependency) => selectedIds.has(dependency.feature) && !selectedIds.has(dependency.dependsOn))
        .map((dependency) => ({
          ...dependency,
          featureName: featureById.get(dependency.feature)?.name ?? dependency.feature,
          dependsOnName: featureById.get(dependency.dependsOn)?.name ?? dependency.dependsOn,
        })),
    });
  }

  const ranked = sortSolutionsDescending(solutions);
  return {
    best: ranked[0],
    alternatives: ranked.slice(1),
    explored: solutions.length,
  };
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

export function optimizeLabels(preset, weights) {
  const commands = preset.commands;
  const solutions = [];
  const choice = [];

  function explore(index) {
    if (index === commands.length) {
      const memorability = sum(choice.map((selected) => selected.label.memorability));
      const typing = sum(choice.map((selected) => selected.label.typingTime));
      const relationCost = sum(
        preset.relations.map((relation) => {
          const left = choice.find((entry) => entry.command.id === relation.left);
          const right = choice.find((entry) => entry.command.id === relation.right);
          if (!left || !right) {
            return 0;
          }
          return relation.weight * labelDistance(left.label, right.label, preset);
        }),
      );

      const cost =
        weights.memorability * memorability +
        weights.typing * typing +
        weights.consistency * relationCost;

      solutions.push({
        cost,
        assignments: choice.map((entry) => ({ ...entry })),
        components: {
          memorability,
          typing,
          consistency: relationCost,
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
  const ranked = sortSolutionsAscending(solutions);
  return {
    best: ranked[0],
    alternatives: ranked.slice(1),
    explored: solutions.length,
  };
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

  const cols = preset.grid.cols;
  return {
    row: Math.floor(index / cols),
    col: index % cols,
  };
}

function menuSelectionCost(command, slot, mode) {
  const rowBias = slot.row + 1;
  const colBias = slot.col + 1;
  if (mode === "linear") {
    return command.frequency * (1 + rowBias);
  }

  const distance = Math.sqrt((slot.col + 0.75) ** 2 + (slot.row + 0.75) ** 2);
  return command.frequency * (1 + Math.log2(distance + 1.2) + 0.25 * colBias);
}

export function optimizeMenu(preset, weights, mode = "linear") {
  const permutations = permute(preset.commands);
  const associationMap = new Map(
    preset.associations.map((association) => [
      [association.left, association.right].sort().join("|"),
      association.weight,
    ]),
  );

  const solutions = permutations.map((ordering) => {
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
        const association = associationMap.get([left.id, right.id].sort().join("|")) ?? 0;
        if (association < EPSILON) {
          continue;
        }
        const leftPos = positions.get(left.id);
        const rightPos = positions.get(right.id);
        grouping +=
          association *
          (Math.abs(leftPos.row - rightPos.row) + Math.abs(leftPos.col - rightPos.col));
      }
    }

    const cost = weights.selection * selection + weights.grouping * grouping;
    return {
      cost,
      ordering,
      positions,
      components: {
        selection,
        grouping,
      },
    };
  });

  const ranked = sortSolutionsAscending(solutions);
  return {
    best: ranked[0],
    alternatives: ranked.slice(1),
    explored: solutions.length,
  };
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
        placements.push({ id: element.id, name: element.name, x, y, w: size.w, h: size.h });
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
  let penalty = 0;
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
      penalty += rule.penalty;
    }
  }
  return penalty;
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

export function optimizeLayout(preset, weights) {
  const placementsByElement = new Map(
    preset.elements.map((element) => [element.id, generatePlacements(element, preset.grid)]),
  );
  const elements = [...preset.elements].sort((left, right) => {
    const leftArea = Math.max(...left.sizes.map(area));
    const rightArea = Math.max(...right.sizes.map(area));
    return rightArea - leftArea;
  });

  const best = [];
  let explored = 0;

  function recordSolution(placements) {
    explored += 1;
    const placementsById = new Map(placements.map((placement) => [placement.id, placement]));
    const proximity = proximityPenalty(preset.associations, placementsById);
    const compactness = compactnessPenalty(placements);
    const order = orderingPenalty(preset.ordering, placementsById);
    const alignment = alignmentScore(placements, preset.grid);
    const cost =
      weights.proximity * proximity +
      weights.compactness * compactness +
      weights.order * order -
      weights.alignment * alignment;

    const candidate = {
      cost,
      placements: [...placements].sort((left, right) => left.id.localeCompare(right.id)),
      components: {
        proximity,
        compactness,
        order,
        alignment,
      },
    };

    best.push(candidate);
    best.sort((left, right) => left.cost - right.cost);
    best.splice(5);
  }

  function explore(index, placements) {
    if (index === elements.length) {
      recordSolution(placements);
      return;
    }

    const element = elements[index];
    const candidates = placementsByElement.get(element.id) ?? [];

    for (const candidate of candidates) {
      const hasOverlap = placements.some((placement) => overlaps(placement, candidate));
      if (hasOverlap) {
        continue;
      }

      placements.push(candidate);
      explore(index + 1, placements);
      placements.pop();
    }
  }

  explore(0, []);

  return {
    best: best[0],
    alternatives: best.slice(1),
    explored,
  };
}
