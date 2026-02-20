export interface AudioFile {
  id: string;
  name: string;
  bytes: number[];
  buffer: AudioBuffer;
  duration: number;
  url: string;
}

export interface Clip {
  id: string;
  audioFileId: string;
  trackIndex: number;
  startTime: number;
  duration: number;
  volume: number;
  buffer: AudioBuffer;
}

export class Project {
  audioFiles: Map<string, AudioFile>;
  clips: Clip[];
  numTracks: number;
  audioContext: AudioContext;
  source: AudioBufferSourceNode;

  constructor(numTracks: number = 4) {
    const audioContext = new AudioContext();

    this.audioFiles = new Map();
    this.clips = [];
    this.numTracks = numTracks;
    this.audioContext = audioContext;
    this.source = audioContext.createBufferSource();
  }
}
