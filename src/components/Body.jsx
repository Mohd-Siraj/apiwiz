import Switch from "@mui/material/Switch";
import html2canvas from "html2canvas";
import { IoMdDownload } from "react-icons/io";
import { useState, useRef } from "react";
import "../App.css";
import ReactFlow, {
  Background,
  Controls,
  MarkerType,
  ReactFlowProvider,
  useReactFlow,
} from "reactflow";
import "reactflow/dist/style.css";

const NODE_STYLES = {
  object: {
    border: "2px solid #6b46c1",
    background: "#ede9fe",
    padding: 8,
    borderRadius: 8,
  },
  array: {
    border: "2px solid #15803d",
    background: "#dcfce7",
    padding: 8,
    borderRadius: 8,
  },
  primitive: {
    border: "2px solid #f59e0b",
    background: "#fff7ed",
    padding: 8,
    borderRadius: 8,
  },
};

let counter = 0;

function buildNodesAndEdges(
  value,
  key = "root",
  depth = 0,
  parentId = null,
  nodes = [],
  edges = []
) {
  const id = `${depth}-${counter++}`;
  const type = Array.isArray(value)
    ? "array"
    : value && typeof value === "object"
    ? "object"
    : "primitive";

  const label =
    type === "object"
      ? `${key} {}`
      : type === "array"
      ? `${key} []`
      : `${key}: ${typeof value === "string" ? '"' + value + '"' : value}`;

  nodes.push({
    id,
    data: { label },
    position: { x: depth * 250, y: counter * 80 },
    style: NODE_STYLES[type],
    sourcePosition: "bottom",
    targetPosition: "left",
  });

  if (parentId) {
    edges.push({
      id: `e-${parentId}-${id}`,
      source: parentId,
      target: id,
      type: "smoothstep",
      markerEnd: { type: MarkerType.ArrowClosed },
    });
  }

  if (type === "object") {
    Object.entries(value).forEach(([k, v]) =>
      buildNodesAndEdges(v, k, depth + 1, id, nodes, edges)
    );
  } else if (type === "array") {
    value.forEach((v, i) =>
      buildNodesAndEdges(v, `[${i}]`, depth + 1, id, nodes, edges)
    );
  }

  return { nodes, edges };
}

const JSONTreeVisualizer = () => {
  const [jsonInput, setJsonInput] = useState("");
  const [data, setData] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [matchedNodeId, setMatchedNodeId] = useState(null);
  const [isDark, setIsDark] = useState(false);

  const reactFlowWrapper = useRef(null);
  const rfInstanceRef = useRef(null);

  const handleGenerate = () => {
    try {
      const parsed = JSON.parse(jsonInput);
      setData(parsed);
      setMatchedNodeId(null);
    } catch (e) {
      alert("Invalid JSON");
    }
  };

  const handleClear = () => {
  setJsonInput("");
  setData(null);
  setSearchQuery("");
  setMatchedNodeId(null);
};


  const handleDownloadImage = async () => {
    if (!reactFlowWrapper.current) return;


    const element = reactFlowWrapper.current.querySelector(".react-flow");

    const canvas = await html2canvas(element, {
      backgroundColor: isDark ? "#1e1e1e" : "#ffffff",
      scale: 2,
      useCORS: true,
      scrollX: -window.scrollX,
      scrollY: -window.scrollY,
      windowWidth: document.documentElement.offsetWidth,
      windowHeight: document.documentElement.offsetHeight,
    });

    const link = document.createElement("a");
    link.download = "json-tree.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  let graph = { nodes: [], edges: [] };
  if (data) {
    counter = 0;
    graph = buildNodesAndEdges(data);
    graph.nodes = graph.nodes.map((node) => ({
      ...node,
      style: {
        ...node.style,
        background:
          node.id === matchedNodeId ? "#facc15" : node.style.background,
      },
    }));
  }

  const handleSearch = () => {
    if (!searchQuery) return alert("Please enter a JSON path");
    if (!data) return alert("No JSON data");
    const path = searchQuery
      .replace(/^\$\./, "")
      .split(/\.|\[|\]/)
      .filter(Boolean);
    let current = data;
    let found = false;
    let nodeId = null;
    const traverse = (value, key = "root", depth = 0, parentId = null) => {
      const id = `${depth}-${counter++}`;
      const type = Array.isArray(value)
        ? "array"
        : value && typeof value === "object"
        ? "object"
        : "primitive";
      let temp = current;
      for (let p of path) {
        if (temp && p in temp) temp = temp[p];
        else if (Array.isArray(temp) && !isNaN(p)) temp = temp[Number(p)];
        else {
          temp = undefined;
          break;
        }
      }
      if (temp !== undefined && temp === value) {
        nodeId = id;
        found = true;
      }
      if (type === "object") {
        Object.entries(value).forEach(([k, v]) =>
          traverse(v, k, depth + 1, id)
        );
      } else if (type === "array") {
        value.forEach((v, i) => traverse(v, `[${i}]`, depth + 1, id));
      }
    };
    counter = 0;
    traverse(data);
    if (found && nodeId) {
      setMatchedNodeId(nodeId);
      alert("Match found");
      setTimeout(() => {
        const node = graph.nodes.find((n) => n.id === nodeId);
        if (node && rfInstanceRef.current) {
          rfInstanceRef.current.setCenter(node.position.x, node.position.y, {
            duration: 800,
            zoom: 1.2,
          });
        }
      }, 100);
    } else {
      setMatchedNodeId(null);
      alert("No match found");
    }
  };

  return (
    <div
      className={`container ${isDark ? "dark" : "light"}`}
      ref={reactFlowWrapper}
    >
      <div className="header">
        <h1>JSON Tree Visualizer</h1>
        <span className="toggleBtn">
          <p>Dark/Light</p>
          <Switch checked={isDark} onChange={() => setIsDark(!isDark)} />
        </span>
      </div>
      <div className="mainBody">
        <div className="jsonInput">
          <p>Paste or type JSON data</p>
          <textarea
            rows="6"
            cols="50"
            placeholder='{"user":{
            "name": "John Doe",
            "age": 30,
            "isStudent": false,
            "hobbies": ["reading", "hiking", "coding"],
            "address": null
          }}'
            className="jsonInput"
            value={jsonInput}
            onChange={(e) => setJsonInput(e.target.value)}
          />
          <span>
            <button className="btn generateTree" onClick={handleGenerate}>
              Generate Tree
            </button>
            <button className="btn generateTree" onClick={handleClear}>
              Clear
            </button>
          </span>
        </div>
        <div className="searchInput">
          <span className="toggleBtn">
            <span>
              <input
                type="text"
                className="pathInput"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="$.user.name"
              />
              <button className="btn" onClick={handleSearch}>
                Search
              </button>
            </span>
            <button className="btnDownload" onClick={handleDownloadImage}>
              <IoMdDownload />
            </button>
          </span>
          <div className="treeImage" style={{ height: 600, width: "100%" }}>
            <ReactFlowProvider>
              <ReactFlow
                nodes={graph.nodes}
                edges={graph.edges}
                fitView
                fitViewOptions={{ padding: 0.2 }}
                nodesConnectable={false}
                elementsSelectable={false}
                onInit={(rfi) => (rfInstanceRef.current = rfi)}
              >
                <Background />
                <Controls showInteractive={false} />
              </ReactFlow>
            </ReactFlowProvider>
          </div>
        </div>
      </div>
    </div>
  );
};

export default JSONTreeVisualizer;
