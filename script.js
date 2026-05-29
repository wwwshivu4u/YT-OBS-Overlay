// --- YOUTUBE CONFIGURATION ---
// Credentials should be defined in your local config.js file (copied from config.example.js).
const API_KEY = (window.CONFIG && window.CONFIG.API_KEY) || 'YOUR_YOUTUBE_API_KEY';
const CHANNEL_ID = (window.CONFIG && window.CONFIG.CHANNEL_ID) || 'YOUR_CHANNEL_ID';

// --- STATE VARIABLES ---
let viewerInterval = null;
let activeVideoId = null;
let simulatedViewerCount = 42;
let textShuffleInterval = null;
let lastSubscriberCount = null;
let isAlertShowing = false;
const alertQueue = [];
let testSubInterval = null;

const SHUFFLE_TEXTS = [
    "> READY: PLAYER ONE...",
    "> ENTERING THE VOID...",
    "> RENDERING RETRO GRID...",
    "> DOWNLOADING MORE RAM...",
    "> GENERATING NOSTALGIA...",
    "> COMPILING SHADERS...",
    "> LOCATING PRINCESS..."
];

// --- MOCK CHAT SIMULATION DATA REMOVED ---

// --- TEXT SHUFFLING ---
function startTextShuffling() {
    if (textShuffleInterval) clearInterval(textShuffleInterval);
    const textEl = document.getElementById('starting-text');
    if (!textEl) return;

    let currentIndex = 0;
    function changeText() {
        let nextIndex;
        do {
            nextIndex = Math.floor(Math.random() * SHUFFLE_TEXTS.length);
        } while (nextIndex === currentIndex && SHUFFLE_TEXTS.length > 1);
        currentIndex = nextIndex;
        textEl.textContent = SHUFFLE_TEXTS[currentIndex];
    }

    textShuffleInterval = setInterval(changeText, 3500);
}

// --- SUBSCRIBER ALERT SYSTEM ---
function playRetroSound() {
    try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();

        // Sound 1: low tone rising to high tone (power-up)
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'square';
        osc.frequency.setValueAtTime(150, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(800, ctx.currentTime + 0.35);

        gain.gain.setValueAtTime(0.15, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start();
        osc.stop(ctx.currentTime + 0.45);

        // Sound 2: high chime slightly offset
        setTimeout(() => {
            const osc2 = ctx.createOscillator();
            const gain2 = ctx.createGain();

            osc2.type = 'triangle';
            osc2.frequency.setValueAtTime(1200, ctx.currentTime);
            osc2.frequency.setValueAtTime(1600, ctx.currentTime + 0.1);

            gain2.gain.setValueAtTime(0.1, ctx.currentTime);
            gain2.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.35);

            osc2.connect(gain2);
            gain2.connect(ctx.destination);

            osc2.start();
            osc2.stop(ctx.currentTime + 0.4);
        }, 150);
    } catch (e) {
        console.warn("Web Audio API not supported or blocked by user gesture:", e);
    }
}

function triggerNewSubscriberAnimation(name) {
    alertQueue.push(name);
    processAlertQueue();
}

function processAlertQueue() {
    if (isAlertShowing || alertQueue.length === 0) return;

    isAlertShowing = true;
    const name = alertQueue.shift();

    const alertEl = document.getElementById('subscriber-alert');
    const nameEl = document.getElementById('sub-alert-name');
    if (!alertEl || !nameEl) {
        isAlertShowing = false;
        return;
    }

    nameEl.textContent = name;
    alertEl.classList.add('active');
    playRetroSound();

    // Show alert for 4 seconds, then fade out
    setTimeout(() => {
        alertEl.classList.remove('active');

        // Wait for fadeout transition to finish (0.5s) before allowing next alert
        setTimeout(() => {
            isAlertShowing = false;
            processAlertQueue();
        }, 500);
    }, 4000);
}

function startSubscriberTest() {
    if (testSubInterval) clearInterval(testSubInterval);

    const testNames = [
        "GLITCH_MASTER", "NEON_RUNNER", "RETRO_CHIP",
        "SYNTH_WAVE", "CYBER_PUNK", "8BIT_HERO",
        "PIXEL_LORD", "VOID_WALKER", "ARCADE_BEAST"
    ];

    // Trigger immediately first
    const randomName = testNames[Math.floor(Math.random() * testNames.length)];
    triggerNewSubscriberAnimation(randomName);

    testSubInterval = setInterval(() => {
        const name = testNames[Math.floor(Math.random() * testNames.length)];
        triggerNewSubscriberAnimation(name);
    }, 5000);
}

// --- GLOBAL VIEWER COUNT ---
function updateViewerCountUI(count) {
    document.querySelectorAll('.viewer-count').forEach(el => {
        el.textContent = count;
    });
}

function startViewerSimulation() {
    if (viewerInterval) clearInterval(viewerInterval);

    function fluctuate() {
        // Randomly fluctuate viewer count by +/- 3 viewers, keeping it between 30 and 150
        const change = Math.floor(Math.random() * 7) - 3;
        simulatedViewerCount = Math.max(30, Math.min(150, simulatedViewerCount + change));
        updateViewerCountUI(simulatedViewerCount);
    }

    fluctuate();
    viewerInterval = setInterval(fluctuate, 5000);
}



async function fetchConcurrentViewers() {
    if (!activeVideoId) return;

    const videoUrl = `https://www.googleapis.com/youtube/v3/videos?part=liveStreamingDetails&id=${activeVideoId}&key=${API_KEY}`;

    try {
        const response = await fetch(videoUrl);
        const data = await response.json();

        if (data.items && data.items.length > 0 && data.items[0].liveStreamingDetails) {
            const viewers = data.items[0].liveStreamingDetails.concurrentViewers;
            const count = viewers !== undefined && viewers !== null ? parseInt(viewers) : 0;
            updateViewerCountUI(count.toLocaleString());
        }
    } catch (e) {
        console.error("Error fetching live viewers:", e);
    }
}

// --- LOCAL STORAGE CACHE HELPERS ---
function getLocalStorageCache(key, maxAgeMs) {
    try {
        const cacheStr = localStorage.getItem(key);
        if (!cacheStr) return null;
        const cache = JSON.parse(cacheStr);
        const age = Date.now() - cache.timestamp;
        if (age < maxAgeMs) {
            return cache.data;
        }
        localStorage.removeItem(key);
    } catch (e) {
        console.warn("Error reading from localStorage cache:", e);
    }
    return null;
}

function setLocalStorageCache(key, data) {
    try {
        const cache = {
            timestamp: Date.now(),
            data: data
        };
        localStorage.setItem(key, JSON.stringify(cache));
    } catch (e) {
        console.warn("Error writing to localStorage cache:", e);
    }
}

// --- FETCH ACTIVE LIVE STREAM ID VIA API ---
async function checkChannelLiveStatusWithApi() {
    const searchUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&channelId=${CHANNEL_ID}&type=video&eventType=live&key=${API_KEY}`;
    try {
        const response = await fetch(searchUrl);
        const data = await response.json();
        if (data.items && data.items.length > 0) {
            return data.items[0].id.videoId;
        }
    } catch (e) {
        console.error("Error searching live stream status via API:", e);
    }
    return null;
}

// --- 8-BIT PROCEDURAL AUDIO ENGINE ---
let synthAudioCtx = null;
let synthSequenceInterval = null;
let synthNextNoteTime = 0.0;
let synthCurrentStep = 0;
let synthActiveGenre = 'gaming';
let synthGainNode = null;
let synthPlaying = false;
let currentGenreBPM = 135;
let genreChangeTimer = null;
let noiseBuffer = null;

const GENRES_CONFIG = {
    gaming: {
        bpm: 135,
        key: 'A MINOR PENTATONIC',
        scale: [220.00, 261.63, 293.66, 329.63, 392.00, 440.00], // A3, C4, D4, E4, G4, A4
        bass: [110.00, 110.00, 164.81, 164.81], // A2, E3
        artwork: 'art_gaming.png'
    },
    pop: {
        bpm: 120,
        key: 'C MAJOR',
        scale: [261.63, 293.66, 329.63, 349.23, 392.00, 440.00, 493.88, 523.25], // C4-C5
        bass: [130.81, 196.00, 220.00, 174.61], // C2, G2, A2, F2 (I-V-vi-IV)
        artwork: 'art_pop.png'
    },
    funk: {
        bpm: 108,
        key: 'D DORIAN',
        scale: [293.66, 329.63, 349.23, 392.00, 440.00, 493.88, 523.25, 587.33], // D4-D5
        bass: [146.83, 146.83, 196.00, 220.00, 146.83], // D2, G2, A2
        artwork: 'art_funk.png'
    },
    jazz: {
        bpm: 88,
        key: 'F MINOR 7',
        scale: [349.23, 392.00, 415.30, 466.16, 523.25, 587.33, 622.25, 698.46], // F4-F5
        bass: [174.61, 261.63, 207.65, 311.13], // F2, C3, Ab2, Eb3
        artwork: 'art_jazz.png'
    },
    lofi: {
        bpm: 75,
        key: 'A NATURAL MINOR',
        scale: [220.00, 246.94, 261.63, 293.66, 329.63, 349.23, 392.00, 440.00], // A3-A4
        bass: [110.00, 130.81, 146.83, 164.81], // A2, C2, D2, E2
        artwork: 'art_lofi.png'
    }
};

function getNoiseBuffer() {
    if (noiseBuffer) return noiseBuffer;
    if (!synthAudioCtx) return null;
    const bufferSize = synthAudioCtx.sampleRate * 2; // 2 seconds of noise
    noiseBuffer = synthAudioCtx.createBuffer(1, bufferSize, synthAudioCtx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
    }
    return noiseBuffer;
}

function playKick(time) {
    const osc = synthAudioCtx.createOscillator();
    const gain = synthAudioCtx.createGain();
    osc.connect(gain);
    gain.connect(synthGainNode);

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(120, time);
    osc.frequency.exponentialRampToValueAtTime(0.01, time + 0.12);

    gain.gain.setValueAtTime(0.5, time);
    gain.gain.exponentialRampToValueAtTime(0.01, time + 0.12);

    osc.start(time);
    osc.stop(time + 0.13);
}

function playSnare(time, isSoft = false) {
    const buffer = getNoiseBuffer();
    if (!buffer) return;

    const noiseSource = synthAudioCtx.createBufferSource();
    noiseSource.buffer = buffer;

    const filter = synthAudioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1000;
    filter.Q.value = 1.0;

    const gain = synthAudioCtx.createGain();
    noiseSource.connect(filter);
    filter.connect(gain);
    gain.connect(synthGainNode);

    const vol = isSoft ? 0.15 : 0.45;
    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.01, time + (isSoft ? 0.08 : 0.16));

    noiseSource.start(time);
    noiseSource.stop(time + 0.18);
}

function playHihat(time, isOpen = false) {
    const buffer = getNoiseBuffer();
    if (!buffer) return;

    const noiseSource = synthAudioCtx.createBufferSource();
    noiseSource.buffer = buffer;

    const filter = synthAudioCtx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 8000;

    const gain = synthAudioCtx.createGain();
    noiseSource.connect(filter);
    filter.connect(gain);
    gain.connect(synthGainNode);

    const vol = isOpen ? 0.12 : 0.06;
    const duration = isOpen ? 0.12 : 0.04;

    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.01, time + duration);

    noiseSource.start(time);
    noiseSource.stop(time + duration + 0.01);
}

function playBassTone(freq, time, duration) {
    const osc = synthAudioCtx.createOscillator();
    const gain = synthAudioCtx.createGain();
    osc.connect(gain);
    gain.connect(synthGainNode);

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    const filter = synthAudioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 350;
    osc.disconnect(gain);
    osc.connect(filter);
    filter.connect(gain);

    gain.gain.setValueAtTime(0.4, time);
    gain.gain.setValueAtTime(0.4, time + duration - 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc.start(time);
    osc.stop(time + duration + 0.02);
}

function playMelodyTone(freq, time, duration, isArp = false, type = 'square') {
    const audioCtx = synthAudioCtx;
    const frequency = freq;
    const startTime = time;

    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    // The classic NES/GameBoy 8-bit sound uses 'square' or 'pulse' waveforms
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, startTime);

    if (isArp) {
        osc.frequency.setValueAtTime(frequency * 1.25, startTime + 0.03);
        osc.frequency.setValueAtTime(frequency * 1.5, startTime + 0.06);
        osc.frequency.setValueAtTime(frequency * 2.0, startTime + 0.09);
    } else {
        const vibratoTime = 0.08;
        if (duration > 0.15) {
            osc.frequency.linearRampToValueAtTime(frequency + 4, startTime + vibratoTime);
            osc.frequency.linearRampToValueAtTime(frequency - 4, startTime + vibratoTime * 2);
            osc.frequency.linearRampToValueAtTime(frequency, startTime + vibratoTime * 3);
        }
    }

    // Connect oscillator to volume controller (gain) and then to the speakers
    osc.connect(gainNode);
    gainNode.connect(synthGainNode || audioCtx.destination);

    // Simple ADSR envelope to make it sound punchy
    const sustainEndTime = Math.max(startTime + 0.01, startTime + duration - 0.05);
    gainNode.gain.setValueAtTime(0, startTime);
    gainNode.gain.linearRampToValueAtTime(0.3, startTime + 0.01); // Fast attack
    gainNode.gain.setValueAtTime(0.3, sustainEndTime); // Sustain
    gainNode.gain.linearRampToValueAtTime(0, startTime + duration); // Fast release

    osc.start(startTime);
    osc.stop(startTime + duration);
}

function playCrackleClick(time) {
    const buffer = getNoiseBuffer();
    if (!buffer) return;

    const noiseSource = synthAudioCtx.createBufferSource();
    noiseSource.buffer = buffer;

    const filter = synthAudioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2000;
    filter.Q.value = 10.0;

    const gain = synthAudioCtx.createGain();
    noiseSource.connect(filter);
    filter.connect(gain);
    gain.connect(synthGainNode);

    gain.gain.setValueAtTime(0.015, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.005);

    noiseSource.start(time);
    noiseSource.stop(time + 0.01);
}

function scheduleNote(step, time) {
    const config = GENRES_CONFIG[synthActiveGenre];
    if (!config) return;

    // --- 1. DRUMS SEQUENCER ---
    if (synthActiveGenre === 'gaming') {
        if (step === 0 || step === 8 || step === 10) playKick(time);
        if (step === 4 || step === 12) playSnare(time);
        if (step % 2 === 0) playHihat(time, step % 4 === 2);
    } else if (synthActiveGenre === 'pop') {
        if (step === 0 || step === 4 || step === 8 || step === 12) playKick(time);
        if (step === 4 || step === 12) playSnare(time);
        if (step === 2 || step === 6 || step === 10 || step === 14) playHihat(time);
    } else if (synthActiveGenre === 'funk') {
        if (step === 0 || step === 6 || step === 10 || step === 11) playKick(time);
        if (step === 4 || step === 12) playSnare(time);
        if (step % 2 === 0) playHihat(time, step % 4 === 2);
    } else if (synthActiveGenre === 'jazz') {
        if (step === 0 || step === 8) playKick(time);
        if (step === 4 || step === 12) {
            playSnare(time, false);
        } else if (step === 7 || step === 15) {
            playSnare(time, true);
        }
        const isSwingStep = [0, 3, 4, 7, 8, 11, 12, 15].includes(step);
        if (isSwingStep) playHihat(time, step % 4 === 3);
    } else if (synthActiveGenre === 'lofi') {
        if (step === 0 || step === 10) playKick(time);
        if (step === 4 || step === 12) playSnare(time);
        if (step === 2 || step === 6 || step === 10 || step === 14) playHihat(time);
        if (Math.random() < 0.15) {
            playCrackleClick(time);
        }
    }

    // --- 2. BASSLINE SEQUENCER ---
    const secondsPerBeat = 60.0 / config.bpm;
    const stepDuration = secondsPerBeat / 4.0;
    const bassIndex = Math.floor(step / 4) % config.bass.length;
    const bassFreq = config.bass[bassIndex];

    if (synthActiveGenre === 'gaming') {
        if (step % 2 === 0) {
            const bassNote = step % 4 === 2 ? bassFreq * 1.5 : bassFreq;
            playBassTone(bassNote, time, stepDuration * 1.8);
        }
    } else if (synthActiveGenre === 'pop') {
        if (step % 2 === 0) {
            playBassTone(bassFreq, time, stepDuration * 1.5);
        }
    } else if (synthActiveGenre === 'funk') {
        const isFunkBassStep = [0, 2, 3, 6, 8, 11, 14].includes(step);
        if (isFunkBassStep) {
            const freqMultiplier = (step === 3 || step === 11) ? 2.0 : 1.0;
            playBassTone(bassFreq * freqMultiplier, time, stepDuration * 1.2);
        }
    } else if (synthActiveGenre === 'jazz') {
        if (step % 4 === 0) {
            const walkNotes = [bassFreq, bassFreq * 1.25, bassFreq * 1.5, bassFreq * 1.875];
            const walkIndex = (step / 4) % walkNotes.length;
            playBassTone(walkNotes[walkIndex], time, stepDuration * 3.5);
        }
    } else if (synthActiveGenre === 'lofi') {
        if (step === 0) {
            playBassTone(bassFreq, time, stepDuration * 6);
        } else if (step === 8) {
            playBassTone(config.bass[(bassIndex + 1) % config.bass.length], time, stepDuration * 6);
        }
    }

    // --- 3. MELODY / ARPEGGIATORS ---
    let shouldPlayMelody = false;
    let noteDuration = stepDuration;
    let isArp = false;
    let oscType = 'square';

    if (synthActiveGenre === 'gaming') {
        shouldPlayMelody = Math.random() < 0.45;
        isArp = Math.random() < 0.25;
        noteDuration = stepDuration * (Math.random() < 0.5 ? 1 : 2);
    } else if (synthActiveGenre === 'pop') {
        shouldPlayMelody = [0, 2, 4, 6, 8, 10, 12, 14].includes(step) && Math.random() < 0.6;
        noteDuration = stepDuration * 1.8;
    } else if (synthActiveGenre === 'funk') {
        shouldPlayMelody = [1, 3, 5, 9, 11, 13].includes(step) && Math.random() < 0.5;
        noteDuration = stepDuration * 0.5;
    } else if (synthActiveGenre === 'jazz') {
        shouldPlayMelody = [0, 3, 4, 7, 8, 11, 12, 15].includes(step) && Math.random() < 0.4;
        noteDuration = stepDuration * 2.5;
        oscType = Math.random() < 0.5 ? 'triangle' : 'square';
    } else if (synthActiveGenre === 'lofi') {
        shouldPlayMelody = (step === 2 || step === 6 || step === 10 || step === 14) && Math.random() < 0.35;
        noteDuration = stepDuration * 3.5;
        oscType = 'triangle';
    }

    if (shouldPlayMelody) {
        const scale = config.scale;
        const noteIndex = Math.floor(Math.random() * scale.length);
        let noteFreq = scale[noteIndex];
        if (Math.random() < 0.15 && synthActiveGenre !== 'jazz') {
            noteFreq *= 2.0;
        }
        playMelodyTone(noteFreq, time, noteDuration, isArp, oscType);
    }
}

function selectRandomGenre() {
    const genres = Object.keys(GENRES_CONFIG);
    let nextGenre = genres[Math.floor(Math.random() * genres.length)];
    if (nextGenre === synthActiveGenre && genres.length > 1) {
        nextGenre = genres.find(g => g !== synthActiveGenre);
    }

    synthActiveGenre = nextGenre;
    currentGenreBPM = GENRES_CONFIG[synthActiveGenre].bpm;
    updateSynthUI();
}

function updateSynthUI() {
    const config = GENRES_CONFIG[synthActiveGenre];
    if (!config) return;

    const genreEl = document.getElementById('music-genre');
    const bpmEl = document.getElementById('music-bpm');
    const keyEl = document.getElementById('music-key');
    const artEl = document.getElementById('music-artwork');

    if (genreEl) genreEl.textContent = `GENRE: ${synthActiveGenre.toUpperCase()}`;
    if (bpmEl) bpmEl.textContent = `TEMPO: ${config.bpm} BPM`;
    if (keyEl) keyEl.textContent = `KEY: ${config.key}`;
    if (artEl) artEl.src = config.artwork;

    console.log(`Radio transitioned to: ${synthActiveGenre.toUpperCase()} (${config.bpm} BPM, Key: ${config.key})`);
}

function startAutomatedRadio() {
    if (genreChangeTimer) clearTimeout(genreChangeTimer);

    selectRandomGenre();

    function triggerNextGenreTransition() {
        // Set up a loop to change the genre randomly every 3 to 4 minutes (180 to 240 seconds)
        const nextIntervalMs = (180 + Math.random() * 60) * 1000;
        genreChangeTimer = setTimeout(() => {
            selectRandomGenre();
            triggerNextGenreTransition();
        }, nextIntervalMs);
    }

    triggerNextGenreTransition();
}

function startSynthRadio() {
    synthPlaying = true;
    const tipEl = document.getElementById('audio-unlock-tip');

    if (!synthAudioCtx) {
        synthAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
        synthGainNode = synthAudioCtx.createGain();
        synthGainNode.gain.value = 0.3; // Hardcoded to 30% volume!
        synthGainNode.connect(synthAudioCtx.destination);
    }

    if (synthAudioCtx.state === 'suspended') {
        if (tipEl) tipEl.style.display = 'block';
        console.log("AudioContext is suspended. Awaiting user click to play radio...");
    } else {
        if (tipEl) tipEl.style.display = 'none';
        startSequencerLoop();
        startAutomatedRadio();
        animateSpeakerIcon(true);
    }
}

function startSequencerLoop() {
    if (synthSequenceInterval) clearInterval(synthSequenceInterval);

    synthNextNoteTime = synthAudioCtx.currentTime;
    synthCurrentStep = 0;

    function scheduler() {
        while (synthNextNoteTime < synthAudioCtx.currentTime + 0.1) {
            scheduleNote(synthCurrentStep, synthNextNoteTime);
            const secondsPerBeat = 60.0 / currentGenreBPM;
            const secondsPerStep = secondsPerBeat / 4.0;
            synthNextNoteTime += secondsPerStep;
            synthCurrentStep = (synthCurrentStep + 1) % 16;
        }
    }
    synthSequenceInterval = setInterval(scheduler, 25);
}

function stopSynthRadio() {
    synthPlaying = false;
    animateSpeakerIcon(false);

    if (genreChangeTimer) {
        clearTimeout(genreChangeTimer);
        genreChangeTimer = null;
    }
    if (synthSequenceInterval) {
        clearInterval(synthSequenceInterval);
        synthSequenceInterval = null;
    }
    const tipEl = document.getElementById('audio-unlock-tip');
    if (tipEl) tipEl.style.display = 'none';

    console.log("Radio stopped.");
}

function animateSpeakerIcon(isPlay) {
    const svg = document.getElementById('speaker-svg');
    if (!svg) return;
    if (isPlay) {
        svg.classList.add('animating');
    } else {
        svg.classList.remove('animating');
    }
}

// Global interaction listener for autoplay policy unlocking
document.addEventListener('click', () => {
    if (synthPlaying && synthAudioCtx && synthAudioCtx.state === 'suspended') {
        synthAudioCtx.resume().then(() => {
            console.log("AudioContext resumed by user interaction!");
            const tipEl = document.getElementById('audio-unlock-tip');
            if (tipEl) tipEl.style.display = 'none';
            startSequencerLoop();
            startAutomatedRadio();
            animateSpeakerIcon(true);
        });
    }
});

// --- UNIFIED GLOBAL INITIALIZATION ---
async function initLiveOverlay(targetId) {
    // Clear any active viewer routines
    if (viewerInterval) clearInterval(viewerInterval);
    if (textShuffleInterval) clearInterval(textShuffleInterval);

    activeVideoId = null;

    updateViewerCountUI("LOADING...");

    let videoId = null;

    // 1. Check URL parameters for overrides
    const urlParams = new URLSearchParams(window.location.search);
    const urlVideoId = urlParams.get('video');

    if (urlVideoId) {
        videoId = urlVideoId;
        console.log("Using live Video ID from URL parameters:", videoId);
    } else {
        // 2. Check local storage cache (15 minutes TTL)
        const cachedStatus = getLocalStorageCache('yt_live_status', 600000);
        if (cachedStatus && cachedStatus.videoId) {
            videoId = cachedStatus.videoId;
            console.log("Using cached live status (can be null if offline):", cachedStatus);
        } else if (API_KEY && CHANNEL_ID && API_KEY !== 'YOUR_YOUTUBE_API_KEY' && !API_KEY.startsWith('YOUR_')) {
            // 3. Fallback: Query channel live status via YouTube Search API (costs 100 units, run at most once per 15 mins)
            console.log("No cache or URL param. Checking live status via YouTube Search API...");
            videoId = await checkChannelLiveStatusWithApi();
            if (videoId) {
                console.log("Found active live video ID from API:", videoId);
            } else {
                console.log("No active live stream found. Caching offline status.");
                // Cache the offline status so we don't query the API again for 15 minutes
                setLocalStorageCache('yt_live_status', {
                    videoId: null
                });
            }
        }
    }

    // 4. Update Cache if we loaded from URL overrides or resolved videoId
    if (videoId) {
        setLocalStorageCache('yt_live_status', {
            videoId: videoId
        });
        activeVideoId = videoId;
    }

    // Set up viewer count (always runs on all screens)
    if (activeVideoId) {
        await fetchConcurrentViewers();
        viewerInterval = setInterval(fetchConcurrentViewers, 600000); // Polling every 10 minutes
    } else {
        startViewerSimulation();
    }

    // Start or stop procedural synth radio based on screen state
    if (targetId === 'screen-brb') {
        startSynthRadio();
    } else {
        stopSynthRadio();
    }

    if (targetId === 'screen-starting') {
        startTextShuffling();
    }
}

// --- YOUTUBE STATS FETCHING (GAMING SCREEN) ---
async function fetchYouTubeStats() {
    const subsEl = document.getElementById('yt-subs');
    const viewsEl = document.getElementById('yt-views');

    if (API_KEY === 'YOUR_YOUTUBE_API_KEY' || CHANNEL_ID === 'YOUR_CHANNEL_ID' || API_KEY.startsWith('YOUR_')) {
        if (subsEl) subsEl.innerText = 'SET API KEY';
        if (viewsEl) viewsEl.innerText = 'SET CHAN ID';
        return;
    }

    const url = `https://www.googleapis.com/youtube/v3/channels?part=statistics&id=${CHANNEL_ID}&key=${API_KEY}`;

    try {
        const response = await fetch(url);
        const data = await response.json();

        if (data.items && data.items.length > 0) {
            const stats = data.items[0].statistics;

            const currentSubs = parseInt(stats.subscriberCount);
            const subscriberCountStr = currentSubs.toLocaleString();
            const viewCount = parseInt(stats.viewCount).toLocaleString();

            if (subsEl) subsEl.innerText = subscriberCountStr;
            if (viewsEl) viewsEl.innerText = viewCount;

            // Trigger alert if sub count increases after initial load
            if (lastSubscriberCount !== null && currentSubs > lastSubscriberCount) {
                const newSubsCount = currentSubs - lastSubscriberCount;
                // const mockNames = ["PixelHero", "RetroQueen", "Speedrunner99", "CyberSamurai", "ModMaster", "ChiptuneFan", "GlitchHacker", "ArcadeLegend"];
                const randomName = "SOMEBODY";
                for (let i = 0; i < Math.min(newSubsCount, 5); i++) {
                    // const randomName = mockNames[Math.floor(Math.random() * mockNames.length)];
                    triggerNewSubscriberAnimation(randomName);
                }
            }
            lastSubscriberCount = currentSubs;
        } else {
            console.error('Channel not found or API error.');
            if (subsEl) subsEl.innerText = 'ERROR';
            if (viewsEl) viewsEl.innerText = 'ERROR';
        }
    } catch (error) {
        console.error('Failed fetching YouTube Data:', error);
        if (subsEl) subsEl.innerText = 'OFFLINE';
        if (viewsEl) viewsEl.innerText = 'OFFLINE';
    }
}

// --- URL SCREEN ROUTING ---
function getScreenFromUrl() {
    const urlParams = new URLSearchParams(window.location.search);
    const screenParam = urlParams.get('screen');

    const screenMap = {
        'starting': 'screen-starting',
        'brb': 'screen-brb',
        'gaming': 'screen-gaming'
    };

    const targetId = screenMap[screenParam] || 'screen-starting';

    document.querySelectorAll('.screen').forEach(screen => {
        screen.classList.remove('active');
        screen.style.display = 'none';
    });

    const activeScreen = document.getElementById(targetId);
    if (activeScreen) {
        activeScreen.style.display = 'flex';
        activeScreen.classList.add('active');
    }

    // Start global live overlay check
    initLiveOverlay(targetId);

    // Start global subscriber stats polling (runs on all screens) - Polled every 5 minutes (was 1 min)
    fetchYouTubeStats();
    setInterval(fetchYouTubeStats, 300000);

    // Start subscriber alert test mode if ?test=true or ?test=subs is in URL
    if (urlParams.get('test') === 'true' || urlParams.get('test') === 'subs') {
        startSubscriberTest();
    }
}

window.addEventListener('DOMContentLoaded', getScreenFromUrl);