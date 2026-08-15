import { FilesetResolver, PoseLandmarker } from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3";

const streakDataKey = "exerciseCounterStreak";
const progressStatsKey = "exerciseProgressStats";

const defaultProgressStats = {
  totalWorkouts: 0,
  totalReps: 0,
  bestScore: 0,
  favoriteExercise: "None yet"
};

function getProgressStats() {
  const stored = localStorage.getItem(progressStatsKey);
  if (stored) {
    return { ...defaultProgressStats, ...JSON.parse(stored) };
  }
  return { ...defaultProgressStats };
}

function saveProgressStats(data) {
  localStorage.setItem(progressStatsKey, JSON.stringify(data));
}

function updateProgressSummary() {
  const stats = getProgressStats();
  elements.totalWorkoutsValue.textContent = stats.totalWorkouts;
  elements.totalRepsValue.textContent = stats.totalReps;
  elements.bestScoreValue.textContent = stats.bestScore;
  elements.favoriteExerciseValue.textContent = stats.favoriteExercise;
}

function updateProgressAfterWorkout() {
  const stats = getProgressStats();
  const exerciseLabel = EXERCISES[state.selectedExercise].label;

  stats.totalWorkouts += 1;
  stats.totalReps += state.reps;
  stats.bestScore = Math.max(stats.bestScore, state.score);

  const currentFavorite = stats.favoriteExercise;
  if (currentFavorite === "None yet" || !currentFavorite) {
    stats.favoriteExercise = exerciseLabel;
  } else if (exerciseLabel.toLowerCase() === currentFavorite.toLowerCase()) {
    stats.favoriteExercise = currentFavorite;
  } else {
    const currentCount = parseInt(stats.totalReps || 0, 10) || 0;
    if (currentCount === 0 || stats.totalReps >= currentCount) {
      stats.favoriteExercise = exerciseLabel;
    }
  }

  saveProgressStats(stats);
  updateProgressSummary();
}

function getStreakData() {
  const stored = localStorage.getItem(streakDataKey);
  if (stored) {
    return JSON.parse(stored);
  }
  return {
    currentStreak: 0,
    lastWorkoutDate: null,
    longestStreak: 0
  };
}

function saveStreakData(data) {
  localStorage.setItem(streakDataKey, JSON.stringify(data));
}

function checkStreakStatus() {
  const data = getStreakData();
  const today = new Date().toDateString();
  const lastDate = data.lastWorkoutDate;

  if (!lastDate) return;

  const yesterday = new Date(Date.now() - 86400000).toDateString();

  if (lastDate === today) return; // Already worked out today
  if (lastDate === yesterday) return; // Streak continues

  // Streak broken
  data.currentStreak = 0;
  saveStreakData(data);
}

function updateStreakAfterWorkout() {
  const data = getStreakData();
  const today = new Date().toDateString();
  const lastDate = data.lastWorkoutDate;

  if (lastDate !== today) {
    const yesterday = new Date(Date.now() - 86400000).toDateString();
    
    if (lastDate === yesterday || !lastDate) {
      data.currentStreak += 1;
      data.longestStreak = Math.max(data.currentStreak, data.longestStreak);
    } else {
      data.currentStreak = 1;
    }
    
    data.lastWorkoutDate = today;
    saveStreakData(data);
  }
}

const FITNESS_QUEST = [
  { id: "squat", exercise: "squat", title: "🏋️ 10 Squats", target: 10 },
  { id: "jumpingjacks", exercise: "highknees", title: "🤸 15 Jumping Jacks", target: 15 },
  { id: "lunge", exercise: "lunge", title: "🦵 10 Lunges", target: 10 }
];

const questKey = "fitnessQuestProgress";

const coachMessages = [
  "Keep going! 🔥",
  "You're doing great!",
  "Only 3 more!",
  "You've got this!",
  "Challenge almost complete!"
];

const EXERCISES = {
  squat: {
    label: "Squat",
    description: "Sit down and stand tall with control.",
    timeLimit: 30,
    goal: 10,
    reward: 100,
    hint: "Lower your hips until your knees bend deeply, then rise again."
  },
  pushup: {
    label: "Push-up",
    description: "Lower your chest and press back up with straight alignment.",
    timeLimit: 30,
    goal: 8,
    reward: 110,
    hint: "Keep your body in a straight line and bend your elbows on the way down."
  },
  plank: {
    label: "Plank",
    description: "Hold a strong plank position and brace your core.",
    timeLimit: 30,
    goal: 8,
    reward: 90,
    hint: "Keep your body straight and hold your core tight."
  },
  highknees: {
    label: "High Knees",
    description: "Drive your knees up high and stay light on your feet.",
    timeLimit: 30,
    goal: 12,
    reward: 95,
    hint: "Run in place with fast, tall knee lifts."
  },
  lunge: {
    label: "Lunge",
    description: "Step into a deep lunge and return to standing.",
    timeLimit: 30,
    goal: 10,
    reward: 100,
    hint: "Lower slowly, then drive back up with control."
  },
  situp: {
    label: "Sit-ups",
    description: "Lift your torso upward and lower back down smoothly.",
    timeLimit: 30,
    goal: 10,
    reward: 100,
    hint: "Keep your feet anchored and curl upward with control."
  },
  toetouch: {
    label: "Toe Touch",
    description: "Reach toward your toes and stand tall again.",
    timeLimit: 30,
    goal: 12,
    reward: 95,
    hint: "Bend forward with a flat back and return upright."
  }
};

const state = {
  selectedExercise: "squat",
  mode: "freestyle",
  workoutMode: "reps",
  timerDuration: 30,
  reps: 0,
  score: 0,
  combo: 1,
  challengeComplete: false,
  lastPhase: "idle",
  timer: 30,
  isRunning: false,
  challengeStartedAt: 0,
  cameraReady: false,
  poseLandmarker: null,
  animationHandle: null,
  lastFeedback: "Stand in frame and press Start Game.",
  sessionFormScore: 0,
  perfectRepsThreshold: 0,
  questProgress: {},
  questCompleted: false,
  coachMessageIndex: 0,
  lastCoachMessage: "",
  musicEnabled: false,
  theme: "default"
};

let elements = {};
let softMusicAudioCtx = null;
let softMusicNodes = [];
let softMusicInterval = null;

function initializeElements() {
  elements = {
    exerciseSelect: document.getElementById("exercise-select"),
    exerciseName: document.getElementById("exercise-name"),
    exerciseDescription: document.getElementById("exercise-description"),
    exerciseNameInline: document.getElementById("exercise-name-inline"),
    goalValue: document.getElementById("goal-value"),
    timeValue: document.getElementById("time-value"),
    challengeStatus: document.getElementById("challenge-status"),
    challengeProgress: document.getElementById("challenge-progress"),
    challengeText: document.getElementById("challenge-text"),
    challengeCount: document.getElementById("challenge-count"),
    challengeCountSecondary: document.getElementById("challenge-count-secondary"),
    challengeOptions: [...document.querySelectorAll(".challenge-option")],
    feedback: document.getElementById("feedback"),
    feedbackSecondary: document.getElementById("feedback-secondary"),
    statusText: document.getElementById("status-text"),
    startBtn: document.getElementById("start-btn"),
    resetBtn: document.getElementById("reset-btn"),
    repsValue: document.getElementById("reps-value"),
    scoreValue: document.getElementById("score-value"),
    scoreValueSecondary: document.getElementById("score-value-secondary"),
    comboValue: document.getElementById("combo-value"),
    levelValue: document.getElementById("level-value"),
    levelValueSecondary: document.getElementById("level-value-secondary"),
    timerValue: document.getElementById("timer-value"),
    repState: document.getElementById("rep-state"),
    webcam: document.getElementById("webcam"),
    overlay: document.getElementById("overlay"),
    modeButtons: [...document.querySelectorAll(".mode-btn")],
    streakDisplay: document.getElementById("streak-display"),
    workoutModeButtons: [...document.querySelectorAll(".mode-toggle-btn")],
    timerOptions: document.getElementById("timer-options"),
    timerButtons: [...document.querySelectorAll(".timer-btn")],
    customTimerBtn: document.querySelector(".custom-timer-btn"),
    customTimerInput: document.getElementById("custom-timer-input"),
    questStatus: document.getElementById("quest-status"),
    questList: document.getElementById("quest-list"),
    questReward: document.getElementById("quest-reward"),
    questCompleteBanner: document.getElementById("quest-complete-banner"),
    totalWorkoutsValue: document.getElementById("total-workouts-value"),
    totalRepsValue: document.getElementById("total-reps-value"),
    bestScoreValue: document.getElementById("best-score-value"),
    favoriteExerciseValue: document.getElementById("favorite-exercise-value"),
    musicToggleBtn: document.getElementById("music-toggle-btn"),
    themeButtons: [...document.querySelectorAll(".theme-btn")]
  };
}

function getCoachMessage() {
  const remaining = Math.max(0, EXERCISES[state.selectedExercise].goal - state.reps);

  if (remaining <= 3 && remaining > 0) {
    return "Only 3 more!";
  }

  if (remaining === 0) {
    return "Challenge almost complete!";
  }

  let nextIndex = state.coachMessageIndex;
  let candidate = coachMessages[nextIndex];

  if (candidate === state.lastCoachMessage && coachMessages.length > 1) {
    nextIndex = (nextIndex + 1) % coachMessages.length;
    candidate = coachMessages[nextIndex];
  }

  state.coachMessageIndex = nextIndex;
  state.lastCoachMessage = candidate;
  return candidate;
}

function getQuestData() {
  const stored = localStorage.getItem(questKey);
  const today = new Date().toDateString();

  if (stored) {
    const parsed = JSON.parse(stored);
    if (parsed.date === today) {
      return parsed;
    }
  }

  return {
    date: today,
    quest: {
      squat: 0,
      jumpingjacks: 0,
      lunge: 0
    },
    complete: false
  };
}

function saveQuestData(data) {
  localStorage.setItem(questKey, JSON.stringify(data));
}

function updateQuestUI() {
  const questData = getQuestData();
  const questItems = FITNESS_QUEST.map((quest) => {
    const progress = questData.quest[quest.id] || 0;
    const finished = progress >= quest.target;
    return {
      ...quest,
      progress,
      finished
    };
  });

  const allComplete = questItems.every((item) => item.finished);

  elements.questList.innerHTML = questItems
    .map(
      (item) => `
        <li class="quest-item ${item.finished ? "done" : ""}">
          <span>${item.title}</span>
          <strong>${item.progress}/${item.target}</strong>
        </li>
      `
    )
    .join("");

  elements.questReward.textContent = "Reward: ⭐ 350 points";
  elements.questStatus.textContent = allComplete ? "Quest Complete" : "In Progress";
  elements.questCompleteBanner.hidden = !allComplete;

  if (allComplete) {
    updateFeedback("🎉 Quest complete! Fitness Warrior unlocked.");
    updateStatus("Quest complete! Achievement unlocked: Fitness Warrior.");
  }
}

function trackQuestProgress(exercise) {
  const questData = getQuestData();
  const matchingQuest = FITNESS_QUEST.find((quest) => quest.exercise === exercise);

  if (!matchingQuest) {
    return;
  }

  questData.quest[matchingQuest.id] = Math.min(
    (questData.quest[matchingQuest.id] || 0) + 1,
    matchingQuest.target
  );

  questData.complete = FITNESS_QUEST.every(
    (quest) => (questData.quest[quest.id] || 0) >= quest.target
  );

  saveQuestData(questData);
  updateQuestUI();
}

function ensureSoftMusic() {
  if (!state.musicEnabled) return;

  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;

  if (!softMusicAudioCtx) {
    softMusicAudioCtx = new AudioCtx();
  }

  if (softMusicAudioCtx.state === "suspended") {
    softMusicAudioCtx.resume();
  }

  if (softMusicInterval) {
    clearInterval(softMusicInterval);
  }

  const melodyPatterns = [
    [220.0, 277.18, 329.63, 277.18],
    [196.0, 246.94, 293.66, 246.94],
    [174.61, 220.0, 261.63, 220.0],
    [146.83, 196.0, 246.94, 196.0]
  ];

  let patternIndex = 0;

  const playMelodyStep = () => {
    const currentPattern = melodyPatterns[patternIndex % melodyPatterns.length];
    const note = currentPattern[Math.floor(Math.random() * currentPattern.length)];

    const oscillator = softMusicAudioCtx.createOscillator();
    const gain = softMusicAudioCtx.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = note;
    gain.gain.setValueAtTime(0.0001, softMusicAudioCtx.currentTime);
    gain.gain.linearRampToValueAtTime(0.02, softMusicAudioCtx.currentTime + 0.15);
    gain.gain.exponentialRampToValueAtTime(0.0001, softMusicAudioCtx.currentTime + 1.8);

    oscillator.connect(gain);
    gain.connect(softMusicAudioCtx.destination);

    oscillator.start();
    oscillator.stop(softMusicAudioCtx.currentTime + 1.8);

    const padOscillator = softMusicAudioCtx.createOscillator();
    const padGain = softMusicAudioCtx.createGain();
    padOscillator.type = "triangle";
    padOscillator.frequency.value = note / 2;
    padGain.gain.setValueAtTime(0.0001, softMusicAudioCtx.currentTime);
    padGain.gain.linearRampToValueAtTime(0.012, softMusicAudioCtx.currentTime + 0.3);
    padGain.gain.exponentialRampToValueAtTime(0.0001, softMusicAudioCtx.currentTime + 2.4);
    padOscillator.connect(padGain);
    padGain.connect(softMusicAudioCtx.destination);
    padOscillator.start();
    padOscillator.stop(softMusicAudioCtx.currentTime + 2.4);

    patternIndex += 1;
  };

  playMelodyStep();
  softMusicInterval = setInterval(playMelodyStep, 2200);
}

function stopSoftMusic() {
  if (softMusicInterval) {
    clearInterval(softMusicInterval);
    softMusicInterval = null;
  }

  if (!softMusicAudioCtx) return;
  softMusicAudioCtx.close();
  softMusicAudioCtx = null;
}

function applyTheme(themeName) {
  document.body.dataset.theme = themeName;
  state.theme = themeName;
  elements.themeButtons.forEach((button) => {
    const isActive = button.dataset.theme === themeName;
    button.classList.toggle("active", isActive);
  });
}

window.addEventListener("DOMContentLoaded", () => {
  initializeElements();
  checkStreakStatus();
  bindEvents();
  applyTheme(state.theme);
  updateExerciseInfo();
  updateQuestUI();
  updateProgressSummary();
  updateDashboard();
  initializeCamera();
});

function bindEvents() {
  // Workout mode toggle (reps vs time)
  elements.workoutModeButtons.forEach((button) => {
    button.addEventListener("click", () => {
      state.workoutMode = button.dataset.workoutMode;
      elements.workoutModeButtons.forEach((modeBtn) => {
        modeBtn.classList.toggle("active", modeBtn === button);
      });

      // Show/hide timer options based on mode
      elements.timerOptions.style.display = state.workoutMode === "time" ? "block" : "none";
      resetSession(false);
      updateExerciseInfo();
    });
  });

  // Timer selection buttons
  elements.timerButtons.forEach((button) => {
    button.addEventListener("click", () => {
      if (button.classList.contains("custom-timer-btn")) {
        elements.customTimerInput.style.display = "block";
        elements.customTimerInput.focus();
      } else {
        const timerSeconds = parseInt(button.dataset.timer);
        state.timerDuration = timerSeconds;
        elements.timerButtons.forEach((btn) => {
          btn.classList.toggle("active", btn === button);
        });
        elements.customTimerInput.style.display = "none";
        resetSession(false);
      }
    });
  });

  // Custom timer input handler
  elements.customTimerInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      const customSeconds = parseInt(elements.customTimerInput.value);
      if (customSeconds > 0 && customSeconds <= 600) {
        state.timerDuration = customSeconds;
        elements.customTimerBtn.classList.add("active");
        elements.timerButtons.forEach((btn) => {
          if (!btn.classList.contains("custom-timer-btn")) {
            btn.classList.remove("active");
          }
        });
        elements.customTimerInput.value = "";
        elements.customTimerInput.style.display = "none";
        resetSession(false);
      } else {
        alert("Please enter a timer value between 1 and 600 seconds.");
      }
    }
  });

  elements.exerciseSelect.addEventListener("change", (event) => {
    state.selectedExercise = event.target.value;
    resetSession(false);
    updateExerciseInfo();
  });

  elements.musicToggleBtn.addEventListener("click", () => {
    state.musicEnabled = !state.musicEnabled;
    elements.musicToggleBtn.setAttribute("aria-pressed", String(state.musicEnabled));
    elements.musicToggleBtn.textContent = state.musicEnabled ? "🎵 Soft music: On" : "🎵 Soft music: Off";

    if (state.musicEnabled) {
      ensureSoftMusic();
    } else {
      stopSoftMusic();
    }
  });

  elements.themeButtons.forEach((button) => {
    button.addEventListener("click", () => {
      applyTheme(button.dataset.theme);
    });
  });

  elements.modeButtons.forEach((button) => {
    button.addEventListener("click", () => {
      state.mode = button.dataset.mode;
      elements.modeButtons.forEach((modeButton) => {
        const active = modeButton === button;
        modeButton.classList.toggle("active", active);
        modeButton.setAttribute("aria-pressed", active ? "true" : "false");
      });

      if (state.mode === "challenge") {
        updateFeedback("Challenge mode selected. Hit Start Game to complete the goal.");
        updateStatus("Challenge mode is active.");
      } else {
        updateFeedback("Freestyle mode selected. Count reps at your own pace.");
        updateStatus("Freestyle mode is active.");
      }
    });
  });

  elements.challengeOptions.forEach((button) => {
    button.addEventListener("click", () => {
      state.selectedExercise = button.dataset.exercise;
      elements.challengeOptions.forEach((challengeButton) => {
        challengeButton.classList.toggle("active", challengeButton === button);
      });
      resetSession(false);
      updateExerciseInfo();
    });
  });

  elements.startBtn.addEventListener("click", async () => {
    if (!state.cameraReady) {
      await initializeCamera();
    }

    if (!state.poseLandmarker) {
      await loadPoseModel();
    }

    beginWorkout();
  });

  elements.resetBtn.addEventListener("click", () => {
    resetSession(true);
  });
}

async function initializeCamera() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
      audio: false
    });

    elements.webcam.srcObject = stream;
    await elements.webcam.play();
    state.cameraReady = true;
    elements.overlay.width = elements.webcam.videoWidth || 640;
    elements.overlay.height = elements.webcam.videoHeight || 480;
    updateStatus("Camera ready. AI is watching your form.");
  } catch (error) {
    console.error(error);
    updateFeedback("Camera access was blocked. Allow webcam access to play.");
    updateStatus("Camera permission denied.");
  }
}

async function loadPoseModel() {
  try {
    const vision = await FilesetResolver.forVisionTasks(
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm"
    );

    state.poseLandmarker = await PoseLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath:
          "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task"
      },
      runningMode: "VIDEO",
      numPoses: 1
    });

    updateStatus("AI model loaded. Start moving!");
  } catch (error) {
    console.error(error);
    updateFeedback("AI model failed to load. Refresh and try again.");
    updateStatus("Model load failed.");
  }
}

function beginWorkout() {
  const config = EXERCISES[state.selectedExercise];
  state.isRunning = true;
  state.challengeComplete = false;
  state.reps = 0;
  state.score = 0;
  state.combo = 1;
  state.challengeStartedAt = performance.now();
  
  // Set timer based on workout mode
  if (state.workoutMode === "time") {
    state.timer = state.timerDuration;
  } else {
    state.timer = config.timeLimit;
  }
  
  state.lastPhase = "idle";
  elements.startBtn.disabled = true;
  updateFeedback(config.hint);
  
  if (state.workoutMode === "time") {
    updateStatus(`Timer started: ${state.timerDuration}s. Keep exercising until time's up!`);
  } else {
    updateStatus("Tracking movement... keep your full body in frame.");
  }
  updateDashboard();

  if (state.animationHandle) {
    cancelAnimationFrame(state.animationHandle);
  }

  const tick = () => {
    if (!state.isRunning) {
      return;
    }

    const elapsedSeconds = (performance.now() - state.challengeStartedAt) / 1000;
    const timeLimit = state.workoutMode === "time" ? state.timerDuration : config.timeLimit;
    const remaining = Math.max(0, timeLimit - elapsedSeconds);
    state.timer = Math.ceil(remaining);

    if (state.poseLandmarker && state.cameraReady && elements.webcam.readyState >= 2) {
      const results = state.poseLandmarker.detectForVideo(elements.webcam, performance.now());
      const pose = results.landmarks?.[0];

      if (pose) {
        handlePose(pose);
      }
    }

    updateDashboard();

    if (remaining <= 0) {
      finishChallenge(false);
      return;
    }

    state.animationHandle = requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);
}

function resetSession(announceReset = true) {
  state.isRunning = false;
  if (state.animationHandle) {
    cancelAnimationFrame(state.animationHandle);
  }

  state.reps = 0;
  state.score = 0;
  state.combo = 1;
  state.challengeComplete = false;
  state.lastPhase = "idle";
  state.timer = EXERCISES[state.selectedExercise].timeLimit;
  elements.startBtn.disabled = false;
  updateDashboard();

  if (announceReset) {
    updateFeedback("Session reset. Pick your move and start again.");
    updateStatus("Waiting for your motion.");
  }
}

function handlePose(pose) {
  const workout = EXERCISES[state.selectedExercise];
  const metrics = evaluateMovement(pose, state.selectedExercise);

  if (!metrics) {
    updateFeedback("Move into frame and keep your whole body visible.");
    updateStatus("Pose is partially hidden. Try centering yourself.");
    return;
  }

  const phase = metrics.phase;
  if (phase !== "idle") {
    const shouldCount = shouldRegisterRep(phase, state.lastPhase, state.selectedExercise);

    if (shouldCount) {
      registerRep(workout);
    }

    state.lastPhase = phase;
  }

  updateFeedback(metrics.message);
  updateStatus(metrics.status);
}

function shouldRegisterRep(currentPhase, previousPhase, exercise) {
  if (["squat", "pushup", "plank", "highknees", "lunge", "situp", "toetouch"].includes(exercise)) {
    return previousPhase === "down" && currentPhase === "up";
  }

  return false;
}

function registerRep(workout) {
  state.reps += 1;
  state.combo = Math.min(state.combo + 1, 8);
  state.score += 10 * state.combo;
  trackQuestProgress(state.selectedExercise);

  if (state.reps >= EXERCISES[state.selectedExercise].goal) {
    finishChallenge(true);
    return;
  }

  updateFeedback(getCoachMessage());
  updateDashboard();
}

function finishChallenge(wonByGoal) {
  state.isRunning = false;
  elements.startBtn.disabled = false;
  const config = EXERCISES[state.selectedExercise];

  updateProgressAfterWorkout();
  updateStreakAfterWorkout();

  if (wonByGoal) {
    state.challengeComplete = true;
    state.score += config.reward;
    const streakData = getStreakData();
    updateFeedback(`Challenge cleared! ${config.label} bonus earned.`);
    if (streakData.currentStreak > 0) {
      updateFeedback(`🔥 ${streakData.currentStreak}-Day Streak! Come back tomorrow to reach ${streakData.currentStreak + 1} days.`);
    }
    updateStatus(`Goal reached: ${state.reps}/${config.goal} reps completed.`);
    elements.challengeStatus.textContent = "Complete";
  } else {
    if (state.workoutMode === "time") {
      updateFeedback(`Time's up! You crushed ${state.reps} reps. Great effort!`);
    } else {
      updateFeedback(`Time's up. You finished ${state.reps} reps. Hit Start Game to race again.`);
    }
    updateStatus(`Workout complete. Final score: ${state.score} points.`);
    elements.challengeStatus.textContent = "Finished";
  }

  elements.challengeText.textContent = wonByGoal
    ? `You beat the ${config.label.toLowerCase()} challenge and earned bonus points.`
    : `You reached ${state.reps} reps in ${state.workoutMode === "time" ? "the time limit" : "as many reps as possible"}.`;

  updateDashboard();
}

function evaluateMovement(pose, exercise) {
  const leftShoulder = pose[11];
  const rightShoulder = pose[12];
  const leftHip = pose[23];
  const rightHip = pose[24];
  const leftKnee = pose[25];
  const rightKnee = pose[26];
  const leftAnkle = pose[27];
  const rightAnkle = pose[28];
  const leftElbow = pose[13];
  const rightElbow = pose[14];
  const leftWrist = pose[15];
  const rightWrist = pose[16];

  if (!leftShoulder || !rightShoulder || !leftHip || !rightHip || !leftKnee || !rightKnee) {
    return null;
  }

  const leftKneeAngle = angle(leftHip, leftKnee, leftAnkle);
  const rightKneeAngle = angle(rightHip, rightKnee, rightAnkle);
  const leftElbowAngle = angle(leftShoulder, leftElbow, leftWrist);
  const rightElbowAngle = angle(rightShoulder, rightElbow, rightWrist);
  const shoulderSpread = Math.abs(leftShoulder.x - rightShoulder.x);
  const hipSpread = Math.abs(leftHip.x - rightHip.x);

  if (exercise === "squat") {
    const minKnee = Math.min(leftKneeAngle, rightKneeAngle);
    if (minKnee < 110) {
      return {
        phase: "down",
        message: "Great depth — drive upward with power.",
        status: "Squat depth detected. Stay strong and stand tall."
      };
    }

    if (minKnee > 150) {
      return {
        phase: "up",
        message: "Excellent extension — keep your chest tall.",
        status: "Standing position detected. Bend and reset."
      };
    }

    return {
      phase: "idle",
      message: "Keep lowering for a full squat.",
      status: "Mid-range squat detected. Stay controlled."
    };
  }

  if (exercise === "pushup") {
    const minElbow = Math.min(leftElbowAngle, rightElbowAngle);
    if (minElbow < 115) {
      return {
        phase: "down",
        message: "Nice lower — push up with control.",
        status: "Elbows bent. Press back up now."
      };
    }

    if (minElbow > 145) {
      return {
        phase: "up",
        message: "Strong extension — lockout is perfect.",
        status: "Body extended. Lower for the next rep."
      };
    }

    return {
      phase: "idle",
      message: "Lower slowly until your chest nears the floor.",
      status: "Adjust your body angle for cleaner reps."
    };
  }

  if (exercise === "plank") {
    const torsoLean = Math.abs((leftShoulder.y + rightShoulder.y) / 2 - (leftHip.y + rightHip.y) / 2);
    if (torsoLean < 0.08) {
      return {
        phase: "up",
        message: "Strong plank alignment. Brace and hold.",
        status: "Plank is stable. Keep the body straight."
      };
    }

    return {
      phase: "down",
      message: "Adjust your hips and shoulders to keep the line straight.",
      status: "Your body is sagging. Tighten your core."
    };
  }

  if (exercise === "highknees") {
    const avgKneeY = (leftKnee.y + rightKnee.y) / 2;
    const avgHipY = (leftHip.y + rightHip.y) / 2;
    if (avgKneeY < avgHipY - 0.04) {
      return {
        phase: "up",
        message: "Great knee drive — stay tall and springy.",
        status: "Knees are lifting well. Keep the pace up."
      };
    }

    return {
      phase: "down",
      message: "Bring those knees up higher and keep your posture tall.",
      status: "Lift the knees higher to create a cleaner rep."
    };
  }

  if (exercise === "lunge") {
    const minKnee = Math.min(leftKneeAngle, rightKneeAngle);
    if (minKnee < 110) {
      return {
        phase: "down",
        message: "Nice lunge depth — push back up with control.",
        status: "Low lunge detected. Drive through the front heel."
      };
    }

    if (minKnee > 150) {
      return {
        phase: "up",
        message: "Strong return to standing. Reset for the next rep.",
        status: "Standing position detected. Lower into the next step."
      };
    }

    return {
      phase: "idle",
      message: "Lower into a clean lunge and keep your torso tall.",
      status: "Transitioning between the lunge and standing phase."
    };
  }

  if (exercise === "situp") {
    const torsoLift = Math.abs((leftShoulder.y + rightShoulder.y) / 2 - (leftHip.y + rightHip.y) / 2);
    if (torsoLift > 0.12) {
      return {
        phase: "up",
        message: "Strong sit-up lift — curl up with control.",
        status: "Torso is lifted. Lower back down smoothly."
      };
    }

    return {
      phase: "down",
      message: "Lower your torso back down and reset for the next sit-up.",
      status: "Back on the floor. Prepare to rise."
    };
  }

  if (exercise === "toetouch") {
    const torsoAngle = Math.abs((leftShoulder.y + rightShoulder.y) / 2 - (leftHip.y + rightHip.y) / 2);
    if (torsoAngle > 0.1) {
      return {
        phase: "down",
        message: "Hinge forward and reach for your toes with control.",
        status: "Forward bend detected. Return upright."
      };
    }

    return {
      phase: "up",
      message: "Great reach back up — stay tall and balanced.",
      status: "Upright position detected. Bend forward for the next rep."
    };
  }

  return {
    phase: "idle",
    message: "Move with control to keep the AI tracking.",
    status: "Movement pattern not recognized yet."
  };
}

function angle(a, b, c) {
  const ab = { x: a.x - b.x, y: a.y - b.y };
  const cb = { x: c.x - b.x, y: c.y - b.y };

  const dot = ab.x * cb.x + ab.y * cb.y;
  const mag = Math.hypot(ab.x, ab.y) * Math.hypot(cb.x, cb.y);

  if (mag === 0) {
    return 0;
  }

  const cosine = Math.max(-1, Math.min(1, dot / mag));
  return (Math.acos(cosine) * 180) / Math.PI;
}

function updateExerciseInfo() {
  const selected = EXERCISES[state.selectedExercise];
  elements.exerciseName.textContent = selected.label;
  elements.exerciseDescription.textContent = selected.description;
  elements.exerciseNameInline.textContent = `${selected.label} Challenge`;
  elements.goalValue.textContent = `${selected.goal} reps`;
  elements.timeValue.textContent = `${selected.timeLimit}s`;
  elements.challengeText.textContent = `Complete ${selected.goal} reps in ${selected.timeLimit} seconds to earn bonus points.`;
  elements.challengeStatus.textContent = "Ready";
  elements.challengeProgress.style.width = "0%";
  elements.challengeOptions.forEach((button) => {
    button.classList.toggle("active", button.dataset.exercise === state.selectedExercise);
  });
  updateDashboard();
}

function updateDashboard() {
  const selected = EXERCISES[state.selectedExercise];
  const progress = Math.min((state.reps / selected.goal) * 100, 100);
  elements.repsValue.textContent = String(state.reps);
  elements.scoreValue.textContent = String(state.score);
  elements.scoreValueSecondary.textContent = String(state.score);
  elements.comboValue.textContent = `x${state.combo}`;
  const level = Math.max(1, Math.floor(state.score / 100) + 1);
  elements.levelValue.textContent = String(level);
  elements.levelValueSecondary.textContent = String(level);
  elements.timerValue.textContent = `${state.timer}s`;
  elements.challengeProgress.style.width = `${progress}%`;
  elements.challengeCount.textContent = state.challengeComplete ? "1" : "0";
  elements.challengeCountSecondary.textContent = state.challengeComplete ? "1" : "0";
  elements.repState.textContent = state.lastPhase === "idle" ? "Ready" : state.lastPhase;

  // Update streak display
  const streakData = getStreakData();
  if (elements.streakDisplay) {
    elements.streakDisplay.textContent = `${streakData.currentStreak} 🔥`;
  }

  if (state.mode === "challenge" && state.challengeComplete) {
    elements.challengeStatus.textContent = "Complete";
  } else if (state.mode === "challenge" && state.isRunning) {
    elements.challengeStatus.textContent = "Live";
  } else if (state.mode === "challenge") {
    elements.challengeStatus.textContent = "Ready";
  } else {
    elements.challengeStatus.textContent = "Freestyle";
  }

  updateProgressSummary();
}

function updateFeedback(message) {
  elements.feedback.textContent = message;
  elements.feedbackSecondary.textContent = message;
}

function updateStatus(message) {
  elements.statusText.textContent = message;
}

function drawIdleOverlay() {
  return;
}

function drawPoseOverlay(pose) {
  return;
}

window.addEventListener("beforeunload", () => {
  if (state.animationHandle) {
    cancelAnimationFrame(state.animationHandle);
  }
});
