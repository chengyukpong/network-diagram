# object representation of a network topology

For mermaid:
```
flowchart LR
subgraph openshift["OpenShift"]
m1["Microservice1"]
m2["Microservice2"]
end
m1 -- hello --- C["SystemC"]
m1 --- D["SystemD"] & m2
openshift --- E["SystemE"]
```

should be able to be represented by following code:

```js
var m1 = new Node({ id: "m1", label: "Microservice1" })
var m2 = new Node({ id: "m2", label: "Microservice2" })
var c = new Node({ id: "c", label: "System c" })
var d = new Node({ id: "d", label: "System d" })
var e = new Node({ id: "e", label: "System e" })
var openshift = new Subgraph({ id: "openshift", label: "OpenShift", children: [m1, m2] })

var topology = new Topology({
  id: "t1",
  name: "Sample topology",
  desc: "The sample from mermaid above",
  elements: [openshift, c, d, e],
  edges: [
    new Edge({ source: m1, label: "hello", targets: c }),
    new Edge({ source: "m1", targets: [d, m2] }),
    new Edge({ source: openshift, targets: e })
  ]
})
```

> **Canonical model:** the JSON below is the single source of truth on the
> wire (an immutable DTO). At runtime, entities are mutable plain classes
> (`Node`, `Subgraph`, `Edge`, `Topology`) instantiated by the zod input
> boundary (`topologySchema` with `.transform()`); read-only accessors and
> simple mutating methods live on the class, and `serializeTopology` maps
> back to this JSON (see `specs/EntityDesign.md`).

we will use zod for serialization such that there will be a TopologySerializer such that
`TopologySchema.parse(topology)` will yield following json:

```json
{
  "id": "t1",
  "name": "Sample topology",
  "desc": "The sample from mermaid above",
  "elements": {
    "m1": { "type": "node", "label": "Microservice1" },
    "m2": { "type": "node", "label": "Microservice2" },
    "c": { "type": "node", "label": "System c" },
    "d": { "type": "node", "label": "System d" },
    "e": { "type": "node", "label": "System e" },
    "openshift": { "type": "subgraph", "label": "OpenShift" }
  },
  "subgraphs": {
    "openshift": { "children": ["m1", "m2"] }
  },
  "edges": {
    "m1-c": { "source": "m1", "label": "hello", "targets": "c" },
    "m1-d": { "source": "m1", "targets": "d" },
    "m1-m2": { "source": "m1", "targets": "m2" },
    "openshift-e": { "source": "openshift", "targets": "e" }
  }
}
```

> Element ids (the keys of `elements`) must not contain `-`, so that edge ids
> (`"${source}-${targets}"`) stay unambiguous. Enforced by the zod schema
> (`topologySchema`, via `superRefine`).

# Layout

Layout is a separate concern from the topology itself: the topology has no
layout concept, and the frontend can switch layouts at will.

```js
var absLayout = new AbsoluteTopologyLayout({
  theme: "neutral",
  records: [
    new NodeLayout({ item_id: "m1", x: 300, y: 300 }),
    new NodeLayout({ item_id: "m2", x: 200, y: 200 }),
    new SubgraphLayout({ item_id: "openshift", x: 100, y: 100, height: 200, width: 300 }),
    ...
  ]
})

var elkLayout = new ElkTopologyLayout({ theme: "neutral" })
```

record positions are relative to the parent subgraph (or the canvas for
top-level elements). layouts are queried by topology id, e.g.
`GET /api/absolute-layout?id=t1`:

```json
{
  "type": "absolute",
  "theme": "neutral",
  "records": {
    "m1": { "x": 300, "y": 300 },
    "m2": { "x": 200, "y": 200 },
    "openshift": { "x": 100, "y": 100, "width": 300, "height": 200 }
  }
}
```

`ElkTopologyLayout` is computed client-side (via ELK) and serializes as:

```json
{ "type": "elk", "theme": "neutral", "direction": "LR" }
```
