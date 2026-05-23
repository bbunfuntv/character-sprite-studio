'use client';
import { useState, useEffect, useRef } from 'react';

interface Props {
  sidebarContent: React.ReactNode;
  mainContent: React.ReactNode;
  defaultWidth?: number;
  sidebarClassName?: string;
  mainClassName?: string;
  className?: string;
}

export default function ResizablePanels({
  sidebarContent,
  mainContent,
  defaultWidth = 288,
  sidebarClassName = '',
  mainClassName = '',
  className = '',
}: Props) {
  const [width, setWidth] = useState(defaultWidth);
  const dragging = useRef(false);
  const startX  = useRef(0);
  const startW  = useRef(0);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!dragging.current) return;
      const newW = Math.max(160, Math.min(startW.current + e.clientX - startX.current, window.innerWidth - 280));
      setWidth(newW);
    };
    const onUp = () => { dragging.current = false; };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  const onMouseDown = (e: React.MouseEvent) => {
    dragging.current = true;
    startX.current   = e.clientX;
    startW.current   = width;
    e.preventDefault();
  };

  return (
    <div className={`flex h-[calc(100vh-53px)] ${className}`}>
      <aside
        style={{ width, flexShrink: 0 }}
        className={`border-r border-gray-800 ${sidebarClassName}`}
      >
        {sidebarContent}
      </aside>

      {/* drag handle */}
      <div
        className="w-1.5 bg-gray-800 hover:bg-violet-600 active:bg-violet-500 cursor-col-resize shrink-0 transition-colors select-none"
        onMouseDown={onMouseDown}
        title="드래그로 크기 조절 Drag to resize"
      />

      <section className={`flex-1 min-w-0 ${mainClassName}`}>
        {mainContent}
      </section>
    </div>
  );
}
