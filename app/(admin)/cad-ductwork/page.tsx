"use client"

import { useState, useRef, useEffect } from "react"
import { Upload, ZoomIn, ZoomOut, Maximize2, Trash2, Save, Ruler, ChevronDown, Wind, Play, Package, Menu, Type, RotateCcw, RotateCw, HelpCircle, Undo, Redo, MousePointer } from 'lucide-react';

interface Point {
  x: number;
  y: number;
}

interface DuctElement {
  type: 'duct';
  start: Point;
  end: Point;
  length: number;
  color: string;
  ductType: string;
  system: string;
  name?: string;
  heightAboveFloor?: number;
  maxVelocity?: number;
  maxPressureDrop?: number;
  material?: string;
  sizingMode?: string;
  shape?: string;
  sizingMethod?: string;
  maxWidth?: number;
  maxHeight?: number;
  targetRatio?: number;
  rotation?: number;
}

interface EquipmentElement {
  type: 'equipment';
  x: number;
  y: number;
  equipmentType: string;
  name: string;
  rotation: number;
  width: number;
  height: number;
  depth: number;
  color: string;
  shape: string;
  rightToLeft: boolean;
  hasHeating: boolean;
  hasChilled: boolean;
  hasIntake: boolean;
  hasExhaust: boolean;
  supplyFlowSystem: string;
  pressureDrop: number;
  supplyHeight: number;
}

type Element = DuctElement | EquipmentElement;

export default function CADDuctworkApp() {
  const [cadImage, setCadImage] = useState<HTMLImageElement | null>(null);
  const [elements, setElements] = useState<Element[]>([]);
  const [history, setHistory] = useState<Element[][]>([[]]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [isDrawing, setIsDrawing] = useState(false);
  const [currentElement, setCurrentElement] = useState<{ start: Point; end: Point } | null>(null);
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const [selectedElement, setSelectedElement] = useState<number | null>(null);
  const [pixelsPerFoot, setPixelsPerFoot] = useState(50);
  const [activeTab, setActiveTab] = useState('Design');
  const [flowSystem, setFlowSystem] = useState('Supply');
  const [ductType, setDuctType] = useState('MAIN');
  const [selectedAHU, setSelectedAHU] = useState<string | null>(null);
  const [selectedValve, setSelectedValve] = useState<string | null>(null);
  const [selectedEquipment, setSelectedEquipment] = useState<string | null>(null);
  const [selectedDiffuser, setSelectedDiffuser] = useState<string | null>(null);
  const [drawingMode, setDrawingMode] = useState('select');
  const [showFlowMenu, setShowFlowMenu] = useState(false);
  const [showAHUMenu, setShowAHUMenu] = useState(false);
  const [showValvesMenu, setShowValvesMenu] = useState(false);
  const [showEquipmentMenu, setShowEquipmentMenu] = useState(false);
  const [showDiffuserMenu, setShowDiffuserMenu] = useState(false);
  const [propertiesTab, setPropertiesTab] = useState('Specs');
  const [isResizing, setIsResizing] = useState(false);
  const [resizeHandle, setResizeHandle] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [isAddingAnnotation, setIsAddingAnnotation] = useState(false);
  
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const ahuTypes = ['AHU (Indoor)', 'AHU (Indoor) w/ H/C', 'AHU (MVHR)', 'AHU (MVHR) w/ H/C', 'AHU (Outdoor)', 'AHU (Outdoor) w/ H/C'];
  const valveTypes = ['Smoke Damper', 'Fire Damper', 'Volume Control Damper', 'Attenuator', 'Balancing Damper'];
  const equipmentTypes = ['Manifold 1x4', 'Manifold 1x6', 'Manifold 1x8', 'Manifold 1x12', 'Custom Plant'];
  const diffuserTypes = ['Square Horizontal (SQ-H)', 'Square Vertical (SQ-V)', 'Slot Horizontal (SL-H)', 'Slot Vertical (SL-V)', 'Circle Horizontal (C-H)', 'Circle Vertical (C-V)'];

  const updateHistory = (newElements: Element[]) => {
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push(newElements);
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
    setElements(newElements);
  };

  const handleUndo = () => {
    if (historyIndex > 0) {
      const newIndex = historyIndex - 1;
      setHistoryIndex(newIndex);
      setElements(history[newIndex]);
      setSelectedElement(null);
    }
  };

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      const newIndex = historyIndex + 1;
      setHistoryIndex(newIndex);
      setElements(history[newIndex]);
      setSelectedElement(null);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => { setCadImage(img); setScale(1); setPan({ x: 0, y: 0 }); };
        if (event.target?.result && typeof event.target.result === 'string') {
          img.src = event.target.result;
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const calculateDistance = (x1: number, y1: number, x2: number, y2: number): number => {
    const pixels = Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
    return parseFloat((pixels / pixelsPerFoot).toFixed(2));
  };

  const getDuctColor = (type: string, system: string) => {
    if (system === 'Supply') return type === 'MAIN' ? '#3b82f6' : type === 'BRCH' ? '#60a5fa' : '#93c5fd';
    return type === 'MAIN' ? '#ef4444' : type === 'BRCH' ? '#f87171' : '#fca5a5';
  };

  const drawEquipment = (ctx: CanvasRenderingContext2D, element: EquipmentElement) => {
    const { x, y, equipmentType, rotation = 0 } = element;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.translate(-x, -y);
    
    if (equipmentType.includes('AHU')) {
      ctx.fillStyle = element.color || '#93c5fd';
      ctx.strokeStyle = '#2563eb';
      ctx.lineWidth = 2;
      const width = (element.width || 40) * 1.5;
      const height = (element.height || 40) * 1.5;
      ctx.fillRect(x - width/2, y - height/2, width, height);
      ctx.strokeRect(x - width/2, y - height/2, width, height);
      ctx.strokeStyle = '#1e40af';
      ctx.beginPath();
      ctx.arc(x, y, 12, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 3; i++) {
        const angle = (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(angle) * 10, y + Math.sin(angle) * 10);
        ctx.stroke();
      }
    }
    ctx.restore();
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const container = containerRef.current;
    if (!container) return;
    canvas.width = container.clientWidth;
    canvas.height = container.clientHeight;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(pan.x, pan.y);
    ctx.scale(scale, scale);
    if (cadImage) ctx.drawImage(cadImage, 0, 0);
    elements.forEach((element, index) => {
      const isSelected = selectedElement === index;
      if (element.type === 'duct') {
        ctx.strokeStyle = isSelected ? '#10b981' : element.color;
        ctx.lineWidth = isSelected ? 5 : 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(element.start.x, element.start.y);
        ctx.lineTo(element.end.x, element.end.y);
        ctx.stroke();
        
        ctx.fillStyle = element.color;
        ctx.beginPath();
        ctx.arc(element.start.x, element.start.y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(element.end.x, element.end.y, 6, 0, Math.PI * 2);
        ctx.fill();

        const midX = (element.start.x + element.end.x) / 2;
        const midY = (element.start.y + element.end.y) / 2;
        ctx.font = 'bold 13px Arial';
        const text = element.length.toFixed(2) + ' ft';
        const textWidth = ctx.measureText(text).width;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.fillRect(midX - textWidth/2 - 4, midY - 18, textWidth + 8, 16);
        ctx.fillStyle = element.system === 'Supply' ? '#1e40af' : '#991b1b';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, midX, midY - 10);
        
        if (isSelected && drawingMode === 'select') {
          ctx.fillStyle = '#10b981';
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 2;
          [element.start, element.end].forEach(point => {
            ctx.beginPath();
            ctx.arc(point.x, point.y, 10, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          });
        }
      } else if (element.type === 'equipment') {
        if (isSelected) {
          ctx.strokeStyle = '#10b981';
          ctx.lineWidth = 3;
          const size = 70;
          ctx.strokeRect(element.x - size/2, element.y - size/2, size, size);
          
          if (drawingMode === 'select') {
            ctx.fillStyle = '#10b981';
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 2;
            const handles = [
              { x: element.x - size/2, y: element.y - size/2 },
              { x: element.x + size/2, y: element.y - size/2 },
              { x: element.x - size/2, y: element.y + size/2 },
              { x: element.x + size/2, y: element.y + size/2 }
            ];
            handles.forEach(handle => {
              ctx.beginPath();
              ctx.arc(handle.x, handle.y, 8, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            });
          }
        }
        drawEquipment(ctx, element);
      }
    });
    
    if (currentElement && drawingMode === 'duct') {
      const color = getDuctColor(ductType, flowSystem);
      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      ctx.setLineDash([8, 4]);
      ctx.beginPath();
      ctx.moveTo(currentElement.start.x, currentElement.start.y);
      ctx.lineTo(currentElement.end.x, currentElement.end.y);
      ctx.stroke();
      ctx.setLineDash([]);
      
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(currentElement.start.x, currentElement.start.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(currentElement.end.x, currentElement.end.y, 6, 0, Math.PI * 2);
      ctx.fill();
      
      const midX = (currentElement.start.x + currentElement.end.x) / 2;
      const midY = (currentElement.start.y + currentElement.end.y) / 2;
      const length = calculateDistance(currentElement.start.x, currentElement.start.y, currentElement.end.x, currentElement.end.y);
      ctx.font = 'bold 13px Arial';
      const text = length + ' ft';
      const textWidth = ctx.measureText(text).width;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.fillRect(midX - textWidth/2 - 4, midY - 18, textWidth + 8, 16);
      ctx.fillStyle = flowSystem === 'Supply' ? '#1e40af' : '#991b1b';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, midX, midY - 10);
    }
    
    ctx.restore();
  }, [cadImage, elements, scale, pan, selectedElement, currentElement, drawingMode, ductType, flowSystem, pixelsPerFoot]);

  useEffect(() => {
    console.log('Drawing mode:', drawingMode);
    console.log('Selected element:', selectedElement);
    console.log('Is resizing:', isResizing);
    console.log('Is dragging:', isDragging);
    console.log('Resize handle:', resizeHandle);
  }, [drawingMode, selectedElement, isResizing, isDragging, resizeHandle]);

  const pointToLineDistance = (px: number, py: number, x1: number, y1: number, x2: number, y2: number) => {
    const A = px - x1, B = py - y1, C = x2 - x1, D = y2 - y1;
    const dot = A * C + B * D, lenSq = C * C + D * D;
    let param = lenSq !== 0 ? dot / lenSq : -1, xx, yy;
    if (param < 0) { xx = x1; yy = y1; } 
    else if (param > 1) { xx = x2; yy = y2; } 
    else { xx = x1 + param * C; yy = y1 + param * D; }
    return Math.sqrt((px - xx) * (px - xx) + (py - yy) * (py - yy));
  };

  const getResizeHandle = (x: number, y: number, element: Element): string | null => {
    if (element.type === 'equipment') {
      const size = 70;
      const handles = [
        { name: 'tl', x: element.x - size/2, y: element.y - size/2 },
        { name: 'tr', x: element.x + size/2, y: element.y - size/2 },
        { name: 'bl', x: element.x - size/2, y: element.y + size/2 },
        { name: 'br', x: element.x + size/2, y: element.y + size/2 }
      ];
      for (let handle of handles) {
        const dist = Math.sqrt(Math.pow(x - handle.x, 2) + Math.pow(y - handle.y, 2));
        if (dist < 15 / scale) return handle.name;
      }
    } else if (element.type === 'duct') {
      const distStart = Math.sqrt(Math.pow(x - element.start.x, 2) + Math.pow(y - element.start.y, 2));
      const distEnd = Math.sqrt(Math.pow(x - element.end.x, 2) + Math.pow(y - element.end.y, 2));
      if (distStart < 15 / scale) return 'start';
      if (distEnd < 15 / scale) return 'end';
    }
    return null;
  };

  const isPointInElement = (x: number, y: number, element: Element) => {
    if (element.type === 'equipment') {
      const size = 70;
      return x >= element.x - size/2 && x <= element.x + size/2 && 
             y >= element.y - size/2 && y <= element.y + size/2;
    } else if (element.type === 'duct') {
      return pointToLineDistance(x, y, element.start.x, element.start.y, element.end.x, element.end.y) < 15 / scale;
    }
    return false;
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left - pan.x) / scale;
    const y = (e.clientY - rect.top - pan.y) / scale;
    if (e.button === 2 || e.ctrlKey) {
      setIsPanning(true);
      setPanStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    } else if (e.button === 0) {
      // Check if clicking on a resize handle first
      if (selectedElement !== null && drawingMode === 'select') {
        const element = elements[selectedElement];
        const handle = getResizeHandle(x, y, element);
        if (handle) {
          setIsResizing(true);
          setResizeHandle(handle);
          return;
        }
      }
      
      let clicked = false;
      for (let i = elements.length - 1; i >= 0; i--) {
        const element = elements[i];
        if (element.type === 'equipment') {
          const distance = Math.sqrt(Math.pow(x - element.x, 2) + Math.pow(y - element.y, 2));
          if (distance < 40) { 
            setSelectedElement(i); 
            clicked = true; 
            // Check if clicking on resize handle
            const handle = getResizeHandle(x, y, element);
            if (handle) {
              setIsResizing(true);
              setResizeHandle(handle);
            } else {
              // Start dragging
              setIsDragging(true);
              setDragStart({ x: x - element.x, y: y - element.y });
            }
            break; 
          }
        } else if (element.type === 'duct') {
          const dist = pointToLineDistance(x, y, element.start.x, element.start.y, element.end.x, element.end.y);
          if (dist < 10) { 
            setSelectedElement(i); 
            clicked = true;
            // Check if clicking on resize handle
            const handle = getResizeHandle(x, y, element);
            if (handle) {
              setIsResizing(true);
              setResizeHandle(handle);
            } else {
              // Start dragging
              setIsDragging(true);
              setDragStart({ x: x - element.start.x, y: y - element.start.y });
            }
            break; 
          }
        }
      }
      if (!clicked) {
        setSelectedElement(null);
        if (drawingMode === 'equipment') {
          const equipmentType = selectedAHU || selectedValve || selectedEquipment || selectedDiffuser;
          if (equipmentType) {
            setElements([...elements, { type: 'equipment', x, y, equipmentType, name: equipmentType, rotation: 0, width: 40, height: 40, depth: 24, color: '#93c5fd', shape: 'Rectangular', rightToLeft: false, hasHeating: false, hasChilled: false, hasIntake: false, hasExhaust: false, supplyFlowSystem: 'Supply', pressureDrop: 0.001, supplyHeight: 3.4 }]);
          }
        } else if (drawingMode === 'duct') {
          setIsDrawing(true);
          setCurrentElement({ start: { x, y }, end: { x, y } });
        }
      }
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left - pan.x) / scale;
    const y = (e.clientY - rect.top - pan.y) / scale;
    
    if (isPanning) {
      setPan({ x: e.clientX - panStart.x, y: e.clientY - panStart.y });
      return;
    }
    
    if (isResizing && selectedElement !== null && resizeHandle) {
      console.log('🔧 RESIZING - Handle:', resizeHandle, 'Position:', x, y);
      e.preventDefault();
      
      const element = elements[selectedElement];
      const updated = [...elements];
      
      if (element.type === 'duct') {
        console.log('Resizing duct from', element);
        if (resizeHandle === 'start') {
          const newLength = calculateDistance(x, y, element.end.x, element.end.y);
          updated[selectedElement] = { 
            ...element, 
            start: { x, y },
            length: newLength
          } as DuctElement;
          console.log('New start:', x, y, 'Length:', newLength);
        } else if (resizeHandle === 'end') {
          const newLength = calculateDistance(element.start.x, element.start.y, x, y);
          updated[selectedElement] = { 
            ...element, 
            end: { x, y },
            length: newLength
          } as DuctElement;
          console.log('New end:', x, y, 'Length:', newLength);
        }
      } else if (element.type === 'equipment') {
        const centerX = element.x;
        const centerY = element.y;
        let newWidth = element.width || 40;
        let newHeight = element.height || 40;
        
        if (resizeHandle === 'br') {
          newWidth = Math.abs(x - centerX) * 2;
          newHeight = Math.abs(y - centerY) * 2;
        } else if (resizeHandle === 'tr') {
          newWidth = Math.abs(x - centerX) * 2;
          newHeight = Math.abs(centerY - y) * 2;
        } else if (resizeHandle === 'bl') {
          newWidth = Math.abs(centerX - x) * 2;
          newHeight = Math.abs(y - centerY) * 2;
        } else if (resizeHandle === 'tl') {
          newWidth = Math.abs(centerX - x) * 2;
          newHeight = Math.abs(centerY - y) * 2;
        }
        
        updated[selectedElement] = { 
          ...element, 
          width: Math.max(20, newWidth), 
          height: Math.max(20, newHeight) 
        };
        console.log('New size:', newWidth, newHeight);
      }
      
      setElements(updated);
      return;
    }
    
    if (isDragging && selectedElement !== null) {
      console.log('🚚 DRAGGING - Position:', x, y);
      e.preventDefault();
      
      const element = elements[selectedElement];
      const updated = [...elements];
      
      if (element.type === 'equipment') {
        updated[selectedElement] = { ...element, x: x - dragStart.x, y: y - dragStart.y };
      } else if (element.type === 'duct') {
        const dx = x - dragStart.x;
        const dy = y - dragStart.y;
        updated[selectedElement] = {
          ...element,
          start: { x: element.start.x + dx, y: element.start.y + dy },
          end: { x: element.end.x + dx, y: element.end.y + dy }
        };
        setDragStart({ x: x, y: y });
      }
      
      setElements(updated);
      return;
    }
    
    if (isDrawing && currentElement && drawingMode === 'duct') {
      setCurrentElement({ ...currentElement, end: { x, y } });
      return;
    }
    
    // Update cursor based on what's under the mouse
    if (drawingMode === 'select' && canvasRef.current) {
      if (selectedElement !== null) {
        const element = elements[selectedElement];
        const handle = getResizeHandle(x, y, element);
        
        if (handle) {
          canvasRef.current.style.cursor = 'grab';
        } else if (isPointInElement(x, y, element)) {
          canvasRef.current.style.cursor = 'move';
        } else {
          canvasRef.current.style.cursor = 'default';
        }
      } else {
        let hovering = false;
        for (let i = elements.length - 1; i >= 0; i--) {
          if (isPointInElement(x, y, elements[i])) {
            if (canvasRef.current) {
              canvasRef.current.style.cursor = 'pointer';
            }
            hovering = true;
            break;
          }
        }
        if (!hovering && canvasRef.current) {
          canvasRef.current.style.cursor = 'default';
        }
      }
    } else if (canvasRef.current) {
      canvasRef.current.style.cursor = 'crosshair';
    }
  };

  const handleMouseUp = () => {
    console.log('=== MOUSE UP ===');
    console.log('Was resizing:', isResizing);
    console.log('Was dragging:', isDragging);
    
    if (isPanning) {
      setIsPanning(false);
    } else if (isResizing) {
      console.log('✓ Finished resizing, saving to history');
      updateHistory([...elements]);
      setIsResizing(false);
      setResizeHandle(null);
    } else if (isDragging) {
      console.log('✓ Finished dragging, saving to history');
      updateHistory([...elements]);
      setIsDragging(false);
    } else if (isDrawing && currentElement && drawingMode === 'duct') {
      const length = calculateDistance(currentElement.start.x, currentElement.start.y, currentElement.end.x, currentElement.end.y);
      if (length > 0.5) {
        const newDuct: DuctElement = { 
          type: 'duct', 
          ...currentElement, 
          length, 
          color: getDuctColor(ductType, flowSystem), 
          ductType, 
          system: flowSystem 
        };
        updateHistory([...elements, newDuct]);
      }
      setIsDrawing(false);
      setCurrentElement(null);
    }
  };

  const selectEquipment = (type: string, category: string) => {
    setDrawingMode('equipment');
    setSelectedAHU(category === 'ahu' ? type : null);
    setSelectedValve(category === 'valve' ? type : null);
    setSelectedEquipment(category === 'equipment' ? type : null);
    setSelectedDiffuser(category === 'diffuser' ? type : null);
    setShowAHUMenu(false);
    setShowValvesMenu(false);
    setShowEquipmentMenu(false);
    setShowDiffuserMenu(false);
  };

  const resetToDrawMode = () => {
    setDrawingMode('duct');
    setSelectedAHU(null);
    setSelectedValve(null);
    setSelectedEquipment(null);
    setSelectedDiffuser(null);
  };

  const setSelectMode = () => {
    setDrawingMode('select');
    setSelectedAHU(null);
    setSelectedValve(null);
    setSelectedEquipment(null);
    setSelectedDiffuser(null);
  };

  const updateElementProperty = (property: string, value: any) => {
    if (selectedElement !== null) {
      const updated = [...elements];
      updated[selectedElement] = { ...updated[selectedElement], [property]: value };
      updateHistory(updated);
    }
  };

  const selectedEl = selectedElement !== null ? elements[selectedElement] : null;

  return (
    <div className="flex flex-col h-screen bg-gray-50">
      <div className="bg-white border-b flex items-center px-4">
        {['Floor Plan', 'Design', 'Results', 'Export'].map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)} className={`px-4 py-3 text-sm font-medium ${activeTab === tab ? 'bg-gray-800 text-white' : 'text-gray-600'}`}>{tab}</button>
        ))}
      </div>
      <div className="bg-gray-100 border-b px-4 py-2">
        <div className="flex items-center space-x-2">
          <button 
            onClick={setSelectMode} 
            className={`px-3 py-2 rounded text-sm font-medium flex items-center ${drawingMode === 'select' ? 'bg-blue-600 text-white' : 'bg-white border'}`}
            title="Select and Resize"
          >
            <MousePointer size={18} className="mr-1" />
            Select
          </button>
          <button onClick={resetToDrawMode} className="px-3 py-2 bg-white border rounded text-sm">Ductwork</button>
          <div className="relative">
            <button onClick={() => setShowFlowMenu(!showFlowMenu)} className="px-3 py-2 bg-blue-600 text-white rounded text-sm flex items-center">{flowSystem}<ChevronDown size={16} className="ml-2" /></button>
            {showFlowMenu && (
              <div className="absolute top-full left-0 mt-1 w-48 bg-white border rounded-lg shadow-lg z-50">
                <button onClick={() => { setFlowSystem('Supply'); setShowFlowMenu(false); }} className="w-full px-4 py-2 text-left text-sm hover:bg-blue-50">Supply</button>
                <button onClick={() => { setFlowSystem('Return'); setShowFlowMenu(false); }} className="w-full px-4 py-2 text-left text-sm hover:bg-red-50">Return</button>
              </div>
            )}
          </div>
          <div className="flex space-x-1 border-l pl-2">
            {['MAIN', 'BRCH', 'CNCT'].map(type => (
              <button key={type} onClick={() => { setDuctType(type); resetToDrawMode(); }} className={`px-3 py-2 rounded text-sm ${ductType === type && drawingMode === 'duct' ? 'bg-blue-600 text-white' : 'bg-white border'}`}>{type}</button>
            ))}
          </div>
          <div className="flex space-x-1 border-l pl-2">
            <button onClick={handleUndo} disabled={historyIndex === 0} className="p-2 hover:bg-gray-200 rounded disabled:opacity-30 disabled:cursor-not-allowed" title="Undo">
              <Undo size={20} />
            </button>
            <button onClick={handleRedo} disabled={historyIndex === history.length - 1} className="p-2 hover:bg-gray-200 rounded disabled:opacity-30 disabled:cursor-not-allowed" title="Redo">
              <Redo size={20} />
            </button>
          </div>
          <div className="flex space-x-1 border-l pl-2">
            <div className="relative">
              <button onClick={() => setShowAHUMenu(!showAHUMenu)} className={`px-3 py-2 rounded text-sm flex items-center ${selectedAHU ? 'bg-gray-800 text-white' : 'bg-white border'}`}><Wind size={16} className="mr-1" />AHU<ChevronDown size={14} className="ml-1" /></button>
              {showAHUMenu && (
                <div className="absolute top-full left-0 mt-1 w-64 bg-white border rounded-lg shadow-lg z-50 max-h-80 overflow-y-auto">
                  {ahuTypes.map(type => (<button key={type} onClick={() => selectEquipment(type, 'ahu')} className="w-full px-4 py-3 text-left text-sm hover:bg-gray-100 border-b">{type}</button>))}
                </div>
              )}
            </div>
            <div className="relative">
              <button onClick={() => setShowValvesMenu(!showValvesMenu)} className={`px-3 py-2 rounded text-sm flex items-center ${selectedValve ? 'bg-gray-800 text-white' : 'bg-white border'}`}><Play size={16} className="mr-1" />Valves<ChevronDown size={14} className="ml-1" /></button>
              {showValvesMenu && (
                <div className="absolute top-full left-0 mt-1 w-64 bg-white border rounded-lg shadow-lg z-50">
                  {valveTypes.map(type => (<button key={type} onClick={() => selectEquipment(type, 'valve')} className="w-full px-4 py-3 text-left text-sm hover:bg-gray-100 border-b">{type}</button>))}
                </div>
              )}
            </div>
            <div className="relative">
              <button onClick={() => setShowEquipmentMenu(!showEquipmentMenu)} className={`px-3 py-2 rounded text-sm flex items-center ${selectedEquipment ? 'bg-gray-800 text-white' : 'bg-white border'}`}><Package size={16} className="mr-1" />Equipment<ChevronDown size={14} className="ml-1" /></button>
              {showEquipmentMenu && (
                <div className="absolute top-full left-0 mt-1 w-64 bg-white border rounded-lg shadow-lg z-50">
                  {equipmentTypes.map(type => (<button key={type} onClick={() => selectEquipment(type, 'equipment')} className="w-full px-4 py-3 text-left text-sm hover:bg-gray-100 border-b">{type}</button>))}
                </div>
              )}
            </div>
            <div className="relative">
              <button onClick={() => setShowDiffuserMenu(!showDiffuserMenu)} className={`px-3 py-2 rounded text-sm flex items-center ${selectedDiffuser ? 'bg-gray-800 text-white' : 'bg-white border'}`}><Menu size={16} className="mr-1" />Diffuser<ChevronDown size={14} className="ml-1" /></button>
              {showDiffuserMenu && (
                <div className="absolute top-full left-0 mt-1 w-64 bg-white border rounded-lg shadow-lg z-50">
                  {diffuserTypes.map(type => (<button key={type} onClick={() => selectEquipment(type, 'diffuser')} className="w-full px-4 py-3 text-left text-sm hover:bg-gray-100 border-b">{type}</button>))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      <div className="flex flex-1 overflow-hidden">
        <div className="bg-white w-16 border-r flex flex-col items-center py-4 gap-3">
          <label className="p-3 hover:bg-gray-100 rounded-lg cursor-pointer"><Upload size={24} /><input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" /></label>
          <button onClick={() => setScale(s => Math.min(s * 1.2, 5))} className="p-3 hover:bg-gray-100 rounded-lg"><ZoomIn size={24} /></button>
          <button onClick={() => setScale(s => Math.max(s / 1.2, 0.2))} className="p-3 hover:bg-gray-100 rounded-lg"><ZoomOut size={24} /></button>
          <button onClick={() => { setScale(1); setPan({ x: 0, y: 0 }); }} className="p-3 hover:bg-gray-100 rounded-lg"><Maximize2 size={24} /></button>
          <button onClick={() => { if (selectedElement !== null) { updateHistory(elements.filter((_, i) => i !== selectedElement)); setSelectedElement(null); }}} disabled={selectedElement === null} className="p-3 hover:bg-gray-100 rounded-lg disabled:opacity-30"><Trash2 size={24} /></button>
          <button onClick={() => { const data = { elements }; const blob = new Blob([JSON.stringify(data)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'ductwork.json'; a.click(); }} className="p-3 hover:bg-gray-100 rounded-lg"><Save size={24} /></button>
        </div>
        <div ref={containerRef} className="flex-1 relative bg-gray-200">
          <canvas 
            ref={canvasRef} 
            onMouseDown={handleMouseDown} 
            onMouseMove={handleMouseMove} 
            onMouseUp={handleMouseUp} 
            onContextMenu={(e) => e.preventDefault()} 
            className={drawingMode === 'select' ? 'cursor-default' : 'cursor-crosshair'}
          />
          {!cadImage && (<div className="absolute inset-0 flex items-center justify-center"><Upload size={64} className="text-gray-400" /></div>)}
          
          {/* Debug Info */}
          {drawingMode === 'select' && (
            <div className="absolute top-4 left-4 bg-white px-4 py-3 rounded-lg shadow-lg text-xs space-y-1 border">
              <div><strong>Mode:</strong> {drawingMode}</div>
              <div><strong>Selected:</strong> {selectedElement !== null ? `Element ${selectedElement}` : 'None'}</div>
              <div><strong>Resizing:</strong> {isResizing ? `Yes (${resizeHandle})` : 'No'}</div>
              <div><strong>Dragging:</strong> {isDragging ? 'Yes' : 'No'}</div>
            </div>
          )}
        </div>
        <div className="bg-white w-96 border-l overflow-y-auto">
          {selectedEl ? (
            selectedEl.type === 'equipment' ? (
              <div className="p-6">
                <h2 className="text-xl font-bold mb-4">{selectedEl.equipmentType}</h2>
              <div className="mb-4">
                <label className="block text-sm font-medium mb-2">Name</label>
                <input type="text" value={selectedEl.name || ''} onChange={(e) => updateElementProperty('name', e.target.value)} className="w-full px-3 py-2 border rounded-lg" />
              </div>
              <div className="mb-4">
                <label className="block text-sm font-medium mb-2">Rotation</label>
                <div className="flex gap-2">
                  <button onClick={() => updateElementProperty('rotation', (selectedEl.rotation || 0) - 90)} className="px-4 py-2 bg-blue-600 text-white rounded"><RotateCcw size={20} /></button>
                  <input type="number" value={selectedEl.rotation || 0} onChange={(e) => updateElementProperty('rotation', parseFloat(e.target.value))} className="flex-1 px-3 py-2 border rounded-lg text-center" />
                  <button onClick={() => updateElementProperty('rotation', (selectedEl.rotation || 0) + 90)} className="px-4 py-2 bg-blue-600 text-white rounded"><RotateCw size={20} /></button>
                </div>
              </div>
              <div className="mb-4">
                <label className="block text-sm font-medium mb-2 flex items-center">Influence Radius <HelpCircle size={16} className="ml-1" /></label>
                <div className="flex gap-2">
                  <input type="number" defaultValue={19.69} className="flex-1 px-3 py-2 border rounded-lg" />
                  <span className="px-3 py-2 bg-gray-100 rounded">in</span>
                </div>
              </div>
              <div className="mb-4">
                <label className="block text-sm font-medium mb-2">Right to Left?</label>
                <div className="flex gap-2">
                  <button onClick={() => updateElementProperty('rightToLeft', true)} className={`flex-1 px-4 py-2 rounded ${selectedEl.rightToLeft ? 'bg-blue-600 text-white' : 'border'}`}>Yes</button>
                  <button onClick={() => updateElementProperty('rightToLeft', false)} className={`flex-1 px-4 py-2 rounded ${!selectedEl.rightToLeft ? 'bg-blue-600 text-white' : 'border'}`}>No</button>
                </div>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg">
                <div className="flex gap-2 mb-3">
                  <button onClick={() => setPropertiesTab('Specs')} className={`flex-1 px-3 py-2 rounded text-sm ${propertiesTab === 'Specs' ? 'bg-blue-600 text-white' : 'border'}`}>Specs</button>
                  <button onClick={() => setPropertiesTab('Heating')} className={`flex-1 px-3 py-2 rounded text-sm ${propertiesTab === 'Heating' ? 'bg-blue-600 text-white' : 'border'}`}>Heating</button>
                  <button onClick={() => setPropertiesTab('Chilled')} className={`flex-1 px-3 py-2 rounded text-sm ${propertiesTab === 'Chilled' ? 'bg-blue-600 text-white' : 'border'}`}>Chilled</button>
                </div>
                <div className="flex gap-2 mb-4">
                  <button onClick={() => setPropertiesTab('Intake')} className={`flex-1 px-3 py-2 rounded text-sm ${propertiesTab === 'Intake' ? 'bg-blue-600 text-white' : 'border'}`}>Intake/Supply</button>
                  <button onClick={() => setPropertiesTab('Exhaust')} className={`flex-1 px-3 py-2 rounded text-sm ${propertiesTab === 'Exhaust' ? 'bg-blue-600 text-white' : 'border'}`}>Exhaust/Extract</button>
                </div>
                
                {propertiesTab === 'Specs' && (
                  <div className="space-y-4">
                    <div><label className="block text-sm mb-1">Color</label><input type="color" value={selectedEl.color || '#93c5fd'} onChange={(e) => updateElementProperty('color', e.target.value)} className="w-full h-10 rounded" /></div>
                    <div><label className="block text-sm mb-1">Shape</label><select value={selectedEl.shape || 'Rectangular'} onChange={(e) => updateElementProperty('shape', e.target.value)} className="w-full px-3 py-2 border rounded"><option>Rectangular</option><option>Circular</option></select></div>
                    <div><label className="block text-sm mb-1">Depth (in)</label><input type="number" value={selectedEl.depth || 24} onChange={(e) => updateElementProperty('depth', parseFloat(e.target.value))} className="w-full px-3 py-2 border rounded" /></div>
                    <div><label className="block text-sm mb-1">Height (in)</label><input type="number" value={selectedEl.height || 40} onChange={(e) => updateElementProperty('height', parseFloat(e.target.value))} className="w-full px-3 py-2 border rounded" /></div>
                    <div><label className="block text-sm mb-1">Width (in)</label><input type="number" value={selectedEl.width || 40} onChange={(e) => updateElementProperty('width', parseFloat(e.target.value))} className="w-full px-3 py-2 border rounded" /></div>
                    <div><label className="block text-sm mb-1">Height Above Floor (in)</label><input type="number" defaultValue={0} className="w-full px-3 py-2 border rounded" /></div>
                  </div>
                )}
                
                {propertiesTab === 'Heating' && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm mb-2">Is there heating inlet/outlet?</label>
                      <div className="flex gap-2">
                        <button onClick={() => updateElementProperty('hasHeating', true)} className={`flex-1 px-4 py-2 rounded ${selectedEl.hasHeating ? 'bg-blue-600 text-white' : 'border'}`}>Yes</button>
                        <button onClick={() => updateElementProperty('hasHeating', false)} className={`flex-1 px-4 py-2 rounded ${!selectedEl.hasHeating ? 'bg-blue-600 text-white' : 'border'}`}>No</button>
                      </div>
                    </div>
                  </div>
                )}
                
                {propertiesTab === 'Chilled' && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm mb-2">Is there chilled inlet/outlet?</label>
                      <div className="flex gap-2">
                        <button onClick={() => updateElementProperty('hasChilled', true)} className={`flex-1 px-4 py-2 rounded ${selectedEl.hasChilled ? 'bg-blue-600 text-white' : 'border'}`}>Yes</button>
                        <button onClick={() => updateElementProperty('hasChilled', false)} className={`flex-1 px-4 py-2 rounded ${!selectedEl.hasChilled ? 'bg-blue-600 text-white' : 'border'}`}>No</button>
                      </div>
                    </div>
                  </div>
                )}
                
                {propertiesTab === 'Intake' && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm mb-2">Is there intake outlet?</label>
                      <div className="flex gap-2">
                        <button onClick={() => updateElementProperty('hasIntake', true)} className={`flex-1 px-4 py-2 rounded ${selectedEl.hasIntake ? 'bg-blue-600 text-white' : 'border'}`}>Yes</button>
                        <button onClick={() => updateElementProperty('hasIntake', false)} className={`flex-1 px-4 py-2 rounded ${!selectedEl.hasIntake ? 'bg-blue-600 text-white' : 'border'}`}>No</button>
                      </div>
                    </div>
                    {selectedEl.hasIntake && (
                      <>
                        <div><label className="block text-sm mb-1">Supply Flow System</label><select value={selectedEl.supplyFlowSystem || 'Supply'} onChange={(e) => updateElementProperty('supplyFlowSystem', e.target.value)} className="w-full px-3 py-2 border rounded"><option>Supply</option><option>Return</option></select></div>
                        <div><label className="block text-sm mb-1">Pressure Drop (psi)</label><input type="number" step="0.001" value={selectedEl.pressureDrop || 0.001} onChange={(e) => updateElementProperty('pressureDrop', parseFloat(e.target.value))} className="w-full px-3 py-2 border rounded" /></div>
                        <div><label className="block text-sm mb-1">Supply Height Above Floor (ft)</label><input type="number" step="0.1" value={selectedEl.supplyHeight || 3.4} onChange={(e) => updateElementProperty('supplyHeight', parseFloat(e.target.value))} className="w-full px-3 py-2 border rounded" /></div>
                      </>
                    )}
                  </div>
                )}
                
                {propertiesTab === 'Exhaust' && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm mb-2">Is there extract inlet?</label>
                      <div className="flex gap-2">
                        <button onClick={() => updateElementProperty('hasExhaust', true)} className={`flex-1 px-4 py-2 rounded ${selectedEl.hasExhaust ? 'bg-blue-600 text-white' : 'border'}`}>Yes</button>
                        <button onClick={() => updateElementProperty('hasExhaust', false)} className={`flex-1 px-4 py-2 rounded ${!selectedEl.hasExhaust ? 'bg-blue-600 text-white' : 'border'}`}>No</button>
                      </div>
                    </div>
                    {selectedEl.hasExhaust && (
                      <div>
                        <label className="block text-sm mb-2">Is there exhaust outlet?</label>
                        <div className="flex gap-2">
                          <button className="flex-1 px-4 py-2 rounded border">Yes</button>
                          <button className="flex-1 px-4 py-2 rounded bg-blue-600 text-white">No</button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
              
              <div className="flex gap-2 mt-6">
                <button onClick={() => updateElementProperty('rotation', (selectedEl.rotation || 0) - 90)} className="flex-1 px-4 py-3 bg-gray-100 border rounded-lg hover:bg-gray-200 flex items-center justify-center">
                  <RotateCcw size={20} />
                </button>
                <button onClick={() => { if (selectedElement !== null) { updateHistory(elements.filter((_, i) => i !== selectedElement)); setSelectedElement(null); }}} className="flex-1 px-4 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 flex items-center justify-center">
                  <Trash2 size={20} />
                </button>
              </div>
            </div>
          ) : selectedEl.type === 'duct' ? (
            <div className="p-6">
              <h2 className="text-xl font-bold mb-4">Duct</h2>
              
              <div className="mb-4">
                <label className="block text-sm font-medium mb-2">Name</label>
                <input 
                  type="text" 
                  value={selectedEl.name || ''} 
                  onChange={(e) => updateElementProperty('name', e.target.value)}
                  placeholder="Enter Name"
                  className="w-full px-3 py-2 border rounded-lg" 
                />
              </div>

              <div className="bg-gray-50 p-4 rounded-lg mb-4">
                <div className="flex gap-2 mb-4">
                  <button 
                    onClick={() => setPropertiesTab('General')} 
                    className={`flex-1 px-4 py-2 rounded text-sm font-medium ${propertiesTab === 'General' ? 'bg-blue-600 text-white' : 'bg-white border'}`}
                  >
                    General
                  </button>
                  <button 
                    onClick={() => setPropertiesTab('Technical')} 
                    className={`flex-1 px-4 py-2 rounded text-sm font-medium ${propertiesTab === 'Technical' ? 'bg-blue-600 text-white' : 'bg-white border'}`}
                  >
                    Technical
                  </button>
                </div>

                {propertiesTab === 'General' && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium mb-2">Flow System</label>
                      <div className="flex gap-2">
                        <select 
                          value={selectedEl.system || 'Supply'} 
                          onChange={(e) => {
                            updateElementProperty('system', e.target.value);
                            const newColor = getDuctColor(selectedEl.ductType, e.target.value);
                            updateElementProperty('color', newColor);
                          }}
                          className="flex-1 px-3 py-2 border rounded-lg bg-white"
                        >
                          <option>Supply</option>
                          <option>Return</option>
                        </select>
                        <button className="p-2 border rounded-lg hover:bg-gray-100">
                          <span className="text-xl">⟳</span>
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2">Color</label>
                      <input 
                        type="color" 
                        value={selectedEl.color || '#3b82f6'} 
                        onChange={(e) => updateElementProperty('color', e.target.value)}
                        className="w-full h-12 rounded cursor-pointer" 
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2 flex items-center justify-between">
                        <span>Length</span>
                        <span className="text-xs bg-gray-200 px-2 py-1 rounded">Override</span>
                      </label>
                      <div className="flex gap-2">
                        <input 
                          type="text" 
                          value={selectedEl.length || '0'} 
                          readOnly
                          className="flex-1 px-3 py-2 border rounded-lg bg-gray-50" 
                        />
                        <span className="px-3 py-2 bg-gray-100 rounded-lg text-sm">ft</span>
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2">Height Above Floor</label>
                      <div className="flex gap-2">
                        <input 
                          type="number" 
                          value={selectedEl.heightAboveFloor || 9} 
                          onChange={(e) => updateElementProperty('heightAboveFloor', parseFloat(e.target.value))}
                          className="flex-1 px-3 py-2 border rounded-lg" 
                        />
                        <span className="px-3 py-2 bg-gray-100 rounded-lg text-sm">ft</span>
                      </div>
                      <p className="text-xs text-gray-500 mt-1">Height = {(selectedEl.heightAboveFloor || 9).toFixed(3)}ft</p>
                    </div>
                  </div>
                )}

                {propertiesTab === 'Technical' && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium mb-2">Network Type</label>
                      <select 
                        value={selectedEl.ductType || 'MAIN'} 
                        onChange={(e) => updateElementProperty('ductType', e.target.value)}
                        className="w-full px-3 py-2 border rounded-lg bg-white"
                      >
                        <option value="MAIN">Mains</option>
                        <option value="BRCH">Branch</option>
                        <option value="CNCT">Connection</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2">Max. Velocity</label>
                      <div className="flex gap-2">
                        <input 
                          type="number" 
                          value={selectedEl.maxVelocity || 12.0} 
                          onChange={(e) => updateElementProperty('maxVelocity', parseFloat(e.target.value))}
                          step="0.001"
                          className="flex-1 px-3 py-2 border rounded-lg" 
                        />
                        <span className="px-3 py-2 bg-gray-100 rounded-lg text-sm">ft/s</span>
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2 flex items-center">
                        Max. Pressure Drop
                        <span className="ml-1 text-gray-400 ">ⓘ</span>
                      </label>
                      <div className="flex gap-2">
                        <input 
                          type="number" 
                          value={selectedEl.maxPressureDrop || 0.1} 
                          onChange={(e) => updateElementProperty('maxPressureDrop', parseFloat(e.target.value))}
                          step="0.001"
                          className="flex-1 px-3 py-2 border rounded-lg" 
                        />
                        <span className="px-3 py-2 bg-gray-100 rounded-lg text-sm">psi/100ft</span>
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2">Material</label>
                      <select 
                        value={selectedEl.material || 'Galvanised Steel'} 
                        onChange={(e) => updateElementProperty('material', e.target.value)}
                        className="w-full px-3 py-2 border rounded-lg bg-white"
                      >
                        <option>Galvanised Steel</option>
                        <option>Stainless Steel</option>
                        <option>Aluminum</option>
                        <option>PVC</option>
                        <option>Flexible Duct</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2">Sizing Mode</label>
                      <select 
                        value={selectedEl.sizingMode || 'Recommended Sizes Only'} 
                        onChange={(e) => updateElementProperty('sizingMode', e.target.value)}
                        className="w-full px-3 py-2 border rounded-lg bg-white"
                      >
                        <option>Recommended Sizes Only</option>
                        <option>All Sizes</option>
                        <option>Custom</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2">Shape</label>
                      <select 
                        value={selectedEl.shape || 'Rectangular'} 
                        onChange={(e) => updateElementProperty('shape', e.target.value)}
                        className="w-full px-3 py-2 border rounded-lg bg-white"
                      >
                        <option>Rectangular</option>
                        <option>Circular</option>
                        <option>Oval</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2 flex items-center">
                        Sizing Method
                        <span className="ml-1 text-gray-400 ">ⓘ</span>
                      </label>
                      <select 
                        value={selectedEl.sizingMethod || 'Max. Dimensions'} 
                        onChange={(e) => updateElementProperty('sizingMethod', e.target.value)}
                        className="w-full px-3 py-2 border rounded-lg bg-white"
                      >
                        <option>Max. Dimensions</option>
                        <option>Equal Friction</option>
                        <option>Static Regain</option>
                        <option>Velocity</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2 flex items-center justify-between">
                        <span>Max. Width</span>
                        <span className="text-xs bg-gray-200 px-2 py-1 rounded">Override</span>
                      </label>
                      <div className="flex gap-2">
                        <input 
                          type="number" 
                          value={selectedEl.maxWidth || 24} 
                          onChange={(e) => updateElementProperty('maxWidth', parseFloat(e.target.value))}
                          className="flex-1 px-3 py-2 border rounded-lg" 
                        />
                        <span className="px-3 py-2 bg-gray-100 rounded-lg text-sm">in</span>
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2 flex items-center justify-between">
                        <span>Max. Height</span>
                        <span className="text-xs bg-gray-200 px-2 py-1 rounded">Override</span>
                      </label>
                      <div className="flex gap-2">
                        <input 
                          type="number" 
                          value={selectedEl.maxHeight || 12} 
                          onChange={(e) => updateElementProperty('maxHeight', parseFloat(e.target.value))}
                          className="flex-1 px-3 py-2 border rounded-lg" 
                        />
                        <span className="px-3 py-2 bg-gray-100 rounded-lg text-sm">in</span>
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2">Target Width:Height Ratio</label>
                      <input 
                        type="number" 
                        value={selectedEl.targetRatio || 2} 
                        onChange={(e) => updateElementProperty('targetRatio', parseFloat(e.target.value))}
                        step="0.1"
                        className="w-full px-3 py-2 border rounded-lg" 
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-2">
                <button 
                  onClick={() => updateElementProperty('rotation', (selectedEl.rotation || 0) - 90)}
                  className="p-3 border rounded-lg hover:bg-gray-100"
                  title="Rotate"
                >
                  <span className="text-xl">⟲</span>
                </button>
                <button 
                  onClick={() => { 
                    if (selectedElement !== null) { 
                      updateHistory(elements.filter((_, i) => i !== selectedElement)); 
                      setSelectedElement(null); 
                    }
                  }} 
                  className="flex-1 px-4 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 flex items-center justify-center"
                >
                  <Trash2 size={20} />
                </button>
              </div>
            </div>
          ) : null
          ) : (
            <div className="p-6">
              <h2 className="text-lg font-bold mb-4">Properties</h2>
              <div className="mb-4">
                <label className="block text-sm font-medium mb-2">
                  <Ruler className="inline mr-2" size={16} />
                  Scale (pixels per foot)
                </label>
                <input type="number" value={pixelsPerFoot} onChange={(e) => setPixelsPerFoot(parseFloat(e.target.value) || 50)} className="w-full px-3 py-2 border rounded-lg" min="1" />
                <p className="text-xs text-gray-500 mt-1">Adjust to match CAD scale</p>
              </div>

              <div className="mb-4 p-3 bg-blue-50 rounded-lg">
                <h3 className="font-semibold text-sm mb-2 text-blue-900">Instructions</h3>
                <ul className="text-xs text-blue-800 space-y-1">
                  <li>• Click <strong>Select</strong> button, then click any element</li>
                  <li>• Drag green handles to resize</li>
                  <li>• Drag element body to move</li>
                  <li>• Click and drag to draw ducts</li>
                  <li>• Select equipment from toolbar to place</li>
                  <li>• Right-click to pan view</li>
                </ul>
              </div>

              <h3 className="font-semibold mb-2 text-gray-700">Elements ({elements.length})</h3>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {elements.map((el, i) => (
                  <div key={i} onClick={() => setSelectedElement(i)} className={`p-3 border rounded-lg cursor-pointer transition ${selectedElement === i ? 'border-green-500 bg-green-50 shadow-md' : 'border-gray-200 hover:border-gray-400 hover:shadow'}`}>
                    <div className="text-sm font-medium">
                      {el.type === 'duct' ? el.ductType + ' Duct' : el.equipmentType}
                    </div>
                    {el.type === 'duct' && (
                      <div className="text-xs text-gray-600">{el.length} ft - {el.system}</div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}