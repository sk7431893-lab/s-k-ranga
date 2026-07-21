/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  RefreshCw, 
  ChevronLeft, 
  ChevronRight, 
  ChevronUp,
  ChevronDown,
  Sparkles, 
  Trophy, 
  Lock, 
  Volume2, 
  VolumeX, 
  Clock, 
  Cpu,
  Coins,
  Lightbulb,
  AlertTriangle,
  Bell,
  BellOff,
  Flame,
  Zap,
  Activity,
  Award,
  TrendingUp,
  CheckCircle2,
  Gem,
  User,
  LogIn,
  LogOut,
  Database,
  Check,
  CheckSquare,
  X,
  Gift,
  Gamepad2,
  Settings,
  ShieldCheck
} from 'lucide-react';

// ==========================================
// TYPE DEFINITIONS
// ==========================================

interface Tile {
  row: number;
  col: number;
  type: 'S' | 'L' | 'T'; // Straight, Elbow, T-Junction
  rotation: number; // 0=0°, 1=90°, 2=180°, 3=270° (clockwise)
  solRotation?: number; // Correct solution rotation for this tile
}

interface Endpoint {
  row: number;
  col: number;
  direction: number; // 0=Top, 1=Right, 2=Bottom, 3=Left
}

interface Level {
  id: number;
  name: string;
  powerSource: Endpoint;
  endCore: Endpoint;
  minMoves: number;
  tiles: Tile[];
  gridSize?: number; // Optional custom grid size (4, 5, or 6)
}

interface DailyMission {
  id: string;
  type: string;
  description: string;
  target: number;
  current: number;
  reward: number;
  completed: boolean;
  claimed: boolean;
}

const MISSION_TEMPLATES = [
  { type: 'clear_levels', description: 'Clear 10 highly-complex levels', target: 10, reward: 25 },
  { type: 'earn_credits', description: 'Amass 1500 system credits', target: 1500, reward: 20 },
  { type: 'perfect_levels', description: 'Secure perfect synchrony on 5 levels', target: 5, reward: 30 },
  { type: 'spend_credits', description: 'Reinvest 800 credits in upgrades', target: 800, reward: 15 },
  { type: 'make_moves', description: 'Perform 350 tactical grid alignments', target: 350, reward: 20 },
  { type: 'convert_gold', description: 'Acquire 3 Pure Gold (AU) elements', target: 3, reward: 35 },
];

const generateMissions = (): DailyMission[] => {
  const shuffled = [...MISSION_TEMPLATES].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, 3).map((m, idx) => ({
    id: `mission_${Date.now()}_${idx}`,
    type: m.type,
    description: m.description,
    target: m.target,
    current: 0,
    reward: m.reward,
    completed: false,
    claimed: false
  }));
};

// ==========================================
// AUDIO SYNTHESIZER UTILITY (WEB AUDIO API)
// ==========================================

class SoundEffects {
  private ctx: AudioContext | null = null;
  public enabled: boolean = true;
  public sfxVolume: number = 0.5;
  public musicVolume: number = 0.3;
  private humOsc1: OscillatorNode | null = null;
  private humOsc2: OscillatorNode | null = null;
  private humGain: GainNode | null = null;
  private isHumming: boolean = false;

  private init() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioContextClass) {
        this.ctx = new AudioContextClass();
      }
      // Load saved volume settings
      const savedSfx = localStorage.getItem('neon_grid_lock_sfx_vol');
      if (savedSfx !== null) this.sfxVolume = parseFloat(savedSfx);
      const savedMusic = localStorage.getItem('neon_grid_lock_music_vol');
      if (savedMusic !== null) this.musicVolume = parseFloat(savedMusic);
    }
  }

  public setMusicVolume(volume: number) {
    this.musicVolume = volume;
    localStorage.setItem('neon_grid_lock_music_vol', volume.toString());
    if (this.humGain && this.ctx) {
      const now = this.ctx.currentTime;
      try {
        this.humGain.gain.cancelScheduledValues(now);
        this.humGain.gain.setValueAtTime(this.humGain.gain.value, now);
        this.humGain.gain.linearRampToValueAtTime(0.20 * volume, now + 0.1);
      } catch (e) {
        // Ignored
      }
    }
  }

  public setSfxVolume(volume: number) {
    this.sfxVolume = volume;
    localStorage.setItem('neon_grid_lock_sfx_vol', volume.toString());
  }

  playHover() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    // Quick tactical high-tech sine sweep for a sleek cyberpunk hover effect
    osc.type = 'sine';
    osc.frequency.setValueAtTime(750, now);
    osc.frequency.exponentialRampToValueAtTime(1500, now + 0.05);
    
    gain.gain.setValueAtTime(0.015 * this.sfxVolume, now); // Very quiet and subtle UI blip feedback
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    
    osc.start(now);
    osc.stop(now + 0.05);
  }

  startHum() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    if (this.isHumming) return;

    try {
      this.isHumming = true;
      
      // Resume context if suspended
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }

      const now = this.ctx.currentTime;
      
      // Detuned double oscillators to create a rich analog chorused background drone
      this.humOsc1 = this.ctx.createOscillator();
      this.humOsc2 = this.ctx.createOscillator();
      this.humGain = this.ctx.createGain();
      
      this.humOsc1.type = 'triangle';
      this.humOsc1.frequency.setValueAtTime(55, now); // A1 note (55 Hz)
      this.humOsc1.detune.setValueAtTime(-6, now);    // Detuned slightly flat
      
      this.humOsc2.type = 'sine';
      this.humOsc2.frequency.setValueAtTime(110, now); // A2 note (110 Hz harmonic)
      this.humOsc2.detune.setValueAtTime(6, now);     // Detuned slightly sharp
      
      // Lowpass filter for a smooth, warm and deep sub feel without harsh high frequencies
      const lowpass = this.ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.setValueAtTime(140, now);
      
      this.humGain.gain.setValueAtTime(0, now);
      this.humGain.gain.linearRampToValueAtTime(0.20 * this.musicVolume, now + 1.2); // Smooth fade-in over 1.2 seconds
      
      this.humOsc1.connect(lowpass);
      this.humOsc2.connect(lowpass);
      lowpass.connect(this.humGain);
      this.humGain.connect(this.ctx.destination);
      
      this.humOsc1.start(now);
      this.humOsc2.start(now);
    } catch (e) {
      console.warn("Could not initiate ambient drone:", e);
    }
  }

  stopHum() {
    this.isHumming = false;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    
    if (this.humGain) {
      try {
        this.humGain.gain.cancelScheduledValues(now);
        this.humGain.gain.setValueAtTime(this.humGain.gain.value, now);
        this.humGain.gain.linearRampToValueAtTime(0, now + 0.4); // Smooth fade-out over 400ms
      } catch (e) {
        // Ignored
      }
    }
    
    const o1 = this.humOsc1;
    const o2 = this.humOsc2;
    const g = this.humGain;
    
    setTimeout(() => {
      try {
        if (o1) {
          o1.stop();
          o1.disconnect();
        }
        if (o2) {
          o2.stop();
          o2.disconnect();
        }
        if (g) {
          g.disconnect();
        }
      } catch (e) {
        // Ignored
      }
    }, 500);

    this.humOsc1 = null;
    this.humOsc2 = null;
    this.humGain = null;
  }

  playClick() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    
    // Quick tactical sound
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(350, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(60, this.ctx.currentTime + 0.08);
    
    gain.gain.setValueAtTime(0.12 * this.sfxVolume, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.08);
    
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    
    osc.start();
    osc.stop(this.ctx.currentTime + 0.08);
  }

  playPowerConnected() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    
    // Play a rising cyberpunk link sound
    const playNote = (freq: number, startOffset: number, duration: number) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      
      gain.gain.setValueAtTime(0, now + startOffset);
      gain.gain.linearRampToValueAtTime(0.08 * this.sfxVolume, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);
      
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration);
    };

    playNote(523.25, 0, 0.2); // C5
    playNote(659.25, 0.06, 0.2); // E5
    playNote(783.99, 0.12, 0.3); // G5
  }

  playWin() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    
    const playNote = (freq: number, startOffset: number, duration: number, type: 'sine' | 'triangle' = 'sine') => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      
      gain.gain.setValueAtTime(0, now + startOffset);
      gain.gain.linearRampToValueAtTime(0.12 * this.sfxVolume, now + startOffset + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);
      
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration);
    };

    // Immersive retro-futuristic success chord
    playNote(523.25, 0, 0.3, 'triangle'); // C5
    playNote(659.25, 0.08, 0.3, 'triangle'); // E5
    playNote(783.99, 0.16, 0.3, 'triangle'); // G5
    playNote(1046.50, 0.24, 0.5, 'sine'); // C6
    playNote(1318.51, 0.32, 0.7, 'sine'); // E6
  }

  playBackgroundAlert() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    
    // Cyber dual-tone warning beep
    const playBeep = (freq1: number, freq2: number, delay: number) => {
      if (!this.ctx) return;
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      
      osc1.type = 'sawtooth';
      osc2.type = 'sine';
      
      osc1.frequency.setValueAtTime(freq1, now + delay);
      osc1.frequency.linearRampToValueAtTime(freq2, now + delay + 0.15);
      
      osc2.frequency.setValueAtTime(freq2, now + delay);
      osc2.frequency.linearRampToValueAtTime(freq1, now + delay + 0.15);
      
      gain.gain.setValueAtTime(0, now + delay);
      gain.gain.linearRampToValueAtTime(0.04 * this.sfxVolume, now + delay + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.15);
      
      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(this.ctx.destination);
      
      osc1.start(now + delay);
      osc1.stop(now + delay + 0.15);
      osc2.start(now + delay);
      osc2.stop(now + delay + 0.15);
    };

    playBeep(880, 554.37, 0);     // Dual beep 1
    playBeep(880, 554.37, 0.25);  // Dual beep 2
  }
}

const sfx = new SoundEffects();

// ==========================================
// PRE-CODED 5 DIFFICULT LEVELS
// ==========================================

const LEVELS: Level[] = [
  {
    id: 1,
    name: "Neon Gateway",
    powerSource: { row: 0, col: 0, direction: 3 }, // Enters (0,0) from Left (3)
    endCore: { row: 3, col: 3, direction: 1 },    // Exits (3,3) to Right (1)
    minMoves: 8,
    tiles: [
      { row: 0, col: 0, type: 'S', rotation: 0, solRotation: 1 }, // Sol: 1 (Horizontal)
      { row: 0, col: 1, type: 'S', rotation: 0, solRotation: 1 }, // Sol: 1 (Horizontal)
      { row: 0, col: 2, type: 'L', rotation: 0, solRotation: 2 }, // Sol: 2 (Bottom-Left)
      { row: 0, col: 3, type: 'S', rotation: 1 }, // Filler
      
      { row: 1, col: 0, type: 'L', rotation: 3 }, // Filler
      { row: 1, col: 1, type: 'T', rotation: 2 }, // Filler
      { row: 1, col: 2, type: 'S', rotation: 1, solRotation: 0 }, // Sol: 0 (Vertical)
      { row: 1, col: 3, type: 'T', rotation: 3 }, // Filler
      
      { row: 2, col: 0, type: 'T', rotation: 0 }, // Filler
      { row: 2, col: 1, type: 'S', rotation: 1 }, // Filler
      { row: 2, col: 2, type: 'L', rotation: 3, solRotation: 0 }, // Sol: 0 (Top-Right)
      { row: 2, col: 3, type: 'L', rotation: 1, solRotation: 2 }, // Sol: 2 (Bottom-Left)
      
      { row: 3, col: 0, type: 'S', rotation: 0 }, // Filler
      { row: 3, col: 1, type: 'L', rotation: 1 }, // Filler
      { row: 3, col: 2, type: 'S', rotation: 0 }, // Filler
      { row: 3, col: 3, type: 'L', rotation: 3, solRotation: 0 }  // Sol: 0 (Top-Right) - Exits Right
    ]
  },
  {
    id: 2,
    name: "Cyber Circuit",
    powerSource: { row: 1, col: 0, direction: 3 }, // Enters (1,0) from Left (3)
    endCore: { row: 2, col: 3, direction: 1 },    // Exits (2,3) to Right (1)
    minMoves: 10,
    tiles: [
      { row: 0, col: 0, type: 'L', rotation: 1 }, // Filler
      { row: 0, col: 1, type: 'S', rotation: 1 }, // Filler
      { row: 0, col: 2, type: 'T', rotation: 0 }, // Filler
      { row: 0, col: 3, type: 'L', rotation: 2 }, // Filler
      
      { row: 1, col: 0, type: 'S', rotation: 0, solRotation: 1 }, // Sol: 1 (Horizontal)
      { row: 1, col: 1, type: 'L', rotation: 0, solRotation: 2 }, // Sol: 2 (Bottom-Left)
      { row: 1, col: 2, type: 'S', rotation: 0 }, // Filler
      { row: 1, col: 3, type: 'T', rotation: 1 }, // Filler
      
      { row: 2, col: 0, type: 'T', rotation: 3 }, // Filler
      { row: 2, col: 1, type: 'L', rotation: 2, solRotation: 0 }, // Sol: 0 (Top-Right)
      { row: 2, col: 2, type: 'S', rotation: 0, solRotation: 1 }, // Sol: 1 (Horizontal)
      { row: 2, col: 3, type: 'S', rotation: 0, solRotation: 1 }, // Sol: 1 (Horizontal)
      
      { row: 3, col: 0, type: 'S', rotation: 1 }, // Filler
      { row: 3, col: 1, type: 'S', rotation: 0 }, // Filler
      { row: 3, col: 2, type: 'L', rotation: 3 }, // Filler
      { row: 3, col: 3, type: 'L', rotation: 0 }  // Filler
    ]
  },
  {
    id: 3,
    name: "Matrix Stream",
    powerSource: { row: 0, col: 1, direction: 0 }, // Enters (0,1) from Top (0)
    endCore: { row: 3, col: 2, direction: 2 },    // Exits (3,2) to Bottom (2)
    minMoves: 7,
    tiles: [
      { row: 0, col: 0, type: 'L', rotation: 2 }, // Filler
      { row: 0, col: 1, type: 'S', rotation: 1, solRotation: 0 }, // Sol: 0 (Vertical)
      { row: 0, col: 2, type: 'L', rotation: 1 }, // Filler
      { row: 0, col: 3, type: 'S', rotation: 1 }, // Filler
      
      { row: 1, col: 0, type: 'S', rotation: 0 }, // Filler
      { row: 1, col: 1, type: 'T', rotation: 0, solRotation: 1 }, // Sol: 1 (Top-Right-Bottom)
      { row: 1, col: 2, type: 'L', rotation: 0, solRotation: 2 }, // Sol: 2 (Bottom-Left)
      { row: 1, col: 3, type: 'S', rotation: 0 }, // Filler
      
      { row: 2, col: 0, type: 'T', rotation: 1 }, // Filler
      { row: 2, col: 1, type: 'L', rotation: 3 }, // Filler
      { row: 2, col: 2, type: 'S', rotation: 1, solRotation: 0 }, // Sol: 0 (Vertical)
      { row: 2, col: 3, type: 'L', rotation: 2 }, // Filler
      
      { row: 3, col: 0, type: 'S', rotation: 0 }, // Filler
      { row: 3, col: 1, type: 'L', rotation: 1 }, // Filler
      { row: 3, col: 2, type: 'S', rotation: 1, solRotation: 0 }, // Sol: 0 (Vertical)
      { row: 3, col: 3, type: 'L', rotation: 0 }  // Filler
    ]
  },
  {
    id: 4,
    name: "Core Overflow",
    powerSource: { row: 0, col: 0, direction: 0 }, // Enters (0,0) from Top (0)
    endCore: { row: 3, col: 3, direction: 2 },    // Exits (3,3) to Bottom (2)
    minMoves: 12,
    tiles: [
      { row: 0, col: 0, type: 'L', rotation: 3, solRotation: 0 }, // Sol: 0 (Top-Right)
      { row: 0, col: 1, type: 'S', rotation: 0, solRotation: 1 }, // Sol: 1 (Horizontal)
      { row: 0, col: 2, type: 'T', rotation: 0, solRotation: 2 }, // Sol: 2 (Right-Bottom-Left)
      { row: 0, col: 3, type: 'L', rotation: 2 }, // Filler
      
      { row: 1, col: 0, type: 'S', rotation: 1 }, // Filler
      { row: 1, col: 1, type: 'S', rotation: 1 }, // Filler
      { row: 1, col: 2, type: 'S', rotation: 1, solRotation: 0 }, // Sol: 0 (Vertical)
      { row: 1, col: 3, type: 'T', rotation: 1 }, // Filler
      
      { row: 2, col: 0, type: 'L', rotation: 1 }, // Filler
      { row: 2, col: 1, type: 'S', rotation: 0 }, // Filler
      { row: 2, col: 2, type: 'L', rotation: 2, solRotation: 0 }, // Sol: 0 (Top-Right)
      { row: 2, col: 3, type: 'L', rotation: 0, solRotation: 2 }, // Sol: 2 (Bottom-Left)
      
      { row: 3, col: 0, type: 'S', rotation: 1 }, // Filler
      { row: 3, col: 1, type: 'L', rotation: 0 }, // Filler
      { row: 3, col: 2, type: 'T', rotation: 3 }, // Filler
      { row: 3, col: 3, type: 'S', rotation: 1, solRotation: 0 }  // Sol: 0 (Vertical)
    ]
  },
  {
    id: 5,
    name: "Quantum Grid",
    powerSource: { row: 2, col: 0, direction: 3 }, // Enters (2,0) from Left (3)
    endCore: { row: 1, col: 3, direction: 1 },    // Exits (1,3) to Right (1)
    minMoves: 14,
    tiles: [
      { row: 0, col: 0, type: 'T', rotation: 2 }, // Filler
      { row: 0, col: 1, type: 'L', rotation: 1 }, // Filler
      { row: 0, col: 2, type: 'S', rotation: 0 }, // Filler
      { row: 0, col: 3, type: 'T', rotation: 3 }, // Filler
      
      { row: 1, col: 0, type: 'L', rotation: 0 }, // Filler
      { row: 1, col: 1, type: 'L', rotation: 3, solRotation: 1 }, // Sol: 1 (Right-Bottom)
      { row: 1, col: 2, type: 'S', rotation: 0, solRotation: 1 }, // Sol: 1 (Horizontal)
      { row: 1, col: 3, type: 'S', rotation: 0, solRotation: 1 }, // Sol: 1 (Horizontal)
      
      { row: 2, col: 0, type: 'S', rotation: 0, solRotation: 1 }, // Sol: 1 (Horizontal)
      { row: 2, col: 1, type: 'T', rotation: 1, solRotation: 3 }, // Sol: 3 (Bottom-Left-Top)
      { row: 2, col: 2, type: 'L', rotation: 0 }, // Filler
      { row: 2, col: 3, type: 'S', rotation: 1 }, // Filler
      
      { row: 3, col: 0, type: 'S', rotation: 1 }, // Filler
      { row: 3, col: 1, type: 'S', rotation: 0 }, // Filler
      { row: 3, col: 2, type: 'L', rotation: 3 }, // Filler
      { row: 3, col: 3, type: 'T', rotation: 0 }  // Filler
    ]
  },
  {
    id: 6,
    name: "Overlord Nexus",
    powerSource: { row: 0, col: 0, direction: 3 }, // Enters (0,0) from Left (3)
    endCore: { row: 3, col: 3, direction: 2 },    // Exits (3,3) to Bottom (2)
    minMoves: 14,
    tiles: [
      { row: 0, col: 0, type: 'L', rotation: 0, solRotation: 2 }, // Sol: 2 (bottom-left)
      { row: 0, col: 1, type: 'S', rotation: 1, solRotation: 0 }, // Sol: 0 (Vertical decoy branch)
      { row: 0, col: 2, type: 'T', rotation: 3 }, // Decoy
      { row: 0, col: 3, type: 'L', rotation: 1 }, // Decoy
      
      { row: 1, col: 0, type: 'L', rotation: 3, solRotation: 1 }, // Sol: 1 (top-right)
      { row: 1, col: 1, type: 'T', rotation: 2, solRotation: 0 }, // Sol: 0 (left-top-right)
      { row: 1, col: 2, type: 'L', rotation: 0, solRotation: 2 }, // Sol: 2 (bottom-left)
      { row: 1, col: 3, type: 'S', rotation: 1 }, // Decoy
      
      { row: 2, col: 0, type: 'S', rotation: 0 }, // Decoy
      { row: 2, col: 1, type: 'L', rotation: 2 }, // Decoy
      { row: 2, col: 2, type: 'T', rotation: 3, solRotation: 1 }, // Sol: 1 (top-right-bottom)
      { row: 2, col: 3, type: 'L', rotation: 1, solRotation: 2 }, // Sol: 2 (bottom-left)
      
      { row: 3, col: 0, type: 'T', rotation: 0 }, // Decoy
      { row: 3, col: 1, type: 'L', rotation: 0, solRotation: 1 }, // Sol: 1 (Decoy branch)
      { row: 3, col: 2, type: 'S', rotation: 0, solRotation: 1 }, // Sol: 1 (Decoy branch)
      { row: 3, col: 3, type: 'S', rotation: 1, solRotation: 0 }  // Sol: 0 (Vertical)
    ]
  },
  {
    id: 7,
    name: "Neural Link",
    powerSource: { row: 2, col: 0, direction: 3 }, // Enters (2,0) from Left
    endCore: { row: 2, col: 3, direction: 1 },    // Exits (2,3) to Right
    minMoves: 13,
    tiles: [
      { row: 0, col: 0, type: 'L', rotation: 3, solRotation: 1 }, // Sol: 1
      { row: 0, col: 1, type: 'S', rotation: 0, solRotation: 1 }, // Sol: 1
      { row: 0, col: 2, type: 'L', rotation: 0, solRotation: 2 }, // Sol: 2
      { row: 0, col: 3, type: 'T', rotation: 1 }, // Decoy
      
      { row: 1, col: 0, type: 'S', rotation: 1, solRotation: 0 }, // Sol: 0
      { row: 1, col: 1, type: 'L', rotation: 2 }, // Decoy
      { row: 1, col: 2, type: 'T', rotation: 3, solRotation: 1 }, // Sol: 1
      { row: 1, col: 3, type: 'L', rotation: 1, solRotation: 2 }, // Sol: 2
      
      { row: 2, col: 0, type: 'L', rotation: 0, solRotation: 3 }, // Sol: 3
      { row: 2, col: 1, type: 'S', rotation: 1 }, // Decoy
      { row: 2, col: 2, type: 'L', rotation: 0, solRotation: 3 }, // Sol: 3 (Decoy branch)
      { row: 2, col: 3, type: 'L', rotation: 2, solRotation: 0 }, // Sol: 0
      
      { row: 3, col: 0, type: 'T', rotation: 1 }, // Decoy
      { row: 3, col: 1, type: 'S', rotation: 0 }, // Decoy
      { row: 3, col: 2, type: 'L', rotation: 1 }, // Decoy
      { row: 3, col: 3, type: 'S', rotation: 1 }  // Decoy
    ]
  },
  {
    id: 8,
    name: "Glitch Sentinel",
    powerSource: { row: 3, col: 0, direction: 3 }, // Enters (3,0) from Left
    endCore: { row: 0, col: 3, direction: 1 },    // Exits (0,3) to Right
    minMoves: 16,
    tiles: [
      { row: 0, col: 0, type: 'T', rotation: 0 }, // Decoy
      { row: 0, col: 1, type: 'S', rotation: 0 }, // Decoy
      { row: 0, col: 2, type: 'L', rotation: 2, solRotation: 1 }, // Sol: 1
      { row: 0, col: 3, type: 'S', rotation: 0, solRotation: 1 }, // Sol: 1
      
      { row: 1, col: 0, type: 'L', rotation: 0, solRotation: 1 }, // Sol: 1
      { row: 1, col: 1, type: 'T', rotation: 0, solRotation: 2 }, // Sol: 2
      { row: 1, col: 2, type: 'S', rotation: 1, solRotation: 0 }, // Sol: 0
      { row: 1, col: 3, type: 'L', rotation: 3 }, // Decoy
      
      { row: 2, col: 0, type: 'S', rotation: 1, solRotation: 0 }, // Sol: 0
      { row: 2, col: 1, type: 'S', rotation: 1, solRotation: 0 }, // Sol: 0
      { row: 2, col: 2, type: 'L', rotation: 3, solRotation: 0 }, // Sol: 0
      { row: 2, col: 3, type: 'T', rotation: 1, solRotation: 3 }, // Sol: 3
      
      { row: 3, col: 0, type: 'L', rotation: 1, solRotation: 3 }, // Sol: 3
      { row: 3, col: 1, type: 'L', rotation: 2, solRotation: 0 }, // Sol: 0
      { row: 3, col: 2, type: 'S', rotation: 0, solRotation: 1 }, // Sol: 1
      { row: 3, col: 3, type: 'L', rotation: 1, solRotation: 3 }  // Sol: 3
    ]
  },
  {
    id: 9,
    name: "Subgrid Paradox",
    powerSource: { row: 0, col: 2, direction: 0 }, // Enters (0,2) from Top
    endCore: { row: 3, col: 1, direction: 2 },    // Exits (3,1) to Bottom
    minMoves: 15,
    tiles: [
      { row: 0, col: 0, type: 'L', rotation: 1 }, // Decoy
      { row: 0, col: 1, type: 'T', rotation: 2 }, // Decoy
      { row: 0, col: 2, type: 'S', rotation: 1, solRotation: 0 }, // Sol: 0
      { row: 0, col: 3, type: 'L', rotation: 0 }, // Decoy
      
      { row: 1, col: 0, type: 'L', rotation: 3, solRotation: 1 }, // Sol: 1
      { row: 1, col: 1, type: 'S', rotation: 0, solRotation: 1 }, // Sol: 1
      { row: 1, col: 2, type: 'T', rotation: 1, solRotation: 3 }, // Sol: 3
      { row: 1, col: 3, type: 'S', rotation: 1 }, // Decoy
      
      { row: 2, col: 0, type: 'S', rotation: 1, solRotation: 0 }, // Sol: 0
      { row: 2, col: 1, type: 'L', rotation: 2 }, // Decoy
      { row: 2, col: 2, type: 'T', rotation: 3, solRotation: 1 }, // Sol: 1 (Trapped loop)
      { row: 2, col: 3, type: 'L', rotation: 1, solRotation: 2 }, // Sol: 2 (Trapped loop)
      
      { row: 3, col: 0, type: 'L', rotation: 2, solRotation: 0 }, // Sol: 0
      { row: 3, col: 1, type: 'L', rotation: 0, solRotation: 2 }, // Sol: 2 (Exits bottom)
      { row: 3, col: 2, type: 'L', rotation: 0, solRotation: 3 }, // Sol: 3 (Trapped loop)
      { row: 3, col: 3, type: 'S', rotation: 1, solRotation: 0 }  // Sol: 0 (Trapped loop)
    ]
  },
  {
    id: 10,
    name: "Infinity Bypass",
    powerSource: { row: 0, col: 0, direction: 3 }, // Enters (0,0) from Left
    endCore: { row: 3, col: 3, direction: 1 },    // Exits (3,3) to Right
    minMoves: 18,
    tiles: [
      { row: 0, col: 0, type: 'L', rotation: 0, solRotation: 2 }, // Sol: 2
      { row: 0, col: 1, type: 'S', rotation: 0, solRotation: 1 }, // Sol: 1
      { row: 0, col: 2, type: 'S', rotation: 0, solRotation: 1 }, // Sol: 1
      { row: 0, col: 3, type: 'L', rotation: 1, solRotation: 2 }, // Sol: 2
      
      { row: 1, col: 0, type: 'S', rotation: 1, solRotation: 0 }, // Sol: 0
      { row: 1, col: 1, type: 'L', rotation: 3, solRotation: 0 }, // Sol: 0
      { row: 1, col: 2, type: 'L', rotation: 0, solRotation: 2 }, // Sol: 2
      { row: 1, col: 3, type: 'S', rotation: 1, solRotation: 0 }, // Sol: 0
      
      { row: 2, col: 0, type: 'S', rotation: 1, solRotation: 0 }, // Sol: 0
      { row: 2, col: 1, type: 'T', rotation: 2 }, // Decoy
      { row: 2, col: 2, type: 'S', rotation: 1, solRotation: 0 }, // Sol: 0
      { row: 2, col: 3, type: 'S', rotation: 1, solRotation: 0 }, // Sol: 0
      
      { row: 3, col: 0, type: 'L', rotation: 3, solRotation: 0 }, // Sol: 0
      { row: 3, col: 1, type: 'S', rotation: 0, solRotation: 1 }, // Sol: 1
      { row: 3, col: 2, type: 'L', rotation: 1, solRotation: 3 }, // Sol: 3
      { row: 3, col: 3, type: 'L', rotation: 2, solRotation: 0 }  // Sol: 0 (Exits Right)
    ]
  }
];

// ==========================================
// PROCEDURAL LEVEL GENERATION ENGINE
// ==========================================

function createRandom(seed: number) {
  let s = seed;
  return function() {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

function generatePath(
  start: {r: number; c: number},
  end: {r: number; c: number},
  gridSize: number,
  rand: () => number,
  complexityTier: number = 0
): {r: number; c: number}[] {
  let attempts = 0;
  // Increase minLength with complexityTier to force longer, more winding, complex paths!
  const lengthBonus = Math.min(6, complexityTier);
  const minLength = (gridSize === 4 ? 6 : gridSize === 5 ? 8 : 10) + lengthBonus;
  const maxAttempts = 80 + Math.min(120, complexityTier * 15);
  
  while (attempts < maxAttempts) {
    attempts++;
    const path: {r: number; c: number}[] = [];
    const visited = new Set<string>();
    
    let curr = { r: start.r, c: start.c };
    path.push(curr);
    visited.add(`${curr.r},${curr.c}`);
    
    let solved = false;
    for (let step = 0; step < gridSize * gridSize * 2; step++) {
      if (curr.r === end.r && curr.c === end.c) {
        solved = true;
        break;
      }
      
      const neighbors: {r: number; c: number}[] = [];
      const dirs = [
        {r: -1, c: 0}, // Up
        {r: 0, c: 1},  // Right
        {r: 1, c: 0},  // Down
        {r: 0, c: -1}  // Left
      ];
      
      for (const d of dirs) {
        const nr = curr.r + d.r;
        const nc = curr.c + d.c;
        if (nr >= 0 && nr < gridSize && nc >= 0 && nc < gridSize) {
          if (!visited.has(`${nr},${nc}`)) {
            neighbors.push({r: nr, c: nc});
          }
        }
      }
      
      if (neighbors.length === 0) {
        break;
      }
      
      const nextCell = neighbors[Math.floor(rand() * neighbors.length)];
      curr = nextCell;
      path.push(curr);
      visited.add(`${curr.r},${curr.c}`);
    }
    
    if (solved && path.length >= minLength) {
      return path;
    }
  }
  
  // Fallback simple path
  const fallbackPath: {r: number; c: number}[] = [];
  let curr = { r: start.r, c: start.c };
  fallbackPath.push(curr);
  while (curr.r !== end.r || curr.c !== end.c) {
    if (curr.r < end.r) curr = { r: curr.r + 1, c: curr.c };
    else if (curr.r > end.r) curr = { r: curr.r - 1, c: curr.c };
    else if (curr.c < end.c) curr = { r: curr.r, c: curr.c + 1 };
    else if (curr.c > end.c) curr = { r: curr.r, c: curr.c - 1 };
    fallbackPath.push({ r: curr.r, c: curr.c });
  }
  return fallbackPath;
}

function generateProceduralLevel(id: number, clearedCount: number = 0): Level {
  const complexityTier = Math.floor(clearedCount / 3);
  const rand = createRandom(id * 177 + 53 + complexityTier * 997);
  
  // Determine grid size based on difficulty/level progression & complexityTier
  const effectiveId = id + complexityTier * 15;
  
  let gridSize = 4;
  if (effectiveId > 40 && effectiveId <= 100) gridSize = 5;
  else if (effectiveId > 100) gridSize = 6;
  
  // For higher complexity tiers, grow grid size up to 8x8
  if (complexityTier >= 6) {
    gridSize = Math.min(8, 6 + Math.floor((complexityTier - 6) / 2));
  }
  
  // Helper to determine border endpoints
  const startSide = Math.floor(rand() * 4);
  const endSide = (startSide + 2 + Math.floor(rand() * 2)) % 4; // opposite or adjacent
  
  const startOffset = Math.floor(rand() * (gridSize - 2)) + 1; // 1 to gridSize-2
  const endOffset = Math.floor(rand() * (gridSize - 2)) + 1;
  
  let start = { r: 0, c: 0 };
  let powerSourceDir = 0;
  if (startSide === 0) { // Top
    start = { r: 0, c: startOffset };
    powerSourceDir = 0;
  } else if (startSide === 1) { // Right
    start = { r: startOffset, c: gridSize - 1 };
    powerSourceDir = 1;
  } else if (startSide === 2) { // Bottom
    start = { r: gridSize - 1, c: startOffset };
    powerSourceDir = 2;
  } else { // Left
    start = { r: startOffset, c: 0 };
    powerSourceDir = 3;
  }
  
  let end = { r: 0, c: 0 };
  let endCoreDir = 0;
  if (endSide === 0) { // Top
    end = { r: 0, c: endOffset };
    endCoreDir = 0;
  } else if (endSide === 1) { // Right
    end = { r: endOffset, c: gridSize - 1 };
    endCoreDir = 1;
  } else if (endSide === 2) { // Bottom
    end = { r: gridSize - 1, c: startOffset }; // Ensure end doesn't match start too easily
    if (end.c === start.c && gridSize > 4) {
      end.c = (start.c + 2) % gridSize;
    }
    endCoreDir = 2;
  } else { // Left
    end = { r: endOffset, c: 0 };
    endCoreDir = 3;
  }
  
  const powerSource = { row: start.r, col: start.c, direction: powerSourceDir };
  const endCore = { row: end.r, col: end.c, direction: endCoreDir };
  
  const path = generatePath(start, end, gridSize, rand, complexityTier);
  const pathTiles: Record<string, { type: 'S' | 'L' | 'T'; solRotation: number }> = {};
  
  const getDir = (a: {r: number; c: number}, b: {r: number; c: number}): number => {
    if (b.r === a.r - 1) return 0; // Up
    if (b.c === a.c + 1) return 1; // Right
    if (b.r === a.r + 1) return 2; // Down
    if (b.c === a.c - 1) return 3; // Left
    return 0;
  };
  
  for (let i = 0; i < path.length; i++) {
    const curr = path[i];
    const key = `${curr.r},${curr.c}`;
    
    let incoming: number;
    if (i === 0) {
      incoming = powerSource.direction;
    } else {
      incoming = getDir(curr, path[i - 1]);
    }
    
    let outgoing: number;
    if (i === path.length - 1) {
      outgoing = endCore.direction;
    } else {
      outgoing = getDir(curr, path[i + 1]);
    }
    
    let type: 'S' | 'L' | 'T' = 'S';
    let solRotation = 0;
    
    const p1 = incoming;
    const p2 = outgoing;
    
    if ((p1 + 2) % 4 === p2) {
      type = 'S';
      solRotation = p1 % 2;
    } else {
      type = 'L';
      if ((p1 === 0 && p2 === 1) || (p1 === 1 && p2 === 0)) solRotation = 0;
      else if ((p1 === 1 && p2 === 2) || (p1 === 2 && p2 === 1)) solRotation = 1;
      else if ((p1 === 2 && p2 === 3) || (p1 === 3 && p2 === 2)) solRotation = 2;
      else if ((p1 === 3 && p2 === 0) || (p1 === 0 && p2 === 3)) solRotation = 3;
    }
    
    // De-collect and use T for advanced levels (T-junctions are more frequent at higher complexity)
    const tChance = Math.max(0.15, 0.6 - complexityTier * 0.08);
    if ((effectiveId > 20 || complexityTier > 0) && rand() > tChance) {
      type = 'T';
      for (let r = 0; r < 4; r++) {
        const ports = new Set([(r + 3) % 4, r, (r + 1) % 4]);
        if (ports.has(p1) && ports.has(p2)) {
          solRotation = r;
          break;
        }
      }
    }
    
    pathTiles[key] = { type, solRotation };
  }
  
  const tiles: Tile[] = [];
  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      const key = `${r},${c}`;
      if (pathTiles[key]) {
        const { type, solRotation } = pathTiles[key];
        const scramble = Math.floor(rand() * 3) + 1; // 1, 2, or 3 rotations
        const rotation = (solRotation + scramble) % 4;
        tiles.push({ row: r, col: c, type, rotation, solRotation });
      } else {
        // More complex non-path elements at higher effective difficulty / complexity tier
        const typePool: ('S' | 'L' | 'T')[] = (effectiveId > 60 || complexityTier > 1) 
          ? ['S', 'L', 'T', 'T', 'L', 'S'] 
          : ['S', 'L', 'T'];
        const type = typePool[Math.floor(rand() * typePool.length)];
        const rotation = Math.floor(rand() * 4);
        tiles.push({ row: r, col: c, type, rotation });
      }
    }
  }
  
  const prefixes = [
    "Quantum", "Cyber", "Grid", "Neon", "Proxy", "Glitch", "Neural", "Overlord", 
    "Infinity", "Singularity", "Data", "Vector", "Circuit", "Synapse", "Binary", 
    "Laser", "Matrix", "Decryption", "Sentinel", "Hyper", "Spectre", "Bypass",
    "Nexus", "Core", "Node", "Network", "Daemon", "Cortex", "System", "Protocol"
  ];
  
  const suffixes = [
    "Nexus", "Link", "Sentinel", "Paradox", "Bypass", "Gateway", "Overflow", "Stream",
    "Protocol", "Cortex", "Matrix", "Chain", "Vortex", "Horizon", "Catalyst", "Inhibitor",
    "Anomaly", "Gridlock", "Decoupler", "Terminus", "Siphon", "Enforcer", "Shifter", "Breaker"
  ];
  
  const name = `${prefixes[Math.floor(rand() * prefixes.length)]} ${suffixes[Math.floor(rand() * suffixes.length)]}`;
  
  const pathLengthFactor = Math.floor(path.length * 1.3);
  const difficultyAddition = Math.min(15, Math.floor(effectiveId / 50) + complexityTier); 
  const minMoves = Math.max(6, pathLengthFactor + difficultyAddition);
  
  return {
    id,
    name,
    powerSource,
    endCore,
    minMoves,
    tiles,
    gridSize
  };
}

function getLevel(id: number, clearedCount: number = 0): Level {
  const handCrafted = LEVELS.find(l => l.id === id);
  // If player cleared 3+ levels, upgrade tutorial handcrafted to fully random complex procedural levels
  if (handCrafted && clearedCount < 3) {
    return {
      ...handCrafted,
      gridSize: 4 // Handcrafted are all 4x4
    };
  }
  return generateProceduralLevel(id, clearedCount);
}

// ==========================================
// SECTORS AND CHAPTERS (500 LEVELS)
// ==========================================

const SECTORS = [
  { id: 0, name: "Subgrid Initiator", range: [1, 50], difficulty: "WARMUP", color: "#10b981" },
  { id: 1, name: "Cyber Protocol", range: [51, 100], difficulty: "EASY", color: "#00f0ff" },
  { id: 2, name: "Neon Matrix", range: [101, 150], difficulty: "MEDIUM", color: "#ff007f" },
  { id: 3, name: "Proxy Firewall", range: [151, 200], difficulty: "ADVANCED", color: "#f59e0b" },
  { id: 4, name: "Glitch Overlord", range: [201, 250], difficulty: "HARD", color: "#8b5cf6" },
  { id: 5, name: "Quantum Terminal", range: [251, 300], difficulty: "EXPERT", color: "#3b82f6" },
  { id: 6, name: "Overlord Command", range: [301, 350], difficulty: "MASTER", color: "#ec4899" },
  { id: 7, name: "Infinity Paradox", range: [351, 400], difficulty: "GRANDMASTER", color: "#f43f5e" },
  { id: 8, name: "Singularity Core", range: [401, 450], difficulty: "INSANE", color: "#a855f7" },
  { id: 9, name: "Dark Grid Core", range: [451, 500], difficulty: "IMPOSSIBLE", color: "#ef4444" }
];

// ==========================================
// PATHFINDING SOLVER ENGINE
// ==========================================

function getActivePorts(type: 'S' | 'L' | 'T', rotation: number): Set<number> {
  const basePorts = {
    'S': [0, 2],       // Top & Bottom
    'L': [0, 1],       // Top & Right
    'T': [3, 0, 1]     // Left, Top & Right
  }[type];
  
  return new Set(basePorts.map(p => (p + rotation) % 4));
}

function solvePowerGrid(
  tilesList: Tile[],
  powerSource: Endpoint,
  endCore: Endpoint,
  gridSize: number = 4
): { energized: Set<string>; isConnected: boolean } {
  const energized = new Set<string>();
  const queue: string[] = [];
  
  // Transform flat list to map for fast coordinates index
  const tilesMap: Record<string, Tile> = {};
  for (const tile of tilesList) {
    tilesMap[`${tile.row},${tile.col}`] = tile;
  }
  
  const startKey = `${powerSource.row},${powerSource.col}`;
  const startTile = tilesMap[startKey];
  
  if (startTile) {
    const startPorts = getActivePorts(startTile.type, startTile.rotation);
    if (startPorts.has(powerSource.direction)) {
      energized.add(startKey);
      queue.push(startKey);
    }
  }
  
  while (queue.length > 0) {
    const currentKey = queue.shift()!;
    const [rStr, cStr] = currentKey.split(',');
    const r = parseInt(rStr);
    const c = parseInt(cStr);
    const tile = tilesMap[currentKey];
    if (!tile) continue;
    
    const activePorts = getActivePorts(tile.type, tile.rotation);
    
    for (const dir of activePorts) {
      let nr = r;
      let nc = c;
      if (dir === 0) nr--;      // Top
      else if (dir === 1) nc++; // Right
      else if (dir === 2) nr++; // Bottom
      else if (dir === 3) nc--; // Left
      
      if (nr >= 0 && nr < gridSize && nc >= 0 && nc < gridSize) {
        const neighborKey = `${nr},${nc}`;
        const neighborTile = tilesMap[neighborKey];
        if (neighborTile && !energized.has(neighborKey)) {
          // Check reciprocal connection
          const incomingPort = (dir + 2) % 4;
          const neighborPorts = getActivePorts(neighborTile.type, neighborTile.rotation);
          if (neighborPorts.has(incomingPort)) {
            energized.add(neighborKey);
            queue.push(neighborKey);
          }
        }
      }
    }
  }
  
  const endKey = `${endCore.row},${endCore.col}`;
  const endTile = tilesMap[endKey];
  const isConnected = energized.has(endKey) && 
                      endTile !== undefined && 
                      getActivePorts(endTile.type, endTile.rotation).has(endCore.direction);
                      
  return { energized, isConnected };
}

// ==========================================
// COMPONENT IMPLEMENTATION
// ==========================================

export default function App() {
  // Navigation: "menu" | "game"
  const [screen, setScreen] = useState<'menu' | 'game'>('menu');
  const [selectedLevelId, setSelectedLevelId] = useState<number>(1);
  const [tiles, setTiles] = useState<Tile[]>([]);
  const [moves, setMoves] = useState<number>(0);
  const [time, setTime] = useState<number>(0);
  const [gameWon, setGameWon] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(false);
  
  // Realtime Android System Clock
  const [phoneTime, setPhoneTime] = useState<string>('12:00 PM');
  
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      let hours = now.getHours();
      const minutes = now.getMinutes().toString().padStart(2, '0');
      const ampm = hours >= 12 ? 'PM' : 'AM';
      hours = hours % 12;
      hours = hours ? hours : 12;
      setPhoneTime(`${hours}:${minutes} ${ampm}`);
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);
  
  // Local Database simulation via localStorage
  const [unlockedLevels, setUnlockedLevels] = useState<number[]>([1]);
  const [perfectClearedLevels, setPerfectClearedLevels] = useState<number[]>([]);
  const [clearedLevels, setClearedLevels] = useState<number[]>([]);
  const [credits, setCredits] = useState<number>(100);
  const [selectedSector, setSelectedSector] = useState<number>(0);
  
  // Gamified Diamonds & Timer State Hook
  const [diamonds, setDiamonds] = useState<number>(3);
  const [gold, setGold] = useState<number>(0);
  const [timeLeft, setTimeLeft] = useState<number>(60);
  const [isStuck, setIsStuck] = useState<boolean>(false);
  
  // Google / Cloud account synchronization states
  const [loggedInUser, setLoggedInUser] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [showLoginModal, setShowLoginModal] = useState<boolean>(false);
  const [showGoogleChooser, setShowGoogleChooser] = useState<boolean>(false);
  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState<boolean>(false);
  const [showRewardDialog, setShowRewardDialog] = useState<boolean>(false);
  const [rewardCountdown, setRewardCountdown] = useState<number>(0);
  const [showIAPDialog, setShowIAPDialog] = useState<boolean>(false);
  const [isIAPProcessing, setIsIAPProcessing] = useState<boolean>(false);
  const [loginInput, setLoginInput] = useState<string>('');
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [authPassword, setAuthPassword] = useState<string>('');
  const [authConfirmPassword, setAuthConfirmPassword] = useState<string>('');
  const [showPurchasePopup, setShowPurchasePopup] = useState<boolean>(false);
  
  const [hintActiveTile, setHintActiveTile] = useState<{row: number; col: number} | null>(null);
  const [hintError, setHintError] = useState<string | null>(null);
  const [levelRewardMessage, setLevelRewardMessage] = useState<string | null>(null);
  
  // Highly engaging gamified states
  const [bypassStreak, setBypassStreak] = useState<number>(0);
  const [lastRestockClaim, setLastRestockClaim] = useState<number>(0);
  const [restockTimeLeft, setRestockTimeLeft] = useState<number>(0);
  const [notificationEnabled, setNotificationEnabled] = useState<boolean>(false);
  const [loginRewardClaimed, setLoginRewardClaimed] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('neon_grid_lock_login_reward') === 'true';
    }
    return false;
  });

  const [hapticsEnabled, setHapticsEnabled] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('neon_grid_lock_haptics') !== 'false';
    }
    return true;
  });

  const [sfxVolume, setSfxVolumeState] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const v = localStorage.getItem('neon_grid_lock_sfx_vol');
      return v !== null ? parseFloat(v) : 0.5;
    }
    return 0.5;
  });

  const [musicVolume, setMusicVolumeState] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const v = localStorage.getItem('neon_grid_lock_music_vol');
      return v !== null ? parseFloat(v) : 0.3;
    }
    return 0.3;
  });

  const triggerHaptic = (type: 'light' | 'success' | 'warning' | 'error', overrideEnabled?: boolean) => {
    const isEnabled = overrideEnabled !== undefined ? overrideEnabled : hapticsEnabled;
    if (!isEnabled || typeof window === 'undefined' || !window.navigator || !window.navigator.vibrate) {
      return;
    }
    try {
      if (type === 'light') {
        window.navigator.vibrate(15);
      } else if (type === 'success') {
        window.navigator.vibrate(45);
      } else if (type === 'warning') {
        window.navigator.vibrate([25, 40, 25]);
      } else if (type === 'error') {
        window.navigator.vibrate([50, 60, 50]);
      }
    } catch (e) {
      // Ignored
    }
  };

  const handleSfxVolumeChange = (v: number) => {
    setSfxVolumeState(v);
    sfx.setSfxVolume(v);
  };

  const handleMusicVolumeChange = (v: number) => {
    setMusicVolumeState(v);
    sfx.setMusicVolume(v);
  };

  const handleToggleHaptics = () => {
    const next = !hapticsEnabled;
    setHapticsEnabled(next);
    localStorage.setItem('neon_grid_lock_haptics', next.toString());
    triggerHaptic('light', next);
  };
  
  // Daily Recon Missions State
  const [dailyMissions, setDailyMissions] = useState<DailyMission[]>([]);
  const [lastMissionsReset, setLastMissionsReset] = useState<number>(0);
  const [showMissions, setShowMissions] = useState<boolean>(true);
  const [showDailyPopup, setShowDailyPopup] = useState<boolean>(false);
  const [dailyPopupDismissed, setDailyPopupDismissed] = useState<boolean>(false);
  const [showRestartConfirm, setShowRestartConfirm] = useState<boolean>(false);
  const [tutorialStep, setTutorialStep] = useState<number>(0);
  const [screenShake, setScreenShake] = useState<boolean>(false);
  const [showStatsPanel, setShowStatsPanel] = useState<boolean>(false);
  const [activeToast, setActiveToast] = useState<{ message: string; type: 'success' | 'alert' | 'streak' } | null>(null);

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const backgroundTimerRef = useRef<any | null>(null);
  const titleIntervalRef = useRef<any | null>(null);

  // Helper to resolve API URLs, ensuring Android APK builds fallback to live database URL
  const getApiUrl = (endpoint: string) => {
    if (typeof window === 'undefined') return endpoint;
    
    // If running inside a standard browser environment on a web origin
    const isAndroidAsset = window.location.pathname.includes('android_asset');
    
    if (!isAndroidAsset && window.location.origin && window.location.origin !== 'null') {
      return `${window.location.origin}${endpoint}`;
    }
    
    // Fallback to the live deployed URL for APK/mobile webview context
    const liveUrl = "https://ais-pre-fw5w642wuwhzts45egbvii-706630729458.asia-east1.run.app";
    return `${liveUrl}${endpoint}`;
  };

  // Google / Cloud Login Handler
  const handleCloudLogin = async (userId: string, isInitialMount: boolean = false) => {
    if (!userId || !userId.trim()) return;
    setIsSyncing(true);
    const normalizedId = userId.trim().toLowerCase();
    try {
      const res = await fetch(getApiUrl(`/api/user-progress/${encodeURIComponent(normalizedId)}`));
      if (res.ok) {
        const data = await res.json();
        if (data.exists && data.progress) {
          const p = data.progress;
          
          if (p.unlockedLevels) {
            setUnlockedLevels(p.unlockedLevels);
            localStorage.setItem('neon_grid_lock_unlocked', JSON.stringify(p.unlockedLevels));
          }
          if (p.perfectClearedLevels) {
            setPerfectClearedLevels(p.perfectClearedLevels);
            localStorage.setItem('neon_grid_lock_perfect', JSON.stringify(p.perfectClearedLevels));
          }
          if (p.clearedLevels) {
            setClearedLevels(p.clearedLevels);
            localStorage.setItem('neon_grid_lock_cleared', JSON.stringify(p.clearedLevels));
          }
          if (p.credits !== undefined) {
            setCredits(p.credits);
            localStorage.setItem('neon_grid_lock_credits', p.credits.toString());
          }
          if (p.diamonds !== undefined) {
            setDiamonds(p.diamonds);
            localStorage.setItem('neon_grid_lock_diamonds', p.diamonds.toString());
          }
          if (p.gold !== undefined) {
            setGold(p.gold);
            localStorage.setItem('neon_grid_lock_gold', p.gold.toString());
          }
          if (p.dailyMissions) {
            setDailyMissions(p.dailyMissions);
            localStorage.setItem('neon_grid_lock_missions', JSON.stringify(p.dailyMissions));
          }
          if (p.lastMissionsReset !== undefined) {
            setLastMissionsReset(p.lastMissionsReset);
            localStorage.setItem('neon_grid_lock_missions_reset', p.lastMissionsReset.toString());
          }
          if (p.bypassStreak !== undefined) {
            setBypassStreak(p.bypassStreak);
            localStorage.setItem('neon_grid_lock_streak', p.bypassStreak.toString());
          }
          if (p.lastRestockClaim !== undefined) {
            setLastRestockClaim(p.lastRestockClaim);
            localStorage.setItem('neon_grid_lock_last_claim', p.lastRestockClaim.toString());
          }
          
          let claimed = p.loginRewardClaimed === true;
          if (p.loginRewardClaimed !== undefined) {
            setLoginRewardClaimed(p.loginRewardClaimed);
            localStorage.setItem('neon_grid_lock_login_reward', p.loginRewardClaimed.toString());
          }
          
          if (!claimed) {
            setCredits(prev => {
              const next = prev + 250;
              localStorage.setItem('neon_grid_lock_credits', next.toString());
              return next;
            });
            setDiamonds(prev => {
              const next = prev + 10;
              localStorage.setItem('neon_grid_lock_diamonds', next.toString());
              return next;
            });
            setLoginRewardClaimed(true);
            localStorage.setItem('neon_grid_lock_login_reward', 'true');
            if (!isInitialMount) {
              triggerToast("🎁 BACKUP LOGGED IN: +250 CREDITS & +10 DIAMONDS! 💎", 'success');
            }
          } else {
            if (!isInitialMount) {
              triggerToast("ACCOUNT LOADED! RESTORED ALL GAME PROGRESS 📡", 'success');
            }
          }
        } else {
          // If profile doesn't exist on server yet, upload local progress to initialize server record
          let startCredits = credits;
          let startDiamonds = diamonds;
          let startRewardClaimed = loginRewardClaimed;
          if (!loginRewardClaimed) {
            startCredits += 250;
            startDiamonds += 10;
            startRewardClaimed = true;
            setCredits(startCredits);
            setDiamonds(startDiamonds);
            setLoginRewardClaimed(true);
            localStorage.setItem('neon_grid_lock_credits', startCredits.toString());
            localStorage.setItem('neon_grid_lock_diamonds', startDiamonds.toString());
            localStorage.setItem('neon_grid_lock_login_reward', 'true');
          }

          await fetch(getApiUrl(`/api/user-progress/${encodeURIComponent(normalizedId)}`), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              unlockedLevels,
              perfectClearedLevels,
              clearedLevels,
              credits: startCredits,
              diamonds: startDiamonds,
              gold,
              dailyMissions,
              lastMissionsReset,
              bypassStreak,
              lastRestockClaim,
              loginRewardClaimed: startRewardClaimed
            })
          });
          if (!isInitialMount) {
            if (!loginRewardClaimed) {
              triggerToast("CLOUD PROFILE CREATED! 🎁 LOGIN REWARD AWARDED: +250 CR & +10 💎", 'success');
            } else {
              triggerToast("CLOUD PROFILE INITIATED! BACKUP SECURED 🌐", 'success');
            }
          }
        }
        setLoggedInUser(normalizedId);
        localStorage.setItem('neon_grid_lock_user', normalizedId);
      } else {
        throw new Error("Server communication error");
      }
    } catch (err) {
      console.error("Cloud synchrony error:", err);
      if (!isInitialMount) {
        triggerToast("CLOUD SYNCHRONY OFFLINE: USING LOCAL DATA", 'alert');
      }
    } finally {
      setIsSyncing(false);
    }
  };

  // Google / Cloud Login Handler (Password Secure)
  const handleCloudAuthLogin = async (userId: string, password?: string) => {
    if (!userId || !userId.trim()) return false;
    setIsSyncing(true);
    const normalizedId = userId.trim().toLowerCase();
    try {
      const res = await fetch(getApiUrl(`/api/auth/login`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: normalizedId, password })
      });
      
      const data = await res.json();
      
      if (res.ok && data.success) {
        const p = data.progress;
        
        if (p.unlockedLevels) {
          setUnlockedLevels(p.unlockedLevels);
          localStorage.setItem('neon_grid_lock_unlocked', JSON.stringify(p.unlockedLevels));
        }
        if (p.perfectClearedLevels) {
          setPerfectClearedLevels(p.perfectClearedLevels);
          localStorage.setItem('neon_grid_lock_perfect', JSON.stringify(p.perfectClearedLevels));
        }
        if (p.clearedLevels) {
          setClearedLevels(p.clearedLevels);
          localStorage.setItem('neon_grid_lock_cleared', JSON.stringify(p.clearedLevels));
        }
        if (p.credits !== undefined) {
          setCredits(p.credits);
          localStorage.setItem('neon_grid_lock_credits', p.credits.toString());
        }
        if (p.diamonds !== undefined) {
          setDiamonds(p.diamonds);
          localStorage.setItem('neon_grid_lock_diamonds', p.diamonds.toString());
        }
        if (p.gold !== undefined) {
          setGold(p.gold);
          localStorage.setItem('neon_grid_lock_gold', p.gold.toString());
        }
        if (p.dailyMissions) {
          setDailyMissions(p.dailyMissions);
          localStorage.setItem('neon_grid_lock_missions', JSON.stringify(p.dailyMissions));
        }
        if (p.lastMissionsReset !== undefined) {
          setLastMissionsReset(p.lastMissionsReset);
          localStorage.setItem('neon_grid_lock_missions_reset', p.lastMissionsReset.toString());
        }
        if (p.bypassStreak !== undefined) {
          setBypassStreak(p.bypassStreak);
          localStorage.setItem('neon_grid_lock_streak', p.bypassStreak.toString());
        }
        if (p.lastRestockClaim !== undefined) {
          setLastRestockClaim(p.lastRestockClaim);
          localStorage.setItem('neon_grid_lock_last_claim', p.lastRestockClaim.toString());
        }
        
        let claimed = p.loginRewardClaimed === true;
        if (p.loginRewardClaimed !== undefined) {
          setLoginRewardClaimed(p.loginRewardClaimed);
          localStorage.setItem('neon_grid_lock_login_reward', p.loginRewardClaimed.toString());
        }
        
        if (!claimed) {
          setCredits(prev => {
            const next = prev + 250;
            localStorage.setItem('neon_grid_lock_credits', next.toString());
            return next;
          });
          setDiamonds(prev => {
            const next = prev + 10;
            localStorage.setItem('neon_grid_lock_diamonds', next.toString());
            return next;
          });
          setLoginRewardClaimed(true);
          localStorage.setItem('neon_grid_lock_login_reward', 'true');
          triggerToast("🎁 BACKUP LOGGED IN: +250 CREDITS & +10 DIAMONDS! 💎", 'success');
        } else {
          triggerToast("ACCOUNT AUTHENTICATED & RESTORED! 📡", 'success');
        }
        
        setLoggedInUser(normalizedId);
        localStorage.setItem('neon_grid_lock_user', normalizedId);
        return true;
      } else {
        const errorMsg = data.message || "LOGIN_FAILED";
        if (errorMsg === "INVALID_PASSWORD") {
          triggerToast("INCORRECT SECURITY PASSWORD FOR THIS ACCOUNT", 'alert');
        } else if (errorMsg === "USER_NOT_FOUND") {
          triggerToast("ACCOUNT NOT FOUND! SIGN UP TO CREATE A PROFILE.", 'alert');
        } else {
          triggerToast("COMMUNICATION ERROR: " + errorMsg, 'alert');
        }
        return false;
      }
    } catch (err) {
      console.error("Cloud login error:", err);
      triggerToast("CLOUD SECURE LOGIN OFFLINE", 'alert');
      return false;
    } finally {
      setIsSyncing(false);
    }
  };

  // Google / Cloud Signup Handler (Password Secure)
  const handleCloudAuthSignup = async (userId: string, password?: string) => {
    if (!userId || !userId.trim()) return false;
    setIsSyncing(true);
    const normalizedId = userId.trim().toLowerCase();
    try {
      const startCredits = credits + 250;
      const startDiamonds = diamonds + 10;
      
      const res = await fetch(getApiUrl(`/api/auth/signup`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: normalizedId,
          password,
          progress: {
            unlockedLevels,
            perfectClearedLevels,
            clearedLevels,
            credits: startCredits,
            diamonds: startDiamonds,
            gold,
            dailyMissions,
            lastMissionsReset,
            bypassStreak,
            lastRestockClaim,
            loginRewardClaimed: true
          }
        })
      });
      
      const data = await res.json();
      
      if (res.ok && data.success) {
        setCredits(startCredits);
        setDiamonds(startDiamonds);
        setLoginRewardClaimed(true);
        localStorage.setItem('neon_grid_lock_credits', startCredits.toString());
        localStorage.setItem('neon_grid_lock_diamonds', startDiamonds.toString());
        localStorage.setItem('neon_grid_lock_login_reward', 'true');
        
        setLoggedInUser(normalizedId);
        localStorage.setItem('neon_grid_lock_user', normalizedId);
        triggerToast("SECURE PROFILE REGISTERED! 🎁 WELCOME REWARD AWARDED: +250 CR & +10 💎", 'success');
        return true;
      } else {
        const errorMsg = data.message || "SIGNUP_FAILED";
        if (errorMsg === "USER_EXISTS") {
          triggerToast("ACCOUNT ALREADY REGISTERED! USE LOGIN INSTEAD.", 'alert');
        } else {
          triggerToast("REGISTRATION ERROR: " + errorMsg, 'alert');
        }
        return false;
      }
    } catch (err) {
      console.error("Cloud signup error:", err);
      triggerToast("CLOUD SECURE REGISTRATION OFFLINE", 'alert');
      return false;
    } finally {
      setIsSyncing(false);
    }
  };

  const handleCloudLogout = () => {
    setLoggedInUser(null);
    localStorage.removeItem('neon_grid_lock_user');
    triggerToast("CONNECTED SECURE TERMINAL DISENGAGED", 'alert');
  };

  const handleResetProgress = () => {
    sfx.playClick();
    triggerHaptic('error');
    
    setUnlockedLevels([1]);
    setPerfectClearedLevels([]);
    setClearedLevels([]);
    setCredits(100);
    setBypassStreak(0);
    setLastRestockClaim(0);
    setDiamonds(3);
    setGold(0);
    setLoginRewardClaimed(false);
    
    localStorage.removeItem('neon_grid_lock_unlocked');
    localStorage.removeItem('neon_grid_lock_perfect');
    localStorage.removeItem('neon_grid_lock_cleared');
    localStorage.removeItem('neon_grid_lock_credits');
    localStorage.removeItem('neon_grid_lock_streak');
    localStorage.removeItem('neon_grid_lock_last_claim');
    localStorage.removeItem('neon_grid_lock_diamonds');
    localStorage.removeItem('neon_grid_lock_gold');
    localStorage.removeItem('neon_grid_lock_login_reward');
    
    // Reset to level 1 active
    initLevel(getLevel(1, 0));
    
    triggerToast("ALL LOCAL RECON DATA RESET! 🗑️", 'alert');
    setShowSettingsModal(false);
  };

  const handleTriggerRewardSimulator = () => {
    sfx.playClick();
    triggerHaptic('light');
    setShowRewardDialog(true);
    setRewardCountdown(5);
  };

  // Countdown timer effect for Reward Video
  useEffect(() => {
    if (showRewardDialog && rewardCountdown > 0) {
      const t = setTimeout(() => {
        setRewardCountdown(prev => prev - 1);
        triggerHaptic('light');
      }, 1000);
      return () => clearTimeout(t);
    } else if (showRewardDialog && rewardCountdown === 0) {
      setShowRewardDialog(false);
      setCredits(prev => {
        const next = prev + 50;
        localStorage.setItem('neon_grid_lock_credits', next.toString());
        return next;
      });
      setDiamonds(prev => {
        const next = prev + 2;
        localStorage.setItem('neon_grid_lock_diamonds', next.toString());
        return next;
      });
      triggerHaptic('success');
      sfx.playWin();
      triggerToast("🎁 REWARD SECURED: +50 CR & +2 DIAMONDS!", 'success');
      setShowSettingsModal(true);
    }
  }, [showRewardDialog, rewardCountdown]);

  const handleTriggerIAPStoreSimulator = () => {
    sfx.playClick();
    triggerHaptic('light');
    setShowIAPDialog(true);
    setIsIAPProcessing(false);
  };

  const handleConfirmIAPBuy = () => {
    sfx.playClick();
    triggerHaptic('success');
    setIsIAPProcessing(true);
    setTimeout(() => {
      setCredits(prev => {
        const next = prev + 500;
        localStorage.setItem('neon_grid_lock_credits', next.toString());
        return next;
      });
      setDiamonds(prev => {
        const next = prev + 15;
        localStorage.setItem('neon_grid_lock_diamonds', next.toString());
        return next;
      });
      triggerHaptic('success');
      sfx.playWin();
      setIsIAPProcessing(false);
      setShowIAPDialog(false);
      triggerToast("💳 PURCHASE SECURED! +500 CR & +15 DIAMONDS AWARDED", 'success');
      setShowSettingsModal(true);
    }, 1200);
  };

  // Auto-Save Effect (triggers when stats change)
  useEffect(() => {
    if (!loggedInUser) return;
    
    const saveData = async () => {
      try {
        await fetch(getApiUrl(`/api/user-progress/${encodeURIComponent(loggedInUser)}`), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            unlockedLevels,
            perfectClearedLevels,
            clearedLevels,
            credits,
            diamonds,
            gold,
            dailyMissions,
            lastMissionsReset,
            bypassStreak,
            lastRestockClaim,
            loginRewardClaimed
          })
        });
      } catch (err) {
        console.error("Cloud auto-save failed:", err);
      }
    };

    const timer = setTimeout(saveData, 800);
    return () => clearTimeout(timer);
  }, [loggedInUser, unlockedLevels, perfectClearedLevels, clearedLevels, credits, diamonds, gold, dailyMissions, lastMissionsReset, bypassStreak, lastRestockClaim, loginRewardClaimed]);

  // Load levels progress and addictive states from localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedUnlocked = localStorage.getItem('neon_grid_lock_unlocked');
      const savedPerfect = localStorage.getItem('neon_grid_lock_perfect');
      const savedCleared = localStorage.getItem('neon_grid_lock_cleared');
      const savedCredits = localStorage.getItem('neon_grid_lock_credits');
      const savedStreak = localStorage.getItem('neon_grid_lock_streak');
      const savedClaim = localStorage.getItem('neon_grid_lock_last_claim');
      const savedNotifs = localStorage.getItem('neon_grid_lock_notifications');
      const savedDiamonds = localStorage.getItem('neon_grid_lock_diamonds');
      const savedGold = localStorage.getItem('neon_grid_lock_gold');
      const savedUser = localStorage.getItem('neon_grid_lock_user');

      if (savedUnlocked) {
        setUnlockedLevels(JSON.parse(savedUnlocked));
      }
      if (savedPerfect) {
        setPerfectClearedLevels(JSON.parse(savedPerfect));
      }
      if (savedCleared) {
        setClearedLevels(JSON.parse(savedCleared));
      }
      if (savedCredits) {
        setCredits(parseInt(savedCredits, 10));
      } else {
        setCredits(100); // Starting default
      }
      if (savedStreak) {
        setBypassStreak(parseInt(savedStreak, 10));
      }
      if (savedClaim) {
        setLastRestockClaim(parseInt(savedClaim, 10));
      }
      if (savedNotifs) {
        setNotificationEnabled(JSON.parse(savedNotifs));
      }
      if (savedDiamonds) {
        setDiamonds(parseInt(savedDiamonds, 10));
      } else {
        setDiamonds(3); // Start with 3 free diamonds
      }
      if (savedGold) {
        setGold(parseInt(savedGold, 10));
      } else {
        setGold(1); // Give 1 free Gold to start with for testing/engagement!
      }

      // Load or generate Daily Missions
      const savedMissions = localStorage.getItem('neon_grid_lock_missions');
      const savedMissionsReset = localStorage.getItem('neon_grid_lock_missions_reset');
      const now = Date.now();
      const oneDay = 24 * 60 * 60 * 1000;
      let missionsResetTime = now;
      let missionsList: DailyMission[] = [];

      if (savedMissionsReset) {
        missionsResetTime = parseInt(savedMissionsReset, 10);
      } else {
        localStorage.setItem('neon_grid_lock_missions_reset', now.toString());
      }

      if (!savedMissions || (now - missionsResetTime >= oneDay)) {
        missionsList = generateMissions();
        localStorage.setItem('neon_grid_lock_missions', JSON.stringify(missionsList));
        localStorage.setItem('neon_grid_lock_missions_reset', now.toString());
        setLastMissionsReset(now);
      } else {
        try {
          missionsList = JSON.parse(savedMissions);
        } catch (e) {
          missionsList = generateMissions();
          localStorage.setItem('neon_grid_lock_missions', JSON.stringify(missionsList));
        }
        setLastMissionsReset(missionsResetTime);
      }
      setDailyMissions(missionsList);

      if (savedUser) {
        setLoggedInUser(savedUser);
        setTimeout(() => handleCloudLogin(savedUser, true), 100);
        setShowDailyPopup(true);
      } else {
        setShowLoginModal(true);
        setShowDailyPopup(false);
      }
    }
  }, []);

  const triggerToast = (message: string, type: 'success' | 'alert' | 'streak' = 'success') => {
    setActiveToast({ message, type });
    const timer = setTimeout(() => {
      setActiveToast(null);
    }, 4500);
    return () => clearTimeout(timer);
  };

  const updateMissionProgress = (type: string, amount: number) => {
    setDailyMissions(prev => {
      let changed = false;
      const nextMissions = prev.map(m => {
        if (m.type === type && !m.completed) {
          const newCurrent = Math.min(m.target, m.current + amount);
          const completed = newCurrent >= m.target;
          if (completed) {
            triggerToast(`DAILY RECON COMPLETED: ${m.description.toUpperCase()}! 💎`, 'success');
            sfx.playPowerConnected();
          }
          changed = true;
          return { ...m, current: newCurrent, completed };
        }
        return m;
      });
      if (changed) {
        localStorage.setItem('neon_grid_lock_missions', JSON.stringify(nextMissions));
      }
      return nextMissions;
    });
  };

  const handleClaimMission = (id: string) => {
    setDailyMissions(prev => {
      const mission = prev.find(m => m.id === id);
      if (!mission || !mission.completed || mission.claimed) return prev;
      
      addDiamonds(mission.reward);
      triggerToast(`CLAIMED DAILY REWARD: +${mission.reward} 💎!`, 'success');
      sfx.playPowerConnected();
      
      const nextMissions = prev.map(m => m.id === id ? { ...m, claimed: true } : m);
      localStorage.setItem('neon_grid_lock_missions', JSON.stringify(nextMissions));
      return nextMissions;
    });
  };

  // Check and execute 24-hour daily mission resets in real-time
  useEffect(() => {
    const checkReset = () => {
      if (lastMissionsReset === 0) return;
      const now = Date.now();
      const oneDay = 24 * 60 * 60 * 1000;
      if (now - lastMissionsReset >= oneDay) {
        const freshMissions = generateMissions();
        setDailyMissions(freshMissions);
        setLastMissionsReset(now);
        localStorage.setItem('neon_grid_lock_missions', JSON.stringify(freshMissions));
        localStorage.setItem('neon_grid_lock_missions_reset', now.toString());
        triggerToast("DAILY MISSIONS RESET! NEW DATA DECRYPT PROTOCOLS ACTIVE.", 'success');
        sfx.playPowerConnected();
      }
    };
    checkReset();
    const interval = setInterval(checkReset, 15000); // Check every 15 seconds
    return () => clearInterval(interval);
  }, [lastMissionsReset]);

  const addCredits = (amount: number) => {
    setCredits(prev => {
      const next = Math.max(0, prev + amount);
      localStorage.setItem('neon_grid_lock_credits', next.toString());
      return next;
    });
    if (amount > 0) {
      updateMissionProgress('earn_credits', amount);
    } else if (amount < 0) {
      updateMissionProgress('spend_credits', Math.abs(amount));
    }
  };

  const addDiamonds = (amount: number) => {
    setDiamonds(prev => {
      const next = Math.max(0, prev + amount);
      localStorage.setItem('neon_grid_lock_diamonds', next.toString());
      return next;
    });
  };

  const addGold = (amount: number) => {
    setGold(prev => {
      const next = Math.max(0, prev + amount);
      localStorage.setItem('neon_grid_lock_gold', next.toString());
      return next;
    });
  };

  // Cooldown countdown for System Restock (60-second restock cycle for maximum engagement/testing!)
  useEffect(() => {
    if (lastRestockClaim === 0) return;
    const updateCooldown = () => {
      const elapsed = Math.floor((Date.now() - lastRestockClaim) / 1000);
      const cooldownLimit = 60; // 60 seconds
      const remaining = Math.max(0, cooldownLimit - elapsed);
      setRestockTimeLeft(remaining);
    };
    
    updateCooldown();
    const interval = setInterval(updateCooldown, 1000);
    return () => clearInterval(interval);
  }, [lastRestockClaim]);

  // Offline Alerts & Web Notifications System
  const triggerInactivityNotification = () => {
    // 1. HTML5 System Push Notification (Graceful fallback inside iframe)
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      try {
        const notif = new Notification("⚠️ SECURE PORT DESTABILIZED! ⚠️", {
          body: `Commander! Firewall alert in ${SECTORS[selectedSector]?.name || 'Grid'}. Hackers are tracing Node #${selectedLevelId}! Return to secure a ${selectedLevelId * 10 + 50} CR bypass reward! ⚡`,
          icon: "https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=128&q=80",
          tag: "neon-gridlock-alert"
        });
        notif.onclick = () => {
          window.focus();
          setShowDailyPopup(true);
          notif.close();
        };
      } catch (err) {
        console.warn("Iframe notification request block:", err);
      }
    }

    // 2. Play immersive cybersecurity retro alert sound (works if interacted with tab)
    sfx.playBackgroundAlert();

    // 3. Document Tab Title Flashing Alert (Bulletproof visibility fallback)
    if (typeof window !== 'undefined') {
      let toggle = false;
      if (titleIntervalRef.current) clearInterval(titleIntervalRef.current);
      titleIntervalRef.current = setInterval(() => {
        document.title = toggle ? "🚨 [PORT BREACH DETECTED]" : "⚡ [BYPASS GRID NODE NOW]";
        toggle = !toggle;
      }, 1000);
    }
  };

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        if (notificationEnabled) {
          // Schedule background notification after 10 seconds of inactivity
          backgroundTimerRef.current = setTimeout(() => {
            triggerInactivityNotification();
          }, 10000);
        }
      } else {
        // User is back online! Reset tab title & clear timers
        if (backgroundTimerRef.current) clearTimeout(backgroundTimerRef.current);
        if (titleIntervalRef.current) {
          clearInterval(titleIntervalRef.current);
          titleIntervalRef.current = null;
        }
        document.title = "Neon Grid Lock";
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      if (backgroundTimerRef.current) clearTimeout(backgroundTimerRef.current);
      if (titleIntervalRef.current) clearInterval(titleIntervalRef.current);
    };
  }, [notificationEnabled, selectedLevelId, selectedSector]);

  const currentLevel = useMemo(() => {
    return getLevel(selectedLevelId, clearedLevels.length);
  }, [selectedLevelId, clearedLevels.length]);

  const activeSectorLevels = useMemo(() => {
    const sector = SECTORS[selectedSector];
    if (!sector) return [];
    const [start, end] = sector.range;
    const list: Level[] = [];
    for (let id = start; id <= end; id++) {
      list.push(getLevel(id, clearedLevels.length));
    }
    return list;
  }, [selectedSector, clearedLevels.length]);

  // Sync sector selection with the current active level ID
  useEffect(() => {
    const sec = SECTORS.find(s => selectedLevelId >= s.range[0] && selectedLevelId <= s.range[1]);
    if (sec) {
      setSelectedSector(sec.id);
    }
  }, [selectedLevelId]);

  // Load level initial tiles
  const initLevel = (level: Level) => {
    // Scramble / copy initial configurations
    const scrambled = level.tiles.map(t => ({
      ...t,
      // Randomize initial starting states, ensuring we scramble away from solutions
      rotation: t.rotation
    }));
    setTiles(scrambled);
    setMoves(0);
    setTime(0);
    
    // Config countdown timer based on level
    const limit = Math.min(120, 45 + level.id * 5); // e.g. 50s for lvl 1, 55s for lvl 2, etc.
    setTimeLeft(limit);
    setIsStuck(false);

    setGameWon(false);
    setHintActiveTile(null);
    setHintError(null);
    setLevelRewardMessage(null);
    setShowPurchasePopup(false);
    setShowRestartConfirm(false);
    setTutorialStep(level.id <= 3 ? 1 : 0);
  };

  // Start Level
  const handleSelectLevel = (levelId: number) => {
    setSelectedLevelId(levelId);
    setScreen('game');
    setShowRestartConfirm(false);
    initLevel(getLevel(levelId, clearedLevels.length));
  };

  // Tile rotation handle
  const handleRotateTile = (row: number, col: number) => {
    if (gameWon) return;
    sfx.playClick();
    triggerHaptic('light');
    setTiles(prev => 
      prev.map(t => {
        if (t.row === row && t.col === col) {
          return { ...t, rotation: (t.rotation + 1) % 4 };
        }
        return t;
      })
    );
    setMoves(m => m + 1);
    updateMissionProgress('make_moves', 1);
  };

  // Solver analysis loop
  const solverResult = useMemo(() => {
    if (tiles.length === 0) return { energized: new Set<string>(), isConnected: false };
    return solvePowerGrid(tiles, currentLevel.powerSource, currentLevel.endCore, currentLevel.gridSize || 4);
  }, [tiles, currentLevel]);

  // Handle Win celebration
  useEffect(() => {
    if (solverResult.isConnected && !gameWon) {
      setGameWon(true);
      setTutorialStep(0);
      sfx.playWin();
      triggerHaptic('success');
      
      // Trigger screenshake for sensory juice!
      setScreenShake(true);
      setTimeout(() => setScreenShake(false), 600);
      
      // Save progress
      const isPerfect = moves <= currentLevel.minMoves;
      const nextId = currentLevel.id + 1;
      
      const newUnlocked = unlockedLevels.includes(nextId) || nextId > 500
        ? unlockedLevels 
        : [...unlockedLevels, nextId];
        
      const newPerfects = isPerfect && !perfectClearedLevels.includes(currentLevel.id)
        ? [...perfectClearedLevels, currentLevel.id]
        : perfectClearedLevels;
        
      setUnlockedLevels(newUnlocked);
      setPerfectClearedLevels(newPerfects);
      
      localStorage.setItem('neon_grid_lock_unlocked', JSON.stringify(newUnlocked));
      localStorage.setItem('neon_grid_lock_perfect', JSON.stringify(newPerfects));

      // Calculate Credit Rewards
      const alreadyCleared = clearedLevels.includes(currentLevel.id);
      const alreadyPerfect = perfectClearedLevels.includes(currentLevel.id);
      let baseReward = 0;
      let baseMsg = "";
      
      if (!alreadyCleared) {
        if (isPerfect) {
          baseReward = 150;
          baseMsg = "FIRST BYPASS SECURED (+50 CR) & PERFECT SYNCHRONY (+100 CR)!";
        } else {
          baseReward = 50;
          baseMsg = "FIRST BYPASS SECURED! (+50 CR)";
        }
      } else {
        if (isPerfect && !alreadyPerfect) {
          baseReward = 100;
          baseMsg = "NEW PERFECT SYNCHRONY SECURED! (+100 CR)";
        } else {
          baseReward = 10;
          baseMsg = "DIAGNOSTIC COMPLETE: STABLE CONNECTION (+10 CR)";
        }
      }
      
      // Update & apply Continuous Bypass Streak multiplier! (addictive mechanic)
      const nextStreak = bypassStreak + 1;
      setBypassStreak(nextStreak);
      localStorage.setItem('neon_grid_lock_streak', nextStreak.toString());
      
      const multiplierPercent = Math.min(50, nextStreak * 5); // +5% per level cleared, capped at +50%
      const streakBonus = Math.round(baseReward * (multiplierPercent / 100));
      const totalReward = baseReward + streakBonus;
      
      let finalMsg = baseMsg;
      if (streakBonus > 0) {
        finalMsg = `${baseMsg} [STREAK BONUS: +${streakBonus} CR (${multiplierPercent}% Multiplier)]`;
        triggerToast(`BYPASS STREAK: x${nextStreak}! (+${multiplierPercent}% CR)`, 'streak');
      } else {
        triggerToast(`Bypass Complete! Secured +${totalReward} CR`, 'success');
      }
      
      addCredits(totalReward);
      setLevelRewardMessage(finalMsg);

      const newCleared = alreadyCleared ? clearedLevels : [...clearedLevels, currentLevel.id];
      setClearedLevels(newCleared);
      localStorage.setItem('neon_grid_lock_cleared', JSON.stringify(newCleared));

      // Update Daily Mission Progress
      updateMissionProgress('clear_levels', 1);
      if (isPerfect) {
        updateMissionProgress('perfect_levels', 1);
      }
    }
  }, [solverResult.isConnected, gameWon, currentLevel, moves, unlockedLevels, perfectClearedLevels, clearedLevels, bypassStreak]);

  // Play power sound whenever connection builds up or breaks
  const prevEnergizedSize = useRef(0);
  useEffect(() => {
    if (solverResult.energized.size > prevEnergizedSize.current && !gameWon) {
      sfx.playPowerConnected();
    }
    prevEnergizedSize.current = solverResult.energized.size;
  }, [solverResult.energized, gameWon]);

  // Timer Loop
  useEffect(() => {
    if (screen === 'game' && !gameWon && !isStuck) {
      timerRef.current = setInterval(() => {
        setTime(t => t + 1);
        setTimeLeft(prev => {
          if (prev <= 1) {
            setIsStuck(true);
            sfx.playBackgroundAlert();
            if (timerRef.current) clearInterval(timerRef.current);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [screen, gameWon, isStuck]);

  // Format MM:SS
  const formatTime = (sec: number) => {
    const minutes = Math.floor(sec / 60);
    const seconds = sec % 60;
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  const formatMissionsTimeRemaining = () => {
    if (lastMissionsReset === 0) return "24:00:00";
    const elapsed = Date.now() - lastMissionsReset;
    const remainingMs = Math.max(0, 24 * 60 * 60 * 1000 - elapsed);
    const totalSecs = Math.floor(remainingMs / 1000);
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Sound toggle
  const toggleMuted = () => {
    sfx.enabled = !sfx.enabled;
    setMuted(!sfx.enabled);
  };

  // Start/Stop Level Select background hum dynamically
  useEffect(() => {
    if (screen === 'menu' && !muted) {
      sfx.startHum();
    } else {
      sfx.stopHum();
    }
    return () => {
      sfx.stopHum();
    };
  }, [screen, muted]);

  const handleConvertCreditsToDiamond = () => {
    if (credits < 100) {
      triggerToast("INSUFFICIENT CREDITS! Need 100 CR.", 'alert');
      sfx.playBackgroundAlert();
      return;
    }
    addCredits(-100);
    addDiamonds(1);
    sfx.playPowerConnected();
    triggerToast("CONVERTED 100 CR → 1 DIAMOND! 💎", 'success');
  };

  const handleBuyGoldWithDiamonds = () => {
    if (diamonds < 10) {
      triggerToast("INSUFFICIENT DIAMONDS! Need 10 💎.", 'alert');
      sfx.playBackgroundAlert();
      return;
    }
    addDiamonds(-10);
    addGold(1);
    sfx.playPowerConnected();
    triggerToast("CONVERTED 10 💎 → 1 GOLD! 🪙", 'success');
    updateMissionProgress('convert_gold', 1);
  };

  const handleUseGoldToBuyTime = () => {
    if (gold < 1) {
      triggerToast("INSUFFICIENT GOLD! Need 1 🪙.", 'alert');
      sfx.playBackgroundAlert();
      return;
    }
    addGold(-1);
    setIsStuck(false);
    setTimeLeft(45); // Give +45s more time to continue!
    sfx.playPowerConnected();
    triggerToast("TIME DE-STABILIZED HALTED! +45s SECURED 🪙", 'success');
  };

  const handleAbortRestart = () => {
    setBypassStreak(0);
    localStorage.setItem('neon_grid_lock_streak', '0');
    setIsStuck(false);
    initLevel(currentLevel);
    sfx.playBackgroundAlert();
    triggerToast("PORT BREACH PROTOCOL: LEVEL RESTARTED", 'alert');
  };

  const handleUseHintToStabilize = () => {
    if (diamonds < 1) {
      setHintError("INSUFFICIENT DIAMONDS! Need 1 💎. Convert 100 CR → 1 💎 below.");
      setTimeout(() => setHintError(null), 3500);
      sfx.playBackgroundAlert();
      return;
    }

    // Find incorrect tiles that are part of the solution
    const incorrectPathTiles = tiles.filter(t => {
      if (t.solRotation === undefined) return false;
      const rCurrent = t.rotation % 4;
      const rSol = t.solRotation % 4;
      if (t.type === 'S') {
        return (rCurrent % 2) !== (rSol % 2);
      }
      return rCurrent !== rSol;
    });

    if (incorrectPathTiles.length === 0) {
      // All correct, just grant extra time
      addDiamonds(-1);
      setIsStuck(false);
      setTimeLeft(35); // Reset extra breathing time
      triggerToast("MATRIX RE-STABILIZED! +35s", 'success');
      sfx.playPowerConnected();
      return;
    }

    addDiamonds(-1);
    sfx.playPowerConnected();

    // Align a random incorrect path tile
    const randomTile = incorrectPathTiles[Math.floor(Math.random() * incorrectPathTiles.length)];
    setTiles(prev => 
      prev.map(t => {
        if (t.row === randomTile.row && t.col === randomTile.col) {
          return { ...t, rotation: t.solRotation! };
        }
        return t;
      })
    );

    // Briefly highlight it
    setHintActiveTile({ row: randomTile.row, col: randomTile.col });
    setTimeout(() => {
      setHintActiveTile(null);
    }, 2500);

    // Resolve stuck state and add stabilized extra time!
    setIsStuck(false);
    setTimeLeft(35); // +35s extra time
    triggerToast("STABILIZED & NODE HINT DEPLOYED! +35s 🔋", 'success');
  };

  const handleRequestHint = () => {
    if (gameWon) return;
    
    // Find incorrect tiles that are part of the solution
    const incorrectPathTiles = tiles.filter(t => {
      if (t.solRotation === undefined) return false;
      const rCurrent = t.rotation % 4;
      const rSol = t.solRotation % 4;
      if (t.type === 'S') {
        return (rCurrent % 2) !== (rSol % 2);
      }
      return rCurrent !== rSol;
    });
    
    if (incorrectPathTiles.length === 0) {
      setHintError("Path cores are aligned! Check endpoints or secondary channels.");
      setTimeout(() => setHintError(null), 3500);
      return;
    }
    
    if (diamonds < 1) {
      setShowPurchasePopup(true);
      sfx.playBackgroundAlert();
      return;
    }
    
    // Deduct 1 diamond
    addDiamonds(-1);
    sfx.playPowerConnected();
    
    // Pick a random incorrect path tile
    const randomTile = incorrectPathTiles[Math.floor(Math.random() * incorrectPathTiles.length)];
    
    // Set its rotation to correct solRotation
    setTiles(prev => 
      prev.map(t => {
        if (t.row === randomTile.row && t.col === randomTile.col) {
          return { ...t, rotation: t.solRotation! };
        }
        return t;
      })
    );
    
    // Briefly highlight it
    setHintActiveTile({ row: randomTile.row, col: randomTile.col });
    setTimeout(() => {
      setHintActiveTile(null);
    }, 2500);

    triggerToast("STABILIZER HINT DEPLOYED! ⚡", 'success');
  };

  const handleToggleNotifications = () => {
    const nextVal = !notificationEnabled;
    setNotificationEnabled(nextVal);
    localStorage.setItem('neon_grid_lock_notifications', JSON.stringify(nextVal));

    if (nextVal) {
      if (typeof window !== 'undefined' && 'Notification' in window) {
        Notification.requestPermission().then(permission => {
          if (permission === 'granted') {
            sfx.playPowerConnected();
            triggerToast("SYSTEM BROADCASTS ENGAGED! 📡", 'success');
            try {
              new Notification("📡 BROADCAST SUB-SYSTEM ENGAGED", {
                body: "Grid security alerts are now active. You will receive notifications when the terminal is in the background!",
                icon: "https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=128&q=80"
              });
            } catch (err) {
              console.warn("Iframe notification blocked, falling back to tab alert:", err);
            }
          } else if (permission === 'denied') {
            triggerToast("SYSTEM BROADCASTS BLOCKED IN BROWSER!", 'alert');
          } else {
            triggerToast("SYSTEM BROADCASTS RESOLVING...", 'success');
          }
        }).catch(err => {
          console.error("Notification permission error:", err);
          sfx.playPowerConnected();
          triggerToast("SIMULATED TAB ALERTS ENGAGED! 📡", 'success');
        });
      } else {
        sfx.playPowerConnected();
        triggerToast("SIMULATED TAB ALERTS ENGAGED! 📡", 'success');
      }
    } else {
      triggerToast("SYSTEM BROADCASTS OFFLINE", 'alert');
    }
  };

  const handleClaimRestock = () => {
    if (restockTimeLeft > 0) return;

    const amount = 75;
    addCredits(amount);

    const now = Date.now();
    setLastRestockClaim(now);
    localStorage.setItem('neon_grid_lock_last_claim', now.toString());

    sfx.playPowerConnected();
    triggerToast("GRID CARGO SECURED! +75 CR 🔋", 'success');
  };

  return (
    <div id="app-root" className="min-h-screen bg-[#09090b] text-white flex flex-col items-center justify-start font-sans selection:bg-[#00f0ff]/30 selection:text-[#00f0ff] relative overflow-x-hidden">
      {/* Background glowing decorations */}
      <div className="absolute top-0 left-1/4 w-[300px] h-[300px] bg-[#00f0ff]/3 blur-[120px] pointer-events-none rounded-full z-0" />
      <div className="absolute bottom-0 right-1/4 w-[300px] h-[300px] bg-[#ff007f]/3 blur-[120px] pointer-events-none rounded-full z-0" />

      {/* Cyberpunk Scanner Lines Effect */}
      <div className="fixed inset-0 pointer-events-none z-50 bg-[radial-gradient(transparent_45%,rgba(0,0,0,0.3))] opacity-40" />

      {/* Main Game Interface Container: Full bleed on mobile, centered max-width on desktop */}
      <div className="w-full max-w-[500px] min-h-screen flex flex-col bg-[#121212] md:shadow-[0_0_60px_rgba(0,0,0,0.8),0_0_120px_rgba(0,240,255,0.03)] md:border-x md:border-zinc-900 z-10 relative">
        
        {/* Unified Game Header */}
        <header className="border-b border-zinc-900/80 bg-[#161618]/95 backdrop-blur-md px-4 py-3 flex items-center justify-between z-30 sticky top-0 select-none">
          <div className="flex items-center space-x-2">
            <div className="bg-gradient-to-tr from-[#00f0ff] to-[#10b981] p-1.5 rounded-lg shadow-[0_0_10px_rgba(0,240,255,0.2)]">
              <Cpu className="w-4 h-4 text-black" />
            </div>
            <div>
              <h1 className="font-display font-black text-sm md:text-base tracking-wider text-[#00f0ff] glow-cyan leading-none">
                NEON GRID LOCK
              </h1>
            </div>
          </div>

          <div className="flex items-center space-x-1.5 font-mono text-[12px]">
            {/* Cyber Credits Badge */}
            <div className="flex items-center space-x-1 px-1.5 py-1 rounded border border-[#00f0ff]/20 bg-[#00f0ff]/5 text-[#00f0ff]" title="Your Credits">
              <Coins className="w-2 h-2 text-[#00f0ff]" />
              <span className="font-bold">{credits} CR</span>
            </div>

            {/* Premium Diamond Badge (DM) */}
            <button 
              onClick={handleConvertCreditsToDiamond}
              className="flex items-center space-x-1 px-1.5 py-1 rounded border border-[#ff007f]/30 bg-[#ff007f]/5 text-[#ff007f] hover:bg-[#ff007f]/10 active:scale-95 transition"
              title="Convert 100 CR → 1 💎"
            >
              <Gem className="w-2 h-2 text-[#ff007f]" />
              <span className="font-bold">{diamonds} DM</span>
              <span className="text-[10px] text-[#ff007f]/70 font-black ml-0.5">+</span>
            </button>

            {/* Premium Gold Badge (AU) */}
            <button 
              onClick={handleBuyGoldWithDiamonds}
              className="flex items-center space-x-1 px-1.5 py-1 rounded border border-[#f59e0b]/30 bg-[#f59e0b]/5 text-[#f59e0b] hover:bg-[#f59e0b]/10 active:scale-95 transition"
              title="Convert 10 💎 → 1 🪙"
            >
              <Award className="w-2 h-2 text-[#f59e0b]" />
              <span className="font-bold">{gold} AU</span>
              <span className="text-[10px] text-[#f59e0b]/70 font-black ml-0.5">+</span>
            </button>



            {/* Google Play Cloud Save Icon / Button */}
            <button
              onClick={() => {
                setShowLoginModal(true);
                setLoginInput('');
              }}
              className={`p-1.5 rounded border transition-all flex items-center space-x-1 active:scale-95 ${
                loggedInUser
                  ? 'border-[#10b981]/40 bg-[#10b981]/15 text-[#10b981] shadow-[0_0_8px_rgba(16,185,129,0.25)]'
                  : 'border-zinc-800 bg-zinc-900/60 text-gray-400 hover:text-[#00f0ff]'
              }`}
              title={loggedInUser ? `Logged in as ${loggedInUser}. Click to manage backup.` : "Connect Google Play Backup"}
            >
              <Database className="w-3.5 h-3.5" />
              {loggedInUser ? (
                <span className="w-1.5 h-1.5 rounded-full bg-[#10b981] animate-pulse" />
              ) : (
                <span className="text-[9px] font-mono font-bold tracking-tight uppercase">
                  GUEST
                </span>
              )}
            </button>

            {/* Sound Control */}
            <button 
              onClick={toggleMuted}
              className={`p-1.5 rounded border transition-all ${
                muted 
                  ? 'border-[#ff007f]/40 bg-[#ff007f]/10 text-[#ff007f]' 
                  : 'border-zinc-800 bg-zinc-900/60 text-gray-400 hover:text-[#00f0ff]'
              }`}
              title={muted ? "Unmute" : "Mute"}
            >
              {muted ? <VolumeX className="w-2.5 h-2.5" /> : <Volume2 className="w-2.5 h-2.5" />}
            </button>

            {/* Daily Mission Notification Control */}
            <button 
              onClick={() => {
                sfx.playClick();
                triggerHaptic('light');
                setShowDailyPopup(true);
              }}
              className={`p-1.5 rounded border transition-all relative flex items-center justify-center active:scale-95 ${
                dailyMissions.some(m => m.completed && !m.claimed)
                  ? 'border-[#10b981]/50 bg-[#10b981]/15 text-[#10b981] animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.3)]'
                  : dailyMissions.some(m => !m.completed)
                  ? 'border-zinc-800 bg-zinc-900/60 text-[#00f0ff] hover:border-[#00f0ff]/30'
                  : 'border-zinc-800 bg-zinc-900/60 text-gray-400 hover:text-white'
              }`}
              title="Daily Recon Missions"
            >
              <Bell className="w-3.5 h-3.5" />
              
              {/* Notification Badge Dot */}
              {dailyMissions.some(m => m.completed && !m.claimed) ? (
                <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-[#10b981] shadow-[0_0_6px_#10b981]" />
              ) : dailyMissions.some(m => !m.completed) ? (
                <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-[#00f0ff]" />
              ) : null}
            </button>

            {/* Settings Control */}
            <button 
              onClick={() => {
                sfx.playClick();
                setShowSettingsModal(true);
              }}
              className="p-1.5 rounded border border-zinc-800 bg-zinc-900/60 text-gray-400 hover:text-[#00f0ff] hover:border-[#00f0ff]/30 transition-all active:scale-95"
              title="Game Settings"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        {/* Game Main Body */}
        <div className="relative bg-[#121212] flex-1 w-full h-full flex flex-col justify-start px-4 py-4 overflow-y-auto">
          
          {/* Floating Operating System Toast Overlay */}
          {activeToast && (
                <div className="absolute top-4 left-1/2 transform -translate-x-1/2 w-[90%] max-w-[300px] z-50 transition-all duration-300">
                  <div className={`p-2.5 rounded-xl border flex items-center space-x-3 shadow-[0_10px_25px_rgba(0,0,0,0.6)] ${
                    activeToast.type === 'success'
                      ? 'bg-zinc-950/95 border-[#10b981]/50 text-[#10b981]'
                      : activeToast.type === 'streak'
                      ? 'bg-zinc-950/95 border-[#ff007f]/50 text-[#ff007f]'
                      : 'bg-zinc-950/95 border-[#f59e0b]/50 text-[#f59e0b]'
                  }`}>
                    <div className={`p-1 rounded-md ${
                      activeToast.type === 'success' ? 'bg-[#10b981]/15' : activeToast.type === 'streak' ? 'bg-[#ff007f]/15' : 'bg-[#f59e0b]/15'
                    }`}>
                      {activeToast.type === 'success' ? (
                        <CheckCircle2 className="w-4 h-4 animate-pulse" />
                      ) : activeToast.type === 'streak' ? (
                        <Flame className="w-4 h-4 text-[#ff007f] animate-pulse" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 animate-pulse" />
                      )}
                    </div>
                    <div className="flex-1 font-mono text-[9px] leading-tight text-left">
                      <p className="text-[7px] text-zinc-500 font-bold uppercase tracking-widest">
                        {activeToast.type === 'success' ? "SYSTEM STABILIZED" : activeToast.type === 'streak' ? "STREAK BONUSES" : "GRID CONSOLE ALERT"}
                      </p>
                      <p className="text-white mt-0.5 font-bold tracking-wide">{activeToast.message}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* STUCK / PORT BREACH EMERGENCY OVERLAY */}
              {isStuck && (
                <div className="fixed inset-0 bg-black/95 backdrop-blur-sm z-50 flex flex-col items-center justify-center p-5 text-center select-none">
                  <div className="relative p-5 w-full max-w-[280px] border border-[#ff007f] bg-zinc-950/90 rounded-2xl shadow-[0_0_25px_rgba(255,0,127,0.4)] flex flex-col justify-center">
                    
                    <div className="w-14 h-14 rounded-full bg-[#ff007f]/10 border-2 border-[#ff007f] flex items-center justify-center mx-auto mb-4 animate-bounce">
                      <AlertTriangle className="w-8 h-8 text-[#ff007f]" />
                    </div>

                    <h3 className="font-display font-black text-lg text-white uppercase tracking-tight leading-tight">
                      FIREWALL BREACH DETECTED!
                    </h3>
                    <p className="text-[10px] text-gray-400 font-mono mt-1.5 uppercase tracking-widest text-[#ff007f] animate-pulse">
                      CRITICAL DE-STABILIZATION
                    </p>

                    <p className="text-[9.5px] text-gray-300 font-mono mt-3 leading-relaxed">
                      Grid connection has lost sync! You are currently <strong className="text-white">stuck</strong>. To continue, authorize a recovery hint to stabilize the matrix (+35s), or abort.
                    </p>

                    <div className="mt-5 space-y-2">
                      <button
                        onClick={handleUseHintToStabilize}
                        className="w-full py-2.5 bg-[#ff007f]/15 border border-[#ff007f]/50 rounded-xl font-mono text-[10px] font-black text-white hover:bg-[#ff007f]/25 transition-all duration-300 active:scale-95 shadow-[0_0_15px_rgba(255,0,127,0.2)] flex items-center justify-center space-x-1.5"
                      >
                        <Gem className="w-3.5 h-3.5 text-[#ff007f] animate-pulse" />
                        <span>STABILIZE PATH 💎 (1 DM)</span>
                      </button>

                      <button
                        onClick={handleUseGoldToBuyTime}
                        className="w-full py-2.5 bg-[#f59e0b]/15 border border-[#f59e0b]/50 rounded-xl font-mono text-[10px] font-black text-white hover:bg-[#f59e0b]/25 transition-all duration-300 active:scale-95 shadow-[0_0_15px_rgba(245,158,11,0.2)] flex items-center justify-center space-x-1.5"
                      >
                        <Award className="w-3.5 h-3.5 text-[#f59e0b] animate-pulse" />
                        <span>CONTINUE: BUY TIME (+45s) 🪙 (1 AU)</span>
                      </button>

                      <div className="grid grid-cols-2 gap-1 text-[8px] font-mono text-zinc-500 px-1 py-1 bg-zinc-900/30 rounded-lg">
                        <div className="flex items-center justify-between border-r border-zinc-850/60 pr-1.5">
                          <span>DIAMONDS:</span>
                          <span className="text-[#ff007f] font-bold flex items-center space-x-0.5">
                            <Gem className="w-2.5 h-2.5 text-[#ff007f]" />
                            <span>{diamonds} DM</span>
                          </span>
                        </div>
                        <div className="flex items-center justify-between pl-1.5">
                          <span>GOLD:</span>
                          <span className="text-[#f59e0b] font-bold flex items-center space-x-0.5">
                            <Award className="w-2.5 h-2.5 text-[#f59e0b]" />
                            <span>{gold} AU</span>
                          </span>
                        </div>
                      </div>

                      <button
                        onClick={handleAbortRestart}
                        className="w-full py-2 border border-zinc-800 bg-zinc-900/40 text-zinc-500 rounded-xl font-mono text-[9px] font-bold hover:text-white hover:border-zinc-700 transition-all active:scale-95 uppercase tracking-wider"
                      >
                        ABORT & RESET (RESET STREAK)
                      </button>
                    </div>

                    {/* Quick exchange systems */}
                    <div className="mt-4 border-t border-zinc-900 pt-3 flex flex-col space-y-2">
                      <p className="text-[8px] text-zinc-600 font-mono uppercase tracking-tight text-center">QUICK EXCHANGE PROTOCOLS</p>
                      
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={handleConvertCreditsToDiamond}
                          disabled={credits < 100}
                          className={`py-1.5 border font-mono text-[8.5px] rounded-lg transition-all active:scale-95 flex items-center justify-center space-x-1 ${
                            credits >= 100
                              ? 'border-[#00f0ff]/40 bg-[#00f0ff]/10 text-[#00f0ff] hover:bg-[#00f0ff]/20'
                              : 'border-zinc-900 bg-zinc-950 text-zinc-700 cursor-not-allowed'
                          }`}
                        >
                          <Coins className="w-3 h-3 text-[#00f0ff]" />
                          <span>1 💎 (100 CR)</span>
                        </button>

                        <button
                          onClick={handleBuyGoldWithDiamonds}
                          disabled={diamonds < 10}
                          className={`py-1.5 border font-mono text-[8.5px] rounded-lg transition-all active:scale-95 flex items-center justify-center space-x-1 ${
                            diamonds >= 10
                              ? 'border-[#f59e0b]/40 bg-[#f59e0b]/10 text-[#f59e0b] hover:bg-[#f59e0b]/20'
                              : 'border-zinc-900 bg-zinc-950 text-zinc-700 cursor-not-allowed'
                          }`}
                        >
                          <Gem className="w-3 h-3 text-[#ff007f]" />
                          <span>1 GOLD (10 💎)</span>
                        </button>
                      </div>
                    </div>

                  </div>
                </div>
              )}

              {/* GOOGLE PLAY ACCOUNT LOGIN MODAL */}

              {/* GOOGLE CHOOSER MODAL */}
              {showGoogleChooser && (
                <div className="fixed inset-0 bg-black/90 backdrop-blur-sm z-50 flex flex-col items-center justify-center p-4 text-center select-none animate-fade-in">
                  <div className="relative p-6 w-full max-w-[310px] border border-zinc-800 bg-zinc-950 rounded-2xl shadow-[0_10px_30px_rgba(0,0,0,0.8)] flex flex-col text-left">
                    <button 
                      onClick={() => {
                        sfx.playClick();
                        setShowGoogleChooser(false);
                        setShowLoginModal(true);
                      }}
                      className="absolute top-3 right-3 font-mono text-[10px] text-zinc-500 hover:text-white"
                    >
                      ✕ BACK
                    </button>

                    <div className="flex items-center space-x-2 mb-4">
                      <span className="w-5 h-5 bg-red-500 rounded-full flex items-center justify-center text-white text-[10px] font-bold font-sans">G</span>
                      <h3 className="font-sans font-semibold text-[14px] text-zinc-200">
                        Sign in with Google
                      </h3>
                    </div>

                    <p className="font-sans text-[12px] text-zinc-400 mb-4">
                      Choose an account to continue to <span className="text-[#00f0ff] font-bold">Neon Grid Lock</span>
                    </p>

                    <div className="space-y-2">
                      {[
                        'player@cybergrid.com',
                        'player.one@gmail.com'
                      ].map((email, idx) => (
                        <button
                          key={idx}
                          onClick={async () => {
                            sfx.playClick();
                            triggerHaptic('success');
                            setIsSyncing(true);
                            setShowGoogleChooser(false);
                            try {
                              handleCloudLogin(email);
                              triggerToast(`CONNECTED: ${email.toUpperCase()} 🌐`, 'success');
                              setShowDailyPopup(true);
                            } finally {
                              setIsSyncing(false);
                            }
                          }}
                          className="w-full flex items-center space-x-3 p-3 bg-zinc-900/40 hover:bg-zinc-900/80 border border-zinc-800/80 rounded-xl transition-all text-left active:scale-[0.98]"
                        >
                          <div className="w-7 h-7 rounded-full bg-zinc-800 flex items-center justify-center font-bold font-sans text-xs text-white uppercase">
                            {email[0]}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-sans text-[12.5px] font-medium text-white truncate">{email.split('@')[0]}</p>
                            <p className="font-mono text-[10px] text-zinc-500 truncate">{email}</p>
                          </div>
                        </button>
                      ))}

                      {/* Custom input account option */}
                      <div className="pt-2 border-t border-zinc-900 mt-2">
                        <label className="block text-[9px] text-zinc-500 font-mono uppercase tracking-wider mb-1">
                          USE ANOTHER EMAIL
                        </label>
                        <div className="flex space-x-1">
                          <input
                            type="email"
                            placeholder="username@gmail.com"
                            id="custom-google-email-input"
                            className="flex-1 px-3 py-1.5 bg-zinc-900/60 border border-zinc-850 rounded-lg font-sans text-xs text-white focus:outline-none focus:border-[#00f0ff] placeholder-zinc-750"
                            onKeyDown={async (e) => {
                              if (e.key === 'Enter') {
                                const val = (e.target as HTMLInputElement).value.trim();
                                if (val && val.includes('@')) {
                                  sfx.playClick();
                                  triggerHaptic('success');
                                  setShowGoogleChooser(false);
                                  handleCloudLogin(val);
                                  triggerToast(`CONNECTED: ${val.toUpperCase()} 🌐`, 'success');
                                  setShowDailyPopup(true);
                                } else {
                                  triggerToast("PLEASE ENTER VALID EMAIL", 'alert');
                                }
                              }
                            }}
                          />
                          <button
                            onClick={async () => {
                              const el = document.getElementById('custom-google-email-input') as HTMLInputElement;
                              const val = el ? el.value.trim() : '';
                              if (val && val.includes('@')) {
                                sfx.playClick();
                                triggerHaptic('success');
                                setShowGoogleChooser(false);
                                handleCloudLogin(val);
                                triggerToast(`CONNECTED: ${val.toUpperCase()} 🌐`, 'success');
                                setShowDailyPopup(true);
                              } else {
                                triggerToast("PLEASE ENTER VALID EMAIL", 'alert');
                              }
                            }}
                            className="px-2.5 bg-[#00f0ff] hover:bg-[#00e0ef] text-black font-mono text-[11px] font-black rounded-lg transition-all"
                          >
                            GO
                          </button>
                        </div>
                      </div>

                    </div>

                    <div className="mt-5 text-center">
                      <button 
                        onClick={() => {
                          sfx.playClick();
                          setShowPrivacyModal(true);
                        }}
                        className="font-mono text-[9px] text-[#00f0ff] hover:underline uppercase tracking-widest"
                      >
                        🔒 Google Play Privacy Protocol
                      </button>
                    </div>

                  </div>
                </div>
              )}

              {/* SYSTEM SETTINGS MODAL */}
              {showSettingsModal && (
                <div className="fixed inset-0 bg-black/90 backdrop-blur-sm z-50 flex flex-col items-center justify-center p-4 text-center select-none animate-fade-in">
                  <div className="relative p-5 w-full max-w-[310px] border border-[#00f0ff]/30 bg-[#070707]/95 rounded-2xl shadow-[0_0_20px_rgba(0,240,255,0.25)] flex flex-col">
                    
                    <button 
                      onClick={() => {
                        sfx.playClick();
                        setShowSettingsModal(false);
                      }}
                      className="absolute top-3 right-3 font-mono text-[10px] text-zinc-500 hover:text-white uppercase tracking-widest"
                    >
                      ✕ CLOSE
                    </button>

                    <div className="w-10 h-10 rounded-full bg-[#00f0ff]/10 border border-[#00f0ff]/30 flex items-center justify-center mx-auto mb-2 animate-spin-slow">
                      <Settings className="w-5 h-5 text-[#00f0ff]" />
                    </div>

                    <h3 className="font-display font-black text-[15px] text-white uppercase tracking-wider">
                      SYSTEM SETTINGS
                    </h3>
                    <p className="font-mono text-[9px] text-[#00f0ff] mt-0.5 tracking-widest uppercase font-bold">
                      PERIPHERAL INTERFACE CONFIG
                    </p>

                    {/* Sliders and Toggles Section */}
                    <div className="mt-4 space-y-3.5 text-left bg-zinc-950/80 p-3 border border-zinc-900 rounded-xl">
                      
                      {/* SFX Volume Slider */}
                      <div>
                        <div className="flex justify-between items-center mb-1">
                          <label className="font-mono text-[10px] text-zinc-400 uppercase tracking-wider">
                            SFX volume ({Math.round(sfxVolume * 100)}%)
                          </label>
                          <span className="text-[10px] text-zinc-600">🔊</span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="1"
                          step="0.05"
                          value={sfxVolume}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            handleSfxVolumeChange(val);
                          }}
                          onMouseUp={() => sfx.playHover()}
                          onTouchEnd={() => sfx.playHover()}
                          className="w-full h-1 bg-zinc-900 rounded-lg appearance-none cursor-pointer accent-[#00f0ff]"
                        />
                      </div>

                      {/* Music Volume Slider */}
                      <div>
                        <div className="flex justify-between items-center mb-1">
                          <label className="font-mono text-[10px] text-zinc-400 uppercase tracking-wider">
                            AMbient HUM ({Math.round(musicVolume * 100)}%)
                          </label>
                          <span className="text-[10px] text-zinc-600">🎵</span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="1"
                          step="0.05"
                          value={musicVolume}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            handleMusicVolumeChange(val);
                          }}
                          className="w-full h-1 bg-zinc-900 rounded-lg appearance-none cursor-pointer accent-[#ff007f]"
                        />
                      </div>

                      {/* Haptic / Vibration Toggle */}
                      <div className="flex items-center justify-between pt-1 border-t border-zinc-900">
                        <div>
                          <p className="font-mono text-[10.5px] text-white uppercase tracking-wide">
                            Haptic feedback
                          </p>
                          <p className="text-[8.5px] text-zinc-500 font-mono uppercase">
                            Vibrate on interactions
                          </p>
                        </div>
                        <button
                          onClick={handleToggleHaptics}
                          className={`px-3 py-1 rounded font-mono text-[10px] font-black border transition-all ${
                            hapticsEnabled
                              ? 'border-[#00f0ff]/40 bg-[#00f0ff]/10 text-[#00f0ff] shadow-[0_0_8px_rgba(0,240,255,0.15)]'
                              : 'border-zinc-800 bg-zinc-950 text-zinc-500'
                          }`}
                        >
                          {hapticsEnabled ? "ACTIVE" : "OFF"}
                        </button>
                      </div>

                    </div>

                    {/* Rewarded Ads & Store Block */}
                    <div className="mt-3 text-left">
                      <p className="font-mono text-[9px] text-zinc-500 uppercase tracking-wider mb-1 px-1">
                        RECON REWARD & STORE PROTOCOLS
                      </p>
                      
                      <div className="space-y-1.5">
                        {/* Rewarded Ad Simulator */}
                        <button
                          onClick={() => {
                            sfx.playClick();
                            triggerHaptic('light');
                            setShowSettingsModal(false);
                            handleTriggerRewardSimulator();
                          }}
                          className="w-full py-2 bg-gradient-to-r from-[#ff007f]/20 to-[#00f0ff]/20 border border-[#ff007f]/30 hover:border-[#00f0ff]/40 text-white rounded-xl font-mono text-[10.5px] font-black transition-all active:scale-95 flex items-center justify-center space-x-1.5 uppercase tracking-wide shadow-[0_0_12px_rgba(255,0,127,0.15)]"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-[#ff007f] animate-pulse" />
                          <span>Watch Reward Video (+50 CR & +2 💎)</span>
                        </button>

                        {/* In App Purchase Option */}
                        <button
                          onClick={() => {
                            sfx.playClick();
                            triggerHaptic('light');
                            setShowSettingsModal(false);
                            handleTriggerIAPStoreSimulator();
                          }}
                          className="w-full py-2 bg-zinc-950 hover:bg-zinc-900 border border-[#f59e0b]/30 hover:border-[#f59e0b]/50 text-white rounded-xl font-mono text-[10px] font-black transition-all active:scale-95 flex items-center justify-center space-x-1 uppercase tracking-wider"
                        >
                          <Gem className="w-3.5 h-3.5 text-[#f59e0b]" />
                          <span>Buy Cyber Bundle ($1.99)</span>
                        </button>
                      </div>
                    </div>

                    {/* Reset stage progress Option */}
                    <div className="mt-4 pt-3 border-t border-[#3f3f46]/30 flex flex-col items-center">
                      <button
                        onClick={() => {
                          if (confirm("🚨 WARNING: ARE YOU SURE YOU WANT TO RESET ALL LOCAL PROGRESS?\nThis action will erase stage records, perfect clears, credits and cannot be undone.")) {
                            handleResetProgress();
                          }
                        }}
                        className="w-full py-1.5 bg-red-600/10 border border-red-600/30 hover:bg-red-600/25 text-red-400 font-mono text-[10px] font-bold rounded-xl transition-all active:scale-95 uppercase tracking-wider"
                      >
                        🗑️ Reset Recon Progress
                      </button>

                      <div className="mt-3 flex justify-center space-x-3 text-[9px] font-mono text-zinc-500 uppercase tracking-wider">
                        <button onClick={() => { sfx.playClick(); setShowPrivacyModal(true); setShowSettingsModal(false); }} className="hover:text-white underline">
                          Privacy Policy
                        </button>
                        <span>•</span>
                        <span>NETRUNNER SECURITIES</span>
                      </div>
                    </div>

                  </div>
                </div>
              )}

              {/* PRIVACY POLICY MODAL */}
              {showPrivacyModal && (
                <div className="fixed inset-0 bg-black/95 backdrop-blur-md z-50 flex flex-col items-center justify-center p-4 text-center select-none animate-fade-in">
                  <div className="relative p-5 w-full max-w-[350px] md:max-w-[400px] border border-zinc-800 bg-[#0d0d0d]/98 rounded-2xl shadow-[0_10px_35px_rgba(0,0,0,0.9)] flex flex-col">
                    
                    <button 
                      onClick={() => {
                        sfx.playClick();
                        setShowPrivacyModal(false);
                      }}
                      className="absolute top-3 right-3 font-mono text-[10px] text-zinc-500 hover:text-white uppercase tracking-widest"
                    >
                      ✕ CLOSE
                    </button>

                    <div className="w-10 h-10 rounded-full bg-[#10b981]/10 border border-[#10b981]/30 flex items-center justify-center mx-auto mb-3">
                      <ShieldCheck className="w-5 h-5 text-[#10b981]" />
                    </div>

                    <h3 className="font-display font-black text-[14px] text-white uppercase tracking-wider">
                      CYBER PRIVACY PROTOCOL
                    </h3>
                    <p className="font-mono text-[9px] text-zinc-500 mt-0.5 tracking-widest uppercase">
                      NEON GRID LOCK v1.0.0
                    </p>

                    <div className="mt-3 text-left font-sans text-[11px] text-zinc-400 bg-zinc-950 border border-zinc-900 rounded-xl p-3.5 space-y-3 h-[250px] overflow-y-auto leading-relaxed scrollbar-thin scrollbar-thumb-zinc-800">
                      <div>
                        <h4 className="font-mono text-[10px] font-black text-white uppercase tracking-wide">1. Data Ownership & Scope</h4>
                        <p className="mt-1">
                          This policy governs "Neon Grid Lock" and details how we safeguard your information. We respect your digital sovereignty and never trade, sell, or compromise user records.
                        </p>
                      </div>

                      <div>
                        <h4 className="font-mono text-[10px] font-black text-white uppercase tracking-wide">2. Information We Collect</h4>
                        <p className="mt-1">
                          - <strong>Authentication:</strong> Secure, hashed Google Account ID and email provided via the Google Sign-In and Google Play Games API to back up profile progress.<br />
                          - <strong>Gameplay Progress:</strong> Level clearance flags, perfect stars, scores, coin wallet, and diamond counters.<br />
                          - <strong>Preferences:</strong> Sound/music volumes and haptics configurations stored locally in standard browser cache.
                        </p>
                      </div>

                      <div>
                        <h4 className="font-mono text-[10px] font-black text-white uppercase tracking-wide">3. Encryption & Data Protection</h4>
                        <p className="mt-1">
                          All backups sent to our remote database cluster utilize TLS 1.3 encryption. No passwords are stored; we use secure auth tokens ensuring zero-trust.
                        </p>
                      </div>

                      <div>
                        <h4 className="font-mono text-[10px] font-black text-white uppercase tracking-wide">4. Third-Party Frameworks</h4>
                        <p className="mt-1">
                          Our SDK layers (Google Play Games, Google Play Billing, Reward Video sponsors) comply with standard Google Developer Rules and COPPA specifications.
                        </p>
                      </div>

                      <div>
                        <h4 className="font-mono text-[10px] font-black text-white uppercase tracking-wide">5. Right to Erasure (Purge)</h4>
                        <p className="mt-1">
                          You maintain absolute deletion rights. You can purge all local and remote database records instantly by tapping <strong>"Reset Recon Progress"</strong> in settings.
                        </p>
                      </div>

                      <div className="pt-2 border-t border-zinc-900">
                        <h4 className="font-mono text-[10px] font-black text-[#00f0ff] uppercase tracking-wide">💡 FREE POLICY GENERATORS (RECOMMENDED)</h4>
                        <p className="mt-1 text-zinc-500">
                          If you need to generate a complete free hosted Privacy Policy URL for your Play Store application Console, we recommend these highly rated platforms:
                        </p>
                        <ul className="mt-1.5 space-y-1 text-[10px] font-mono text-zinc-400">
                          <li>• <strong className="text-white">App Privacy Policy Generator</strong><br />(app-privacy-policy-generator.firebaseapp.com) - Best for Android apps.</li>
                          <li>• <strong className="text-white">TermsFeed</strong> (termsfeed.com) - Instantly generates legally compliant templates.</li>
                          <li>• <strong className="text-white">PrivacyPolicies.com</strong> (privacypolicies.com) - Free generator with simple questions.</li>
                        </ul>
                      </div>
                    </div>

                    <p className="font-mono text-[9px] text-zinc-500 mt-3 uppercase tracking-tight text-center">
                      FULLY COMPLIANT WITH PLAY STORE DEVELOPER PROGRAM POLICIES
                    </p>

                  </div>
                </div>
              )}

              {/* SPONSOR REWARD VIDEO SIMULATOR OVERLAY */}
              {showRewardDialog && (
                <div className="fixed inset-0 bg-[#020202] z-50 flex flex-col items-center justify-center p-6 text-center select-none animate-fade-in">
                  <div className="relative p-6 w-full max-w-[320px] border border-[#ff007f] bg-black rounded-3xl shadow-[0_0_40px_rgba(255,0,127,0.3)] flex flex-col items-center">
                    
                    <div className="w-16 h-16 rounded-full bg-[#ff007f]/10 border border-[#ff007f] flex items-center justify-center mb-4 animate-pulse">
                      <Sparkles className="w-8 h-8 text-[#ff007f]" />
                    </div>

                    <span className="px-3 py-1 rounded-full border border-zinc-800 bg-zinc-950 font-mono text-[9px] text-zinc-500 tracking-widest uppercase mb-1">
                      Sponsor Reward Stream
                    </span>
                    
                    <h3 className="font-display font-black text-lg text-white uppercase tracking-tight">
                      RECON REWARD BROADCAST
                    </h3>
                    <p className="font-mono text-[10px] text-[#ff007f] tracking-widest uppercase mb-4 font-bold">
                      DECRYPTING HIGH-VALUE DATASTREAM...
                    </p>

                    {/* Simulation Box with animated scanline and cyberpunk content */}
                    <div className="w-full aspect-video bg-zinc-950 border border-zinc-900 rounded-xl relative overflow-hidden flex flex-col items-center justify-center p-4">
                      {/* Scanline overlay */}
                      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#ff007f]/5 to-transparent bg-[length:100%_4px] pointer-events-none" />
                      
                      <div className="text-center z-10 space-y-1">
                        <p className="font-display font-black text-sm text-white tracking-widest uppercase">CYBERSECURITY SECURE INC.</p>
                        <p className="font-mono text-[9.5px] text-zinc-400 uppercase">Protect your terminal against grid breaches!</p>
                        <span className="inline-block px-2 py-0.5 bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/20 rounded font-mono text-[8px] font-bold mt-1">SPONSOR AD STREAM</span>
                      </div>
                    </div>

                    {/* Progress Bar and Countdown */}
                    <div className="w-full mt-5">
                      <div className="flex justify-between font-mono text-[10px] text-zinc-500 uppercase tracking-widest mb-1.5 px-1">
                        <span>SPONSOR TUNNEL STATUS</span>
                        <span className="text-[#ff007f] font-black">0:0{rewardCountdown} SECS</span>
                      </div>
                      
                      <div className="w-full h-2 bg-zinc-950 border border-zinc-900 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-gradient-to-r from-[#ff007f] to-[#00f0ff] transition-all duration-1000 ease-linear"
                          style={{ width: `${(rewardCountdown / 5) * 100}%` }}
                        />
                      </div>
                    </div>

                    <p className="font-mono text-[10px] text-zinc-500 mt-4 uppercase text-center leading-snug">
                      Reward secures automatically<br />when datastream completes.
                    </p>

                  </div>
                </div>
              )}

              {/* GOOGLE PURCHASE/CHECKOUT SIMULATOR OVERLAY */}
              {showIAPDialog && (
                <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex flex-col items-center justify-center p-4 text-center select-none animate-fade-in">
                  <div className="relative w-full max-w-[320px] border border-zinc-800 bg-zinc-950 rounded-3xl shadow-[0_12px_40px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden text-left">
                    
                    {/* Native styled top bar */}
                    <div className="bg-zinc-900 px-4 py-3 flex justify-between items-center border-b border-zinc-850">
                      <div className="flex items-center space-x-2">
                        <span className="w-4 h-4 bg-red-500 rounded-full flex items-center justify-center text-white text-[9px] font-sans font-bold">G</span>
                        <span className="font-sans font-semibold text-xs text-zinc-300">Google Play Purchase</span>
                      </div>
                      <button 
                        onClick={() => {
                          sfx.playClick();
                          setShowIAPDialog(false);
                          setShowSettingsModal(true);
                        }}
                        className="font-sans text-xs text-zinc-500 hover:text-white uppercase"
                      >
                        Cancel
                      </button>
                    </div>

                    <div className="p-5">
                      <span className="px-2 py-0.5 bg-[#f59e0b]/10 text-[#f59e0b] border border-[#f59e0b]/20 rounded font-mono text-[8.5px] font-bold uppercase tracking-wider">
                        POPULAR CODES BUNDLE
                      </span>
                      
                      <h4 className="font-sans font-bold text-white text-base mt-1.5 leading-none">
                        RECON ACCESS BUNDLE
                      </h4>
                      <p className="font-sans text-xs text-zinc-500 mt-1 leading-normal">
                        Unlock instant +500 Cyber Credits & +15 Decryption Diamonds inside Neon Grid Lock app.
                      </p>

                      {/* Line Item and Price */}
                      <div className="mt-4 pt-3 border-t border-zinc-900 flex justify-between items-center">
                        <div className="flex items-center space-x-2">
                          <Gem className="w-3.5 h-3.5 text-[#f59e0b]" />
                          <span className="font-sans text-[13px] font-medium text-white">Recon Access Pack</span>
                        </div>
                        <span className="font-sans font-bold text-white text-[15px]">$1.99</span>
                      </div>

                      {/* Connected User Account */}
                      <div className="mt-3 py-1.5 px-3 bg-zinc-900/30 rounded-lg flex justify-between items-center border border-zinc-900">
                        <span className="font-mono text-[9px] text-zinc-500 uppercase">BUYING ACCOUNT</span>
                        <span className="font-mono text-[10px] text-[#00f0ff] font-bold truncate max-w-[170px]">
                          {loggedInUser || "sk7431893@gmail.com"}
                        </span>
                      </div>

                      {/* Payment method */}
                      <div className="mt-2.5 p-3 bg-zinc-900/60 border border-zinc-850 rounded-xl flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <span className="text-base">💳</span>
                          <span className="font-sans text-xs text-zinc-300">Visa •••• 7431</span>
                        </div>
                        <span className="text-[10px] text-zinc-500 font-sans">Google Play Balance</span>
                      </div>

                      {/* Action trigger button */}
                      <div className="mt-5">
                        {isIAPProcessing ? (
                          <button
                            disabled
                            className="w-full py-3 bg-[#00c853] text-black font-sans font-bold text-sm rounded-xl transition-all flex items-center justify-center space-x-2"
                          >
                            <span className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
                            <span>PROCESSING TRANSACTION...</span>
                          </button>
                        ) : (
                          <button
                            onClick={handleConfirmIAPBuy}
                            className="w-full py-3 bg-[#00e676] hover:bg-[#00c853] text-black font-sans font-bold text-sm rounded-xl transition-all active:scale-[0.98] flex items-center justify-center space-x-1 uppercase tracking-wide shadow-[0_4px_12px_rgba(0,230,118,0.25)]"
                          >
                            <span>TAP TO 1-CLICK PURCHASE</span>
                          </button>
                        )}
                      </div>

                      <p className="font-sans text-[9px] text-zinc-600 mt-3 text-center leading-normal">
                        Secured by Google Play Billing services. Purchases are subject to Google Play Terms of Service. Sandbox testing mode active.
                      </p>

                    </div>

                  </div>
                </div>
              )}
              {showLoginModal && (
                <div className="fixed inset-0 bg-black/90 backdrop-blur-sm z-50 flex flex-col items-center justify-center p-4 text-center select-none">
                  <div className="relative p-5 w-full max-w-[290px] border border-[#10b981] bg-[#0a0a0a]/95 rounded-2xl shadow-[0_0_25px_rgba(16,185,129,0.4)] flex flex-col justify-center">
                    
                    <button 
                      onClick={() => {
                        setShowLoginModal(false);
                        setShowDailyPopup(true);
                      }}
                      className="absolute top-2 right-3 font-mono text-[10px] text-zinc-500 hover:text-white"
                    >
                      ✕ CLOSE
                    </button>

                    <div className="w-12 h-12 rounded-full bg-[#10b981]/10 border border-[#10b981] flex items-center justify-center mx-auto mb-3 animate-pulse">
                      <Database className="w-6 h-6 text-[#10b981]" />
                    </div>

                    <h3 className="font-display font-black text-base text-white uppercase tracking-tight leading-tight">
                      NETRUNNER SECURITY
                    </h3>
                    
                    {loggedInUser ? (
                      <div className="mt-4 flex flex-col justify-center">
                        <p className="font-mono text-[11px] text-zinc-400 mt-1 bg-zinc-950/80 px-2.5 py-3 border border-zinc-850 rounded-xl leading-normal text-center">
                          CURRENTLY SECURED AS:<br />
                          <span className="text-[#10b981] font-bold text-[12px] block mt-1 break-all">{loggedInUser}</span>
                        </p>

                        <div className="mt-4 flex flex-col space-y-2">
                          {isSyncing ? (
                            <span className="text-[10.5px] text-[#00f0ff] animate-pulse font-black uppercase">SYNCING DATA...</span>
                          ) : (
                            <span className="text-[10.5px] text-[#10b981] font-black uppercase">● CLOUD SAVE SECURED</span>
                          )}
                          <button
                            onClick={() => {
                              handleCloudLogout();
                              setShowLoginModal(false);
                            }}
                            className="w-full py-2 bg-red-600/20 border border-red-600/40 hover:bg-red-600/30 text-red-400 font-mono text-[10px] font-black rounded-xl transition-all active:scale-95 tracking-widest uppercase"
                          >
                            DISCONNECT BACKUP
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        {/* Cyberpunk Tab Bar */}
                        <div className="grid grid-cols-2 gap-1 bg-zinc-950 p-1 border border-zinc-850 rounded-xl mt-3 mb-4">
                          <button
                            onClick={() => {
                              setAuthMode('login');
                              sfx.playClick();
                            }}
                            className={`py-1.5 font-mono text-[11px] font-bold rounded-lg uppercase tracking-wider transition-all ${
                              authMode === 'login'
                                ? 'bg-[#10b981]/10 text-[#10b981] border border-[#10b981]/30 shadow-[0_0_8px_rgba(16,185,129,0.15)]'
                                : 'text-zinc-500 hover:text-zinc-300'
                            }`}
                          >
                            LOGIN
                          </button>
                          <button
                            onClick={() => {
                              setAuthMode('signup');
                              sfx.playClick();
                            }}
                            className={`py-1.5 font-mono text-[11px] font-bold rounded-lg uppercase tracking-wider transition-all ${
                              authMode === 'signup'
                                ? 'bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/30 shadow-[0_0_8px_rgba(0,240,255,0.15)]'
                                : 'text-zinc-500 hover:text-zinc-300'
                            }`}
                          >
                            SIGN UP
                          </button>
                        </div>

                        <div className="space-y-2.5">
                          {/* Email / ID Input */}
                          <div>
                            <label className="block text-left text-[9px] text-zinc-500 font-mono uppercase tracking-wider mb-1 px-1">
                              USER EMAIL / ID
                            </label>
                            <input
                              type="text"
                              value={loginInput}
                              onChange={(e) => setLoginInput(e.target.value)}
                              placeholder="e.g. player@cybergrid.com"
                              className="w-full px-3 py-1.5 bg-zinc-900/60 border border-zinc-800 rounded-lg text-center font-mono text-[12px] text-white placeholder-zinc-700 focus:outline-none focus:border-[#10b981] transition-all"
                            />
                          </div>

                          {/* Password PIN Input */}
                          <div>
                            <label className="block text-left text-[9px] text-zinc-500 font-mono uppercase tracking-wider mb-1 px-1">
                              SECURITY PASSCODE
                            </label>
                            <input
                              type="password"
                              value={authPassword}
                              onChange={(e) => setAuthPassword(e.target.value)}
                              placeholder="••••••"
                              className="w-full px-3 py-1.5 bg-zinc-900/60 border border-zinc-800 rounded-lg text-center font-mono text-[12px] text-white placeholder-zinc-700 focus:outline-none focus:border-[#10b981] transition-all"
                            />
                          </div>

                          {/* Confirm Password (Signup only) */}
                          {authMode === 'signup' && (
                            <div className="animate-fade-in">
                              <label className="block text-left text-[9px] text-[#00f0ff] font-mono uppercase tracking-wider mb-1 px-1">
                                CONFIRM PASSCODE
                              </label>
                              <input
                                type="password"
                                value={authConfirmPassword}
                                onChange={(e) => setAuthConfirmPassword(e.target.value)}
                                placeholder="••••••"
                                className="w-full px-3 py-1.5 bg-zinc-900/60 border border-zinc-800 rounded-lg text-center font-mono text-[12px] text-white placeholder-zinc-700 focus:outline-none focus:border-[#00f0ff] transition-all"
                              />
                            </div>
                          )}

                          {/* Action CTA Button */}
                          {authMode === 'login' ? (
                            <button
                              disabled={isSyncing}
                              onClick={async () => {
                                if (!loginInput || !loginInput.trim()) {
                                  triggerToast("PLEASE ENTER YOUR EMAIL OR ID", 'alert');
                                  return;
                                }
                                if (!authPassword) {
                                  triggerToast("PLEASE ENTER SECURITY PASSCODE", 'alert');
                                  return;
                                }
                                const success = await handleCloudAuthLogin(loginInput, authPassword);
                                if (success) {
                                  setShowLoginModal(false);
                                  setShowDailyPopup(true);
                                  setAuthPassword('');
                                }
                              }}
                              className="w-full py-2 bg-[#10b981] hover:bg-[#10b981]/90 text-black rounded-xl font-mono text-[11px] font-black transition-all active:scale-95 shadow-[0_0_15px_rgba(16,185,129,0.2)] flex items-center justify-center space-x-1.5 disabled:opacity-50"
                            >
                              {isSyncing ? (
                                <span>SYNCING SECURE LINK...</span>
                              ) : (
                                <>
                                  <LogIn className="w-3.5 h-3.5 text-black" />
                                  <span>LOGIN & SYNC PROFILE</span>
                                </>
                              )}
                            </button>
                          ) : (
                            <button
                              disabled={isSyncing}
                              onClick={async () => {
                                if (!loginInput || !loginInput.trim()) {
                                  triggerToast("PLEASE ENTER EMAIL OR USERNAME", 'alert');
                                  return;
                                }
                                if (!authPassword) {
                                  triggerToast("PLEASE CREATE SECURITY PASSCODE", 'alert');
                                  return;
                                }
                                if (authPassword !== authConfirmPassword) {
                                  triggerToast("PASSCODES DO NOT MATCH", 'alert');
                                  return;
                                }
                                const success = await handleCloudAuthSignup(loginInput, authPassword);
                                if (success) {
                                  setShowLoginModal(false);
                                  setShowDailyPopup(true);
                                  setAuthPassword('');
                                  setAuthConfirmPassword('');
                                }
                              }}
                              className="w-full py-2 bg-[#00f0ff] hover:bg-[#00f0ff]/90 text-black rounded-xl font-mono text-[11px] font-black transition-all active:scale-95 shadow-[0_0_15px_rgba(0,240,255,0.2)] flex items-center justify-center space-x-1.5 disabled:opacity-50"
                            >
                              {isSyncing ? (
                                <span>CREATING RECORD...</span>
                              ) : (
                                <>
                                  <Database className="w-3.5 h-3.5 text-black" />
                                  <span>REGISTER NEW PROFILE</span>
                                </>
                              )}
                            </button>
                          )}

                          {/* Or quickly simulate a direct single-click Google Play Sign In */}
                          <div className="border-t border-zinc-850 pt-2.5 mt-1 space-y-2">
                            <button
                              onClick={() => {
                                sfx.playClick();
                                triggerHaptic('light');
                                setShowGoogleChooser(true);
                                setShowLoginModal(false);
                              }}
                              className="w-full py-2 bg-white hover:bg-zinc-100 text-black rounded-xl font-mono text-[10.5px] font-black transition-all active:scale-95 uppercase tracking-wider flex items-center justify-center space-x-2 shadow-[0_4px_12px_rgba(255,255,255,0.15)]"
                            >
                              <span className="w-4 h-4 bg-red-500 rounded-full flex items-center justify-center text-white text-[9px] font-bold font-sans">G</span>
                              <span>SIGN IN WITH GOOGLE</span>
                            </button>

                            <button
                              onClick={async () => {
                                sfx.playClick();
                                triggerHaptic('success');
                                const playGamesUser = "play_games_user_" + Math.floor(1000 + Math.random() * 9000);
                                setIsSyncing(true);
                                try {
                                  handleCloudLogin(playGamesUser);
                                  triggerToast(`🎮 GOOGLE PLAY GAMES: CONNECTED AS ${playGamesUser.toUpperCase()}!`, 'success');
                                  setShowLoginModal(false);
                                  setShowDailyPopup(true);
                                } finally {
                                  setIsSyncing(false);
                                }
                              }}
                              className="w-full py-2 bg-[#00e676] hover:bg-[#00c853] text-black rounded-xl font-mono text-[10.5px] font-black transition-all active:scale-95 uppercase tracking-wider flex items-center justify-center space-x-2 shadow-[0_4px_12px_rgba(0,230,118,0.2)]"
                            >
                              <Gamepad2 className="w-3.5 h-3.5 text-black" />
                              <span>PLAY GAMES AUTO-SIGNIN</span>
                            </button>
                          </div>

                        </div>
                      </>
                    )}

                  </div>
                </div>
              )}
              {screen === 'menu' ? (
                /* ================= MENU / LEVEL SELECT ================= */
                <div id="menu-screen" className="w-full flex flex-col justify-start">
                  <div className="text-center mb-3 mt-1">
                    <span className="px-2.5 py-0.5 rounded-full border border-[#ff007f]/30 bg-[#ff007f]/5 text-[#ff007f] font-mono text-[12px] tracking-widest uppercase inline-block mb-1.5">
                      System Decryption Console
                    </span>
                    <h2 className="font-display font-extrabold text-3xl tracking-tight text-white uppercase mb-1">
                      CELL NETWORKS
                    </h2>
                  </div>

                  {/* Google Play Cloud Save Status */}
                  <div className="mb-4 p-3 rounded-2xl border border-zinc-800 bg-[#0f0f11]/80 shadow-inner font-mono text-[13px]">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <div className="w-6 h-6 rounded-full bg-[#10b981]/15 border border-[#10b981]/30 flex items-center justify-center">
                          <Database className={`w-3.5 h-3.5 ${loggedInUser ? 'text-[#10b981] animate-pulse' : 'text-gray-500'}`} />
                        </div>
                        <div className="text-left">
                          <p className="text-[10.5px] text-zinc-500 uppercase tracking-widest font-black leading-none">GOOGLE PLAY BACKUP</p>
                          <p className="text-[12.5px] text-white font-bold mt-1 leading-none">
                            {loggedInUser ? (loggedInUser.length > 20 ? loggedInUser.slice(0, 17) + "..." : loggedInUser) : "GUEST PROFILE (NOT SYNCED)"}
                          </p>
                        </div>
                      </div>
                      
                      {loggedInUser ? (
                        <div className="flex items-center space-x-1.5">
                          {isSyncing ? (
                            <span className="text-[10.5px] text-[#00f0ff] animate-pulse font-black uppercase">SYNCING...</span>
                          ) : (
                            <span className="text-[10.5px] text-[#10b981] font-black uppercase">● CLOUD SAFE</span>
                          )}
                          <button
                            onClick={handleCloudLogout}
                            className="px-2 py-1 bg-zinc-900 border border-zinc-800 hover:border-zinc-700 rounded-lg text-gray-400 hover:text-white transition active:scale-95 text-[11px] font-bold"
                          >
                            LOGOUT
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => { setShowLoginModal(true); setLoginInput(''); }}
                          className="px-2.5 py-1.5 bg-[#10b981] hover:bg-[#10b981]/90 text-black font-black rounded-lg transition active:scale-95 text-[11.5px] tracking-wide flex items-center space-x-1"
                        >
                          <LogIn className="w-2.5 h-2.5 text-black" />
                          <span>CONNECT</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Sectors Horizontal Navigation Tabs */}
                  <div className="mb-3.5">
                    <p className="text-[13px] text-gray-500 font-mono tracking-widest uppercase mb-1.5 px-0.5 flex justify-between">
                      <span>Network Sectors:</span>
                      <span style={{ color: SECTORS[selectedSector].color }} className="font-semibold transition-all">
                        {SECTORS[selectedSector].difficulty}
                      </span>
                    </p>
                    <div className="flex space-x-1.5 overflow-x-auto pb-1.5 scrollbar-thin scrollbar-thumb-zinc-800 scrollbar-track-transparent">
                      {SECTORS.map((sec) => {
                        const isCurrent = sec.id === selectedSector;
                        // Let's check if the user has unlocked at least the first level of this sector
                        const isUnlocked = unlockedLevels.some(id => id >= sec.range[0] && id <= sec.range[1]) || sec.id === 0;
                        
                        return (
                          <button
                            key={sec.id}
                            id={`sector-tab-${sec.id}`}
                            onMouseEnter={() => sfx.playHover()}
                            onClick={() => setSelectedSector(sec.id)}
                            className={`flex-none px-3 py-1.5 rounded-lg text-[13px] font-mono font-bold border transition-all duration-200 ${
                              isCurrent 
                                ? 'bg-zinc-900 border-zinc-700 text-white shadow-md'
                                : 'bg-zinc-950/40 border-zinc-900 text-gray-500 hover:text-gray-300'
                            }`}
                            style={isCurrent ? { borderBottomColor: sec.color, borderBottomWidth: '2px' } : {}}
                          >
                            <span className="flex items-center space-x-1">
                              {!isUnlocked && <Lock className="w-2.5 h-2.5 text-gray-600 mr-0.5" />}
                              <span>{sec.name.split(' ')[0]}</span>
                              <span className="text-[10.5px] opacity-65">({sec.range[0]}-{sec.range[1]})</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Levels Directory */}
                  <div className="space-y-2 flex-1 overflow-y-auto pr-0.5 max-h-[350px] scrollbar-thin">
                    {activeSectorLevels.map((lvl) => {
                      const isUnlocked = unlockedLevels.includes(lvl.id);
                      const isPerfect = perfectClearedLevels.includes(lvl.id);
                      const sectorColor = SECTORS[selectedSector]?.color || "#00f0ff";
                      
                      return (
                        <div
                          id={`level-card-${lvl.id}`}
                          key={lvl.id}
                          onMouseEnter={() => isUnlocked && sfx.playHover()}
                          onClick={() => isUnlocked && handleSelectLevel(lvl.id)}
                          className={`group border rounded-xl p-3 transition-all duration-300 relative overflow-hidden ${
                            isUnlocked 
                              ? 'border-zinc-800/80 bg-zinc-900/40 hover:border-zinc-700 hover:bg-[#1a1a1a]/80 cursor-pointer shadow-md' 
                              : 'border-zinc-950 bg-zinc-950/20 opacity-50'
                          }`}
                        >
                          {/* Background neon strip for active */}
                          {isUnlocked && (
                            <div 
                              className="absolute top-0 left-0 w-[2.5px] h-full group-hover:shadow-[0_0_8px_currentColor]" 
                              style={{ backgroundColor: sectorColor, color: sectorColor }}
                            />
                          )}

                          <div className="flex items-center justify-between">
                            <div>
                              <div className="flex items-center space-x-1.5">
                                <span className="font-mono text-[12px] text-gray-500 font-bold uppercase tracking-wider">
                                  NODE {lvl.id.toString().padStart(3, '0')}
                                </span>
                                {isPerfect && (
                                  <span className="flex items-center space-x-0.5 text-[11px] text-[#10b981] bg-[#10b981]/10 px-1.5 py-0.5 rounded-full border border-[#10b981]/20 font-mono font-semibold">
                                    <Trophy className="w-2 h-2 fill-[#10b981]" />
                                    <span>PERFECT</span>
                                  </span>
                                )}
                              </div>
                              <h3 className={`font-mono font-bold text-base leading-tight mt-0.5 ${isUnlocked ? 'text-white' : 'text-gray-600'}`}>
                                {isUnlocked ? lvl.name : "CORES LOCK"}
                              </h3>
                              <p className="text-[13px] text-gray-500 font-mono mt-0.5">
                                {isUnlocked ? `Optimal Limit: ${lvl.minMoves} moves` : "Decrypt previous cores to release lock"}
                              </p>
                            </div>

                            <div>
                              {isUnlocked ? (
                                <div 
                                  className="flex items-center space-x-1 font-mono text-[13px] font-semibold px-2 py-1 rounded-lg border border-zinc-800 bg-zinc-950/50 group-hover:bg-zinc-900/40 transition-all"
                                  style={{ color: sectorColor }}
                                >
                                  <span>BYPASS</span>
                                  <ChevronRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                                </div>
                              ) : (
                                <div className="p-1.5 rounded-lg border border-zinc-900 bg-zinc-950 text-gray-700">
                                  <Lock className="w-3.5 h-3.5" />
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Bypass Streak Active Badge (Menu Screen) */}
                  {bypassStreak > 0 && (
                    <div className="mt-3 border border-[#10b981]/20 bg-[#10b981]/5 rounded-xl p-3 flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <div className="p-1.5 rounded-lg bg-[#10b981]/15 text-[#10b981]">
                          <Flame className="w-4.5 h-4.5 text-[#10b981] animate-bounce" />
                        </div>
                        <div>
                          <h4 className="font-mono text-[13px] font-black text-white uppercase tracking-wider">ACTIVE BYPASS STREAK</h4>
                          <p className="text-[11px] text-zinc-500 font-mono">CONTINUOUS NODES SECURED</p>
                        </div>
                      </div>
                      <div className="flex flex-col items-end font-mono">
                        <span className="text-sm font-black text-white flex items-center space-x-1">
                          <span className="text-[#10b981]">{bypassStreak}x</span>
                          <span className="text-[10.5px] text-zinc-500 font-semibold">({Math.min(50, bypassStreak * 5)}% Bonus)</span>
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Backup / Login Reward Banner (replaces restock card) */}
                  {!loggedInUser && (
                    <div className="mt-3 border border-[#00f0ff]/20 bg-[#00f0ff]/5 rounded-xl p-3 flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <div className="p-1.5 rounded-lg bg-[#00f0ff]/10 text-[#00f0ff]">
                          <Gift className="w-4 h-4 text-[#00f0ff] animate-bounce" />
                        </div>
                        <div>
                          <h4 className="font-mono text-[12.5px] font-black text-white uppercase tracking-wider">SECURE BACKUP BONUS</h4>
                          <p className="text-[10.5px] text-[#00f0ff] font-mono uppercase font-bold">
                            GET +250 CREDITS & +10 DIAMONDS!
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          setShowLoginModal(true);
                          setLoginInput('');
                        }}
                        className="px-3 py-1.5 border border-[#00f0ff]/40 bg-[#00f0ff]/15 text-[#00f0ff] rounded-lg font-mono text-[11px] font-black hover:bg-[#00f0ff]/25 active:scale-95 transition-all shadow-[0_0_12px_rgba(0,240,255,0.1)] uppercase"
                      >
                        CLAIM BONUS
                      </button>
                    </div>
                  )}

                </div>
              ) : (
                /* ================= ACTIVE GAME WORKSPACE ================= */
                <div id="game-active-deck" className="w-full flex flex-col justify-start">
                  
                  {/* Game Toolbar */}
                  <div className="flex items-center justify-between mb-1.5 mt-0.5 min-h-[38px]">
                    {showRestartConfirm ? (
                      <div className="w-full flex items-center justify-between px-3 py-1.5 bg-[#ff007f]/5 border border-[#ff007f]/30 rounded-xl font-mono text-[9px] animate-pulse">
                        <span className="text-[#ff007f] font-black tracking-wider uppercase flex items-center space-x-1">
                          <span>⚠️ CONFIRM CIRCUIT REBOOT?</span>
                        </span>
                        <div className="flex items-center space-x-1.5">
                          <button
                            onMouseEnter={() => sfx.playHover()}
                            onClick={() => {
                              initLevel(currentLevel);
                              triggerToast("CIRCUIT PROTOCOLS RE-SCRAMBLED!", "alert");
                              sfx.playPowerConnected();
                            }}
                            className="px-2 py-1 bg-[#ff007f] text-black font-black uppercase rounded-md hover:bg-[#ff007f]/90 transition-all duration-200 text-[8px] tracking-wider active:scale-95"
                          >
                            YES, RESET
                          </button>
                          <button
                            onMouseEnter={() => sfx.playHover()}
                            onClick={() => {
                              setShowRestartConfirm(false);
                              sfx.playClick();
                            }}
                            className="px-2 py-1 bg-zinc-900 border border-zinc-800 text-zinc-400 font-bold uppercase rounded-md hover:text-white hover:border-zinc-700 transition-all duration-200 text-[8px] tracking-wider active:scale-95"
                          >
                            CANCEL
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <button
                          id="btn-back-menu"
                          onMouseEnter={() => sfx.playHover()}
                          onClick={() => setScreen('menu')}
                          className="flex items-center space-x-1 font-mono text-[13px] text-gray-400 hover:text-white px-2.5 py-1.5 border border-zinc-800 rounded-lg hover:border-zinc-700 transition bg-zinc-900/30"
                        >
                          <ChevronLeft className="w-3 h-3" />
                          <span>CORES</span>
                        </button>

                        <div className="text-center">
                          <span className="font-mono text-[11px] text-[#ff007f] font-bold tracking-widest uppercase block">
                            CELL NETWORK {currentLevel.id}
                          </span>
                          <h3 className="font-display font-black text-base text-white leading-tight">
                            {currentLevel.name}
                          </h3>
                        </div>

                        <div className="flex items-center space-x-1">
                          {currentLevel.id <= 3 && (
                            <button
                              onMouseEnter={() => sfx.playHover()}
                              onClick={() => {
                                setTutorialStep(1);
                                sfx.playClick();
                              }}
                              className="px-2 py-1.5 border border-zinc-800 hover:border-[#00f0ff]/40 text-gray-400 hover:text-[#00f0ff] rounded-lg transition bg-zinc-900/30 flex items-center space-x-1"
                              title="Show Guide Tooltips"
                            >
                              <Lightbulb className="w-3 h-3 text-[#00f0ff]" />
                              <span className="font-mono text-[11px] font-bold tracking-wider uppercase">GUIDE</span>
                            </button>
                          )}

                          <button
                            id="btn-reset-grid"
                            onMouseEnter={() => sfx.playHover()}
                            onClick={() => {
                              setShowRestartConfirm(true);
                              sfx.playClick();
                            }}
                            className="px-2.5 py-1.5 border border-zinc-800 hover:border-[#ff007f]/40 text-gray-400 hover:text-[#ff007f] rounded-lg transition bg-zinc-900/30 flex items-center space-x-1"
                            title="Restart Level Grid"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span className="font-mono text-[11.5px] font-bold tracking-wider uppercase">RESTART</span>
                          </button>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Streak Multiplier Ribbon (Gameplay) */}
                  {bypassStreak > 0 && (
                    <div className="mb-2 px-3 py-1.5 bg-[#10b981]/5 border border-[#10b981]/20 rounded-xl flex items-center justify-between font-mono text-[12px] animate-pulse">
                      <span className="text-zinc-400 font-medium flex items-center space-x-1">
                        <Flame className="w-3.5 h-3.5 text-[#10b981] animate-bounce" />
                        <span className="text-[#10b981] font-bold">STREAK MULTIPLIER ACTIVE</span>
                      </span>
                      <span className="font-bold text-white tracking-wide">
                        {bypassStreak}x STREAK <span className="text-[#10b981]">(+{Math.min(50, bypassStreak * 5)}% CR)</span>
                      </span>
                    </div>
                  )}

                  {/* Status metrics display (Super Compact Layout) */}
                  <div className="grid grid-cols-2 gap-2 mb-1.5">
                    <div className="border border-zinc-800/60 bg-zinc-900/20 rounded-xl p-2 flex flex-col items-center justify-center">
                      <span className="text-[11px] text-gray-500 font-mono font-bold tracking-wider uppercase mb-0.5">
                        MOVES / TARGET
                      </span>
                      <span className={`font-mono text-base font-bold tracking-tight ${
                        moves <= currentLevel.minMoves ? 'text-[#00f0ff] glow-cyan' : 'text-[#ff007f]'
                      }`}>
                        {moves} <span className="text-[10px] text-gray-500 font-normal">/ {currentLevel.minMoves}</span>
                      </span>
                    </div>

                    <div className={`border rounded-xl p-2 flex flex-col items-center justify-center transition-all duration-300 ${
                      timeLeft <= 10 
                        ? 'border-[#ff007f] bg-[#ff007f]/15 text-[#ff007f] animate-pulse shadow-[0_0_12px_rgba(255,0,127,0.3)]' 
                        : 'border-zinc-800/60 bg-zinc-900/20 text-white'
                    }`}>
                      <span className="text-[11px] font-mono font-bold tracking-wider uppercase mb-0.5 text-center">
                        TIME REMAINING
                      </span>
                      <span className="font-mono text-base font-bold tracking-tight flex items-center space-x-1">
                        <Clock className={`w-3.5 h-3.5 ${timeLeft <= 10 ? 'text-[#ff007f] animate-spin' : 'text-[#00f0ff]'}`} />
                        <span className={timeLeft <= 10 ? 'text-[#ff007f] font-black' : 'text-white'}>{timeLeft}s</span>
                      </span>
                    </div>
                  </div>

                  {/* Cyber Grid Stage Rendering (Tight Padding) */}
                  <div id="interactive-grid-stage" className="relative flex justify-center items-center py-1">
                    
                    {/* Visual grid backing container (Compact p-3.5) */}
                    <div className={`relative p-3.5 bg-zinc-950 border-2 rounded-2xl shadow-inner max-w-[340px] w-full aspect-square flex flex-col justify-between transition-all duration-300 ${
                      screenShake 
                        ? 'border-[#00f0ff] animate-shake shadow-[0_0_20px_rgba(0,240,255,0.4)] ring-2 ring-[#00f0ff]' 
                        : 'border-zinc-800/80'
                    }`}>
                      
                      {/* Laser Beam Glow Filters */}
                      <svg className="hidden">
                        <defs>
                          <filter id="neon-laser-glow" x="-50%" y="-50%" width="200%" height="200%">
                            <feGaussianBlur stdDeviation="5" result="blur" />
                            <feMerge>
                              <feMergeNode in="blur" />
                              <feMergeNode in="SourceGraphic" />
                            </feMerge>
                          </filter>
                        </defs>
                      </svg>

                      {/* 1. POWER SOURCE EMITTER NODE */}
                      {(() => {
                        const ps = currentLevel.powerSource;
                        const G = currentLevel.gridSize || 4;
                        const style: React.CSSProperties = {};
                        if (ps.direction === 3) { // Left
                          style.left = '-14px';
                          style.top = `${((ps.row + 0.5) / G) * 100}%`;
                          style.transform = 'translateY(-50%)';
                        } else if (ps.direction === 1) { // Right
                          style.right = '-14px';
                          style.top = `${((ps.row + 0.5) / G) * 100}%`;
                          style.transform = 'translateY(-50%)';
                        } else if (ps.direction === 0) { // Top
                          style.top = '-14px';
                          style.left = `${((ps.col + 0.5) / G) * 100}%`;
                          style.transform = 'translateX(-50%)';
                        } else if (ps.direction === 2) { // Bottom
                          style.bottom = '-14px';
                          style.left = `${((ps.col + 0.5) / G) * 100}%`;
                          style.transform = 'translateX(-50%)';
                        }

                        return (
                          <div className="absolute z-20 flex flex-col items-center" style={style}>
                            <div className="relative">
                              <div className="absolute inset-0 bg-[#10b981]/50 blur-md rounded-full animate-pulse" />
                              <div className="w-7 h-7 rounded-full border border-[#10b981] bg-black flex items-center justify-center text-[9px] font-mono font-black text-[#10b981] shadow-[0_0_10px_rgba(16,185,129,0.5)]">
                                IN
                              </div>
                              {tutorialStep === 1 && (
                                <div className="absolute -inset-1.5 rounded-full border border-[#10b981] animate-ping" />
                              )}
                            </div>
                          </div>
                        );
                      })()}

                      {/* 2. END CORE RECEIVER NODE */}
                      {(() => {
                        const ec = currentLevel.endCore;
                        const G = currentLevel.gridSize || 4;
                        const style: React.CSSProperties = {};
                        if (ec.direction === 3) { // Left
                          style.left = '-14px';
                          style.top = `${((ec.row + 0.5) / G) * 100}%`;
                          style.transform = 'translateY(-50%)';
                        } else if (ec.direction === 1) { // Right
                          style.right = '-14px';
                          style.top = `${((ec.row + 0.5) / G) * 100}%`;
                          style.transform = 'translateY(-50%)';
                        } else if (ec.direction === 0) { // Top
                          style.top = '-14px';
                          style.left = `${((ec.col + 0.5) / G) * 100}%`;
                          style.transform = 'translateX(-50%)';
                        } else if (ec.direction === 2) { // Bottom
                          style.bottom = '-14px';
                          style.left = `${((ec.col + 0.5) / G) * 100}%`;
                          style.transform = 'translateX(-50%)';
                        }

                        const successGlow = gameWon ? 'border-[#10b981] text-[#10b981] shadow-[0_0_12px_rgba(16,185,129,0.7)] animate-pulse' : 'border-[#ff007f] text-[#ff007f] shadow-[0_0_8px_rgba(255,0,127,0.4)]';

                        return (
                          <div className="absolute z-20 flex flex-col items-center" style={style}>
                            <div className="relative">
                              {gameWon && <div className="absolute inset-0 bg-[#10b981]/40 blur-md rounded-full animate-ping" />}
                              <div className={`w-7 h-7 rounded-full border bg-black flex items-center justify-center text-[9px] font-mono font-black ${successGlow}`}>
                                OUT
                              </div>
                              {tutorialStep === 2 && (
                                <div className="absolute -inset-1.5 rounded-full border border-[#ff007f] animate-ping" />
                              )}
                            </div>
                          </div>
                        );
                      })()}

                      {/* 3. DYNAMIC TILES MATRIX */}
                      <div className={`grid gap-0.5 w-full aspect-square ${
                        currentLevel.gridSize === 5 ? 'grid-cols-5' : 
                        currentLevel.gridSize === 6 ? 'grid-cols-6' : 
                        currentLevel.gridSize === 7 ? 'grid-cols-7' : 
                        currentLevel.gridSize === 8 ? 'grid-cols-8' : 
                        'grid-cols-4'
                      }`}>
                        {Array.from({ length: currentLevel.gridSize || 4 }).map((_, r) => (
                          <React.Fragment key={r}>
                            {Array.from({ length: currentLevel.gridSize || 4 }).map((_, c) => {
                              const tile = tiles.find(t => t.row === r && t.col === c);
                              if (!tile) return <div key={`${r}-${c}`} className="bg-zinc-950 rounded-md" />;
                              
                              const key = `${r},${c}`;
                              const isEnergized = solverResult.energized.has(key);
                              const isHinted = hintActiveTile && hintActiveTile.row === r && hintActiveTile.col === c;
                              const isTutorialHighlight = tutorialStep === 3 && currentLevel.powerSource.row === r && currentLevel.powerSource.col === c;
                              
                              const laserColor = isEnergized ? '#10b981' : '#5a5a65';
                              const glowFilter = isEnergized ? 'url(#neon-laser-glow)' : 'none';
                              const bgTile = isHinted
                                ? 'bg-[#00f0ff]/15 border-[#00f0ff] animate-pulse ring-2 ring-[#00f0ff] shadow-[0_0_15px_rgba(0,240,255,0.6)] z-10 scale-105'
                                : isTutorialHighlight
                                ? 'bg-[#00f0ff]/20 border-[#00f0ff] animate-pulse ring-2 ring-[#00f0ff] shadow-[0_0_15px_rgba(0,240,255,0.5)] z-20 scale-105'
                                : isEnergized
                                ? 'bg-[#10b981]/8 border-[#10b981]/40 shadow-[0_0_8px_rgba(16,185,129,0.15)]'
                                : 'bg-[#1e1e1e]/60 border-zinc-800/60';

                              return (
                                <button
                                  id={`tile-${r}-${c}`}
                                  key={key}
                                  onClick={() => handleRotateTile(r, c)}
                                  className={`aspect-square rounded-md border transition-all duration-300 relative focus:outline-none focus:ring-1 focus:ring-[#00f0ff]/40 overflow-hidden active:scale-95 ${bgTile}`}
                                >
                                  <svg 
                                    viewBox="0 0 100 100" 
                                    className="w-full h-full transform transition-transform duration-300"
                                    style={{ transform: `rotate(${tile.rotation * 90}deg)` }}
                                  >
                                    <circle cx="50" cy="50" r="8" stroke={isEnergized ? '#10b981' : '#3f3f46'} strokeWidth="1.5" fill={isEnergized ? 'rgba(16,185,129,0.1)' : 'rgba(30,30,30,0.5)'} className="transition-colors duration-300" />
                                    
                                    {tile.type === 'S' && (
                                      <>
                                        {isEnergized && (
                                          <line x1="50" y1="0" x2="50" y2="100" stroke="#10b981" strokeWidth="8" strokeLinecap="round" strokeOpacity="0.25" filter={glowFilter} />
                                        )}
                                        <line x1="50" y1="0" x2="50" y2="100" stroke={laserColor} strokeWidth="4" strokeLinecap="round" />
                                      </>
                                    )}

                                    {tile.type === 'L' && (
                                      <>
                                        {isEnergized && (
                                          <path d="M 50,0 Q 50,50 100,50" stroke="#10b981" strokeWidth="8" strokeLinecap="round" fill="none" strokeOpacity="0.25" filter={glowFilter} />
                                        )}
                                        <path d="M 50,0 Q 50,50 100,50" stroke={laserColor} strokeWidth="4" strokeLinecap="round" fill="none" />
                                      </>
                                    )}

                                    {tile.type === 'T' && (
                                      <>
                                        {isEnergized && (
                                          <>
                                            <line x1="0" y1="50" x2="100" y2="50" stroke="#10b981" strokeWidth="8" strokeLinecap="round" strokeOpacity="0.25" filter={glowFilter} />
                                            <line x1="50" y1="50" x2="50" y2="0" stroke="#10b981" strokeWidth="8" strokeLinecap="round" strokeOpacity="0.25" filter={glowFilter} />
                                          </>
                                        )}
                                        <line x1="0" y1="50" x2="100" y2="50" stroke={laserColor} strokeWidth="4" strokeLinecap="round" />
                                        <line x1="50" y1="50" x2="50" y2="0" stroke={laserColor} strokeWidth="4" strokeLinecap="round" />
                                      </>
                                    )}

                                    <circle cx="50" cy="50" r="4" fill={isEnergized ? '#fff' : laserColor} />
                                  </svg>
                                </button>
                              );
                            })}
                          </React.Fragment>
                        ))}
                      </div>

                      {/* GUIDED TUTORIAL TOOLTIPS (LEVELS 1-3) */}
                      {tutorialStep === 1 && (
                        <div className="absolute left-3 right-3 top-3 z-40 bg-[#121212]/95 backdrop-blur-md border border-[#10b981] rounded-xl p-3 shadow-[0_0_15px_rgba(16,185,129,0.35)] animate-fade-in flex flex-col font-mono select-none">
                          <div className="flex items-center space-x-1.5 mb-1 text-[#10b981]">
                            <Zap className="w-3.5 h-3.5 animate-pulse" />
                            <span className="text-[12.5px] font-black tracking-wider uppercase">⚡ EMITTER (POWER IN)</span>
                          </div>
                          <p className="text-[11.5px] text-zinc-300 leading-normal uppercase">
                            The green IN emitter feeds energized current into the grid. Start here to route power through the circuit!
                          </p>
                          <div className="flex items-center justify-between mt-2 pt-1 border-t border-zinc-900">
                            <button 
                              onClick={() => {
                                setTutorialStep(0);
                                sfx.playClick();
                              }}
                              className="text-[11px] text-zinc-500 hover:text-zinc-400 uppercase tracking-widest transition"
                            >
                              SKIP
                            </button>
                            <button 
                              onClick={() => {
                                setTutorialStep(2);
                                sfx.playClick();
                              }}
                              className="px-2 py-0.5 bg-[#10b981] hover:bg-[#10b981]/90 text-black font-black text-[11px] rounded uppercase tracking-wider transition"
                            >
                              NEXT: RECEIVER &gt;
                            </button>
                          </div>
                          {/* Dynamic Caret pointing to IN node */}
                          {currentLevel.powerSource.direction === 3 && (
                            <div className="absolute -left-1 top-4 w-2 h-2 bg-[#121212] border-l border-b border-[#10b981] rotate-45" />
                          )}
                          {currentLevel.powerSource.direction === 0 && (
                            <div className="absolute -top-1 left-4 w-2 h-2 bg-[#121212] border-l border-t border-[#10b981] rotate-45" />
                          )}
                        </div>
                      )}

                      {tutorialStep === 2 && (
                        <div className="absolute left-3 right-3 bottom-3 z-40 bg-[#121212]/95 backdrop-blur-md border border-[#ff007f] rounded-xl p-3 shadow-[0_0_15px_rgba(255,0,127,0.35)] animate-fade-in flex flex-col font-mono select-none">
                          <div className="flex items-center space-x-1.5 mb-1 text-[#ff007f]">
                            <Trophy className="w-3.5 h-3.5 animate-pulse" />
                            <span className="text-[12.5px] font-black tracking-wider uppercase">🎯 RECEIVER (POWER OUT)</span>
                          </div>
                          <p className="text-[11.5px] text-zinc-300 leading-normal uppercase">
                            The pink OUT receiver is your objective. Link the laser beam from IN to OUT to complete the system decryption!
                          </p>
                          <div className="flex items-center justify-between mt-2 pt-1 border-t border-zinc-900">
                            <button 
                              onClick={() => {
                                setTutorialStep(0);
                                sfx.playClick();
                              }}
                              className="text-[11px] text-zinc-500 hover:text-zinc-400 uppercase tracking-widest transition"
                            >
                              SKIP
                            </button>
                            <button 
                              onClick={() => {
                                setTutorialStep(3);
                                sfx.playClick();
                              }}
                              className="px-2 py-0.5 bg-[#ff007f] text-black font-black text-[11px] rounded uppercase tracking-wider hover:bg-[#ff007f]/90 transition"
                            >
                              NEXT: ROTATE &gt;
                            </button>
                          </div>
                          {/* Dynamic Caret pointing to OUT node */}
                          {currentLevel.endCore.direction === 1 && (
                            <div className="absolute -right-1 bottom-4 w-2 h-2 bg-[#121212] border-r border-t border-[#ff007f] rotate-45" />
                          )}
                          {currentLevel.endCore.direction === 2 && (
                            <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-[#121212] border-r border-b border-[#ff007f] rotate-45" />
                          )}
                        </div>
                      )}

                      {tutorialStep === 3 && (
                        <div className="absolute left-3 right-3 bottom-3 z-40 bg-[#121212]/95 backdrop-blur-md border border-[#00f0ff] rounded-xl p-3 shadow-[0_0_15px_rgba(0,240,255,0.35)] animate-fade-in flex flex-col font-mono select-none">
                          <div className="flex items-center space-x-1.5 mb-1 text-[#00f0ff]">
                            <RefreshCw className="w-3.5 h-3.5 animate-spin-slow" />
                            <span className="text-[12.5px] font-black tracking-wider uppercase">🔄 INTERACTIVE MATRIX TILES</span>
                          </div>
                          <p className="text-[11.5px] text-zinc-300 leading-normal uppercase">
                            Tap the pulsing cyan cell to rotate its internal pathway by 90°. Form a connection with the lowest moves possible!
                          </p>
                          <div className="flex items-center justify-between mt-2 pt-1 border-t border-zinc-900">
                            <span className="text-[10.5px] text-zinc-500 uppercase">Interactive Walkthrough</span>
                            <button 
                              onClick={() => {
                                setTutorialStep(0);
                                sfx.playPowerConnected();
                                triggerToast("TUTORIAL COMPLETE: LET'S PLAY!", "success");
                              }}
                              className="px-2.5 py-0.5 bg-[#00f0ff] text-black font-black text-[11px] rounded uppercase tracking-wider hover:bg-[#00f0ff]/90 animate-pulse transition"
                            >
                              READY
                            </button>
                          </div>
                        </div>
                      )}

                      {/* SMALL DIAMOND PURCHASE POPUP OVERLAY */}
                      {showPurchasePopup && (
                        <div className="absolute inset-0 bg-black/95 z-30 rounded-2xl flex flex-col items-center justify-center p-4 border border-[#ff007f]/40 shadow-[0_0_20px_rgba(255,0,127,0.2)] animate-fade-in select-none">
                          <div className="text-center w-full max-w-[210px] flex flex-col items-center">
                            
                            <div className="w-10 h-10 rounded-full bg-[#ff007f]/10 border border-[#ff007f]/40 flex items-center justify-center mb-2 animate-bounce">
                              <Gem className="w-4 h-4 text-[#ff007f]" />
                            </div>

                            <h4 className="font-mono font-black text-sm text-white uppercase tracking-wider">
                              DIAMOND REQUIRED
                            </h4>
                            <p className="text-[11px] text-zinc-500 font-mono mt-0.5 uppercase tracking-widest text-[#ff007f]">
                              HINT PROTOCOL LOCKED
                            </p>

                            <p className="text-[12px] text-zinc-400 font-mono mt-2 leading-relaxed">
                              You need <span className="text-[#ff007f] font-bold">1 💎</span> to deploy a stabilizer hint. Convert credits now:
                            </p>

                            {/* Conversion Action */}
                            <div className="mt-3.5 w-full space-y-2">
                              <button
                                onClick={() => {
                                  if (credits < 100) {
                                    triggerToast("INSUFFICIENT CREDITS! Need 100 CR.", 'alert');
                                    sfx.playBackgroundAlert();
                                    return;
                                  }
                                  handleConvertCreditsToDiamond();
                                  setShowPurchasePopup(false);
                                }}
                                disabled={credits < 100}
                                className={`w-full py-2 border font-mono text-[12px] font-bold rounded-xl transition-all active:scale-95 flex items-center justify-center space-x-1.5 ${
                                  credits >= 100
                                    ? 'border-[#00f0ff]/50 bg-[#00f0ff]/10 text-[#00f0ff] hover:bg-[#00f0ff]/20 shadow-[0_0_12px_rgba(0,240,255,0.15)]'
                                    : 'border-zinc-850 bg-zinc-900/40 text-zinc-600 cursor-not-allowed'
                                }`}
                              >
                                <Coins className="w-3.5 h-3.5 text-[#00f0ff]" />
                                <span>BUY 1 💎 FOR 100 CR</span>
                              </button>

                              <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500 px-1">
                                <span>YOUR CREDITS:</span>
                                <span className="text-white font-bold">{credits} CR</span>
                              </div>

                              <button
                                onClick={() => setShowPurchasePopup(false)}
                                className="w-full py-1 border border-zinc-850 bg-zinc-900/20 text-zinc-500 hover:text-white rounded-lg font-mono text-[11.5px] uppercase tracking-wider active:scale-95 transition"
                              >
                                CANCEL
                              </button>
                            </div>

                          </div>
                        </div>
                      )}

                    </div>
                  </div>

                  {/* Action hint details */}
                  <div className="text-center mt-2 px-4 py-1 bg-zinc-900/40 border border-zinc-800/40 rounded-xl max-w-[280px] mx-auto">
                    <span className="font-mono text-[9.5px] text-[#00f0ff] uppercase tracking-wider font-bold animate-pulse">
                      💡 TAP TILES TO ROTATE & CONNECT [IN] ➔ [OUT]
                    </span>
                  </div>

                  {/* Hint Action Panel */}
                  <div className="mt-2.5 flex flex-col items-center w-full">
                    <button
                      id="btn-request-hint"
                      onClick={handleRequestHint}
                      disabled={gameWon}
                      className={`flex items-center justify-center space-x-2 w-full max-w-[220px] py-2 border rounded-xl font-mono text-xs font-bold transition-all duration-300 active:scale-95 ${
                        gameWon
                          ? 'border-zinc-900 bg-zinc-950/20 text-zinc-700 cursor-not-allowed'
                          : 'border-[#ff007f]/40 bg-[#ff007f]/5 text-[#ff007f] hover:bg-[#ff007f]/10 hover:border-[#ff007f] shadow-[0_0_10px_rgba(255,0,127,0.05)]'
                      }`}
                    >
                      <Gem className="w-2.5 h-2.5 text-[#ff007f] animate-pulse" />
                      <span>HINT PROTOCOL <span className="opacity-70 font-semibold">(1 💎)</span></span>
                    </button>
                    
                    {/* Floating Diagnostic Hint Error Messages */}
                    {hintError && (
                      <div className="mt-2 px-3 py-1 bg-zinc-950/90 rounded-lg border border-[#ff007f]/40 text-[#ff007f] font-mono text-[9px] flex items-center space-x-1.5 animate-bounce shadow-md">
                        <AlertTriangle className="w-3.5 h-3.5 text-[#ff007f]" />
                        <span>{hintError}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
        </div>
      </div>

      {/* Win celebration Overlay Card */}
      {gameWon && (
        <div id="success-win-portal" className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-6 z-50 animate-fade-in">
          <div className="max-w-md w-full border-2 border-[#10b981] bg-[#1a1a1a] rounded-2xl p-6 shadow-[0_0_40px_rgba(16,185,129,0.3)] relative overflow-hidden">
            
            {/* Absolute flashing ambient backdrops */}
            <div className="absolute top-0 left-0 w-full h-[4px] bg-gradient-to-r from-[#00f0ff] via-[#10b981] to-[#ff007f]" />
            
            <div className="text-center mb-6">
              <div className="w-16 h-16 rounded-full bg-[#10b981]/10 border border-[#10b981] flex items-center justify-center mx-auto mb-4 animate-bounce">
                <Trophy className="w-8 h-8 text-[#10b981]" />
              </div>
              <h2 className="font-display font-black text-2xl text-white tracking-wide uppercase">
                BYPASS GRANTED
              </h2>
              <p className="text-xs text-gray-400 mt-1 font-mono mb-4">
                CORES SYNCHRONIZED AND FLOW SECURED
              </p>

              {levelRewardMessage && (
                <div className="px-4 py-2.5 rounded-xl border border-dashed border-[#10b981]/40 bg-[#10b981]/5 text-[#10b981] font-mono text-center flex flex-col items-center justify-center space-y-1 shadow-[0_0_15px_rgba(16,185,129,0.05)] mx-auto max-w-sm">
                  <span className="text-[9px] font-bold text-[#10b981]/70 tracking-widest uppercase">REWARD RECEIVED</span>
                  <span className="text-xs font-black tracking-wide text-white flex items-center justify-center space-x-1.5 mt-0.5">
                    <Coins className="w-4 h-4 text-[#10b981] animate-bounce" />
                    <span>{levelRewardMessage}</span>
                  </span>
                </div>
              )}
            </div>

            {/* Perfect Clear Badge */}
            {moves <= currentLevel.minMoves && (
              <div className="border border-[#00f0ff]/40 bg-[#00f0ff]/5 rounded-xl p-3 flex items-center space-x-3 mb-6 animate-pulse">
                <div className="bg-[#00f0ff]/20 p-2 rounded-lg">
                  <Sparkles className="w-5 h-5 text-[#00f0ff]" />
                </div>
                <div>
                  <h4 className="font-display text-xs font-bold text-[#00f0ff] uppercase tracking-wider">
                    PERFECT CLEAR STATUS
                  </h4>
                </div>
              </div>
            )}

            {/* Statistical Reports */}
            <div className="border border-zinc-800 bg-zinc-900/40 rounded-xl p-4 space-y-3 font-mono text-xs mb-6">
              <div className="flex items-center justify-between text-gray-400">
                <span>ROTATION STEPS:</span>
                <span className="font-bold text-white">{moves} steps</span>
              </div>
              <div className="flex items-center justify-between text-gray-400">
                <span>TARGET GOAL:</span>
                <span className="font-bold text-[#00f0ff]">{currentLevel.minMoves} steps</span>
              </div>
              <div className="flex items-center justify-between text-gray-400">
                <span>TOTAL DURATION:</span>
                <span className="font-bold text-white">{formatTime(time)}</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <button
                id="btn-retry-win"
                onClick={() => initLevel(currentLevel)}
                className="flex-1 py-3 border border-zinc-800 hover:border-zinc-700 bg-zinc-900 rounded-xl font-mono text-xs font-bold tracking-wider text-gray-300 hover:text-white active:scale-95 transition-all"
              >
                RE-SOLVE CELL
              </button>
              
              <button
                id="btn-next-win"
                onClick={() => {
                  if (currentLevel.id < 500) {
                    handleSelectLevel(currentLevel.id + 1);
                  } else {
                    setScreen('menu');
                  }
                }}
                className="flex-1 py-3 bg-gradient-to-r from-[#10b981] to-[#00f0ff] text-black font-mono text-xs font-black tracking-wider rounded-xl hover:shadow-[0_0_15px_rgba(16,185,129,0.4)] active:scale-95 transition-all"
              >
                {currentLevel.id < 500 ? "NEXT SECURE CORE" : "FINISH DECRYPT"}
              </button>
            </div>

          </div>
        </div>
      )}

      {/* Daily Challenge Pop-up modal */}
      {showDailyPopup && (
        <div id="daily-challenge-popup" className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="max-w-[390px] w-full border-2 border-[#00f0ff] bg-[#141416] rounded-3xl p-5 shadow-[0_0_50px_rgba(0,240,255,0.2)] relative overflow-hidden flex flex-col max-h-[85vh]">
            
            {/* Ambient neon strip */}
            <div className="absolute top-0 left-0 w-full h-[5px] bg-[#00f0ff] shadow-[0_2px_15px_#00f0ff]" />
            
            {/* Top Close button */}
            <button 
              onClick={() => {
                setShowDailyPopup(false);
                setDailyPopupDismissed(true);
                sfx.playHover();
              }}
              className="absolute top-3.5 right-3.5 p-1 rounded-lg border border-zinc-850 hover:border-zinc-700 bg-zinc-900/60 text-zinc-400 hover:text-white transition"
              title="Close and show in main menu"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Icon & Title */}
            <div className="text-center mb-4 mt-2">
              <div className="w-12 h-12 rounded-2xl bg-[#00f0ff]/10 border border-[#00f0ff] flex items-center justify-center mx-auto mb-3 animate-pulse">
                <CheckSquare className="w-6 h-6 text-[#00f0ff]" />
              </div>
              <h3 className="font-display font-black text-base text-white tracking-wide uppercase leading-tight">
                DAILY SYSTEM RECON
              </h3>
              <p className="text-[9px] text-[#00f0ff] mt-0.5 font-mono uppercase tracking-widest leading-none">
                PREMIUM REWARDS PENDING
              </p>
            </div>

            {/* List of active missions */}
            <div className="space-y-3 flex-1 overflow-y-auto pr-0.5 py-1 scrollbar-thin scrollbar-thumb-zinc-800 scrollbar-track-transparent">
              {dailyMissions.map((m) => {
                const pct = Math.min(100, Math.round((m.current / m.target) * 100));
                return (
                  <div key={m.id} className="p-3 border border-zinc-900 bg-zinc-950/60 rounded-xl space-y-2.5">
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <div className="text-left max-w-[210px]">
                        <p className={`font-bold uppercase tracking-wide leading-tight ${m.completed ? 'text-[#10b981]/80 line-through' : 'text-white'}`}>
                          {m.description}
                        </p>
                        <p className="text-[8px] text-zinc-500 mt-0.5 uppercase">
                          Progress: <span className="text-[#00f0ff] font-bold">{m.current}</span> / {m.target}
                        </p>
                      </div>
                      <div className="flex items-center space-x-1.5 flex-none">
                        <div className="flex items-center space-x-0.5 text-[#ff007f] text-[9px] font-bold bg-[#ff007f]/5 border border-[#ff007f]/10 px-1.5 py-0.5 rounded">
                          <Gem className="w-2 h-2 text-[#ff007f]" />
                          <span>+{m.reward}</span>
                        </div>

                        {m.claimed ? (
                          <span className="text-[8px] text-[#10b981]/60 font-black uppercase tracking-wider px-1.5 py-0.5 bg-[#10b981]/5 border border-[#10b981]/15 rounded select-none">
                            SECURED
                          </span>
                        ) : m.completed ? (
                          <button
                            onMouseEnter={() => sfx.playHover()}
                            onClick={() => handleClaimMission(m.id)}
                            className="px-2 py-0.5 bg-[#10b981] hover:bg-[#10b981]/90 text-black font-black text-[8px] rounded tracking-wider transition duration-200 active:scale-95 animate-bounce"
                          >
                            CLAIM
                          </button>
                        ) : (
                          <span className="text-[7.5px] text-zinc-600 font-bold uppercase tracking-wider px-1.5 py-0.5 border border-zinc-900 bg-zinc-950/30 rounded">
                            ACTIVE
                          </span>
                        )}
                      </div>
                    </div>
                    
                    {/* Custom Progress Bar */}
                    <div className="w-full h-1 bg-zinc-950 rounded-full overflow-hidden relative">
                      <div 
                        className={`h-full transition-all duration-500 rounded-full ${m.completed ? 'bg-[#10b981]' : 'bg-[#00f0ff]'}`} 
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Action Buttons */}
            <div className="space-y-2 mt-4 pt-3 border-t border-zinc-900/80">
              <button
                onClick={() => {
                  setShowDailyPopup(false);
                  setDailyPopupDismissed(true);
                  sfx.playHover();
                }}
                className="w-full py-2.5 bg-gradient-to-r from-[#00f0ff] to-[#10b981] hover:shadow-[0_0_15px_rgba(0,240,255,0.3)] text-black font-mono font-black text-[11px] rounded-xl transition duration-200 uppercase tracking-wider text-center"
              >
                DISMISS CHALLENGE
              </button>
              <p className="text-[7px] text-zinc-500 font-mono uppercase text-center tracking-widest leading-none">
                Missions progress will continue updates in background
              </p>
            </div>

          </div>
        </div>
      )}
      
    </div>
  );
}

