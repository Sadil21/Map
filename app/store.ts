// store.ts
import { create } from "zustand";

interface Pin {
  id: string;
  title: string;
  description?: string; // <--- Add this line
  latitude: number;
  longitude: number;
}

interface PinStore {
  pins: Pin[];
  addPin: (pin: Pin) => void;
  deletePin: (id: string) => void;
}

export const usePinStore = create<PinStore>((set) => ({
  pins: [],
  // This logic handles both adding new pins and updating existing ones
  addPin: (pin) =>
    set((state) => {
      const exists = state.pins.find((p) => p.id === pin.id);
      if (exists) {
        return { pins: state.pins.map((p) => (p.id === pin.id ? pin : p)) };
      }
      return { pins: [...state.pins, pin] };
    }),
  deletePin: (id) =>
    set((state) => ({
      pins: state.pins.filter((p) => p.id !== id),
    })),
}));
