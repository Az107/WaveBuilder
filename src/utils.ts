import { useRef } from "react";

export const formatTime = (seconds: number): string => {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
};

export function pad(num: number, size: number) {
  let num_str = num.toString();
  while (num_str.length < size) num_str = "0" + num;
  return num_str;
}

export function useDebounce(callback: () => void, delay: number) {
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  return () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    timeoutRef.current = setTimeout(callback, delay);
  };
}

// Función auxiliar para normalizar
export function normalizeBuffer(buffer: AudioBuffer) {
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const data = buffer.getChannelData(channel);
    let max = 0;

    // Encontrar el pico máximo
    for (let i = 0; i < data.length; i++) {
      max = Math.max(max, Math.abs(data[i]));
    }

    // Normalizar si es necesario
    if (max > 1) {
      for (let i = 0; i < data.length; i++) {
        data[i] /= max;
      }
    }
  }
}
