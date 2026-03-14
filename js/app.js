import { auth, db } from "./firebase-config.js";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  doc,
  setDoc,
  getDoc,
  updateDoc,
  addDoc,
  collection,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const themeOrder = ["dark", "red", "cyan", "gold"];

let streamsData = [];
let liveNowData = null;
let upcomingFeaturedData = null;

let sortNewestFirst = true;
let countdownInterval = null;
let currentUserData = null;

const body = document.body;
const themeToggle = document.getElementById("themeToggle");
const scrollProgress = document.getElementById("scrollProgress");
const mouseGlow = document.getElementById("mouseGlow");
const backToTop = document.getElementById("backToTop");

const streamsContainer = document.getElementById("streamsContainer");
const searchInput = document.getElementById("searchInput");
const sortBtn = document.getElementById("sortBtn");

const authModal = document.getElementById("authModal");
const openAuthTop = document.getElementById("openAuthTop");
const openAuthBottom = document.getElementById("openAuthBottom");
const closeAuthBtn = document.getElementById("closeAuthBtn");
const modalBackdrop = document.getElementById("modalBackdrop");
const logoutBtn = document.getElementById("logoutBtn");
const authInfo = document.getElementById("authInfo");
const authMessage = document.getElementById("authMessage");

const tabLogin = document.getElementById("tabLogin");
const tabRegister = document.getElementById("tabRegister");
const loginView = document.getElementById("loginView");
const registerView = document.getElementById("registerView");

const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");
const forgotPasswordBtn = document.getElementById("forgotPasswordBtn");

const loginEmail = document.getElementById("loginEmail");
const loginPassword = document.getElementById("loginPassword");
const registerName = document.getElementById("registerName");
const registerEmail = document.getElementById("registerEmail");
const registerPassword = document.getElementById("registerPassword");

const toggleLoginPassword = document.getElementById("toggleLoginPassword");
const toggleRegisterPassword = document.getElementById("toggleRegisterPassword");

const liveStatusText = document.getElementById("liveStatusText");
const liveDot = document.getElementById("liveDot");

const daysEl = document.getElementById("days");
const hoursEl = document.getElementById("hours");
const minutesEl = document.getElementById("minutes");
const secondsEl = document.getElementById("seconds");
const nextStreamText = document.getElementById("nextStreamText");

const profileAvatar = document.getElementById("profileAvatar");
const profileDisplayName = document.getElementById("profileDisplayName");
const profileRoleText = document.getElementById("profileRoleText");
const profileStatusText = document.getElementById("profileStatusText");
const profileEmailText = document.getElementById("profileEmailText");
const avatarInput = document.getElementById("avatarInput");
const resetAvatarBtn = document.getElementById("resetAvatarBtn");

const profileForm = document.getElementById("profileForm");
const profileNameInput = document.getElementById("profileNameInput");
const profileMessage = document.getElementById("profileMessage");

const resetPasswordForm = document.getElementById("resetPasswordForm");
const resetEmailInput = document.getElementById("resetEmailInput");
const resetMessage = document.getElementById("resetMessage");

const adminDashboardLink = document.getElementById("adminDashboardLink");
const alreadyLoggedBox = document.getElementById("alreadyLoggedBox");
const alreadyLogoutBtn = document.getElementById("alreadyLogoutBtn");

const YOUTUBE_API_KEY = "AIzaSyCVsHuPzjO3gKj03utodSdS17xC3RGx5vg";
const YOUTUBE_CHANNEL_ID = "UC6rE94fMdAYWsNFAz5cUp1g";
const YOUTUBE_WATCH_BASE = "https://www.youtube.com/watch?v=";
const LIVE_URL = "https://www.youtube.com/@den4ik_den44ik/live";

function applySavedTheme() {
  const savedTheme = localStorage.getItem("site-theme") || "dark";
  body.setAttribute("data-theme", savedTheme);
}

function initThemeSwitcher() {
  themeToggle?.addEventListener("click", () => {
    const current = body.getAttribute("data-theme") || "dark";
    const currentIndex = themeOrder.indexOf(current);
    const nextTheme = themeOrder[(currentIndex + 1) % themeOrder.length];
    body.setAttribute("data-theme", nextTheme);
    localStorage.setItem("site-theme", nextTheme);
  });
}

function formatDateTime(dateString) {
  return new Date(dateString).toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function formatYouTubeDate(dateString) {
  if (!dateString) return "Дата неизвестна";

  return new Date(dateString).toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function getFilteredStreams() {
  const query = (searchInput?.value || "").trim().toLowerCase();
  let items = [...streamsData];

  if (query) {
    items = items.filter((stream) =>
      (stream.title || "").toLowerCase().includes(query) ||
      (stream.desc || "").toLowerCase().includes(query) ||
      (stream.type || "").toLowerCase().includes(query)
    );
  }

  items.sort((a, b) => {
    const first = new Date(a.date || 0).getTime();
    const second = new Date(b.date || 0).getTime();
    return sortNewestFirst ? second - first : first - second;
  });

  return items;
}

function renderStreams() {
  if (!streamsContainer) return;

  const items = getFilteredStreams();

  if (!items.length) {
    streamsContainer.innerHTML = `<div class="stream-empty glass">Ничего не найдено.</div>`;
    return;
  }

  streamsContainer.innerHTML = items.map((stream) => {
    let badgeClass = "badge-archive";
    let statusText = stream.type;
    let buttonText = "Открыть";

    if (stream.type === "LIVE") {
      badgeClass = "badge-live";
      buttonText = "Смотреть стрим 🔴";
    } else if (stream.type === "Будущий эфир") {
      badgeClass = "badge-future";
      buttonText = "Открыть эфир";
    } else if (stream.type === "Архив") {
      badgeClass = "badge-archive";
      buttonText = "Смотреть архив";
    }

    return `
      <article class="stream-card glass reveal">
        <img class="stream-thumb" src="${stream.image}" alt="${escapeHtml(stream.title)}" />
        <div class="stream-content">
          <div class="stream-meta">
            <span>${formatYouTubeDate(stream.date)}</span>
            <span class="badge ${badgeClass}">${statusText}</span>
          </div>

          <h3 class="stream-title">${escapeHtml(stream.title)}</h3>
          <p class="stream-desc">${escapeHtml(stream.desc)}</p>

          <div class="stream-actions">
            <a class="btn btn-primary" href="${stream.url}" target="_blank" rel="noopener noreferrer">
              ${buttonText}
            </a>
          </div>
        </div>
      </article>
    `;
  }).join("");

  observeReveals();
}

function initSearchAndSort() {
  searchInput?.addEventListener("input", renderStreams);

  sortBtn?.addEventListener("click", () => {
    sortNewestFirst = !sortNewestFirst;
    sortBtn.textContent = sortNewestFirst ? "Сначала новые" : "Сначала старые";
    renderStreams();
  });
}

function updateLiveStatus() {
  const liveSubText = document.getElementById("liveSubText");

  const liveNowBox = document.getElementById("liveNowBox");
  const liveNowTitle = document.getElementById("liveNowTitle");
  const liveNowDesc = document.getElementById("liveNowDesc");
  const liveNowBtn = document.getElementById("liveNowBtn");
  const liveViewerCount = document.getElementById("liveViewerCount");

  const startingSoonBox = document.getElementById("startingSoonBox");
  const startingSoonTitle = document.getElementById("startingSoonTitle");
  const startingSoonDesc = document.getElementById("startingSoonDesc");
  const startingSoonBtn = document.getElementById("startingSoonBtn");

  if (!liveStatusText || !liveSubText || !liveDot) return;

  if (liveNowData) {
    liveStatusText.textContent = "СЕЙЧАС В ЭФИРЕ 🔴";
    liveSubText.textContent = "Нажми кнопку ниже, чтобы открыть прямой эфир.";
    liveDot.classList.add("online");

    if (liveNowBox) liveNowBox.classList.remove("hidden");
    if (liveNowTitle) liveNowTitle.textContent = liveNowData.title || "Сейчас идёт стрим";
    if (liveNowDesc) liveNowDesc.textContent = liveNowData.desc || "Прямой эфир уже запущен — можно смотреть прямо сейчас.";
    if (liveNowBtn) liveNowBtn.href = liveNowData.url || LIVE_URL;

    if (liveViewerCount) {
      if (liveNowData.viewers) {
        liveViewerCount.textContent = `👀 ${Number(liveNowData.viewers).toLocaleString("ru-RU")} зрителей`;
        liveViewerCount.classList.remove("hidden");
      } else {
        liveViewerCount.classList.add("hidden");
      }
    }

    if (startingSoonBox) startingSoonBox.classList.add("hidden");
    return;
  }

  liveStatusText.textContent = "СТРИМ СЕЙЧАС ОФФЛАЙН";
  liveSubText.textContent = "Стрим обычно начинается в 13:00 (МСК)";
  liveDot.classList.remove("online");

  if (liveNowBox) liveNowBox.classList.add("hidden");
  if (liveViewerCount) liveViewerCount.classList.add("hidden");

  if (upcomingFeaturedData && startingSoonBox) {
    startingSoonBox.classList.remove("hidden");

    if (startingSoonTitle) {
      startingSoonTitle.textContent = upcomingFeaturedData.title || "Скоро начнётся стрим";
    }

    if (startingSoonDesc) {
      startingSoonDesc.textContent = upcomingFeaturedData.desc || "Следующий эфир уже запланирован на YouTube.";
    }

    if (startingSoonBtn) {
      startingSoonBtn.href = upcomingFeaturedData.url || LIVE_URL;
    }
  } else if (startingSoonBox) {
    startingSoonBox.classList.add("hidden");
  }
}

function mapYouTubeItemToStream(item, typeLabel) {
  const videoId =
    item?.id?.videoId ||
    item?.id ||
    item?.snippet?.resourceId?.videoId ||
    "";

  const snippet = item?.snippet || {};

  return {
    id: videoId,
    title: snippet.title || "Без названия",
    desc: snippet.description || "Описание отсутствует.",
    date: snippet.publishedAt || snippet.publishTime || new Date().toISOString(),
    type: typeLabel,
    isLive: typeLabel === "LIVE",
    url: videoId ? `${YOUTUBE_WATCH_BASE}${videoId}` : LIVE_URL,
    image:
      snippet.thumbnails?.high?.url ||
      snippet.thumbnails?.medium?.url ||
      snippet.thumbnails?.default?.url ||
      "images/profile.png",
    viewers: null
  };
}

function escapeHtml(text = "") {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

const _ytCache = {};

async function fetchYouTubeSearch(eventType, maxResults = 6) {
  const cacheKey = `search:${eventType}:${maxResults}`;
  const now = Date.now();

  if (_ytCache[cacheKey] && now - _ytCache[cacheKey].ts < 15000) {
    return _ytCache[cacheKey].items;
  }

  const url =
    `https://www.googleapis.com/youtube/v3/search` +
    `?part=snippet` +
    `&channelId=${YOUTUBE_CHANNEL_ID}` +
    `&eventType=${eventType}` +
    `&type=video` +
    `&order=date` +
    `&maxResults=${maxResults}` +
    `&key=${YOUTUBE_API_KEY}`;

  const response = await fetch(url);
  const data = await response.json();

  if (!response.ok) {
    console.warn("YouTube Search API error:", data?.error || data);
    return [];
  }

  const items = data.items || [];
  _ytCache[cacheKey] = { ts: now, items };
  return items;
}

async function fetchLiveViewerCount(videoId) {
  if (!videoId) return null;

  const cacheKey = `videoStats:${videoId}`;
  const now = Date.now();

  if (_ytCache[cacheKey] && now - _ytCache[cacheKey].ts < 15000) {
    return _ytCache[cacheKey].viewers;
  }

  const url =
    `https://www.googleapis.com/youtube/v3/videos` +
    `?part=liveStreamingDetails` +
    `&id=${videoId}` +
    `&key=${YOUTUBE_API_KEY}`;

  const response = await fetch(url);
  const data = await response.json();

  if (!response.ok) {
    console.warn("YouTube videos API error:", data?.error || data);
    return null;
  }

  const item = data?.items?.[0];
  const viewers = item?.liveStreamingDetails?.concurrentViewers || null;

  _ytCache[cacheKey] = { ts: now, viewers };
  return viewers;
}

async function loadYouTubeStreams() {
  const streamsSkeleton = document.getElementById("streamsSkeleton");

  try {
    if (streamsSkeleton) streamsSkeleton.classList.remove("hidden");
    if (streamsContainer) streamsContainer.innerHTML = "";

    const [liveItems, upcomingItems, completedItems] = await Promise.all([
      fetchYouTubeSearch("live", 1),
      fetchYouTubeSearch("upcoming", 6),
      fetchYouTubeSearch("completed", 12)
    ]);

    liveNowData = liveItems.length
      ? mapYouTubeItemToStream(liveItems[0], "LIVE")
      : null;

    upcomingFeaturedData = upcomingItems.length
      ? mapYouTubeItemToStream(upcomingItems[0], "Будущий эфир")
      : null;

    const upcomingStreams = upcomingItems.map((item) =>
      mapYouTubeItemToStream(item, "Будущий эфир")
    );

    const completedStreams = completedItems.map((item) =>
      mapYouTubeItemToStream(item, "Архив")
    );

    streamsData = [...upcomingStreams, ...completedStreams];

    if (liveNowData?.id) {
      try {
        const viewers = await fetchLiveViewerCount(liveNowData.id);
        if (viewers) {
          liveNowData.viewers = viewers;
        }
      } catch (viewerError) {
        console.error("Ошибка загрузки viewer count:", viewerError);
      }
    }

    renderStreams();
    updateLiveStatus();

    if (streamsSkeleton) streamsSkeleton.classList.add("hidden");
  } catch (error) {
    console.error("Ошибка загрузки YouTube стримов:", error);

    liveNowData = null;
    upcomingFeaturedData = null;
    streamsData = [];

    renderStreams();
    updateLiveStatus();

    if (streamsSkeleton) streamsSkeleton.classList.add("hidden");
  }
}

function getNextStreamTime() {
  const now = new Date();
  const moscowOffset = 3;
  const localOffset = now.getTimezoneOffset() / -60;
  const diff = moscowOffset - localOffset;

  const moscowTime = new Date(now.getTime() + diff * 60 * 60 * 1000);
  const next = new Date(moscowTime);

  next.setHours(13, 0, 0, 0);

  if (moscowTime >= next) next.setDate(next.getDate() + 1);

  while (next.getDay() === 0 || next.getDay() === 6) {
    next.setDate(next.getDate() + 1);
  }

  return new Date(next.getTime() - diff * 60 * 60 * 1000);
}

function getDayNameRu(day) {
  const names = [
    "Воскресенье",
    "Понедельник",
    "Вторник",
    "Среда",
    "Четверг",
    "Пятница",
    "Суббота"
  ];
  return names[day];
}

function padNumber(value) {
  return String(value).padStart(2, "0");
}

function updateCountdown() {
  const target = getNextStreamTime();
  const now = new Date();
  const distance = target - now;

  if (distance <= 0) return;

  const days = Math.floor(distance / (1000 * 60 * 60 * 24));
  const hours = Math.floor((distance / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((distance / (1000 * 60)) % 60);
  const seconds = Math.floor((distance / 1000) % 60);

  if (daysEl) daysEl.textContent = padNumber(days);
  if (hoursEl) hoursEl.textContent = padNumber(hours);
  if (minutesEl) minutesEl.textContent = padNumber(minutes);
  if (secondsEl) secondsEl.textContent = padNumber(seconds);

  const targetForText = new Date(target);
  const dayName = getDayNameRu(targetForText.getDay());
  if (nextStreamText) nextStreamText.textContent = `Следующий стрим: ${dayName}, 13:00 (МСК)`;
}

function initCountdown() {
  updateCountdown();
  if (countdownInterval) clearInterval(countdownInterval);
  countdownInterval = setInterval(updateCountdown, 1000);
}

function openModal() {
  if (auth.currentUser) {
    alreadyLoggedBox?.classList.remove("hidden");
    return;
  }

  alreadyLoggedBox?.classList.add("hidden");
  authModal?.classList.add("open");
  authModal?.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
}

function closeModal() {
  authModal?.classList.remove("open");
  authModal?.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
  setAuthMessage("", "");
}

function setAuthMessage(text, type = "") {
  if (!authMessage) return;
  authMessage.textContent = text;
  authMessage.className = "login-message";
  if (type) authMessage.classList.add(type);
}

function showLoginTab() {
  tabLogin?.classList.add("active");
  tabRegister?.classList.remove("active");
  loginView?.classList.remove("hidden");
  registerView?.classList.add("hidden");
  setAuthMessage("", "");
}

function showRegisterTab() {
  tabRegister?.classList.add("active");
  tabLogin?.classList.remove("active");
  registerView?.classList.remove("hidden");
  loginView?.classList.add("hidden");
  setAuthMessage("", "");
}

function togglePasswordInput(button, input) {
  if (!button || !input) return;

  button.addEventListener("click", () => {
    const isPassword = input.type === "password";
    input.type = isPassword ? "text" : "password";
    button.textContent = isPassword ? "🙈" : "👁";
  });
}

function updateAuthUI(user) {
  if (user) {
    if (openAuthTop) openAuthTop.style.display = "none";
    if (openAuthBottom) openAuthBottom.style.display = "inline-flex";
    if (logoutBtn) logoutBtn.style.display = "inline-flex";
  } else {
    if (openAuthTop) openAuthTop.style.display = "inline-flex";
    if (openAuthBottom) openAuthBottom.style.display = "inline-flex";
    if (logoutBtn) logoutBtn.style.display = "none";
  }
}

async function ensureUserDoc(user) {
  if (!user) return null;

  const ref = doc(db, "users", user.uid);
  const snap = await getDoc(ref);

  if (snap.exists()) {
    return snap.data();
  }

  let role = "Пользователь сайта";
  const userEmail = (user.email || "").toLowerCase().trim();

  if (userEmail === "den.stream.creator@gmail.com") {
    role = "Создатель канала";
  }

  if (userEmail === "igor.hub@gmail.com") {
    role = "Модератор + креатор";
  }

  const newUserData = {
    name: user.displayName || "Пользователь",
    email: user.email || "",
    role,
    avatar: "images/profile.png"
  };

  await setDoc(ref, newUserData);
  return newUserData;
}

async function loadUserProfile(user) {
  currentUserData = null;

  if (!user) {
    if (authInfo) authInfo.textContent = "Не выполнен вход";
    if (profileDisplayName) profileDisplayName.textContent = "Гость";
    if (profileRoleText) profileRoleText.textContent = "Пользователь сайта";
    if (profileStatusText) profileStatusText.textContent = "Вход не выполнен";
    if (profileEmailText) profileEmailText.textContent = "Email: —";
    if (profileAvatar) profileAvatar.src = "images/profile.png";
    adminDashboardLink?.classList.add("hidden");
    alreadyLoggedBox?.classList.add("hidden");
    return;
  }

  if (authInfo) authInfo.textContent = `Вход выполнен: ${user.email}`;

  currentUserData = await ensureUserDoc(user);

  if (profileDisplayName) profileDisplayName.textContent = currentUserData.name || "Пользователь";
  if (profileRoleText) profileRoleText.textContent = currentUserData.role || "Пользователь сайта";
  if (profileStatusText) profileStatusText.textContent = "Вы уже вошли в аккаунт";
  if (profileEmailText) profileEmailText.textContent = `Email: ${currentUserData.email || user.email}`;
  if (profileAvatar) profileAvatar.src = currentUserData.avatar || "images/profile.png";
  if (profileNameInput) profileNameInput.value = currentUserData.name || "";

  if (adminDashboardLink) {
    const allowedEmails = [
      "igor.hub@gmail.com",
      "den.stream.creator@gmail.com"
    ];

    const currentEmail = (currentUserData.email || user.email || "").toLowerCase().trim();

    if (allowedEmails.includes(currentEmail)) {
      adminDashboardLink.classList.remove("hidden");
    } else {
      adminDashboardLink.classList.add("hidden");
    }
  }
}

async function handleProfileUpdate(event) {
  event.preventDefault();

  const user = auth.currentUser;
  if (!user) {
    if (profileMessage) {
      profileMessage.textContent = "Сначала войди в аккаунт.";
      profileMessage.className = "settings-message error";
    }
    return;
  }

  const newName = profileNameInput?.value.trim();
  if (!newName) {
    if (profileMessage) {
      profileMessage.textContent = "Введите имя.";
      profileMessage.className = "settings-message error";
    }
    return;
  }

  try {
    await ensureUserDoc(user);
    await updateProfile(user, { displayName: newName });
    await updateDoc(doc(db, "users", user.uid), { name: newName });
    await loadUserProfile(user);

    if (profileMessage) {
      profileMessage.textContent = "Имя сохранено.";
      profileMessage.className = "settings-message success";
    }
  } catch (error) {
    if (profileMessage) {
      profileMessage.textContent = "Ошибка: " + error.message;
      profileMessage.className = "settings-message error";
    }
  }
}

async function handleResetFromProfile(event) {
  event.preventDefault();

  const email = resetEmailInput?.value.trim();
  if (!email) {
    if (resetMessage) {
      resetMessage.textContent = "Введите email.";
      resetMessage.className = "settings-message error";
    }
    return;
  }

  try {
    await sendPasswordResetEmail(auth, email);
    if (resetMessage) {
      resetMessage.textContent = "Письмо для сброса отправлено.";
      resetMessage.className = "settings-message success";
    }
    resetPasswordForm?.reset();
  } catch (error) {
    if (resetMessage) {
      resetMessage.textContent = "Ошибка: " + error.message;
      resetMessage.className = "settings-message error";
    }
  }
}

function initAvatarUpload() {
  avatarInput?.addEventListener("change", async () => {
    const user = auth.currentUser;
    if (!user) {
      if (profileMessage) {
        profileMessage.textContent = "Сначала войди в аккаунт.";
        profileMessage.className = "settings-message error";
      }
      return;
}

    const file = avatarInput.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async function (e) {
      try {
        await ensureUserDoc(user);

        const avatar = e.target?.result;
        await updateDoc(doc(db, "users", user.uid), { avatar });
        await loadUserProfile(user);

        if (profileMessage) {
          profileMessage.textContent = "Фото обновлено.";
          profileMessage.className = "settings-message success";
        }
      } catch (error) {
        if (profileMessage) {
          profileMessage.textContent = "Ошибка: " + error.message;
          profileMessage.className = "settings-message error";
        }
      }
    };
    reader.readAsDataURL(file);
  });

  resetAvatarBtn?.addEventListener("click", async () => {
    const user = auth.currentUser;
    if (!user) {
      if (profileMessage) {
        profileMessage.textContent = "Сначала войди в аккаунт.";
        profileMessage.className = "settings-message error";
      }
      return;
    }

    try {
      await ensureUserDoc(user);
      const avatar = "images/profile.png";
      await updateDoc(doc(db, "users", user.uid), { avatar });
      await loadUserProfile(user);

      if (profileMessage) {
        profileMessage.textContent = "Фото сброшено.";
        profileMessage.className = "settings-message success";
      }
    } catch (error) {
      if (profileMessage) {
        profileMessage.textContent = "Ошибка: " + error.message;
        profileMessage.className = "settings-message error";
      }
    }
  });
}

async function handleRegister(event) {
  event.preventDefault();

  const name = registerName?.value.trim();
  const email = registerEmail?.value.trim();
  const password = registerPassword?.value.trim();

  if (!name || !email || !password) {
    setAuthMessage("Заполни все поля.", "error");
    return;
  }

  try {
    const result = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(result.user, { displayName: name });

    let role = "Пользователь сайта";
    const userEmail = email.toLowerCase().trim();

    if (userEmail === "den.stream.creator@gmail.com") {
      role = "Создатель канала";
    }

    if (userEmail === "igor.hub@gmail.com") {
      role = "Модератор + креатор";
    }

    await setDoc(doc(db, "users", result.user.uid), {
      name,
      email,
      role,
      avatar: "images/profile.png"
    });

    setAuthMessage("Вы уже зарегистрировались. Теперь войдите в аккаунт.", "success");
    registerForm?.reset();
    showLoginTab();
    if (loginEmail) loginEmail.value = email;
  } catch (error) {
    console.log("REGISTER ERROR FULL:", error);

    if (error.code === "auth/email-already-in-use") {
      setAuthMessage("Этот email уже зарегистрирован. Перейди во Вход.", "error");
      showLoginTab();
      if (loginEmail) loginEmail.value = email;
      return;
    }

    setAuthMessage("Ошибка регистрации: " + error.message, "error");
  }
}

async function handleLogin(event) {
  event.preventDefault();

  const email = loginEmail?.value.trim();
  const password = loginPassword?.value.trim();

  if (!email || !password) {
    setAuthMessage("Введите email и пароль.", "error");
    return;
  }

  try {
    await signInWithEmailAndPassword(auth, email, password);
    setAuthMessage("Успешный вход.", "success");
    loginForm?.reset();

    setTimeout(() => {
      closeModal();
    }, 700);
  } catch (error) {
    setAuthMessage("Ошибка входа: " + error.message, "error");
  }
}

async function handleForgotPassword() {
  const email = loginEmail?.value.trim() || resetEmailInput?.value.trim();

  if (!email) {
    setAuthMessage("Сначала введи email.", "error");
    return;
  }

  try {
    await sendPasswordResetEmail(auth, email);
    setAuthMessage("Письмо для сброса пароля отправлено.", "success");
  } catch (error) {
    setAuthMessage("Ошибка сброса: " + error.message, "error");
  }
}

function observeReveals() {
  const revealItems = document.querySelectorAll(".reveal");
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("show");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.14 });

  revealItems.forEach((item) => {
    if (!item.classList.contains("show")) observer.observe(item);
  });
}

function initActiveNavOnScroll() {
  const sections = document.querySelectorAll("main section[id]");
  const navLinks = document.querySelectorAll(".nav-link");

  function updateActiveLink() {
    let currentId = "home";

    sections.forEach((section) => {
      const top = section.offsetTop - 120;
      const height = section.offsetHeight;

      if (window.scrollY >= top && window.scrollY < top + height) {
        currentId = section.getAttribute("id");
      }
    });

    navLinks.forEach((link) => {
      link.classList.toggle("active", link.getAttribute("href") === `#${currentId}`);
    });
  }

  window.addEventListener("scroll", updateActiveLink);
  updateActiveLink();
}

function initScrollEffects() {
  function updateProgress() {
    const scrollTop = window.scrollY;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const progress = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;

    if (scrollProgress) scrollProgress.style.width = `${progress}%`;

    if (scrollTop > 500) backToTop?.classList.add("show");
    else backToTop?.classList.remove("show");
  }

  window.addEventListener("scroll", updateProgress);
  updateProgress();

  backToTop?.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}

function initMouseGlow() {
  document.addEventListener("mousemove", (e) => {
    if (!mouseGlow) return;
    mouseGlow.style.left = `${e.clientX}px`;
    mouseGlow.style.top = `${e.clientY}px`;
  });
}

function initModal() {
  [openAuthTop, openAuthBottom].forEach((button) => {
    button?.addEventListener("click", openModal);
  });

  closeAuthBtn?.addEventListener("click", closeModal);
  modalBackdrop?.addEventListener("click", closeModal);

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeModal();
  });

  tabLogin?.addEventListener("click", showLoginTab);
  tabRegister?.addEventListener("click", showRegisterTab);
}

function initAuthHandlers() {
  loginForm?.addEventListener("submit", handleLogin);
  registerForm?.addEventListener("submit", handleRegister);
  forgotPasswordBtn?.addEventListener("click", handleForgotPassword);
  profileForm?.addEventListener("submit", handleProfileUpdate);
  resetPasswordForm?.addEventListener("submit", handleResetFromProfile);

  logoutBtn?.addEventListener("click", async () => {
    try {
      await signOut(auth);
      setAuthMessage("Вы вышли из аккаунта.", "success");
      alreadyLoggedBox?.classList.add("hidden");
    } catch (error) {
      console.error("Logout error:", error);
    }
  });

  alreadyLogoutBtn?.addEventListener("click", async () => {
    try {
      await signOut(auth);
      alreadyLoggedBox?.classList.add("hidden");
      setAuthMessage("Вы вышли из аккаунта.", "success");
    } catch (error) {
      console.error("Logout error:", error);
    }
  });

  onAuthStateChanged(auth, async (user) => {
    updateAuthUI(user);

    if (user) {
      console.log("User logged in:", user.email);

      try {
        await ensureUserDoc(user);

        await addDoc(collection(db, "loginLogs"), {
          uid: user.uid,
          email: user.email,
          loginTime: serverTimestamp(),
          userAgent: navigator.userAgent
        });
      } catch (err) {
        console.error("Login log error:", err);
      }
    } else {
      console.log("User logged out");
    }

    await loadUserProfile(user);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  applySavedTheme();
  initThemeSwitcher();
  initSearchAndSort();
  loadYouTubeStreams();
  initCountdown();
  observeReveals();
  initActiveNavOnScroll();
  initScrollEffects();
  initMouseGlow();
  initModal();
  initAuthHandlers();
  initAvatarUpload();

  togglePasswordInput(toggleLoginPassword, loginPassword);
  togglePasswordInput(toggleRegisterPassword, registerPassword);

  setInterval(loadYouTubeStreams, 300000);
});
