
// ============================================
// ECHOSENSE AI - COMPLETE JAVASCRIPT
// ============================================

// 1. HTML ELEMENTS

const startBtn = document.getElementById("startBtn");
const stopBtn = document.getElementById("stopBtn");

const recordingStatus = document.getElementById("recordingStatus");
const transcript = document.getElementById("transcript");

const detectedTopic = document.getElementById("detectedTopic");
const detectedImage = document.getElementById("detectedImage");
const imageStatus = document.getElementById("imageStatus");

const soundName = document.getElementById("soundName");
const soundStatus = document.getElementById("soundStatus");

const playback = document.getElementById("playback");
const downloadBtn = document.getElementById("downloadBtn");

const voiceVolume = document.getElementById("voiceVolume");
const backgroundVolume = document.getElementById("backgroundVolume");
const muteSound = document.getElementById("muteSound");


// 2. TOPIC SOUND AND IMAGE FILES

const topics = {
    lion: {
        sound: "sounds/lion.mp3",
        image: "images/lion.jpeg"
    },

    rain: {
        sound: "sounds/rain.mp3",
        image: "images/rain.jpeg"
    },

    ocean: {
        sound: "sounds/ocean.mp3",
        image: "images/ocean.jpeg"
    },

    birds: {
        sound: "sounds/birds.mp3",
        image: "images/birds.jpeg"
    },

    train: {
        sound: "sounds/train.mp3",
        image: "images/train.jpeg"
    }
};


// 3. VARIABLES

let mediaRecorder;
let audioChunks = [];

let microphoneStream;
let recognition;

let audioContext;
let voiceGain;
let backgroundGain;

let mixedDestination;

let backgroundAudio;
let backgroundSource;

let lastDetectedTopic = "";
let soundSwitchId = 0;

let isRecording = false;


// 4. DISPLAY MATCHING IMAGE

function displayImage(topic) {

    detectedImage.src = topics[topic].image;
    detectedImage.hidden = false;

    imageStatus.textContent =
        topic.toUpperCase() + " image detected";

    detectedImage.onerror = () => {

        detectedImage.hidden = true;

        imageStatus.textContent =
            "Image not found. Check filename.";
    };
}


// 5. UPDATE VOICE AND BACKGROUND VOLUME

function updateVolumes() {

    if (!audioContext || !voiceGain || !backgroundGain) {
        return;
    }

    const now = audioContext.currentTime;

    voiceGain.gain.setTargetAtTime(
        voiceVolume.value / 100,
        now,
        0.05
    );

    backgroundGain.gain.setTargetAtTime(
        muteSound.checked
            ? 0
            : backgroundVolume.value / 100,
        now,
        0.05
    );
}

voiceVolume.addEventListener("input", updateVolumes);

backgroundVolume.addEventListener("input", updateVolumes);

muteSound.addEventListener("change", () => {

    updateVolumes();

    soundStatus.textContent = muteSound.checked
        ? "Background sound muted"
        : "Background sound enabled";
});


// 6. PLAY BACKGROUND SOUND WITH SMOOTH TRANSITION

async function playBackgroundSound(topic) {

    if (!backgroundAudio || !audioContext) {
        return;
    }

    const currentSwitch = ++soundSwitchId;

    const now = audioContext.currentTime;

    // Fade out previous sound

    backgroundGain.gain.cancelScheduledValues(now);

    backgroundGain.gain.setTargetAtTime(
        0,
        now,
        0.12
    );

    await new Promise(resolve => setTimeout(resolve, 450));

    if (
        currentSwitch !== soundSwitchId ||
        !isRecording
    ) {
        return;
    }

    backgroundAudio.pause();

    backgroundAudio.src = topics[topic].sound;

    backgroundAudio.load();

    try {

        await backgroundAudio.play();

        if (
            currentSwitch !== soundSwitchId ||
            !isRecording
        ) {
            backgroundAudio.pause();
            return;
        }

        soundName.textContent = topic.toUpperCase();

        soundStatus.textContent = muteSound.checked
            ? "Background sound muted"
            : "Background sound playing";

        // Fade in new sound

        const currentTime = audioContext.currentTime;

        backgroundGain.gain.cancelScheduledValues(currentTime);

        backgroundGain.gain.setValueAtTime(
            0,
            currentTime
        );

        backgroundGain.gain.setTargetAtTime(
            muteSound.checked
                ? 0
                : backgroundVolume.value / 100,
            currentTime,
            0.2
        );

    } catch (error) {

        console.error("Background sound error:", error);

        soundStatus.textContent =
            "Unable to play background sound.";
    }
}


// 7. IMPROVED TOPIC DETECTION

function detectTopic(spokenText) {

    const words = spokenText.toLowerCase();

    // Recognize different forms of spoken keywords

    const keywords = {

        lion: /\blions?\b/gi,

        rain: /\b(rain|raining|rained)\b/gi,

        ocean: /\b(ocean|oceans)\b/gi,

        birds: /\bbirds?\b/gi,

        train: /\b(trains?)\b/gi
    };

    let latestTopic = "";

    let latestPosition = -1;

    // Find the most recently spoken topic

    for (const topic in keywords) {

        const matches = [...words.matchAll(keywords[topic])];

        if (matches.length > 0) {

            const position =
                matches[matches.length - 1].index;

            if (position > latestPosition) {

                latestPosition = position;

                latestTopic = topic;
            }
        }
    }

    // Change image and sound when a new topic is detected

    if (
        latestTopic &&
        latestTopic !== lastDetectedTopic
    ) {

        lastDetectedTopic = latestTopic;

        detectedTopic.textContent =
            latestTopic.toUpperCase();

        displayImage(latestTopic);

        playBackgroundSound(latestTopic);
    }
}


// 8. START RECORDING

startBtn.addEventListener("click", async () => {

    if (isRecording) return;

    startBtn.disabled = true;

    try {

        recordingStatus.textContent =
            "Requesting microphone...";

        // Request microphone permission

        microphoneStream =
            await navigator.mediaDevices.getUserMedia({

                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true
                }
            });

        audioChunks = [];

        lastDetectedTopic = "";

        soundSwitchId = 0;

        transcript.textContent =
            "Listening to your voice...";

        detectedTopic.textContent =
            "Waiting for speech...";

        detectedImage.hidden = true;

        detectedImage.removeAttribute("src");

        imageStatus.textContent =
            "Waiting for speech...";

        soundName.textContent =
            "No sound playing";

        soundStatus.textContent =
            "Waiting for topic detection";

        playback.removeAttribute("src");

        downloadBtn.disabled = true;


        // CREATE AUDIO CONTEXT

        audioContext = new (
            window.AudioContext ||
            window.webkitAudioContext
        )();

        await audioContext.resume();

        mixedDestination =
            audioContext.createMediaStreamDestination();


        // MICROPHONE CONNECTION

        const microphoneSource =
            audioContext.createMediaStreamSource(
                microphoneStream
            );

        voiceGain = audioContext.createGain();

        microphoneSource.connect(voiceGain);

        // Voice to laptop speakers

        voiceGain.connect(audioContext.destination);

        // Voice to recording

        voiceGain.connect(mixedDestination);


        // BACKGROUND AUDIO CONNECTION

        backgroundAudio = new Audio();

        backgroundAudio.loop = true;

        backgroundAudio.preload = "auto";

        backgroundSource =
            audioContext.createMediaElementSource(
                backgroundAudio
            );

        backgroundGain = audioContext.createGain();

        backgroundSource.connect(backgroundGain);

        // Background sound to laptop speakers

        backgroundGain.connect(audioContext.destination);

        // Background sound to recording

        backgroundGain.connect(mixedDestination);

        updateVolumes();


        // CREATE MEDIA RECORDER

        let options = {};

        if (
            MediaRecorder.isTypeSupported(
                "audio/webm;codecs=opus"
            )
        ) {

            options.mimeType =
                "audio/webm;codecs=opus";
        }

        mediaRecorder = new MediaRecorder(
            mixedDestination.stream,
            options
        );

        mediaRecorder.ondataavailable = event => {

            if (event.data.size > 0) {

                audioChunks.push(event.data);
            }
        };


        // WHEN RECORDING STOPS

        mediaRecorder.onstop = () => {

            const audioBlob = new Blob(
                audioChunks,
                {
                    type: mediaRecorder.mimeType
                }
            );

            playback.src =
                URL.createObjectURL(audioBlob);

            downloadBtn.disabled = false;

            if (microphoneStream) {

                microphoneStream
                    .getTracks()
                    .forEach(track => track.stop());
            }

            if (
                audioContext &&
                audioContext.state !== "closed"
            ) {

                audioContext.close();
            }

            recordingStatus.textContent =
                "Recording completed";

            soundStatus.textContent =
                "Sound stopped";

            isRecording = false;

            startBtn.disabled = false;

            stopBtn.disabled = true;
        };


        // START RECORDING

        mediaRecorder.start();

        isRecording = true;

        recordingStatus.textContent =
            "Recording in progress...";

        stopBtn.disabled = false;


        // LIVE SPEECH RECOGNITION

        const SpeechRecognition =
            window.SpeechRecognition ||
            window.webkitSpeechRecognition;

        if (SpeechRecognition) {

            recognition = new SpeechRecognition();

            recognition.continuous = true;

            recognition.interimResults = true;

            recognition.lang = "en-US";


            // PROCESS SPOKEN WORDS

            recognition.onresult = event => {

                let spokenText = "";

                for (
                    let i = 0;
                    i < event.results.length;
                    i++
                ) {

                    spokenText +=
                        event.results[i][0].transcript + " ";
                }

                transcript.textContent = spokenText;

                detectTopic(spokenText);
            };


            recognition.onerror = event => {

                console.error(
                    "Speech recognition error:",
                    event.error
                );
            };


            // RESTART RECOGNITION IF IT ENDS

            recognition.onend = () => {

                if (isRecording && recognition) {

                    try {

                        recognition.start();

                    } catch (error) {

                        console.log(error);
                    }
                }
            };

            recognition.start();

        } else {

            transcript.textContent =
                "Speech recognition is not supported. Please use Chrome or Edge.";
        }

    } catch (error) {

        console.error("Recording error:", error);

        recordingStatus.textContent =
            "Error: " + error.message;

        if (microphoneStream) {

            microphoneStream
                .getTracks()
                .forEach(track => track.stop());
        }

        if (
            audioContext &&
            audioContext.state !== "closed"
        ) {

            audioContext.close();
        }

        isRecording = false;

        startBtn.disabled = false;

        stopBtn.disabled = true;
    }
});


// 9. STOP RECORDING

stopBtn.addEventListener("click", () => {

    if (!isRecording) return;

    isRecording = false;

    if (recognition) {

        recognition.onend = null;

        recognition.stop();

        recognition = null;
    }

    // Cancel pending sound changes

    soundSwitchId++;

    if (backgroundAudio) {

        backgroundAudio.pause();
    }

    if (
        mediaRecorder &&
        mediaRecorder.state !== "inactive"
    ) {

        mediaRecorder.stop();
    }

    recordingStatus.textContent =
        "Preparing recording...";

    soundStatus.textContent =
        "Sound stopped";

    startBtn.disabled = true;

    stopBtn.disabled = true;
});


// 10. DOWNLOAD RECORDING

downloadBtn.addEventListener("click", () => {

    if (!playback.src) return;

    const link = document.createElement("a");

    link.href = playback.src;

    link.download =
        "EchoSense-AI-Recording.webm";

    document.body.appendChild(link);

    link.click();

    link.remove();
});


// ============================================
// ECHOSENSE AI - END
// ============================================
