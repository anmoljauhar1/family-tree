import { useEffect, useMemo, useState, useCallback } from 'react';
import ReactFlow, { Background, MiniMap, ReactFlowProvider, useNodesInitialized, useReactFlow, applyNodeChanges } from 'reactflow';
import 'reactflow/dist/style.css';
import { Lock, Unlock, ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';
import PersonNode from './PersonNode';
import { buildFamilyTree } from './layoutUtils';

const nodeTypes = { personNode: PersonNode };

function FamilyTreeContent({ persons, focusedPerson, onClearFocus }) {
  const layout = useMemo(() => buildFamilyTree(persons), [persons]);
  const [tree, setTree] = useState(() => ({ layout, nodes: layout.nodes }));
  if (tree.layout !== layout) setTree({ layout, nodes: layout.nodes });

  const handleNodeChanges = useCallback(changes => {
    setTree(current => ({ ...current, nodes: applyNodeChanges(changes, current.nodes) }));
  }, []);

  const { fitView, zoomIn, zoomOut } = useReactFlow();
  const nodesReady = useNodesInitialized();
  const focusedId = focusedPerson ? `person-${focusedPerson.id}` : null;
  const displayedNodes = useMemo(() => {
    if (!focusedId) return tree.nodes;
    return tree.nodes.map(node => node.id === focusedId
      ? { ...node, data: { ...node.data, isFocused: true } }
      : node);
  }, [tree.nodes, focusedId]);

  useEffect(() => {
    if (!focusedPerson || !nodesReady || !layout.nodes.some(node => node.id === focusedId)) return;
    const frame = requestAnimationFrame(() => {
      fitView({ nodes: [{ id: focusedId }], duration: 300, padding: 0.25, maxZoom: 1.15 });
    });
    return () => cancelAnimationFrame(frame);
  }, [fitView, focusedId, focusedPerson, layout, nodesReady]);

  const [isLocked, setIsLocked] = useState(false);
  const handleLockToggle = () => setIsLocked(locked => !locked);

  const handleZoomIn = useCallback(() => {
    zoomIn({ duration: 300 });
  }, [zoomIn]);

  const handleZoomOut = useCallback(() => {
    zoomOut({ duration: 300 });
  }, [zoomOut]);

  const handleFitView = useCallback(() => {
    fitView({ duration: 300, padding: 0.2 });
  }, [fitView]);

  const handleResetView = useCallback(() => {
    fitView({ duration: 300, padding: 0.2 });
    setIsLocked(false);
    onClearFocus();
  }, [fitView, onClearFocus]);

  return (
    <div className="relative w-full h-full bg-gray-50 dark:bg-gray-900">
      <ReactFlow
        nodes={displayedNodes}
        onNodesChange={handleNodeChanges}
        nodesDraggable={!isLocked}
        nodesConnectable={false}
        deleteKeyCode={null}
        zoomOnDoubleClick={!isLocked}
        zoomOnPinch={!isLocked}
        edges={layout.edges}
        nodeTypes={nodeTypes}
        fitView
        attributionPosition="bottom-left"
        minZoom={0.1}
        maxZoom={3}
        zoomOnScroll={!isLocked}
        panOnDrag={!isLocked}
        panOnScroll={false}
      >
        <Background color="#ccc" gap={12} />
        <MiniMap />
      </ReactFlow>

      {/* Custom Controls Toolbar */}
      <div className="absolute top-3 right-3 z-10 flex gap-2 bg-white dark:bg-gray-800 rounded-lg shadow-lg p-2 border border-gray-200 dark:border-gray-700">
        {/* Lock Button */}
        <button
          onClick={handleLockToggle}
          title={isLocked ? 'Unlock tree' : 'Lock tree to prevent accidental dragging'}
          className={`p-2 rounded transition-colors ${
            isLocked
              ? 'bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400'
              : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-600'
          }`}
        >
          {isLocked ? <Lock size={18} /> : <Unlock size={18} />}
        </button>

        <div className="w-px bg-gray-300 dark:bg-gray-600"></div>

        {/* Zoom Controls */}
        <button
          onClick={handleZoomIn}
          title="Zoom in"
          className="p-2 rounded bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
        >
          <ZoomIn size={18} />
        </button>

        <button
          onClick={handleZoomOut}
          title="Zoom out"
          className="p-2 rounded bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
        >
          <ZoomOut size={18} />
        </button>

        <button
          onClick={handleFitView}
          title="Fit entire tree to view"
          className="p-2 rounded bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
        >
          <Maximize2 size={18} />
        </button>

        <div className="w-px bg-gray-300 dark:bg-gray-600"></div>

        {/* Reset Button */}
        <button
          onClick={handleResetView}
          title="Reset view to default"
          className="px-3 py-2 rounded bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 hover:bg-blue-200 dark:hover:bg-blue-900/50 transition-colors text-sm font-medium"
        >
          Reset
        </button>
      </div>

      {/* Locked Indicator */}
      {isLocked && (
        <div className="absolute bottom-4 left-4 bg-red-100 dark:bg-red-900/30 border border-red-300 dark:border-red-700 text-red-700 dark:text-red-400 px-3 py-2 rounded-lg text-sm flex items-center gap-2">
          <Lock size={16} />
          <span>Tree is locked - click lock icon to unlock</span>
        </div>
      )}
    </div>
  );
}

export default function FamilyTree({ persons, focusedPerson, onClearFocus }) {
  return (
    <ReactFlowProvider>
      <FamilyTreeContent persons={persons} focusedPerson={focusedPerson} onClearFocus={onClearFocus} />
    </ReactFlowProvider>
  );
}
