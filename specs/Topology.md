object representation of the network topology

For mermaid:
flowchart LR
subgraph openshift["OpenShift"]
m1["Microservice1"]
m2["Microservice2"]
end
m1 -- hello --- C["SystemC"]
m1 --- D["SystemD"] & m2
openshift --- E["SystemE"]

should be able to be represented by following code:

var m1 = new Node("m1","Microservice1")
var m2 = new Node("m2","Microservice2")
var c = new Node("c","System c")
var d = new Node("d","System d")
var e = new Node("e","System e")
var openshift = new Subgraph("Openshift", [m1,m2])

new Topology(
  [openshift, c, d, e],
  [new Edge(m1, "hello", c ),
  new Edge("m1", [d,m2] ),
  new Edge(openshift, e)]
)
