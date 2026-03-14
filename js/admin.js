import { auth, db } from "./firebase-config.js";
import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  doc,
  getDoc,
  collection,
  getDocs,
  updateDoc,
  query,
  orderBy,
  limit
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const adminStatus = document.getElementById("adminStatus");
const accessDenied = document.getElementById("accessDenied");
const dashboardContent = document.getElementById("dashboardContent");
const logoutBtn = document.getElementById("logoutBtn");

const statUsers = document.getElementById("statUsers");
const statLogins = document.getElementById("statLogins");
const statMods = document.getElementById("statMods");

const usersList = document.getElementById("usersList");
const usersMessage = document.getElementById("usersMessage");
const logsTableBody = document.getElementById("logsTableBody");

const themeToggleAdmin = document.getElementById("themeToggleAdmin");
const themeOrder = ["dark", "red", "cyan", "gold"];

const allowedEmails = [
  "igor.hub@gmail.com",
  "den.stream.creator@gmail.com"
];

function applySavedTheme() {
  const savedTheme = localStorage.getItem("site-theme") || "dark";
  document.body.setAttribute("data-theme", savedTheme);
}

function initThemeSwitcher() {
  if (!themeToggleAdmin) return;

  themeToggleAdmin.addEventListener("click", () => {
    const current = document.body.getAttribute("data-theme") || "dark";
    const currentIndex = themeOrder.indexOf(current);
    const nextTheme = themeOrder[(currentIndex + 1) % themeOrder.length];

    document.body.setAttribute("data-theme", nextTheme);
    localStorage.setItem("site-theme", nextTheme);
  });
}

function formatDate(value) {
  if (!value) return "—";

  try {
    const date = value.toDate ? value.toDate() : new Date(value);
    return date.toLocaleString("ru-RU", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  } catch {
    return "—";
  }
}

function shortUserAgent(ua) {
  if (!ua) return "—";
  if (ua.includes("Edg")) return "Edge";
  if (ua.includes("Chrome")) return "Chrome";
  if (ua.includes("Firefox")) return "Firefox";
  if (ua.includes("Safari") && !ua.includes("Chrome")) return "Safari";
  return ua.slice(0, 40);
}

function setUsersMessage(text, type = "") {
  if (!usersMessage) return;
  usersMessage.textContent = text;
  usersMessage.className = "settings-message";
  if (type) usersMessage.classList.add(type);
}

async function loadStatsAndUsers() {
  const usersSnapshot = await getDocs(collection(db, "users"));
  const logsSnapshot = await getDocs(collection(db, "loginLogs"));

  const users = usersSnapshot.docs.map((d) => ({
    id: d.id,
    ...d.data()
  }));

  const logs = logsSnapshot.docs.map((d) => ({
    id: d.id,
    ...d.data()
  }));

  if (statUsers) statUsers.textContent = String(users.length);
  if (statLogins) statLogins.textContent = String(logs.length);
  if (statMods) {
    statMods.textContent = String(
      users.filter((u) => u.role === "Модератор + креатор").length
    );
  }

  renderUsers(users);
  await loadLogs();
}

function renderUsers(users) {
  if (!usersList) return;

  if (!users.length) {
    usersList.innerHTML = `<div class="stream-empty glass">Пользователей пока нет.</div>`;
    return;
  }

  usersList.innerHTML = users.map((user) => {
    const safeName = user.name || "Без имени";
    const safeEmail = user.email || "Без email";
    const safeRole = user.role || "Пользователь сайта";

    return `
      <div class="admin-user-card">
        <div class="admin-user-info">
          <strong>${safeName}</strong>
          <span>${safeEmail}</span>
          <span>Текущая роль: ${safeRole}</span>
        </div>

        <div class="admin-user-actions">
          <select data-uid="${user.id}" class="roleSelect">
            <option value="Пользователь сайта" ${safeRole === "Пользователь сайта" ? "selected" : ""}>Пользователь сайта</option>
            <option value="Модератор + креатор" ${safeRole === "Модератор + креатор" ? "selected" : ""}>Модератор + креатор</option>
            <option value="Создатель канала" ${safeRole === "Создатель канала" ? "selected" : ""}>Создатель канала</option>
          </select>

          <button class="btn btn-secondary saveRoleBtn" data-uid="${user.id}" type="button">
            Сохранить
          </button>
        </div>
      </div>
    `;
  }).join("");

  bindRoleButtons();
}

function bindRoleButtons() {
  const buttons = document.querySelectorAll(".saveRoleBtn");

  buttons.forEach((button) => {
    button.addEventListener("click", async () => {
      const uid = button.dataset.uid;
      const select = document.querySelector(`.roleSelect[data-uid="${uid}"]`);
      if (!select) return;

      const newRole = select.value;

      try {
        await updateDoc(doc(db, "users", uid), { role: newRole });
        setUsersMessage("Роль обновлена.", "success");
        await loadStatsAndUsers();
      } catch (error) {
        setUsersMessage("Ошибка обновления роли: " + error.message, "error");
      }
    });
  });
}

async function loadLogs() {
  if (!logsTableBody) return;

  try {
    const logsQuery = query(
      collection(db, "loginLogs"),
      orderBy("loginTime", "desc"),
      limit(25)
    );

    const logsSnapshot = await getDocs(logsQuery);
    const logs = logsSnapshot.docs.map((d) => d.data());

    if (!logs.length) {
      logsTableBody.innerHTML = `
        <tr>
          <td colspan="3">Логов пока нет</td>
        </tr>
      `;
      return;
    }

    logsTableBody.innerHTML = logs.map((log) => `
      <tr>
        <td>${log.email || "—"}</td>
        <td>${formatDate(log.loginTime)}</td>
        <td>${shortUserAgent(log.userAgent)}</td>
      </tr>
    `).join("");
  } catch (error) {
    logsTableBody.innerHTML = `
      <tr>
        <td colspan="3">Ошибка загрузки логов: ${error.message}</td>
      </tr>
    `;
  }
}

async function checkAccess(user) {
  if (!user) {
    if (adminStatus) adminStatus.textContent = "Сначала войди в аккаунт.";
    accessDenied?.classList.remove("hidden");
    dashboardContent?.classList.add("hidden");
    return;
  }

  const currentEmail = (user.email || "").toLowerCase().trim();

  if (!allowedEmails.includes(currentEmail)) {
    if (adminStatus) {
      adminStatus.textContent = "У вас нет доступа к dashboard.";
    }
    accessDenied?.classList.remove("hidden");
    dashboardContent?.classList.add("hidden");
    return;
  }

  const userRef = doc(db, "users", user.uid);
  const userSnap = await getDoc(userRef);

  if (!userSnap.exists()) {
    if (adminStatus) adminStatus.textContent = `Доступ открыт: ${user.email}`;
    accessDenied?.classList.add("hidden");
    dashboardContent?.classList.remove("hidden");
    await loadStatsAndUsers();
    return;
  }

  const userData = userSnap.data();

  if (adminStatus) {
    adminStatus.textContent = `Доступ открыт: ${user.email} (${userData.role || "Пользователь"})`;
  }

  accessDenied?.classList.add("hidden");
  dashboardContent?.classList.remove("hidden");

  await loadStatsAndUsers();
}

function initSidebarLinks() {
  const links = document.querySelectorAll(".dashboard-menu-link");

  links.forEach((link) => {
    link.addEventListener("click", (event) => {
      const href = link.getAttribute("href");
      if (!href || !href.startsWith("#")) return;

      const target = document.querySelector(href);
      if (!target) return;

      event.preventDefault();

      target.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });

      links.forEach((item) => item.classList.remove("active"));
      link.classList.add("active");
    });
  });

  const sections = document.querySelectorAll("section[id]");

  function updateActiveLink() {
    let currentId = "overview";

    sections.forEach((section) => {
      const top = section.offsetTop - 140;
      const height = section.offsetHeight;

      if (window.scrollY >= top && window.scrollY < top + height) {
        currentId = section.getAttribute("id");
      }
    });

    links.forEach((link) => {
      const href = link.getAttribute("href");
      link.classList.toggle("active", href === `#${currentId}`);
    });
  }

  window.addEventListener("scroll", updateActiveLink);
  updateActiveLink();
}

logoutBtn?.addEventListener("click", async () => {
  await signOut(auth);
  window.location.href = "index.html";
});

onAuthStateChanged(auth, async (user) => {
  try {
    await checkAccess(user);
  } catch (error) {
    if (adminStatus) {
      adminStatus.textContent = "Ошибка загрузки панели: " + error.message;
    }
    accessDenied?.classList.remove("hidden");
    dashboardContent?.classList.add("hidden");
  }
});

applySavedTheme();
initThemeSwitcher();
initSidebarLinks();
