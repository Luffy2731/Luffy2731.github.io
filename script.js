// Авторизация через Firebase (GitHub, Google, почта/пароль) + Realtime Database
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  GithubAuthProvider,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getDatabase,
  ref,
  push,
  onValue,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

// Настройки проекта из Firebase Console → Project settings → Your apps → SDK setup and configuration
const firebaseConfig = {
  apiKey: "AIzaSyATNwAt9pI_PqVQtdhEFMQzp_ceaCWgRyw",
  authDomain: "infobez-chistyakov.firebaseapp.com",
  databaseURL: "https://infobez-chistyakov-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "infobez-chistyakov",
  storageBucket: "infobez-chistyakov.firebasestorage.app",
  messagingSenderId: "599517114080",
  appId: "1:599517114080:web:9a06727537e84ce9d76a85"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);
const itemsRef = ref(db, "items");

const $ = (id) => document.getElementById(id);
const loginBlock = $("login-block");
const userBlock = $("user-block");
const message = $("message");
const list = $("items-list");

function showMessage(text, type = "ok") {
  message.textContent = text;
  message.className = "message " + type;
}

function showError(error) {
  console.error(error);
  showMessage("Ошибка: " + (error.code || error.message), "error");
}

// --- Вход через GitHub (всплывающее окно) ---
$("btn-github").addEventListener("click", () => {
  signInWithPopup(auth, new GithubAuthProvider()).catch(showError);
});

// --- Вход через GitHub без всплывающего окна (signInWithRedirect) ---
$("btn-github-redirect").addEventListener("click", () => {
  signInWithRedirect(auth, new GithubAuthProvider()).catch(showError);
});

// Результат после возвращения со страницы GitHub
getRedirectResult(auth)
  .then((result) => {
    if (result) {
      const credential = GithubAuthProvider.credentialFromResult(result);
      console.log("Успешный вход через redirect:", result.user, credential?.accessToken ? "(токен получен)" : "");
    }
  })
  .catch(showError);

// --- Вход через Google ---
$("btn-google").addEventListener("click", () => {
  signInWithPopup(auth, new GoogleAuthProvider()).catch(showError);
});

// --- Вход и регистрация по почте и паролю ---
$("email-form").addEventListener("submit", (e) => {
  e.preventDefault();
  signInWithEmailAndPassword(auth, $("email").value, $("password").value).catch(showError);
});

$("btn-email-register").addEventListener("click", () => {
  const email = $("email").value;
  const password = $("password").value;
  if (!email || password.length < 6) {
    showMessage("Введите почту и пароль не короче 6 символов", "error");
    return;
  }
  createUserWithEmailAndPassword(auth, email, password)
    .then(() => showMessage("Аккаунт создан"))
    .catch(showError);
});

// --- Выход ---
$("btn-logout").addEventListener("click", () => {
  signOut(auth).then(() => showMessage("Вы вышли из аккаунта")).catch(showError);
});

// --- Добавление записи в базу (только для вошедших) ---
$("add-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const user = auth.currentUser;
  const text = $("new-item").value.trim();
  if (!user || !text) return;
  push(itemsRef, {
    text,
    author: user.displayName || user.email || "Без имени",
    uid: user.uid,
    createdAt: serverTimestamp()
  })
    .then(() => {
      $("new-item").value = "";
      showMessage("Запись добавлена");
    })
    .catch(showError);
});

// --- Список записей из базы ---
let unsubscribeItems = null;

function renderItems(snapshot) {
  list.innerHTML = "";
  const items = [];
  snapshot.forEach((child) => { items.push(child.val()); });
  if (items.length === 0) {
    list.innerHTML = "<li>Пока нет записей</li>";
    return;
  }
  items.reverse().forEach((item) => {
    const li = document.createElement("li");
    li.textContent = item.text;                // textContent — защита от XSS
    const meta = document.createElement("span");
    meta.className = "meta";
    const date = item.createdAt ? new Date(item.createdAt).toLocaleString("ru-RU") : "";
    meta.textContent = `${item.author || ""} ${date}`;
    li.appendChild(meta);
    list.appendChild(li);
  });
}

// --- Следим за состоянием входа ---
onAuthStateChanged(auth, (user) => {
  if (user) {
    const name = user.displayName || user.email || "пользователь";
    $("hello-text").textContent = `Привет, ${name}!`;
    $("user-info").textContent = `Вход через: ${user.providerData.map((p) => p.providerId).join(", ")}`;
    if (user.photoURL) {
      $("user-photo").src = user.photoURL;
      $("user-photo").hidden = false;
    } else {
      $("user-photo").hidden = true;
    }
    loginBlock.hidden = true;
    userBlock.hidden = false;
    unsubscribeItems = onValue(itemsRef, renderItems, showError);
  } else {
    if (unsubscribeItems) { unsubscribeItems(); unsubscribeItems = null; }
    list.innerHTML = "";
    loginBlock.hidden = false;
    userBlock.hidden = true;
  }
});
