# TypeScript Entity Design: Zod Boundaries, Class Runtime, Pure Logic

> **A minimalist guide to structuring domain entities in TypeScript.**

---

## 1. Core Philosophy

| Layer | Technology | Responsibility |
| :--- | :--- | :--- |
| **Input (Deserialization)** | **Zod** (with `.transform()`) | Guard against malformed external data. Convert raw JSON into runtime Class instances. DTOs are immutable (read-only) wire format. |
| **Runtime (Memory)** | **Mutable Plain Classes** | Data containers with constructors and smart defaults. Read-only accessors and simple mutating methods live on the class. **No business logic.** |
| **Logic (Behavior)** | **Pure Functions** | Cross-cutting behavior beyond data access, operating on Class instances. Testable, tree-shakeable, and decoupled from data. |
| **Output (Serialization)** | **Plain Mapping + `satisfies`** | Map instances back to immutable DTOs. **No Zod** to avoid performance overhead and deep cloning. |

> **Golden Rule**: Zod guards the front door. Classes store the data and
> answer queries about it. Functions do the work.

---

## 2. Minimal Code Examples

### 2.1 Runtime Entities (Classes + Options Interfaces)

Domain objects are **mutable**. Classes hold data with convenient
constructors (smart defaults like `label ?? id`), read-only accessors, and
simple mutating methods. No business logic.

```typescript
// Options interfaces for clean, reusable constructors
export interface NodeOptions {
  id: string;
  label?: string; // Defaults to `id`
}

export interface TopologyOptions {
  id: string;
  name: string;
  desc?: string;
  elements: (Node | Subgraph)[];
  edges: Edge[];
}

// Runtime Classes (mutable data + accessors)
export class Node {
  readonly kind = 'node';
  id: string;
  label: string;

  constructor(opts: NodeOptions) {
    this.id = opts.id;
    this.label = opts.label ?? opts.id; // Smart default
  }
}

export class Topology {
  id: string;
  name: string;
  desc: string;
  nodes: Node[];
  subgraphs: Subgraph[];
  edges: Edge[];
  lookup: Record<string, Node | Subgraph>; // O(1) index, serializable

  constructor(opts: TopologyOptions) {
    this.id = opts.id;
    this.name = opts.name;
    this.desc = opts.desc ?? '';
    this.nodes = opts.elements.filter(e => e.kind === 'node') as Node[];
    this.subgraphs = opts.elements.filter(e => e.kind === 'subgraph') as Subgraph[];
    this.edges = opts.edges;
    this.lookup = Object.fromEntries(opts.elements.map(e => [e.id, e]));
  }

  // Read-only accessors
  getNode(id: string): Node | undefined {
    const entity = this.lookup[id];
    return entity?.kind === 'node' ? entity : undefined;
  }

  getElementCount(): number {
    return Object.keys(this.lookup).length;
  }

  // Mutating method (OOP preferred over static helpers)
  updateNodeLabel(id: string, newLabel: string): void {
    const node = this.getNode(id);
    if (node) node.label = newLabel;
  }
}
```

---

### 2.2 Deserialization (Input) — Zod + `.transform()`

One single Schema handles both validation and instantiation.

```typescript
import { z } from 'zod';

// 1. Raw DTO schema (matches incoming JSON)
const RawElementSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('node'), label: z.string() }),
  z.object({ type: z.literal('subgraph'), label: z.string() }),
]);

const RawTopologySchema = z.object({
  id: z.string(),
  name: z.string(),
  desc: z.string(),
  elements: z.record(RawElementSchema),
  subgraphs: z.record(z.object({ children: z.array(z.string()) })),
  edges: z.record(z.object({ source: z.string(), label: z.string().optional(), targets: z.string() })),
});

// 2. Transform schema: raw JSON -> Topology instance
export const TopologySchema = RawTopologySchema.transform((raw) => {
  const lookup: Record<string, Node | Subgraph> = {};

  // Resolve all string IDs into object references
  for (const [id, el] of Object.entries(raw.elements)) {
    lookup[id] = el.type === 'node'
      ? new Node({ id, label: el.label })
      : new Subgraph({ id, label: el.label, children: [] });
  }

  // Fill subgraph children
  for (const [id, sub] of Object.entries(raw.subgraphs)) {
    (lookup[id] as Subgraph).children = sub.children.map(cid => lookup[cid]);
  }

  // Build edges (wrap single target into array)
  const edges = Object.entries(raw.edges).map(([id, e]) =>
    new Edge({ id, source: lookup[e.source], label: e.label, targets: [lookup[e.targets]] })
  );

  return new Topology({
    id: raw.id,
    name: raw.name,
    desc: raw.desc,
    elements: Object.values(lookup),
    edges,
  });
});

// Usage
const topology = TopologySchema.parse(rawJson); // ✅ Returns Topology instance
```

---

### 2.3 Serialization (Output) — NO Zod

Use a plain mapping function with `satisfies` for compile-time safety. **Zero runtime overhead.**

```typescript
import { RawTopology } from './topology.schema';

export function serializeTopology(t: Topology): RawTopology {
  const elements: Record<string, any> = {};
  for (const n of t.nodes) elements[n.id] = { type: 'node', label: n.label };
  for (const s of t.subgraphs) elements[s.id] = { type: 'subgraph', label: s.label };

  const subgraphs = Object.fromEntries(
    t.subgraphs.map(s => [s.id, { children: s.children.map(c => c.id) }])
  );

  const edges: Record<string, any> = {};
  for (const e of t.edges) {
    for (const target of e.targets) {
      edges[`${e.source.id}->${target.id}`] = { source: e.source.id, label: e.label, targets: target.id };
    }
  }

  const result = { id: t.id, name: t.name, desc: t.desc, elements, subgraphs, edges };
  return result satisfies RawTopology; // ✅ Compile-time check only
}
```

---

### 2.4 Business Logic (Pure Functions)

Simple data access and mutation live on the class (see §2.1). Cross-cutting
behavior that is not plain data access stays in pure functions taking
`Topology` as the first argument.

```typescript
export function countEdgesBetween(topology: Topology, a: string, b: string): number {
  return topology.getEdges().filter(e =>
    (e.source === a && e.target === b) || (e.source === b && e.target === a)
  ).length;
}
```

---

## 3. Architecture Overview

```text
┌─────────────────┐     Zod .transform()     ┌─────────────────────┐
│  Raw JSON Input │ ────────────────────────> │  Runtime Topology   │
│  (string IDs)   │     (Validation + Ref)    │  (Class instances)  │
└─────────────────┘                           └─────────────────────┘
                                                        │
                                                        ▼
                                              ┌─────────────────────┐
                                              │  Pure Functions     │
                                              │  (Business Logic)   │
                                              └─────────────────────┘
                                                        │
                                                        ▼
┌─────────────────┐     Plain Mapping         ┌─────────────────────┐
│  Raw JSON Output│ <──────────────────────── │  Runtime Topology   │
│  (string IDs)   │     + satisfies           │  (Class instances)  │
└─────────────────┘     (No Zod)              └─────────────────────┘
```

---

## 4. Key Design Decisions (Summary)

| Decision | Choice | Rationale |
| :--- | :--- | :--- |
| **Data structure** | Class with constructor | Enables `new Node({ id: 'x' })` with automatic defaults (`label ?? id`). |
| **Constructor config** | Explicit `Options` interface | Reusable, self-documenting, IDE-friendly. |
| **Index** | `Record<string, T>` | Pure object survives `JSON.stringify` (unlike `Map`). |
| **Type narrowing** | `kind` discriminator | Native TypeScript support. Safer than `instanceof`. |
| **Mutability** | Mutable domain, immutable DTO | Domain classes are edited in place (accessors + mutating methods, OOP preferred); raw JSON DTOs are read-only wire format. |
| **Deserialization** | Zod + `.transform()` | One-stop shop: validate + instantiate. |
| **Serialization** | Plain function + `satisfies` | **No Zod**. Zero performance penalty, compile-time safety. |
| **Business logic** | Member methods for data access; pure functions for cross-cutting behavior | Testable, tree-shakeable, decoupled. |

---

## 5. Final Summary

This pattern leverages the strengths of each tool without overlap:

- **Zod** strictly at the **input boundary** (deserialization), never at the output.
- **Classes** as **mutable data containers** with convenient constructors,
  read-only accessors, and simple mutating methods.
- **Pure functions** for cross-cutting **behavior**.

> **Classes store it. Zod validates it. Functions transform it.**

This keeps your codebase fast, type-safe, maintainable, and free from unnecessary runtime overhead.
