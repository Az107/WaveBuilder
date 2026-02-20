import React, { useRef, useEffect, useState } from "react";
import { Clip, AudioFile } from "../types";

import { pad } from "../utils";

interface TimelineViewProps {
  playhead: number;
  clips: Clip[];
  audioFiles: Map<string, AudioFile>;
  numTracks: number;
  selectedClip: string | null;
  onClipSelect: (clipId: string | null) => void;
  onClipMove: (clipId: string, trackIndex: number, startTime: number) => void;
  pixelsPerSecond: number;
}

const TRACK_HEIGHT = 80;
const RULER_HEIGHT = 30;

const TimelineView: React.FC<TimelineViewProps> = ({
  playhead,
  clips,
  audioFiles,
  numTracks,
  selectedClip,
  onClipSelect,
  onClipMove,
  pixelsPerSecond,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [draggingClip, setDraggingClip] = useState<{
    clip: Clip;
    offsetX: number;
    offsetY: number;
  } | null>(null);
  const [canvasWidth, setCanvasWidth] = useState(1400);

  // Ajustar ancho del canvas basado en el contenido y zoom
  useEffect(() => {
    const maxTime = Math.max(
      60, // Mínimo 60 segundos
      ...clips.map((clip) => clip.startTime + clip.duration),
      playhead + 10,
    );
    const newWidth = Math.max(1400, maxTime * pixelsPerSecond + 200);
    setCanvasWidth(newWidth);
  }, [clips, playhead, pixelsPerSecond]);

  const drawTimeRuler = (
    ctx: CanvasRenderingContext2D,
    width: number,
    pxPerSec: number,
  ) => {
    ctx.fillStyle = "#2a2a2a";
    ctx.fillRect(0, 0, width, RULER_HEIGHT);

    ctx.strokeStyle = "#444";
    ctx.fillStyle = "#aaa";
    ctx.font = "10px monospace";
    ctx.textAlign = "center";

    // Calcular intervalo de marcas basado en el zoom
    let interval = 1; // segundos
    if (pxPerSec < 20) {
      interval = 10;
    } else if (pxPerSec < 40) {
      interval = 5;
    } else if (pxPerSec < 80) {
      interval = 2;
    }

    const maxTime = width / pxPerSec;
    for (let i = 0; i <= maxTime; i += interval) {
      const x = i * pxPerSec;

      // Línea principal
      ctx.beginPath();
      ctx.moveTo(x, RULER_HEIGHT - 10);
      ctx.lineTo(x, RULER_HEIGHT);
      ctx.stroke();

      // Etiqueta de tiempo
      const m = Math.trunc(i / 60);
      const s = pad(i % 60, 2);

      ctx.fillText(`${m}:${s}`, x, RULER_HEIGHT - 15);

      // Submarcas (solo si hay suficiente espacio)
      if (pxPerSec > 50 && interval > 1) {
        for (let j = 1; j < interval; j++) {
          const subX = (i + j) * pxPerSec;
          ctx.beginPath();
          ctx.moveTo(subX, RULER_HEIGHT - 5);
          ctx.lineTo(subX, RULER_HEIGHT);
          ctx.strokeStyle = "#333";
          ctx.stroke();
          ctx.strokeStyle = "#444";
        }
      }
    }
  };

  const drawTrack = (
    ctx: CanvasRenderingContext2D,
    trackIndex: number,
    width: number,
  ) => {
    const y = RULER_HEIGHT + trackIndex * TRACK_HEIGHT;

    ctx.fillStyle = trackIndex % 2 === 0 ? "#1a1a1a" : "#1e1e1e";
    ctx.fillRect(0, y, width, TRACK_HEIGHT);

    ctx.strokeStyle = "#333";
    ctx.strokeRect(0, y, width, TRACK_HEIGHT);

    ctx.fillStyle = "#666";
    ctx.font = "12px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(`Track ${trackIndex + 1}`, 10, y + 20);
  };

  const drawClip = (
    ctx: CanvasRenderingContext2D,
    clip: Clip,
    audioFile: AudioFile,
    isSelected: boolean,
    pxPerSec: number,
  ) => {
    const x = clip.startTime * pxPerSec;
    const y = RULER_HEIGHT + clip.trackIndex * TRACK_HEIGHT + 10;
    const width = clip.duration * pxPerSec;
    const height = TRACK_HEIGHT - 20;

    // Fondo del clip
    ctx.fillStyle = isSelected ? "#4a90e2" : "#3a7bc8";
    ctx.fillRect(x, y, width, height);

    // Borde
    ctx.strokeStyle = isSelected ? "#fff" : "#555";
    ctx.lineWidth = isSelected ? 2 : 1;
    ctx.strokeRect(x, y, width, height);

    // Nombre del archivo (solo si hay suficiente espacio)
    if (width > 30) {
      ctx.fillStyle = "#fff";
      ctx.font = "11px sans-serif";
      ctx.textAlign = "left";

      // Recortar texto si es muy largo
      const maxWidth = width - 10;
      let displayName = audioFile.name;
      const textWidth = ctx.measureText(displayName).width;

      if (textWidth > maxWidth) {
        while (
          ctx.measureText(displayName + "...").width > maxWidth &&
          displayName.length > 0
        ) {
          displayName = displayName.slice(0, -1);
        }
        displayName += "...";
      }

      ctx.fillText(displayName, x + 5, y + 20);
    }
  };

  const drawPlayhead = (
    ctx: CanvasRenderingContext2D,
    time: number,
    height: number,
    pxPerSec: number,
  ) => {
    const x = time * pxPerSec;

    ctx.strokeStyle = "#e74c3c";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();

    // Triángulo en la parte superior
    ctx.fillStyle = "#e74c3c";
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x - 5, 10);
    ctx.lineTo(x + 5, 10);
    ctx.closePath();
    ctx.fill();
  };

  const getClipAtPosition = (x: number, y: number): Clip | null => {
    const adjustedY = y - RULER_HEIGHT;
    const trackIndex = Math.floor(adjustedY / TRACK_HEIGHT);

    if (trackIndex < 0 || trackIndex >= numTracks) return null;

    for (const clip of clips) {
      if (clip.trackIndex !== trackIndex) continue;

      const clipX = clip.startTime * pixelsPerSecond;
      const clipWidth = clip.duration * pixelsPerSecond;
      const clipY = 10;
      const clipHeight = TRACK_HEIGHT - 20;

      if (
        x >= clipX &&
        x <= clipX + clipWidth &&
        adjustedY - trackIndex * TRACK_HEIGHT >= clipY &&
        adjustedY - trackIndex * TRACK_HEIGHT <= clipY + clipHeight
      ) {
        return clip;
      }
    }

    return null;
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const clip = getClipAtPosition(x, y);

    if (clip) {
      onClipSelect(clip.id);
      const clipX = clip.startTime * pixelsPerSecond;
      const clipY = RULER_HEIGHT + clip.trackIndex * TRACK_HEIGHT + 10;

      setDraggingClip({
        clip,
        offsetX: x - clipX,
        offsetY: y - clipY,
      });
    } else {
      onClipSelect(null);
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!draggingClip) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const newStartTime = Math.max(
      0,
      (x - draggingClip.offsetX) / pixelsPerSecond,
    );
    const newTrackIndex = Math.max(
      0,
      Math.min(
        numTracks - 1,
        Math.floor((y - RULER_HEIGHT - draggingClip.offsetY) / TRACK_HEIGHT),
      ),
    );

    onClipMove(draggingClip.clip.id, newTrackIndex, newStartTime);
  };

  const handleMouseUp = () => {
    setDraggingClip(null);
  };

  // Dibujar timeline
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Limpiar canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Dibujar regla de tiempo
    drawTimeRuler(ctx, canvas.width, pixelsPerSecond);

    // Dibujar tracks
    for (let i = 0; i < numTracks; i++) {
      drawTrack(ctx, i, canvas.width);
    }

    // Dibujar clips
    clips.forEach((clip) => {
      const audioFile = audioFiles.get(clip.audioFileId);
      if (audioFile) {
        drawClip(
          ctx,
          clip,
          audioFile,
          clip.id === selectedClip,
          pixelsPerSecond,
        );
      }
    });

    // Dibujar playhead
    drawPlayhead(ctx, playhead, canvas.height, pixelsPerSecond);
  }, [
    playhead,
    clips,
    audioFiles,
    numTracks,
    selectedClip,
    pixelsPerSecond,
    canvasWidth,
  ]);

  return (
    <div ref={containerRef} className="timeline-canvas-container">
      <canvas
        ref={canvasRef}
        id="timeline-canvas"
        width={canvasWidth}
        height={350}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        style={{ cursor: draggingClip ? "grabbing" : "default" }}
      />
    </div>
  );
};

export default TimelineView;
