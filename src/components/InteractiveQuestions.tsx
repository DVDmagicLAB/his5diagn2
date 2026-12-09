import React, { useState } from 'react';
import { ArrowDown, ArrowUp, GripVertical, X } from 'lucide-react';
import type { Q8Item, Q9Definition } from '../data/variants';

interface ChronologyDragQuestionProps {
  items: [Q8Item, Q8Item, Q8Item, Q8Item];
  order: [number, number, number, number];
  interacted: boolean;
  disabled: boolean;
  onChange: (nextOrder: [number, number, number, number]) => void;
}

export function ChronologyDragQuestion({
  items,
  order,
  interacted,
  disabled,
  onChange,
}: ChronologyDragQuestionProps) {
  const [draggedSlot, setDraggedSlot] = useState<number | null>(null);
  const [overSlot, setOverSlot] = useState<number | null>(null);

  const moveSlot = (fromSlot: number, toSlot: number) => {
    if (disabled || fromSlot === toSlot || toSlot < 0 || toSlot > 3) return;
    const next = [...order] as [number, number, number, number];
    const [moved] = next.splice(fromSlot, 1);
    next.splice(toSlot, 0, moved);
    onChange(next);
  };

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, slotIdx: number) => {
    if (disabled) return;
    setDraggedSlot(slotIdx);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(slotIdx));
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>, slotIdx: number) => {
    if (disabled) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (overSlot !== slotIdx) setOverSlot(slotIdx);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>, targetSlot: number) => {
    if (disabled) return;
    e.preventDefault();
    const fromText = e.dataTransfer.getData('text/plain');
    const fromSlot = draggedSlot !== null ? draggedSlot : Number(fromText);
    setDraggedSlot(null);
    setOverSlot(null);
    if (Number.isInteger(fromSlot) && fromSlot >= 0 && fromSlot <= 3) {
      moveSlot(fromSlot, targetSlot);
    }
  };

  const handleDragEnd = () => {
    setDraggedSlot(null);
    setOverSlot(null);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5B6478]">
        <span>
          Перетягуй картки подій уздовж осі часу або використовуй стрілки ↑ / ↓.
        </span>
        {!disabled && !interacted && (
          <span className="text-[#B87A28] font-medium">
            Очікує впорядкування
          </span>
        )}
        {!disabled && interacted && (
          <span className="text-[#15803D] font-medium">
            Порядок змінено
          </span>
        )}
      </div>

      <div className="relative pl-9 space-y-2.5">
        {/* Vertical ochre timeline axis */}
        <div
          aria-hidden="true"
          className="absolute left-3.5 top-5 bottom-5 w-px bg-[#B87A28]/45"
        />

        {order.map((itemIndex, slotIdx) => {
          const item = items[itemIndex];
          const isDragging = draggedSlot === slotIdx;
          const isOver = overSlot === slotIdx && draggedSlot !== slotIdx;
          const positionHint =
            slotIdx === 0
              ? 'Найдавніша'
              : slotIdx === 3
                ? 'Найближча'
                : null;

          return (
            <div
              key={itemIndex}
              draggable={!disabled}
              onDragStart={(e) => handleDragStart(e, slotIdx)}
              onDragOver={(e) => handleDragOver(e, slotIdx)}
              onDragLeave={() => {
                if (overSlot === slotIdx) setOverSlot(null);
              }}
              onDrop={(e) => handleDrop(e, slotIdx)}
              onDragEnd={handleDragEnd}
              className={`relative flex items-center gap-3 p-3.5 rounded-lg border transition-all duration-150 select-none ${
                disabled
                  ? 'bg-[#FBF8F1]/60 border-[#E2D9C8] cursor-default'
                  : isOver
                    ? 'bg-[#F7EFE0] border-[#B87A28] shadow-sm -translate-y-0.5'
                    : isDragging
                      ? 'bg-[#F3EDE0] border-[#223A6E]/40 opacity-60'
                      : 'bg-white border-[#E2D9C8] hover:border-[#223A6E]/50 cursor-grab active:cursor-grabbing'
              }`}
            >
              {/* Timeline node number */}
              <div
                aria-hidden="true"
                className="absolute -left-9 w-7 h-7 rounded-full bg-[#223A6E] text-white font-mono-tabular text-xs font-semibold flex items-center justify-center ring-4 ring-white"
              >
                {slotIdx + 1}
              </div>

              {!disabled && (
                <GripVertical
                  className="w-4 h-4 text-[#5B6478]/70 shrink-0"
                  aria-hidden="true"
                />
              )}

              <div className="flex-1 min-w-0">
                <p className="text-[15px] text-[#1E2433] leading-snug">
                  {item.text}
                </p>
                {positionHint && (
                  <p className="text-xs text-[#5B6478] mt-0.5">
                    Позиція {slotIdx + 1} · {positionHint}
                  </p>
                )}
              </div>

              {!disabled && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label={`Перемістити вище: ${item.text}`}
                    disabled={slotIdx === 0}
                    onClick={() => moveSlot(slotIdx, slotIdx - 1)}
                    className="w-9 h-9 flex items-center justify-center rounded-md border border-[#E2D9C8] text-[#1E2433] hover:bg-[#F3EDE0] disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Перемістити нижче: ${item.text}`}
                    disabled={slotIdx === 3}
                    onClick={() => moveSlot(slotIdx, slotIdx + 1)}
                    className="w-9 h-9 flex items-center justify-center rounded-md border border-[#E2D9C8] text-[#1E2433] hover:bg-[#F3EDE0] disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface MatchingDragQuestionProps {
  terms: [string, string, string];
  defs: [Q9Definition, Q9Definition, Q9Definition, Q9Definition];
  assignments: [string, string, string];
  disabled: boolean;
  onChange: (nextAssignments: [string, string, string]) => void;
}

export function MatchingDragQuestion({
  terms,
  defs,
  assignments,
  disabled,
  onChange,
}: MatchingDragQuestionProps) {
  const [selectedDefCode, setSelectedDefCode] = useState<string | null>(null);
  const [draggingCode, setDraggingCode] = useState<string | null>(null);
  const [overTermIdx, setOverTermIdx] = useState<number | null>(null);

  const assignCodeToTerm = (code: string, termIdx: number) => {
    if (disabled) return;
    const next = [...assignments] as [string, string, string];
    // Prevent duplicates: remove code if already placed in another slot
    const existingIdx = next.indexOf(code);
    if (existingIdx !== -1) {
      next[existingIdx] = '';
    }
    next[termIdx] = code;
    onChange(next);
    setSelectedDefCode(null);
  };

  const clearTermSlot = (termIdx: number) => {
    if (disabled) return;
    const next = [...assignments] as [string, string, string];
    next[termIdx] = '';
    onChange(next);
  };

  const getDefByCode = (code: string) => defs.find((d) => d.code === code);
  const assignedCodes = new Set(assignments.filter(Boolean));
  const availableDefs = defs.filter((d) => !assignedCodes.has(d.code));

  return (
    <div className="space-y-4">
      <p className="text-xs text-[#5B6478]">
        Перетягни пояснення (А–Г) до відповідного поняття або натисни картку пояснення, а потім — потрібний слот (одне пояснення зайве).
      </p>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: 3 Term Slots */}
        <div className="lg:col-span-7 space-y-3">
          {terms.map((term, termIdx) => {
            const assignedCode = assignments[termIdx];
            const assignedDef = assignedCode ? getDefByCode(assignedCode) : undefined;
            const isDropTarget = overTermIdx === termIdx;
            const canTapAssign = !disabled && selectedDefCode !== null;

            return (
              <div
                key={term}
                onDragOver={(e) => {
                  if (disabled) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (overTermIdx !== termIdx) setOverTermIdx(termIdx);
                }}
                onDragLeave={() => {
                  if (overTermIdx === termIdx) setOverTermIdx(null);
                }}
                onDrop={(e) => {
                  if (disabled) return;
                  e.preventDefault();
                  const code = draggingCode || e.dataTransfer.getData('text/plain');
                  setDraggingCode(null);
                  setOverTermIdx(null);
                  if (code && ['А', 'Б', 'В', 'Г'].includes(code)) {
                    assignCodeToTerm(code, termIdx);
                  }
                }}
                onClick={() => {
                  if (canTapAssign && selectedDefCode) {
                    assignCodeToTerm(selectedDefCode, termIdx);
                  }
                }}
                className={`p-3.5 rounded-lg border transition-all duration-150 ${
                  isDropTarget
                    ? 'bg-[#F7EFE0] border-[#B87A28] ring-2 ring-[#B87A28]/20'
                    : canTapAssign
                      ? 'bg-[#FBF8F1] border-[#223A6E] border-dashed cursor-pointer'
                      : 'bg-[#FBF8F1]/70 border-[#E2D9C8]'
                }`}
              >
                <div className="text-sm font-semibold text-[#1E2433] mb-2">
                  {term}
                </div>

                {assignedDef ? (
                  <div
                    draggable={!disabled}
                    onDragStart={(e) => {
                      if (disabled) return;
                      setDraggingCode(assignedDef.code);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', assignedDef.code);
                    }}
                    onDragEnd={() => {
                      setDraggingCode(null);
                      setOverTermIdx(null);
                    }}
                    className="flex items-start justify-between gap-2.5 p-2.5 rounded-md bg-white border border-[#223A6E]/30 text-sm text-[#1E2433]"
                  >
                    <span className="leading-snug">{assignedDef.text}</span>
                    {!disabled && (
                      <button
                        type="button"
                        aria-label={`Прибрати відповідність для ${term}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          clearTermSlot(termIdx);
                        }}
                        className="w-7 h-7 flex items-center justify-center rounded text-[#5B6478] hover:text-[#B91C1C] hover:bg-[#B91C1C]/10 shrink-0 transition-colors cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="py-2.5 px-3 rounded-md border border-dashed border-[#CBBFA8] text-xs text-[#5B6478]">
                    {canTapAssign
                      ? `Натисни сюди, щоб прикріпити варіант ${selectedDefCode}`
                      : 'Перетягни сюди картку пояснення'}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Right: Pool of unassigned definitions */}
        <div className="lg:col-span-5 space-y-2.5">
          <div className="text-xs font-semibold text-[#5B6478]">
            Доступні пояснення ({availableDefs.length} із 4):
          </div>
          {availableDefs.length === 0 ? (
            <div className="p-4 rounded-lg border border-dashed border-[#E2D9C8] text-xs text-[#5B6478]">
              Усі доступні пояснення використано.
            </div>
          ) : (
            availableDefs.map((def) => {
              const isSelected = selectedDefCode === def.code;
              return (
                <div
                  key={def.code}
                  draggable={!disabled}
                  onDragStart={(e) => {
                    if (disabled) return;
                    setDraggingCode(def.code);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', def.code);
                  }}
                  onDragEnd={() => {
                    setDraggingCode(null);
                    setOverTermIdx(null);
                  }}
                  onClick={() => {
                    if (disabled) return;
                    setSelectedDefCode(isSelected ? null : def.code);
                  }}
                  className={`flex items-start gap-2.5 p-3 rounded-lg border text-sm transition-all duration-150 select-none ${
                    disabled
                      ? 'bg-[#FBF8F1]/60 border-[#E2D9C8] text-[#5B6478]'
                      : isSelected
                        ? 'bg-[#223A6E] text-white border-[#223A6E] shadow-sm cursor-pointer'
                        : 'bg-white border-[#E2D9C8] text-[#1E2433] hover:border-[#223A6E]/50 cursor-grab active:cursor-grabbing'
                  }`}
                >
                  {!disabled && (
                    <GripVertical
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        isSelected ? 'text-white/80' : 'text-[#5B6478]/70'
                      }`}
                      aria-hidden="true"
                    />
                  )}
                  <span className="leading-snug">{def.text}</span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
