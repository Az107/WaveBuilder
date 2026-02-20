import React, { useState, useEffect, useRef } from "react";
import "./App.css";
import AudioFileItem from "./components/AudioFileItem";
import TimelineView from "./components/TimelineView";
import { AudioFile, Clip, Project } from "./types";
import { formatTime, normalizeBuffer, useDebounce } from "./utils";

const App: React.FC = () => {
  const [project, setProject] = useState<Project>(new Project());
  const [isPlaying, setIsPlaying] = useState<"playing" | "paused" | "stopped">(
    "stopped",
  );

  const [playhead, setPlayhead] = useState(0);
  const [selectedClip, setSelectedClip] = useState<string | null>(null);
  const [zoomLevel, setZoomLevel] = useState(50); // 1-200, representa pixels por segundo
  const playbackIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const buildProject = async (project: Project) => {
    // 1. Calcular duración total del proyecto
    const totalDuration = Math.max(
      ...project.clips.map((clip) => clip.startTime + clip.duration),
    );
    if (totalDuration <= 0) return;
    const sampleRate = 44100;
    const totalSamples = Math.ceil(totalDuration * sampleRate);

    // 2. Crear buffer de salida (estéreo o el número de canales que necesites)
    const outputBuffer = project.audioContext.createBuffer(
      2, // canales (stereo)
      totalSamples,
      sampleRate,
    );

    // 3. Mezclar todos los clips
    for (const clip of project.clips) {
      const startSample = Math.floor(clip.startTime * sampleRate);
      // const clipBuffer =
      // Copiar datos de cada canal del clip al buffer de salida
      for (
        let channel = 0;
        channel < Math.min(clip.buffer.numberOfChannels, 2);
        channel++
      ) {
        const clipData = clip.buffer.getChannelData(channel);
        const outputData = outputBuffer.getChannelData(channel);

        // Mezclar (sumar) las muestras
        for (
          let i = 0;
          i < clipData.length && startSample + i < totalSamples;
          i++
        ) {
          outputData[startSample + i] += clipData[i];
        }
      }
    }

    // 4. Normalizar para evitar clipping
    normalizeBuffer(outputBuffer);
    console.log("Project buffer updated: ", outputBuffer.duration);
    project.source.disconnect();
    project.source = new AudioBufferSourceNode(project.audioContext);
    project.source.buffer = outputBuffer;
    project.source.connect(project.audioContext.destination);
    // 5. Convertir a archivo de audio (WAV, MP3, etc.)
    // const audioBlob = await bufferToWave(outputBuffer, outputBuffer.length);

    // return audioBlob;
  };

  const debouncedBuild = useDebounce(() => buildProject(project), 300);

  useEffect(() => {
    if (isPlaying === "playing") {
      buildProject(project);
      project.source.start(playhead);
      playbackIntervalRef.current = setInterval(() => {
        setPlayhead((prev) => prev + 0.05);
      }, 50);
    } else if (isPlaying === "paused") {
      project.source.stop();
      if (playbackIntervalRef.current) {
        clearInterval(playbackIntervalRef.current);
        playbackIntervalRef.current = null;
      }
    } else {
      if (playbackIntervalRef.current) {
        clearInterval(playbackIntervalRef.current);
        playbackIntervalRef.current = null;
      }
    }

    return () => {
      if (playbackIntervalRef.current) {
        clearInterval(playbackIntervalRef.current);
      }
    };
  }, [isPlaying]);

  const handleFileUpload = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = event.target.files;
    if (!files) return;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const id = `file_${project.audioFiles.size}`;

      try {
        console.log("Loading file...");
        const arrayBuffer = await file.arrayBuffer();
        const bytes = new Uint8Array(arrayBuffer);

        // Crear AudioContext para obtener la duración
        const audioContext = new AudioContext();
        const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
        const duration = audioBuffer.duration;

        const audioFile: AudioFile = {
          id,
          name: file.name,
          bytes: Array.from(bytes),
          duration,
          buffer: audioBuffer,
          url: URL.createObjectURL(file),
        };

        setProject((prev) => ({
          ...prev,
          audioFiles: new Map(prev.audioFiles).set(id, audioFile),
        }));

        console.log("OK");
      } catch (error) {
        alert(`Error loading file: ${error}`);
      }
    }
  };

  const togglePlay = () => {
    const next = isPlaying === "playing" ? "paused" : "playing";
    setIsPlaying(next);
  };

  const resetPlayhead = () => {
    setPlayhead(0);
    setIsPlaying("stopped");
  };

  const addClipToTimeline = (fileId: string) => {
    const audioFile = project.audioFiles.get(fileId);
    if (!audioFile) return;

    const clip: Clip = {
      id: `clip_${project.clips.length}`,
      audioFileId: fileId,
      trackIndex: 0,
      startTime: playhead,
      duration: audioFile.duration,
      volume: 1.0,
      buffer: audioFile.buffer,
    };

    setProject((prev) => ({
      ...prev,
      clips: [...prev.clips, clip],
    }));
    debouncedBuild();
  };

  const exportProject = async () => {
    console.log("Exportando proyecto...");
    console.log("Clips a mezclar:", project.clips.length);
    buildProject(project);

    // await new Promise((resolve) => setTimeout(resolve, 1000));
    console.log("¡Exportación completada! (simulado)");
  };

  const updateClipPosition = (
    clipId: string,
    trackIndex: number,
    startTime: number,
  ) => {
    setProject((prev) => ({
      ...prev,
      clips: prev.clips.map((clip) =>
        clip.id === clipId ? { ...clip, trackIndex, startTime } : clip,
      ),
    }));
    debouncedBuild();
  };

  return (
    <div className="editor-container">
      {/* Header moderno con gradiente */}
      <div className="editor-header">
        <div className="header-content">
          <div className="logo-section">
            <span className="logo-icon">🎼</span>
            <h1>Audio Editor</h1>
          </div>
          <div className="timeline-controls">
            <div className="zoom-control">
              <span className="zoom-label">🔍 Zoom</span>
              <input
                type="range"
                min="5"
                max="200"
                value={zoomLevel}
                onChange={(e) => setZoomLevel(Number(e.target.value))}
                className="zoom-slider"
              />
              <span className="zoom-value">{zoomLevel}px/s</span>
            </div>
          </div>

          <div className="transport-controls">
            <button className="transport-btn stop-btn" onClick={resetPlayhead}>
              ⏹
            </button>
            <button
              className={
                isPlaying
                  ? "transport-btn pause-btn active"
                  : "transport-btn play-btn"
              }
              onClick={togglePlay}
            >
              {isPlaying == "playing" ? "⏸" : "▶"}
            </button>
            <audio id="audio-player"></audio>
            <div className="playhead-display">
              <span className="time-label">TIME</span>
              <span className="time-value">{formatTime(playhead)}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="editor-layout">
        {/* Sidebar moderna */}
        <div className="library-panel">
          <div className="panel-header">
            <h3>📚 Library</h3>
            <span className="file-count">{project.audioFiles.size} files</span>
          </div>

          <input
            type="file"
            accept="audio/*"
            multiple
            onChange={handleFileUpload}
            id="file-upload"
            style={{ display: "none" }}
          />
          <label htmlFor="file-upload" className="upload-button">
            <span className="upload-icon">+</span>
            <span>Add Files</span>
          </label>

          <div className="audio-files-list">
            {Array.from(project.audioFiles.values()).map((file) => (
              <AudioFileItem
                key={file.id}
                file={file}
                onAdd={() => addClipToTimeline(file.id)}
              />
            ))}
          </div>

          {project.audioFiles.size === 0 && (
            <div className="empty-state">
              <div className="empty-icon">🎵</div>
              <p>No audio files yet</p>
              <p className="empty-hint">Click 'Add Files' to get started</p>
            </div>
          )}
        </div>

        {/* Timeline con sombras y bordes finos */}
        <div className="timeline-panel">
          <TimelineView
            playhead={playhead}
            clips={project.clips}
            audioFiles={project.audioFiles}
            numTracks={project.numTracks}
            selectedClip={selectedClip}
            onClipSelect={setSelectedClip}
            onClipMove={updateClipPosition}
            pixelsPerSecond={zoomLevel}
          />
        </div>
      </div>

      {/* Footer moderno */}
      <div className="editor-footer">
        <div className="footer-stats">
          <div className="stat-item">
            <span className="stat-icon">🎬</span>
            <span className="stat-value">{project.clips.length}</span>
            <span className="stat-label">Clips</span>
          </div>
          <div className="stat-item">
            <span className="stat-icon">📁</span>
            <span className="stat-value">{project.audioFiles.size}</span>
            <span className="stat-label">Files</span>
          </div>
        </div>

        <button
          className={
            project.clips.length === 0
              ? "export-button disabled"
              : "export-button"
          }
          onClick={exportProject}
          disabled={project.clips.length === 0}
        >
          <span className="export-icon">💾</span>
          <span>Export MP3</span>
        </button>
      </div>
    </div>
  );
};

export default App;
