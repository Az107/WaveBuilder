import React, { useState, useRef, useEffect } from "react";
import { AudioFile } from "../types";
import { formatTime } from "../utils";

interface AudioFileItemProps {
  file: AudioFile;
  onAdd: () => void;
}

const AudioFileItem: React.FC<AudioFileItemProps> = ({ file, onAdd }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.play();
      } else {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
    }
  }, [isPlaying]);

  const togglePlay = () => {
    setIsPlaying((prev) => !prev);
  };

  const handleAudioEnd = () => {
    setIsPlaying(false);
  };

  return (
    <div className="audio-file-item">
      <audio
        ref={audioRef}
        src={file.url}
        onEnded={handleAudioEnd}
        style={{ display: "none" }}
      />

      <div className="file-preview">
        <div
          className={
            isPlaying ? "waveform-placeholder playing" : "waveform-placeholder"
          }
          onClick={togglePlay}
        >
          {isPlaying ? "⏸" : "▶"}
        </div>
      </div>

      <div className="file-info">
        <div className="file-name">{file.name}</div>
        <div className="file-meta">
          <span className="file-duration">{formatTime(file.duration)}</span>
          <span className="file-type">MP3</span>
        </div>
      </div>

      <button className="add-to-timeline-btn" onClick={onAdd}>
        +
      </button>
    </div>
  );
};

export default AudioFileItem;
