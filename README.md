# GUI Design Optimization Lab

Browser-based implementations of representative optimization problems from:

Antti Oulasvirta, Niraj Ramesh Dayama, Morteza Shiripour, Maximilian John, and Andreas Karrenbauer, "Combinatorial Optimization of Graphical User Interface Designs," Proceedings of the IEEE, 108(3), 2020. DOI: `10.1109/JPROC.2020.2969687`.

Plus two related follow-up papers:

- Niraj Ramesh Dayama, Morteza Shiripour, Antti Oulasvirta, Evgeny Ivanko, and Andreas Karrenbauer, "Foraging-based Optimization of Menu Systems," International Journal of Human-Computer Studies, July 2021. DOI: `10.1016/j.ijhcs.2021.102624`
- Yue Jiang, Wolfgang Stuerzlinger, and Christof Lutteroth, "ReverseORC: Reverse Engineering of Resizable User Interface Layouts with OR-Constraints," CHI 2021. DOI: `10.1145/3411764.3445043`

## Stack

- Vite
- Vanilla JavaScript
- HTML
- Tailwind CSS

## Included optimizers

- Functionality selection
- Label selection
- Menu optimization
- Foraging-based hierarchical menu optimization
- Grid layout optimization
- ReverseORC-inspired responsive layout inference

## Teaching-first features

- Explainability panels with objective breakdowns and notable tradeoffs
- Baseline vs current vs best comparison views
- Tradeoff maps for explored candidates
- Guided story mode for curated presets
- Editable layout problem inputs for importance, associations, and ordering penalties

## Run

```bash
npm install
npm run dev
```

Build for production with:

```bash
npm run build
```
