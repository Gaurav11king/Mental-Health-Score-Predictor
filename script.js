
/*
 * Student Mental Health Score Predictor
 * FastAPI deployed backend connection
 */

const API_URL = "https://mental-health-score-predictor-rfts.onrender.com";

const form = document.getElementById("student-form");
const submitButton = document.getElementById("submit-button");
const errorBox = document.getElementById("error-box");
const resetButton = document.getElementById("reset-button");
const loadingState = document.getElementById("loading-state");
const scoreNumber = document.getElementById("score-number");
const scoreStatus = document.getElementById("score-status");
const scoreDescription = document.getElementById("score-description");
const gaugeValue = document.getElementById("gauge-value");

const GAUGE_LENGTH = 298.5;

// --------------------------------------------------
// ERROR HANDLING
// --------------------------------------------------

function showError(message) {
  errorBox.textContent = message;
  errorBox.hidden = false;
}

function clearError() {
  errorBox.textContent = "";
  errorBox.hidden = true;
}

// --------------------------------------------------
// LOADING STATE
// --------------------------------------------------

function setLoading(isLoading) {
  submitButton.disabled = isLoading;
  submitButton.classList.toggle("is-loading", isLoading);

  submitButton.querySelector(".button-label").textContent =
    isLoading ? "Generating..." : "Read my signal";

  loadingState.hidden = !isLoading;

  if (isLoading) {
    scoreStatus.textContent = "Analysing your profile";
    scoreDescription.textContent =
      "Please wait while the prediction model processes your details.";
  }
}

// --------------------------------------------------
// GET FORM DATA
// --------------------------------------------------

function getPayload() {
  const data = new FormData(form);

  return {
    Age: Number(data.get("Age")),
    Gender: data.get("Gender"),
    Country: data.get("Country").trim(),
    Academic_Level: data.get("Academic_Level"),
    Most_Used_Platform: data.get("Most_Used_Platform"),
    Purpose_Of_Use: data.get("Purpose_Of_Use"),
    Avg_Daily_Usage_Hours: Number(data.get("Avg_Daily_Usage_Hours")),
    Daily_Unlocks: Number(data.get("Daily_Unlocks")),
    Study_Hours: Number(data.get("Study_Hours")),
    Physical_Activity_Hours: Number(data.get("Physical_Activity_Hours")),
    Sleep_Hours_Per_Night: Number(data.get("Sleep_Hours_Per_Night")),
    Stress_Level: data.get("Stress_Level")
  };
}

// --------------------------------------------------
// VALIDATION
// --------------------------------------------------

function validatePayload(payload) {
  const checks = [
    ["Age", payload.Age >= 10 && payload.Age <= 100,
      "Age must be between 10 and 100."],

    ["Daily screen time",
      payload.Avg_Daily_Usage_Hours >= 0 &&
      payload.Avg_Daily_Usage_Hours <= 24,
      "Daily screen time must be between 0 and 24 hours."],

    ["Daily phone unlocks",
      Number.isInteger(payload.Daily_Unlocks) &&
      payload.Daily_Unlocks >= 0,
      "Phone unlocks must be a whole number of 0 or more."],

    ["Study hours",
      payload.Study_Hours >= 0 &&
      payload.Study_Hours <= 24,
      "Study hours must be between 0 and 24 hours."],

    ["Physical activity",
      payload.Physical_Activity_Hours >= 0 &&
      payload.Physical_Activity_Hours <= 2,
      "Physical activity must be between 0 and 2 hours."],

    ["Sleep hours",
      payload.Sleep_Hours_Per_Night >= 0 &&
      payload.Sleep_Hours_Per_Night <= 24,
      "Sleep hours must be between 0 and 24 hours."]
  ];

  const invalid = checks.find(([, valid]) => !valid);

  return invalid ? invalid[2] : "";
}

// --------------------------------------------------
// API ERROR FORMATTING
// --------------------------------------------------

function formatApiError(detail) {
  if (Array.isArray(detail)) {
    return detail.map(item => {
      const field = Array.isArray(item.loc)
        ? item.loc.filter(part => part !== "body").join(" → ")
        : "Input";

      return `${field}: ${item.msg || "Invalid value"}`;
    }).join(" ");
  }

  if (typeof detail === "string") {
    return detail;
  }

  return "The server could not process the request. Please check your entries.";
}

// --------------------------------------------------
// DISPLAY PREDICTION SCORE
// --------------------------------------------------

function renderScore(score) {
  const boundedScore = Math.max(0, Math.min(10, score));

  const offset = GAUGE_LENGTH * (1 - boundedScore / 10);

  gaugeValue.style.strokeDashoffset = String(offset);

  scoreNumber.innerHTML =
    `${boundedScore.toFixed(2)}<span>/10</span>`;

  if (boundedScore < 4) {
    scoreStatus.textContent = "Lower-range score";

    scoreDescription.textContent =
      "The model returned a score in the lower part of its 0–10 scale.";

    gaugeValue.style.stroke = "#77b99a";

  } else if (boundedScore < 7) {
    scoreStatus.textContent = "Mid-range score";

    scoreDescription.textContent =
      "The model returned a score in the middle part of its 0–10 scale.";

    gaugeValue.style.stroke = "#d39a4b";

  } else {
    scoreStatus.textContent = "Higher-range score";

    scoreDescription.textContent =
      "The model returned a score in the upper part of its 0–10 scale.";

    gaugeValue.style.stroke = "#df8c76";
  }
}

// --------------------------------------------------
// FORM SUBMISSION
// --------------------------------------------------

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  clearError();

  if (!form.reportValidity()) {
    showError("Please complete all fields before requesting a prediction.");
    return;
  }

  const payload = getPayload();

  const validationMessage = validatePayload(payload);

  if (validationMessage) {
    showError(validationMessage);
    return;
  }

  setLoading(true);

  try {
    // CORRECT API ENDPOINT: POST /predict
    const response = await fetch(`${API_URL}/predict`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    let result;

    try {
      result = await response.json();
    } catch {
      throw new Error(
        `The API returned an unreadable response (HTTP ${response.status}).`
      );
    }

    if (!response.ok) {
      throw new Error(
        formatApiError(result.detail)
      );
    }

    const score = Number(result.predicted_mental_health_score);

    if (!Number.isFinite(score)) {
      throw new Error(
        "The API response did not contain a valid predicted_mental_health_score."
      );
    }

    renderScore(score);

  } catch (error) {
    console.error("Prediction request failed:", error);

    if (error instanceof TypeError) {
      showError(
        "Could not connect to the deployed FastAPI server. Please check your internet connection and try again."
      );
    } else {
      showError(
        error.message || "Something went wrong while generating the prediction."
      );
    }

    scoreStatus.textContent = "Prediction unavailable";

    scoreDescription.textContent =
      "Check the error message and try again.";

  } finally {
    setLoading(false);
  }
});

// --------------------------------------------------
// RESET BUTTON
// --------------------------------------------------

resetButton.addEventListener("click", () => {
  form.reset();

  clearError();

  gaugeValue.style.strokeDashoffset = String(GAUGE_LENGTH);

  gaugeValue.style.stroke = "#d39a4b";

  scoreNumber.innerHTML = '—<span>/10</span>';

  scoreStatus.textContent = "Your score will appear here";

  scoreDescription.textContent =
    "Complete the form and submit to generate a predicted mental health score from 0–10.";

  loadingState.hidden = true;

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
});

// --------------------------------------------------
// ANIMATED STARFIELD BACKGROUND
// --------------------------------------------------

(() => {
  const canvas = document.getElementById("starfield");

  if (!canvas) return;

  const context = canvas.getContext("2d");

  if (!context) return;

  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  );

  let width = 0;
  let height = 0;
  let stars = [];
  let animationFrame = 0;
  let lastFrame = 0;

  function makeStar() {
    const radius = Math.random() * 1.45 + 0.45;

    return {
      x: Math.random() * width,
      y: Math.random() * height,
      radius,
      alpha: Math.random() * 0.42 + 0.16,
      twinkle: Math.random() * 0.018 + 0.004,
      drift: Math.random() * 0.12 + 0.025,
      phase: Math.random() * Math.PI * 2,
      warm: Math.random() > 0.78
    };
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    width = window.innerWidth;
    height = window.innerHeight;

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    context.setTransform(dpr, 0, 0, dpr, 0, 0);

    const count = Math.min(
      150,
      Math.max(45, Math.floor((width * height) / 12500))
    );

    stars = Array.from({ length: count }, makeStar);

    draw(0, true);
  }

  function draw(time, staticFrame = false) {
    context.clearRect(0, 0, width, height);

    for (const star of stars) {
      if (!staticFrame) {
        star.y -= star.drift;
        star.phase += star.twinkle;

        if (star.y < -4) {
          star.y = height + 4;
          star.x = Math.random() * width;
        }
      }

      const shimmer = staticFrame
        ? 0.82
        : 0.62 + (
            Math.sin(star.phase + time * 0.00035) + 1
          ) * 0.19;

      const opacity = Math.min(0.72, star.alpha * shimmer);

      context.beginPath();

      context.fillStyle = star.warm
        ? `rgba(194, 139, 72, ${opacity})`
        : `rgba(54, 111, 88, ${opacity})`;

      context.arc(
        star.x,
        star.y,
        star.radius,
        0,
        Math.PI * 2
      );

      context.fill();

      if (star.radius > 1.45) {
        context.strokeStyle =
          `rgba(91, 137, 113, ${opacity * 0.42})`;

        context.lineWidth = 0.65;

        context.beginPath();

        context.moveTo(star.x - 3, star.y);
        context.lineTo(star.x + 3, star.y);

        context.moveTo(star.x, star.y - 3);
        context.lineTo(star.x, star.y + 3);

        context.stroke();
      }
    }
  }

  function animate(time) {
    if (time - lastFrame > 28) {
      draw(time);
      lastFrame = time;
    }

    animationFrame = window.requestAnimationFrame(animate);
  }

  function applyMotionPreference() {
    window.cancelAnimationFrame(animationFrame);

    if (reduceMotion.matches) {
      draw(0, true);
    } else {
      animationFrame = window.requestAnimationFrame(animate);
    }
  }

  window.addEventListener("resize", resize, { passive: true });

  if (typeof reduceMotion.addEventListener === "function") {
    reduceMotion.addEventListener(
      "change",
      applyMotionPreference
    );
  }

  resize();

  applyMotionPreference();
})();
