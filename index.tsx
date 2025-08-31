/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

/**
 * A self-contained Perlin Noise generator.
 */
class PerlinNoise {
    private p: number[] = new Array(512);

    constructor() {
        const permutation = [ 151,160,137,91,90,15,131,13,201,95,96,53,194,233,7,225,140,36,103,30,69,142,8,99,37,240,21,10,23,
        190, 6,148,247,120,234,75,0,26,197,62,94,252,219,203,117,35,11,32,57,177,33,
        88,237,149,56,87,174,20,125,136,171,168, 68,175,74,165,71,134,139,48,27,166,
        77,146,158,231,83,111,229,122,60,211,133,230,220,105,92,41,55,46,245,40,244,
        102,143,54, 65,25,63,161, 1,216,80,73,209,76,132,187,208, 89,18,169,200,196,
        135,130,116,188,159,86,164,100,109,198,173,186, 3,64,52,217,226,250,124,123,
        5,202,38,147,118,126,255,82,85,212,207,206,59,227,47,16,58,17,182,189,28,42,
        223,183,170,213,119,248,152, 2,44,154,163, 70,221,153,101,155,167, 43,172,9,
        129,22,39,253, 19,98,108,110,79,113,224,232,178,185, 112,104,218,246,97,228,
        251,34,242,193,238,210,144,12,191,179,162,241, 81,51,145,235,249,14,239,107,
        49,192,214, 31,181,199,106,157,184, 84,204,176,115,121,50,45,127, 4,150,254,
        138,236,205,93,222,114,67,29,24,72,243,141,128,195,78,66,215,61,156,180 ];
        for (let i=0; i < 256; i++) this.p[256+i] = this.p[i] = permutation[i];
    }
    private fade(t: number): number { return t * t * t * (t * (t * 6 - 15) + 10); }
    private lerp(t: number, a: number, b: number): number { return a + t * (b - a); }
    private grad(hash: number, x: number, y: number, z: number): number {
        const h = hash & 15;
        const u = h < 8 ? x : y;
        const v = h < 4 ? y : h === 12 || h === 14 ? x : z;
        return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
    }
    public noise(x: number, y: number, z: number): number {
        const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255;
        x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z);
        const u = this.fade(x), v = this.fade(y), w = this.fade(z);
        const A = this.p[X]+Y, AA = this.p[A]+Z, AB = this.p[A+1]+Z,
              B = this.p[X+1]+Y, BA = this.p[B]+Z, BB = this.p[B+1]+Z;
        return this.lerp(w, this.lerp(v, this.lerp(u, this.grad(this.p[AA], x, y, z), this.grad(this.p[BA], x-1, y, z)),
                                        this.lerp(u, this.grad(this.p[AB], x, y-1, z), this.grad(this.p[BB], x-1, y-1, z))),
                           this.lerp(v, this.lerp(u, this.grad(this.p[AA+1], x, y, z-1), this.grad(this.p[BA+1], x-1, y, z-1)),
                                        this.lerp(u, this.grad(this.p[AB+1], x, y-1, z-1), this.grad(this.p[BB+1], x-1, y-1, z-1))));
    }
}
const perlin = new PerlinNoise();

type AnimationParams = { speed: number; complexity: number; density: number; };
type AudioMetrics = { bass: number; treble: number };
type Preset = AnimationParams & { pattern: 'perlin' | 'wave' | 'glitch' | 'spectrum' };
type KnobControl = { update: (newValue: number, triggerCallback?: boolean) => void; };

const PRESETS: Record<string, Preset> = {
  'calm':   { pattern: 'perlin', speed: 0.2, complexity: 0.2, density: 0.0 },
  'noise':  { pattern: 'perlin', speed: 0.8, complexity: 0.8, density: -0.1 },
  'wave':   { pattern: 'wave', speed: 0.4, complexity: 0.5, density: 0.1 },
  'glitch': { pattern: 'glitch', speed: 0.9, complexity: 0.7, density: -0.2 },
  'spectrum': { pattern: 'spectrum', speed: 1.0, complexity: 0.5, density: 0.0 },
};

function selectCharacterByDensity(density: number, densityBias: number, charSet: 'default' | 'glitch' | 'wave' = 'default'): string {
  const adjustedDensity = Math.max(0, Math.min(1, density + densityBias));
  if (Math.random() < 0.05) return ' ';
  const charSets = {
    default: { high: '*##=+', medium: '~_|/\\^', low: '()[]{}<>!?@$&%', minimal: ':.', },
    glitch: { high: '▓▓▒▒░░', medium: '#%&@$!', low: '+=-_*', minimal: '|/\\', },
    wave: { high: '█▓▒░', medium: ' வாங்கி', low: '~-`', minimal: '.,' }
  };
  const chars = charSets[charSet] || charSets.default;
  if (adjustedDensity > 0.8) return chars.high[Math.floor(Math.random() * chars.high.length)];
  if (adjustedDensity > 0.6) return chars.medium[Math.floor(Math.random() * chars.medium.length)];
  if (adjustedDensity > 0.4) return chars.low[Math.floor(Math.random() * chars.low.length)];
  return chars.minimal[Math.floor(Math.random() * chars.minimal.length)];
}

/** PATTERN GENERATORS **/
function generatePerlinPattern(frame: number, rows: number, cols: number, params: AnimationParams, audioMetrics: AudioMetrics): string {
    const lines: string[] = [];
    // Refined audio reactivity for a more subtle, "breathing" effect that preserves the pattern.
    const bassInfluence = Math.pow(audioMetrics.bass, 1.5) * 0.8; // Non-linear response, sensitive to stronger beats.
    const trebleInfluence = audioMetrics.treble * 2.0;

    const dynamicSpeed = params.speed + trebleInfluence;
    // Bass causes the density to pulse gently.
    const dynamicDensity = params.density + bassInfluence * 0.5;
    // Bass makes the pattern "swell" and become slightly more complex, not dissolve.
    const dynamicComplexity = params.complexity * (1 + bassInfluence * 0.4);

    const time = frame * dynamicSpeed * 0.008;
    const complexityScale = (dynamicComplexity * 0.25) + 0.02;

    for (let i = 0; i < rows; i++) {
        let line = '';
        for (let j = 0; j < cols; j++) {
            let noiseVal = 0; let frequency = 1; let amplitude = 1;
            for (let k = 0; k < 3; k++) {
                noiseVal += perlin.noise(j * complexityScale * frequency, i * complexityScale * frequency * 0.5, time) * amplitude;
                amplitude *= 0.5; frequency *= 2;
            }
            line += selectCharacterByDensity((noiseVal / 1.75 + 1) / 2, dynamicDensity);
        }
        lines.push(line);
    }
    return lines.join('\n');
}

function generateWavePattern(frame: number, rows: number, cols: number, params: AnimationParams, audioMetrics: AudioMetrics): string {
    const lines: string[] = [];
    const dynamicSpeed = params.speed + (audioMetrics.treble * 30.0);
    const time = frame * dynamicSpeed * 0.01;
    const waveFrequency = 1.0 - Math.min(0.8, audioMetrics.treble * 1.2);
    const complexity = (params.complexity * 25 + 2) * waveFrequency;
    const waveAmplitude = 1 + audioMetrics.bass * 60.0;
    
    for (let i = 0; i < rows; i++) {
        let line = '';
        for (let j = 0; j < cols; j++) {
            const sin1 = Math.sin(j / (10 + complexity) + time + i / 5) * waveAmplitude;
            const sin2 = Math.sin(i / (15 + complexity) + time + j / 10) * waveAmplitude;
            const sin3 = Math.cos((i + j) / (20 + complexity) + time) * waveAmplitude;
            const totalSin = sin1 + sin2 + sin3;
            const totalAmplitude = 3 * waveAmplitude;
            const baseDensity = (totalSin + totalAmplitude) / (totalAmplitude * 2);

            if (baseDensity > 0.8 && audioMetrics.bass > 0.6) {
                const highDensityChars = '*##=+';
                line += highDensityChars[Math.floor(Math.random() * highDensityChars.length)];
            } else {
                line += selectCharacterByDensity(baseDensity, params.density, 'wave');
            }
        }
        lines.push(line);
    }
    return lines.join('\n');
}

function generateGlitchPattern(frame: number, rows: number, cols: number, params: AnimationParams, audioMetrics: AudioMetrics): string {
    const lines: string[] = [];
    const glitchProbability = (params.complexity * 1.5) + audioMetrics.bass * 100.0;
    const scrambleChars = '▓▒░█?!=#&$%@';

    for (let i = 0; i < rows; i++) {
        let line = '';
        for (let j = 0; j < cols; j++) {
            const noise = Math.random() * params.complexity;
            let char = selectCharacterByDensity((Math.sin(i * j * 0.001 + frame * params.speed * 0.1) + 1) / 2 * noise, params.density, 'glitch');
            if (Math.random() < Math.min(1.0, audioMetrics.treble * 2.0)) {
                char = scrambleChars[Math.floor(Math.random() * scrambleChars.length)];
            }
            line += char;
        }
        if (Math.random() < 0.15 * glitchProbability) {
            const shift = Math.floor(Math.random() * cols); line = line.substring(shift) + line.substring(0, shift);
        }
        if (Math.random() < 0.08 * glitchProbability) {
            const start = Math.floor(Math.random() * (cols - 10)); const end = start + Math.floor(Math.random() * 10);
            let block = ''; for(let k = start; k < end; k++) block += '▓▒░'[Math.floor(Math.random()*3)];
            line = line.substring(0, start) + block + line.substring(end);
        }
        lines.push(line.substring(0, cols));
    }
    return lines.join('\n');
}

function generateSpectrumPattern(rows: number, cols: number, params: AnimationParams, frequencyData: Uint8Array): string {
    const grid: string[][] = Array.from({ length: rows }, () => Array(cols).fill(' '));
    const binCount = frequencyData.length;
    if (binCount === 0) return grid.map(row => row.join('')).join('\n');

    const columnValues = new Array(cols).fill(0);
    const columnBinCounts = new Array(cols).fill(0);
    const maxLogIndex = Math.log2(binCount);

    for (let i = 1; i < binCount; i++) {
        const logIndex = Math.log2(i);
        const columnIndex = Math.floor((logIndex / maxLogIndex) * (cols - 1));
        if (columnIndex < cols) {
            columnValues[columnIndex] += frequencyData[i];
            columnBinCounts[columnIndex]++;
        }
    }

    for(let j = 0; j < cols; j++) {
        if (columnBinCounts[j] > 0) {
            columnValues[j] /= columnBinCounts[j];
        }
    }

    for (let j = 0; j < cols; j++) {
        const freqValue = columnValues[j] || 0;
        // Increased sensitivity, gain, and using denser characters for better visibility.
        const sensitivity = 0.8 + params.complexity * 2.0;
        const gain = 1.2 + params.density * 4.0;
        const barHeightUncapped = (freqValue / 255) * rows * sensitivity * gain;
        const barHeight = Math.min(rows, Math.round(barHeightUncapped));
        for (let i = 0; i < barHeight; i++) {
            const rowIndex = rows - 1 - i;
            let char = '▒';
            const ratio = i / barHeight;
            if (ratio > 0.8) char = '█';
            else if (ratio > 0.5) char = '▓';
            grid[rowIndex][j] = char;
        }
    }
    return grid.map(row => row.join('')).join('\n');
}

class FluidAnimation {
  private container: HTMLElement;
  private asciiElement: HTMLPreElement;
  private options: { rows: number; cols: number; };
  private params: AnimationParams;
  private activePattern: Preset['pattern'] = 'perlin';
  private animationFrameId: number | null = null;
  private isRunning: boolean = false;
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private audioSource: MediaElementAudioSourceNode | null = null;
  private frequencyData: Uint8Array | null = null;
  private audioPlayer: HTMLAudioElement | null = null;

  constructor(containerElement: HTMLElement) {
    this.container = containerElement;
    this.options = { rows: 20, cols: 80 };
    this.params = { ...PRESETS['calm'] };
    this.activePattern = PRESETS['calm'].pattern;
    this.init();
    this.handleResize = this.handleResize.bind(this);
    this.animate = this.animate.bind(this);
    window.addEventListener('resize', this.handleResize);
    this.handleResize();
  }

  private init(): void {
    this.asciiElement = document.createElement('pre');
    this.asciiElement.className = 'ascii-art';
    this.container.appendChild(this.asciiElement);
  }

  public setupAudio(audioElement: HTMLAudioElement) {
    if (this.audioContext) return;
    this.audioPlayer = audioElement;
    this.audioContext = new AudioContext();
    this.analyser = this.audioContext.createAnalyser();
    this.analyser.fftSize = 4096; // Increased resolution
    this.audioSource = this.audioContext.createMediaElementSource(audioElement);
    this.audioSource.connect(this.analyser);
    this.analyser.connect(this.audioContext.destination);
    this.frequencyData = new Uint8Array(this.analyser.frequencyBinCount);
  }

  private handleResize(): void {
    const tempSpan = document.createElement('span');
    tempSpan.textContent = 'M';
    Object.assign(tempSpan.style, { visibility: 'hidden', position: 'absolute' });
    this.asciiElement.appendChild(tempSpan);
    const charWidth = tempSpan.offsetWidth; const charHeight = tempSpan.offsetHeight;
    this.asciiElement.removeChild(tempSpan);
    if (charWidth > 0 && charHeight > 0) {
      this.options.cols = Math.ceil(this.container.clientWidth / charWidth);
      this.options.rows = Math.ceil(this.container.clientHeight / charHeight);
    }
  }

  public start(): void { if (this.isRunning) return; this.isRunning = true; this.animate(); }
  public stop(): void {
    this.isRunning = false;
    if (this.animationFrameId) cancelAnimationFrame(this.animationFrameId);
    this.animationFrameId = null;
  }

  private animate(timestamp: number = 0): void {
    if (!this.isRunning) return;
    this.animationFrameId = requestAnimationFrame(this.animate);
    
    let audioMetrics: AudioMetrics = { bass: 0, treble: 0 };
    const isAudioReady = this.analyser && this.frequencyData && this.audioPlayer && !this.audioPlayer.paused;

    if (isAudioReady) {
        this.analyser.getByteFrequencyData(this.frequencyData);
        const freqCount = this.frequencyData.length;
        const bassBins = Math.floor(freqCount * 0.1);
        const trebleBinsStart = Math.floor(freqCount * 0.4);
        let bassSum = 0;
        for(let i = 0; i < bassBins; i++) bassSum += this.frequencyData[i];
        audioMetrics.bass = (bassSum / bassBins / 255) || 0;
        let trebleSum = 0;
        for(let i = trebleBinsStart; i < freqCount; i++) trebleSum += this.frequencyData[i];
        audioMetrics.treble = (trebleSum / (freqCount - trebleBinsStart) / 255) || 0;
    }

    let patternString = '';
    if (this.activePattern === 'spectrum') {
        const data = isAudioReady ? this.frequencyData! : new Uint8Array(this.analyser?.frequencyBinCount ?? 0);
        patternString = generateSpectrumPattern(this.options.rows, this.options.cols, this.params, data);
    } else {
        switch (this.activePattern) {
            case 'wave': patternString = generateWavePattern(timestamp, this.options.rows, this.options.cols, this.params, audioMetrics); break;
            case 'glitch': patternString = generateGlitchPattern(timestamp, this.options.rows, this.options.cols, this.params, audioMetrics); break;
            case 'perlin': 
            default: 
                patternString = generatePerlinPattern(timestamp, this.options.rows, this.options.cols, this.params, audioMetrics); break;
        }
    }
    this.asciiElement.textContent = patternString;
  }
  
  public setPreset(preset: Preset) {
      this.activePattern = preset.pattern;
      this.params = { speed: preset.speed, complexity: preset.complexity, density: preset.density };
  }
  
  public updateKnobParams(newParams: Partial<AnimationParams>) {
    this.params = { ...this.params, ...newParams };
  }
  
  public getAudioContext(): AudioContext | null { return this.audioContext; }

  public destroy(): void {
    this.stop();
    window.removeEventListener('resize', this.handleResize);
    if (this.asciiElement?.parentNode) this.asciiElement.parentNode.removeChild(this.asciiElement);
  }
}

function setupKnob(knobId: string, onValueChange: (value: number) => void): KnobControl {
  const knob = document.getElementById(knobId) as HTMLElement;
  const indicator = knob.querySelector('.indicator') as HTMLElement;
  let value = 0.5; let startY = 0; let startValue = 0;
  const updateIndicator = () => indicator.style.transform = `translateX(-50%) rotate(${(value - 0.5) * 270}deg)`;
  const updateValue = (newValue: number, triggerCallback = true) => {
    value = Math.max(0, Math.min(1, newValue)); updateIndicator();
    if(triggerCallback) onValueChange(value);
  };
  const handleMouseMove = (e: MouseEvent) => updateValue(Math.max(0, Math.min(1, startValue + (startY - e.clientY) * 0.005)));
  const handleMouseUp = () => document.removeEventListener('mousemove', handleMouseMove);
  knob.addEventListener('mousedown', (e) => {
    startY = e.clientY; startValue = value;
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp, { once: true });
  });
  updateIndicator();
  return { update: updateValue };
}

document.addEventListener('DOMContentLoaded', () => {
  const container = document.getElementById('fluid-container');
  const controlPanel = document.getElementById('control-panel');
  if (!container || !controlPanel) { console.error('Required elements not found!'); return; }
  
  const fluidAnimation = new FluidAnimation(container);
  fluidAnimation.start();

  const presetButtons = document.querySelectorAll('.preset-button');
  const clearActivePreset = () => presetButtons.forEach(btn => btn.classList.remove('active'));
  
  const manualUpdate = (params: Partial<AnimationParams>) => {
    fluidAnimation.updateKnobParams(params); clearActivePreset();
  };
  const knobSpeed = setupKnob('knob-speed', (value) => manualUpdate({ speed: value }));
  const knobComplexity = setupKnob('knob-complexity', (value) => manualUpdate({ complexity: value }));
  const knobDensity = setupKnob('knob-density', (value) => manualUpdate({ density: (value - 0.5) * 1.2 }));
  const knobControls = { speed: knobSpeed, complexity: knobComplexity, density: knobDensity };

  const setPreset = (presetName: string) => {
      const preset = PRESETS[presetName]; if (!preset) return;
      fluidAnimation.setPreset(preset);
      knobControls.speed.update(preset.speed, false);
      knobControls.complexity.update(preset.complexity, false);
      knobControls.density.update((preset.density / 1.2) + 0.5, false);
      clearActivePreset();
      document.getElementById(`preset-${presetName}`)?.classList.add('active');
  };

  presetButtons.forEach(button => button.addEventListener('click', () => setPreset(button.id.replace('preset-', ''))));
  setPreset('calm');

  const audioPlayer = document.getElementById('audio-player') as HTMLAudioElement;
  const fileInput = document.getElementById('audio-file-input') as HTMLInputElement;
  const playPauseButton = document.getElementById('play-pause-button') as HTMLButtonElement;
  const playbackControls = document.getElementById('audio-playback-controls') as HTMLElement;
  const timeDisplay = document.getElementById('time-display') as HTMLElement;
  const seekBar = document.getElementById('seek-bar') as HTMLInputElement;

  const formatTime = (seconds: number): string => {
    const min = Math.floor(seconds / 60);
    const sec = Math.floor(seconds % 60).toString().padStart(2, '0');
    return `${min}:${sec}`;
  };

  fileInput.addEventListener('change', (event) => {
    const files = (event.target as HTMLInputElement).files;
    if (files && files.length > 0) {
        const file = files[0];
        const url = URL.createObjectURL(file);
        audioPlayer.src = url;
        audioPlayer.loop = true; // Enable looping
        audioPlayer.load();
        playPauseButton.textContent = 'PLAY';
        playbackControls.classList.add('hidden');
    }
  });
  
  audioPlayer.addEventListener('loadedmetadata', () => {
      timeDisplay.textContent = `0:00 / ${formatTime(audioPlayer.duration)}`;
      seekBar.max = String(audioPlayer.duration);
      playbackControls.classList.remove('hidden');
  });

  audioPlayer.addEventListener('timeupdate', () => {
      timeDisplay.textContent = `${formatTime(audioPlayer.currentTime)} / ${formatTime(audioPlayer.duration)}`;
      seekBar.value = String(audioPlayer.currentTime);
  });
  
  seekBar.addEventListener('input', () => {
      audioPlayer.currentTime = parseFloat(seekBar.value);
  });

  playPauseButton.addEventListener('click', () => {
    if (!audioPlayer.src) { return; }
    fluidAnimation.setupAudio(audioPlayer);
    const audioContext = fluidAnimation.getAudioContext();
    if (audioContext && audioContext.state === 'suspended') {
        audioContext.resume();
    }
    if (audioPlayer.paused) {
        audioPlayer.play().then(() => { playPauseButton.textContent = 'PAUSE'; })
        .catch(e => { console.error("Audio playback failed:", e); playPauseButton.textContent = 'PLAY'; });
    } else {
        audioPlayer.pause();
        playPauseButton.textContent = 'PLAY';
    }
  });

  // --- Interactive Control Panel Logic ---
  let isDragging = false;
  let offsetX = 0;
  let offsetY = 0;

  // Set panel to active on click, remove active when clicking outside
  controlPanel.addEventListener('click', (e) => {
      controlPanel.classList.add('active');
      e.stopPropagation();
  });

  document.addEventListener('click', (e) => {
      if (!controlPanel.contains(e.target as Node)) {
          controlPanel.classList.remove('active');
      }
  });

  controlPanel.addEventListener('mousedown', (e) => {
      const target = e.target as HTMLElement;
      // Do not drag if the user is interacting with a control element
      const isControlElement = target.closest('.knob, button, input, label');
      if (isControlElement) { return; }

      isDragging = true;
      controlPanel.classList.add('active');
      controlPanel.style.cursor = 'grabbing';

      const rect = controlPanel.getBoundingClientRect();
      if (controlPanel.style.transform !== 'none') {
          controlPanel.style.bottom = 'auto';
          controlPanel.style.transform = 'none';
          controlPanel.style.top = `${rect.top}px`;
          controlPanel.style.left = `${rect.left}px`;
      }

      offsetX = e.clientX - rect.left;
      offsetY = e.clientY - rect.top;

      const onMouseMove = (moveEvent: MouseEvent) => {
          if (!isDragging) return;
          let newX = moveEvent.clientX - offsetX;
          let newY = moveEvent.clientY - offsetY;
          
          newX = Math.max(0, Math.min(window.innerWidth - controlPanel.offsetWidth, newX));
          newY = Math.max(0, Math.min(window.innerHeight - controlPanel.offsetHeight, newY));

          controlPanel.style.left = `${newX}px`;
          controlPanel.style.top = `${newY}px`;
      };

      const onMouseUp = () => {
          isDragging = false;
          controlPanel.style.cursor = 'grab';
          document.removeEventListener('mousemove', onMouseMove);
          document.removeEventListener('mouseup', onMouseUp);
      };

      document.addEventListener('mousemove', onMouseMove);
      document.addEventListener('mouseup', onMouseUp);
  });
});