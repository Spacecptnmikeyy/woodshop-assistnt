import { useState, useEffect, useRef, useCallback } from "react";
import { Upload, Hammer, Ruler, Scissors, Package, ChevronRight, Plus, Trash2, Edit3, Save, X, Camera, RefreshCw, Layers, ArrowRight, Settings, Home, FolderOpen, Wrench, AlertCircle, Check, ChevronDown, ChevronUp, Grip, Download } from "lucide-react";

/* ─────────────────────────────────────────────
   WOODSHOP ASSISTANT — Parametric Design Suite
   ───────────────────────────────────────────── */

const WOOD_TYPES = [
  "Pine", "Oak", "Walnut", "Maple", "Cherry", "Cedar", "Poplar",
  "Birch", "Ash", "Mahogany", "Hickory", "Plywood (3/4\")",
  "Plywood (1/2\")", "Plywood (1/4\")", "MDF (3/4\")", "MDF (1/2\")"
];

const JOINERY_TYPES = [
  "Butt Joint", "Pocket Screws", "Dowel Joint", "Mortise & Tenon",
  "Box Joint", "Dovetail", "Biscuit Joint", "Dado", "Rabbet",
  "Half Lap", "Miter", "Tongue & Groove", "Domino"
];

const STANDARD_BOARDS = [
  { label: "1x2", width: 1.5, thickness: 0.75 },
  { label: "1x3", width: 2.5, thickness: 0.75 },
  { label: "1x4", width: 3.5, thickness: 0.75 },
  { label: "1x6", width: 5.5, thickness: 0.75 },
  { label: "1x8", width: 7.25, thickness: 0.75 },
  { label: "1x10", width: 9.25, thickness: 0.75 },
  { label: "1x12", width: 11.25, thickness: 0.75 },
  { label: "2x2", width: 1.5, thickness: 1.5 },
  { label: "2x4", width: 3.5, thickness: 1.5 },
  { label: "2x6", width: 5.5, thickness: 1.5 },
  { label: "2x8", width: 7.25, thickness: 1.5 },
  { label: "2x10", width: 9.25, thickness: 1.5 },
  { label: "2x12", width: 11.25, thickness: 1.5 },
  { label: "4x4", width: 3.5, thickness: 3.5 },
];

const STANDARD_LENGTHS = [6, 8, 10, 12]; // feet

const DEFAULT_PROJECT = {
  id: null,
  name: "Untitled Project",
  description: "",
  createdAt: null,
  components: [],
  hardware: [],
  notes: "",
  imageAnalysis: null,
  buildSteps: [],
};

// ─── Utility Functions ───
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function inchesToFraction(decimal) {
  if (decimal === Math.floor(decimal)) return `${decimal}"`;
  const whole = Math.floor(decimal);
  const frac = decimal - whole;
  const fracs = [
    [1/16, "1/16"], [1/8, "1/8"], [3/16, "3/16"], [1/4, "1/4"],
    [5/16, "5/16"], [3/8, "3/8"], [7/16, "7/16"], [1/2, "1/2"],
    [9/16, "9/16"], [5/8, "5/8"], [11/16, "11/16"], [3/4, "3/4"],
    [13/16, "13/16"], [7/8, "7/8"], [15/16, "15/16"]
  ];
  let closest = fracs.reduce((a, b) =>
    Math.abs(b[0] - frac) < Math.abs(a[0] - frac) ? b : a
  );
  return whole > 0 ? `${whole}-${closest[1]}"` : `${closest[1]}"`;
}

function optimizeCuts(components, boardLength = 96) {
  // First-fit decreasing bin packing for cut optimization
  const cuts = components
    .flatMap(c => {
      const parts = [];
      for (let i = 0; i < (c.quantity || 1); i++) {
        parts.push({
          name: c.name,
          length: c.length,
          width: c.width,
          thickness: c.thickness,
          material: c.material,
        });
      }
      return parts;
    })
    .sort((a, b) => b.length - a.length);

  const boards = [];
  for (const cut of cuts) {
    const cutLen = cut.length + 0.25; // kerf allowance
    let placed = false;
    for (const board of boards) {
      if (board.material === cut.material && board.remaining >= cutLen) {
        board.cuts.push(cut);
        board.remaining -= cutLen;
        placed = true;
        break;
      }
    }
    if (!placed) {
      boards.push({
        material: cut.material,
        totalLength: boardLength,
        remaining: boardLength - cutLen,
        cuts: [cut],
      });
    }
  }
  return boards;
}

// ─── AI Analysis Function ───
async function analyzeImage(base64Image, mimeType) {
  try {
    const response = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image: base64Image, mimeType }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error || `Server error (${response.status})`);
    }

    return await response.json();
  } catch (err) {
    console.error("Analysis error:", err);
    throw new Error(err.message || "Failed to analyze image. Please try again.");
  }
}

// ─── Reusable Components ───

function Button({ children, onClick, variant = "primary", size = "md", disabled, className = "", icon: Icon }) {
  const base = "inline-flex items-center justify-center font-medium rounded-lg transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-white";
  const variants = {
    primary: "bg-amber-600 hover:bg-amber-500 text-white focus:ring-amber-500 shadow-lg shadow-amber-600/15",
    secondary: "bg-gray-100 hover:bg-gray-200 text-gray-900 border border-gray-200 focus:ring-amber-700",
    ghost: "bg-transparent hover:bg-gray-100 text-gray-800 focus:ring-amber-700",
    danger: "bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 focus:ring-red-500",
  };
  const sizes = {
    sm: "px-3 py-1.5 text-xs gap-1.5",
    md: "px-4 py-2.5 text-sm gap-2",
    lg: "px-6 py-3 text-base gap-2.5",
  };

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`${base} ${variants[variant]} ${sizes[size]} ${disabled ? "opacity-40 cursor-not-allowed" : "cursor-pointer"} ${className}`}
    >
      {Icon && <Icon size={size === "sm" ? 14 : size === "lg" ? 20 : 16} />}
      {children}
    </button>
  );
}

function Card({ children, className = "", onClick }) {
  return (
    <div
      onClick={onClick}
      className={`bg-white border border-gray-200 rounded-xl ${onClick ? "cursor-pointer hover:border-amber-300 transition-colors" : ""} ${className}`}
    >
      {children}
    </div>
  );
}

function Input({ label, value, onChange, type = "text", placeholder, suffix, min, step, className = "" }) {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label && <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">{label}</label>}
      <div className="relative">
        <input
          type={type}
          value={value}
          onChange={e => onChange(type === "number" ? parseFloat(e.target.value) || 0 : e.target.value)}
          placeholder={placeholder}
          min={min}
          step={step}
          className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2.5 text-gray-900 text-sm placeholder:text-gray-300 focus:outline-none focus:border-amber-600 focus:ring-1 focus:ring-amber-600 transition-colors"
        />
        {suffix && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400">{suffix}</span>}
      </div>
    </div>
  );
}

function Select({ label, value, onChange, options, className = "" }) {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label && <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">{label}</label>}
      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2.5 text-gray-900 text-sm focus:outline-none focus:border-amber-600 focus:ring-1 focus:ring-amber-600 transition-colors appearance-none cursor-pointer"
      >
        {options.map(o => (
          <option key={typeof o === "string" ? o : o.value} value={typeof o === "string" ? o : o.value}>
            {typeof o === "string" ? o : o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function Badge({ children, color = "amber" }) {
  const colors = {
    amber: "bg-amber-50 text-amber-700 border-amber-300",
    green: "bg-emerald-50 text-emerald-700 border-emerald-200",
    blue: "bg-sky-50 text-sky-700 border-sky-700/30",
    red: "bg-red-900/40 text-red-600 border-red-700/30",
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${colors[color]}`}>
      {children}
    </span>
  );
}

function EmptyState({ icon: Icon, title, description, action, onAction }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-8 text-center">
      <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center mb-5">
        <Icon size={28} className="text-amber-600" />
      </div>
      <h3 className="text-lg font-semibold text-gray-900 mb-2">{title}</h3>
      <p className="text-sm text-gray-500 max-w-sm mb-6">{description}</p>
      {action && <Button onClick={onAction} icon={Plus}>{action}</Button>}
    </div>
  );
}

function LoadingSpinner({ text = "Analyzing..." }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-4">
      <div className="relative w-16 h-16">
        <div className="absolute inset-0 border-4 border-amber-900/30 rounded-full" />
        <div className="absolute inset-0 border-4 border-transparent border-t-amber-500 rounded-full animate-spin" />
      </div>
      <p className="text-sm text-amber-700/70 animate-pulse">{text}</p>
    </div>
  );
}

// ─── Navigation ───

function Sidebar({ currentPage, setCurrentPage, projects, currentProject }) {
  const navItems = [
    { id: "home", label: "Dashboard", icon: Home },
    { id: "projects", label: "Projects", icon: FolderOpen },
  ];

  const projectNav = [
    { id: "design", label: "Design", icon: Layers },
    { id: "components", label: "Components", icon: Package },
    { id: "materials", label: "Materials", icon: Ruler },
    { id: "cutlist", label: "Cut List", icon: Scissors },
    { id: "build", label: "Build Steps", icon: Hammer },
  ];

  return (
    <div className="w-64 bg-white border-r border-gray-200 flex flex-col h-full shrink-0">
      {/* Logo */}
      <div className="p-5 border-b border-gray-200">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-600 to-amber-800 flex items-center justify-center shadow-lg shadow-amber-600/15">
            <Hammer size={20} className="text-gray-900" />
          </div>
          <div>
            <h1 className="text-base font-bold text-gray-900 tracking-tight" style={{ fontFamily: "'Georgia', serif" }}>WoodShop</h1>
            <p className="text-[10px] text-gray-400 uppercase tracking-widest">Assistant</p>
          </div>
        </div>
      </div>

      {/* Main Nav */}
      <nav className="p-3 space-y-0.5">
        {navItems.map(item => (
          <button
            key={item.id}
            onClick={() => setCurrentPage(item.id)}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all ${
              currentPage === item.id
                ? "bg-amber-50 text-gray-800 border border-amber-200"
                : "text-gray-500 hover:text-amber-700 hover:bg-white"
            }`}
          >
            <item.icon size={18} />
            {item.label}
          </button>
        ))}
      </nav>

      {/* Project Nav */}
      {currentProject && (
        <>
          <div className="mx-3 my-2 border-t border-gray-200" />
          <div className="px-4 py-2">
            <p className="text-[10px] text-amber-600 uppercase tracking-widest font-medium">Current Project</p>
            <p className="text-sm text-gray-800 mt-1 truncate">{currentProject.name}</p>
          </div>
          <nav className="p-3 space-y-0.5">
            {projectNav.map(item => (
              <button
                key={item.id}
                onClick={() => setCurrentPage(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all ${
                  currentPage === item.id
                    ? "bg-amber-50 text-gray-800 border border-amber-200"
                    : "text-gray-500 hover:text-amber-700 hover:bg-white"
                }`}
              >
                <item.icon size={18} />
                {item.label}
              </button>
            ))}
          </nav>
        </>
      )}

      {/* Footer */}
      <div className="mt-auto p-4 border-t border-gray-200">
        <p className="text-[10px] text-gray-400 text-center">v1.0 — Built with sawdust & code</p>
      </div>
    </div>
  );
}

// ─── Pages ───

function DashboardPage({ projects, setCurrentProject, setCurrentPage, onNewProject }) {
  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-gray-900" style={{ fontFamily: "'Georgia', serif" }}>Welcome to WoodShop</h2>
        <p className="text-gray-500 mt-1">Your AI-powered woodworking design assistant</p>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-10">
        <Card className="p-5 group" onClick={onNewProject}>
          <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center mb-4 group-hover:bg-amber-100 transition-colors">
            <Plus size={22} className="text-amber-600" />
          </div>
          <h3 className="text-sm font-semibold text-gray-900 mb-1">New Project</h3>
          <p className="text-xs text-gray-400">Start a design from scratch</p>
        </Card>

        <Card className="p-5 group" onClick={() => {
          onNewProject();
          setTimeout(() => setCurrentPage("design"), 50);
        }}>
          <div className="w-12 h-12 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center mb-4 group-hover:bg-sky-100 transition-colors">
            <Camera size={22} className="text-sky-600" />
          </div>
          <h3 className="text-sm font-semibold text-gray-900 mb-1">Analyze Photo</h3>
          <p className="text-xs text-gray-400">Upload a photo and get a full blueprint</p>
        </Card>

        <Card className="p-5 group" onClick={() => setCurrentPage("projects")}>
          <div className="w-12 h-12 rounded-xl bg-emerald-900/30 border border-emerald-200 flex items-center justify-center mb-4 group-hover:bg-emerald-100 transition-colors">
            <FolderOpen size={22} className="text-emerald-600" />
          </div>
          <h3 className="text-sm font-semibold text-gray-900 mb-1">Open Project</h3>
          <p className="text-xs text-gray-400">{projects.length} saved project{projects.length !== 1 ? "s" : ""}</p>
        </Card>
      </div>

      {/* Recent Projects */}
      {projects.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-4">Recent Projects</h3>
          <div className="space-y-2">
            {projects.slice(0, 5).map(p => (
              <Card
                key={p.id}
                className="p-4 flex items-center justify-between"
                onClick={() => { setCurrentProject(p); setCurrentPage("design"); }}
              >
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center">
                    <Hammer size={18} className="text-amber-600" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-900">{p.name}</p>
                    <p className="text-xs text-gray-400">{p.components.length} components · {p.description || "No description"}</p>
                  </div>
                </div>
                <ChevronRight size={16} className="text-gray-300" />
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ProjectsPage({ projects, setProjects, setCurrentProject, setCurrentPage, onNewProject }) {
  const deleteProject = (id) => {
    setProjects(prev => prev.filter(p => p.id !== id));
  };

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-2xl font-bold text-gray-900" style={{ fontFamily: "'Georgia', serif" }}>Projects</h2>
          <p className="text-gray-500 mt-1">{projects.length} project{projects.length !== 1 ? "s" : ""} saved</p>
        </div>
        <Button onClick={onNewProject} icon={Plus}>New Project</Button>
      </div>

      {projects.length === 0 ? (
        <EmptyState
          icon={FolderOpen}
          title="No projects yet"
          description="Create your first project to get started. Upload a photo or design from scratch."
          action="Create Project"
          onAction={onNewProject}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {projects.map(p => (
            <Card key={p.id} className="p-5">
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1 cursor-pointer" onClick={() => { setCurrentProject(p); setCurrentPage("design"); }}>
                  <h3 className="text-base font-semibold text-gray-900">{p.name}</h3>
                  <p className="text-xs text-gray-400 mt-1">{p.description || "No description"}</p>
                </div>
                <button onClick={() => deleteProject(p.id)} className="p-2 rounded-lg hover:bg-red-50 text-gray-300 hover:text-red-500 transition-colors">
                  <Trash2 size={14} />
                </button>
              </div>
              <div className="flex gap-2 flex-wrap">
                <Badge>{p.components.length} components</Badge>
                {p.imageAnalysis && <Badge color="blue">AI Analyzed</Badge>}
                {p.buildSteps.length > 0 && <Badge color="green">{p.buildSteps.length} steps</Badge>}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function DesignPage({ project, updateProject, setCurrentPage }) {
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef(null);
  const [editingName, setEditingName] = useState(false);
  const [tempName, setTempName] = useState(project.name);

  const handleFile = useCallback(async (file) => {
    if (!file || !file.type.startsWith("image/")) {
      setError("Please upload an image file (JPG, PNG, WebP)");
      return;
    }

    setAnalyzing(true);
    setError(null);

    try {
      const reader = new FileReader();
      const base64 = await new Promise((resolve, reject) => {
        reader.onload = () => resolve(reader.result.split(",")[1]);
        reader.onerror = () => reject(new Error("Failed to read file"));
        reader.readAsDataURL(file);
      });

      const analysis = await analyzeImage(base64, file.type);

      updateProject({
        imageAnalysis: analysis,
        name: project.name === "Untitled Project" ? analysis.pieceType : project.name,
        description: analysis.description,
        components: analysis.components.map(c => ({ ...c, id: generateId() })),
        hardware: analysis.hardware || [],
        buildSteps: analysis.buildSteps || [],
      });
    } catch (err) {
      setError(err.message || "Analysis failed. Please try again.");
    } finally {
      setAnalyzing(false);
    }
  }, [project.name, updateProject]);

  const handleDrop = (e) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  return (
    <div className="p-8 max-w-5xl mx-auto">
      {/* Project Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-1">
          {editingName ? (
            <div className="flex items-center gap-2">
              <input
                autoFocus
                value={tempName}
                onChange={e => setTempName(e.target.value)}
                onKeyDown={e => {
                  if (e.key === "Enter") { updateProject({ name: tempName }); setEditingName(false); }
                  if (e.key === "Escape") { setTempName(project.name); setEditingName(false); }
                }}
                className="bg-transparent border-b-2 border-amber-600 text-2xl font-bold text-gray-900 focus:outline-none pb-1"
                style={{ fontFamily: "'Georgia', serif" }}
              />
              <button onClick={() => { updateProject({ name: tempName }); setEditingName(false); }} className="p-1.5 rounded-lg hover:bg-gray-100 text-amber-600"><Check size={18} /></button>
              <button onClick={() => { setTempName(project.name); setEditingName(false); }} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400"><X size={18} /></button>
            </div>
          ) : (
            <h2
              className="text-2xl font-bold text-gray-900 cursor-pointer hover:text-gray-800 transition-colors"
              style={{ fontFamily: "'Georgia', serif" }}
              onClick={() => setEditingName(true)}
            >
              {project.name} <Edit3 size={14} className="inline text-gray-300 ml-1" />
            </h2>
          )}
        </div>
        <p className="text-gray-500">{project.description || "Click to add a description"}</p>
      </div>

      {/* Image Upload */}
      <Card className="p-6 mb-6">
        <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-4">AI Design Analysis</h3>

        {analyzing ? (
          <LoadingSpinner text="Analyzing your design... This may take a moment." />
        ) : project.imageAnalysis ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3 p-4 bg-emerald-50 border border-emerald-200 rounded-lg">
              <Check size={20} className="text-emerald-600" />
              <div>
                <p className="text-sm font-medium text-emerald-700">Analysis Complete — {project.imageAnalysis.pieceType}</p>
                <p className="text-xs text-emerald-500 mt-0.5">
                  {project.components.length} components identified · {project.imageAnalysis.difficulty} · Est. {project.imageAnalysis.estimatedTime}
                </p>
              </div>
            </div>

            {project.imageAnalysis.estimatedDimensions && (
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-white rounded-lg p-3 text-center">
                  <p className="text-[10px] text-gray-400 uppercase tracking-wider">Width</p>
                  <p className="text-lg font-bold text-gray-900 mt-1">{inchesToFraction(project.imageAnalysis.estimatedDimensions.overallWidth)}</p>
                </div>
                <div className="bg-white rounded-lg p-3 text-center">
                  <p className="text-[10px] text-gray-400 uppercase tracking-wider">Height</p>
                  <p className="text-lg font-bold text-gray-900 mt-1">{inchesToFraction(project.imageAnalysis.estimatedDimensions.overallHeight)}</p>
                </div>
                <div className="bg-white rounded-lg p-3 text-center">
                  <p className="text-[10px] text-gray-400 uppercase tracking-wider">Depth</p>
                  <p className="text-lg font-bold text-gray-900 mt-1">{inchesToFraction(project.imageAnalysis.estimatedDimensions.overallDepth)}</p>
                </div>
              </div>
            )}

            {project.imageAnalysis.suggestedJoinery?.length > 0 && (
              <div>
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-2">Suggested Joinery</p>
                <div className="space-y-1.5">
                  {project.imageAnalysis.suggestedJoinery.map((j, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs">
                      <Badge color="blue">{j.joint}</Badge>
                      <span className="text-gray-500 pt-0.5">{j.where} — {j.reason}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex gap-2">
              <Button variant="secondary" size="sm" onClick={() => fileInputRef.current?.click()} icon={RefreshCw}>Re-analyze</Button>
              <Button variant="ghost" size="sm" onClick={() => setCurrentPage("components")} icon={ArrowRight}>View Components</Button>
            </div>
          </div>
        ) : (
          <div
            className={`border-2 border-dashed rounded-xl p-12 text-center transition-all ${
              dragActive
                ? "border-amber-500 bg-amber-50"
                : "border-gray-200 hover:border-amber-300"
            }`}
            onDragOver={e => { e.preventDefault(); setDragActive(true); }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
          >
            <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto mb-5">
              <Upload size={28} className="text-amber-600" />
            </div>
            <p className="text-gray-800 font-medium mb-1">Drop a photo here or click to upload</p>
            <p className="text-xs text-gray-400 mb-5">Upload a photo of any furniture piece and AI will generate a complete blueprint</p>
            <Button onClick={() => fileInputRef.current?.click()} icon={Camera}>Choose Image</Button>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
            <AlertCircle size={16} className="text-red-500" />
            <p className="text-sm text-red-600">{error}</p>
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
        />
      </Card>

      {/* Quick Nav Cards */}
      {project.components.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { id: "components", icon: Package, label: "Components", count: project.components.length },
            { id: "materials", icon: Ruler, label: "Materials", count: `${[...new Set(project.components.map(c => c.material))].length} types` },
            { id: "cutlist", icon: Scissors, label: "Cut List", count: `${optimizeCuts(project.components).length} boards` },
            { id: "build", icon: Hammer, label: "Build Steps", count: `${project.buildSteps.length} steps` },
          ].map(item => (
            <Card key={item.id} className="p-4" onClick={() => setCurrentPage(item.id)}>
              <item.icon size={20} className="text-amber-600 mb-2" />
              <p className="text-sm font-medium text-gray-900">{item.label}</p>
              <p className="text-xs text-gray-400">{item.count}</p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function ComponentsPage({ project, updateProject }) {
  const [editing, setEditing] = useState(null);
  const [showAdd, setShowAdd] = useState(false);
  const emptyComponent = {
    id: generateId(), name: "", length: 0, width: 0, thickness: 0.75,
    quantity: 1, material: "Pine", notes: "",
  };
  const [newComp, setNewComp] = useState({ ...emptyComponent });

  const updateComponent = (id, updates) => {
    updateProject({
      components: project.components.map(c => c.id === id ? { ...c, ...updates } : c)
    });
  };

  const deleteComponent = (id) => {
    updateProject({ components: project.components.filter(c => c.id !== id) });
  };

  const addComponent = () => {
    if (!newComp.name) return;
    updateProject({ components: [...project.components, { ...newComp, id: generateId() }] });
    setNewComp({ ...emptyComponent, id: generateId() });
    setShowAdd(false);
  };

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-2xl font-bold text-gray-900" style={{ fontFamily: "'Georgia', serif" }}>Components</h2>
          <p className="text-gray-500 mt-1">{project.components.length} parts in this project</p>
        </div>
        <Button onClick={() => setShowAdd(!showAdd)} icon={showAdd ? X : Plus}>
          {showAdd ? "Cancel" : "Add Component"}
        </Button>
      </div>

      {/* Add Component Form */}
      {showAdd && (
        <Card className="p-5 mb-6 border-amber-300">
          <h3 className="text-sm font-semibold text-gray-800 mb-4">New Component</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
            <Input label="Name" value={newComp.name} onChange={v => setNewComp(p => ({ ...p, name: v }))} placeholder="e.g., Table Leg" className="col-span-2" />
            <Input label="Length" value={newComp.length} onChange={v => setNewComp(p => ({ ...p, length: v }))} type="number" suffix="in" min={0} step={0.25} />
            <Input label="Width" value={newComp.width} onChange={v => setNewComp(p => ({ ...p, width: v }))} type="number" suffix="in" min={0} step={0.25} />
            <Input label="Thickness" value={newComp.thickness} onChange={v => setNewComp(p => ({ ...p, thickness: v }))} type="number" suffix="in" min={0} step={0.25} />
            <Input label="Qty" value={newComp.quantity} onChange={v => setNewComp(p => ({ ...p, quantity: v }))} type="number" min={1} />
            <Select label="Material" value={newComp.material} onChange={v => setNewComp(p => ({ ...p, material: v }))} options={WOOD_TYPES} />
            <Input label="Notes" value={newComp.notes} onChange={v => setNewComp(p => ({ ...p, notes: v }))} placeholder="Optional" />
          </div>
          <Button onClick={addComponent} icon={Plus} disabled={!newComp.name}>Add Component</Button>
        </Card>
      )}

      {/* Components List */}
      {project.components.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No components yet"
          description="Add components manually or upload a photo on the Design page to auto-generate them."
          action="Add Component"
          onAction={() => setShowAdd(true)}
        />
      ) : (
        <div className="space-y-2">
          {project.components.map((comp) => (
            <Card key={comp.id} className="p-4">
              {editing === comp.id ? (
                <div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3">
                    <Input label="Name" value={comp.name} onChange={v => updateComponent(comp.id, { name: v })} className="col-span-2" />
                    <Input label="Length" value={comp.length} onChange={v => updateComponent(comp.id, { length: v })} type="number" suffix="in" step={0.25} />
                    <Input label="Width" value={comp.width} onChange={v => updateComponent(comp.id, { width: v })} type="number" suffix="in" step={0.25} />
                    <Input label="Thickness" value={comp.thickness} onChange={v => updateComponent(comp.id, { thickness: v })} type="number" suffix="in" step={0.25} />
                    <Input label="Qty" value={comp.quantity} onChange={v => updateComponent(comp.id, { quantity: v })} type="number" min={1} />
                    <Select label="Material" value={comp.material} onChange={v => updateComponent(comp.id, { material: v })} options={WOOD_TYPES} />
                    <Input label="Notes" value={comp.notes || ""} onChange={v => updateComponent(comp.id, { notes: v })} />
                  </div>
                  <Button variant="secondary" size="sm" onClick={() => setEditing(null)} icon={Check}>Done</Button>
                </div>
              ) : (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-white flex items-center justify-center shrink-0">
                      <span className="text-xs font-bold text-amber-600">×{comp.quantity || 1}</span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">{comp.name}</p>
                      <p className="text-xs text-gray-400">
                        {inchesToFraction(comp.length)} × {inchesToFraction(comp.width)} × {inchesToFraction(comp.thickness)} — {comp.material}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 ml-4">
                    <button onClick={() => setEditing(comp.id)} className="p-2 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-amber-700 transition-colors">
                      <Edit3 size={14} />
                    </button>
                    <button onClick={() => deleteComponent(comp.id)} className="p-2 rounded-lg hover:bg-red-50 text-gray-300 hover:text-red-500 transition-colors">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function MaterialsPage({ project }) {
  const materialGroups = {};
  project.components.forEach(c => {
    const key = c.material;
    if (!materialGroups[key]) materialGroups[key] = [];
    materialGroups[key].push(c);
  });

  const totalBoardFeet = project.components.reduce((sum, c) => {
    const bf = (c.length * c.width * c.thickness * (c.quantity || 1)) / 144;
    return sum + bf;
  }, 0);

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-gray-900" style={{ fontFamily: "'Georgia', serif" }}>Material List</h2>
        <p className="text-gray-500 mt-1">Total: {totalBoardFeet.toFixed(1)} board feet across {Object.keys(materialGroups).length} material type{Object.keys(materialGroups).length !== 1 ? "s" : ""}</p>
      </div>

      {project.components.length === 0 ? (
        <EmptyState
          icon={Ruler}
          title="No materials yet"
          description="Add components to your project first, then materials will be calculated automatically."
        />
      ) : (
        <div className="space-y-4">
          {Object.entries(materialGroups).map(([material, comps]) => {
            const groupBF = comps.reduce((sum, c) => sum + (c.length * c.width * c.thickness * (c.quantity || 1)) / 144, 0);
            return (
              <Card key={material} className="p-5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-base font-semibold text-gray-900">{material}</h3>
                  <Badge>{groupBF.toFixed(1)} BF</Badge>
                </div>
                <div className="space-y-2">
                  {comps.map(c => (
                    <div key={c.id} className="flex items-center justify-between py-2 border-b border-gray-200 last:border-0">
                      <span className="text-sm text-gray-700">{c.name}</span>
                      <span className="text-xs text-gray-400">
                        {c.quantity || 1}× — {inchesToFraction(c.length)} × {inchesToFraction(c.width)} × {inchesToFraction(c.thickness)}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            );
          })}

          {/* Hardware */}
          {project.hardware?.length > 0 && (
            <Card className="p-5">
              <h3 className="text-base font-semibold text-gray-900 mb-4">Hardware & Fasteners</h3>
              <div className="space-y-2">
                {project.hardware.map((h, i) => (
                  <div key={i} className="flex items-center justify-between py-2 border-b border-gray-200 last:border-0">
                    <div>
                      <span className="text-sm text-gray-700">{h.item}</span>
                      {h.size && <span className="text-xs text-gray-400 ml-2">({h.size})</span>}
                    </div>
                    <Badge color="green">×{h.quantity}</Badge>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

function CutListPage({ project }) {
  const [boardLength, setBoardLength] = useState(96);
  const boards = optimizeCuts(project.components, boardLength);

  const totalWaste = boards.reduce((sum, b) => sum + b.remaining, 0);
  const totalMaterial = boards.length * boardLength;
  const efficiency = totalMaterial > 0 ? ((1 - totalWaste / totalMaterial) * 100).toFixed(1) : 0;

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-2xl font-bold text-gray-900" style={{ fontFamily: "'Georgia', serif" }}>Cut List</h2>
          <p className="text-gray-500 mt-1">
            {boards.length} board{boards.length !== 1 ? "s" : ""} needed · {efficiency}% material efficiency
          </p>
        </div>
        <Select
          label="Board Length"
          value={boardLength}
          onChange={v => setBoardLength(parseInt(v))}
          options={STANDARD_LENGTHS.map(l => ({ value: l * 12, label: `${l}' (${l * 12}")` }))}
        />
      </div>

      {project.components.length === 0 ? (
        <EmptyState
          icon={Scissors}
          title="No cuts to optimize"
          description="Add components to your project first, then the cut optimizer will figure out the most efficient use of boards."
        />
      ) : (
        <div className="space-y-4">
          {boards.map((board, bi) => {
            const usedPercent = ((boardLength - board.remaining) / boardLength) * 100;
            return (
              <Card key={bi} className="p-5">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-gray-800">Board {bi + 1} — {board.material}</h3>
                  <span className="text-xs text-gray-400">{inchesToFraction(board.remaining)} waste</span>
                </div>

                {/* Visual board representation */}
                <div className="relative h-10 bg-white rounded-lg overflow-hidden mb-3 border border-gray-200">
                  {board.cuts.reduce((acc, cut, ci) => {
                    const width = ((cut.length + 0.25) / boardLength) * 100;
                    const el = (
                      <div
                        key={ci}
                        className="absolute top-0 h-full flex items-center justify-center text-[10px] font-medium border-r border-white"
                        style={{
                          left: `${acc.offset}%`,
                          width: `${width}%`,
                          backgroundColor: `hsl(${30 + ci * 25}, 60%, ${70 - ci * 5}%)`,
                        }}
                      >
                        <span className="truncate px-1 text-gray-900/80">{cut.name}</span>
                      </div>
                    );
                    acc.elements.push(el);
                    acc.offset += width;
                    return acc;
                  }, { elements: [], offset: 0 }).elements}
                </div>

                <div className="space-y-1">
                  {board.cuts.map((cut, ci) => (
                    <div key={ci} className="flex items-center justify-between text-xs">
                      <span className="text-gray-700">{cut.name}</span>
                      <span className="text-gray-400">{inchesToFraction(cut.length)} long</span>
                    </div>
                  ))}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

function BuildStepsPage({ project, updateProject }) {
  const [expandedStep, setExpandedStep] = useState(null);

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-gray-900" style={{ fontFamily: "'Georgia', serif" }}>Build Steps</h2>
        <p className="text-gray-500 mt-1">
          {project.buildSteps.length} step{project.buildSteps.length !== 1 ? "s" : ""} in assembly sequence
          {project.imageAnalysis?.estimatedTime && ` · Est. ${project.imageAnalysis.estimatedTime}`}
        </p>
      </div>

      {project.buildSteps.length === 0 ? (
        <EmptyState
          icon={Hammer}
          title="No build steps yet"
          description="Upload a photo on the Design page to auto-generate build steps, or add them manually."
        />
      ) : (
        <div className="space-y-3">
          {project.buildSteps.map((step, i) => (
            <Card key={i} className="overflow-hidden">
              <button
                onClick={() => setExpandedStep(expandedStep === i ? null : i)}
                className="w-full flex items-center gap-4 p-5 text-left"
              >
                <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
                  <span className="text-sm font-bold text-amber-700">{step.step || i + 1}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-900">{step.title}</p>
                  {step.components?.length > 0 && (
                    <p className="text-xs text-gray-400 mt-0.5 truncate">Parts: {step.components.join(", ")}</p>
                  )}
                </div>
                {expandedStep === i ? <ChevronUp size={16} className="text-gray-400" /> : <ChevronDown size={16} className="text-gray-400" />}
              </button>

              {expandedStep === i && (
                <div className="px-5 pb-5 pt-0">
                  <div className="ml-14 border-t border-gray-200 pt-4">
                    <p className="text-sm text-gray-700 leading-relaxed">{step.description}</p>
                    {step.tools?.length > 0 && (
                      <div className="flex gap-2 flex-wrap mt-3">
                        {step.tools.map((tool, ti) => (
                          <Badge key={ti} color="amber">{tool}</Badge>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {project.imageAnalysis?.suggestedFinish && (
        <Card className="p-5 mt-6">
          <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-2">Recommended Finish</h3>
          <p className="text-sm text-gray-700">{project.imageAnalysis.suggestedFinish}</p>
        </Card>
      )}
    </div>
  );
}

// ─── Main App ───

export default function WoodShopAssistant() {
  const [projects, setProjects] = useState([]);
  const [currentProject, setCurrentProject] = useState(null);
  const [currentPage, setCurrentPage] = useState("home");

  const createNewProject = () => {
    const newProject = {
      ...DEFAULT_PROJECT,
      id: generateId(),
      createdAt: new Date().toISOString(),
    };
    setProjects(prev => [newProject, ...prev]);
    setCurrentProject(newProject);
    setCurrentPage("design");
  };

  const updateProject = useCallback((updates) => {
    setCurrentProject(prev => {
      const updated = { ...prev, ...updates };
      setProjects(ps => ps.map(p => p.id === updated.id ? updated : p));
      return updated;
    });
  }, []);

  const renderPage = () => {
    switch (currentPage) {
      case "home":
        return <DashboardPage projects={projects} setCurrentProject={setCurrentProject} setCurrentPage={setCurrentPage} onNewProject={createNewProject} />;
      case "projects":
        return <ProjectsPage projects={projects} setProjects={setProjects} setCurrentProject={setCurrentProject} setCurrentPage={setCurrentPage} onNewProject={createNewProject} />;
      case "design":
        return currentProject ? <DesignPage project={currentProject} updateProject={updateProject} setCurrentPage={setCurrentPage} /> : null;
      case "components":
        return currentProject ? <ComponentsPage project={currentProject} updateProject={updateProject} /> : null;
      case "materials":
        return currentProject ? <MaterialsPage project={currentProject} /> : null;
      case "cutlist":
        return currentProject ? <CutListPage project={currentProject} /> : null;
      case "build":
        return currentProject ? <BuildStepsPage project={currentProject} updateProject={updateProject} /> : null;
      default:
        return null;
    }
  };

  return (
    <div className="flex h-screen w-full bg-gray-50 text-gray-900 overflow-hidden" style={{ fontFamily: "'Segoe UI', system-ui, sans-serif" }}>
      <Sidebar
        currentPage={currentPage}
        setCurrentPage={setCurrentPage}
        projects={projects}
        currentProject={currentProject}
      />
      <div className="flex-1 overflow-y-auto">
        {renderPage()}
      </div>
    </div>
  );
}
