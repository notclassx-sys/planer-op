import './style.css'
import { db, auth, googleProvider } from './firebase'
import { signInWithPopup, signOut, onAuthStateChanged } from "firebase/auth";
import { doc, setDoc, onSnapshot, getDoc } from "firebase/firestore";

// State Management
let state = {
  user: null,
  currentDate: new Date(),
  tasks: [], 
  ticks: {}  
};

// DOM Elements
const appDiv = document.querySelector('#app');
const loginOverlay = document.querySelector('#loginOverlay');
const loginBtn = document.querySelector('#loginBtn');
const logoutBtn = document.querySelector('#logoutBtn');
const userAvatar = document.querySelector('#userAvatar');
const userWelcome = document.querySelector('#userWelcome');

const taskTableBody = document.querySelector('#taskTableBody');
const headerRow = document.querySelector('#headerRow');
const monthYearDisplay = document.querySelector('#monthYearDisplay');
const completionRateText = document.querySelector('#completionRate');
const taskInput = document.querySelector('#taskInput');
const timeInput = document.querySelector('#timeInput');
const addTaskBtn = document.querySelector('#addTaskBtn');
const prevMonthBtn = document.querySelector('#prevMonth');
const nextMonthBtn = document.querySelector('#nextMonth');

let unsubscribeFirestore = null;

// Initialize
function init() {
  setupEventListeners();
  
  // Auth state listener
  onAuthStateChanged(auth, async (user) => {
    if (user) {
      state.user = user;
      loginOverlay.style.display = 'none';
      appDiv.style.display = 'flex';
      
      userAvatar.src = user.photoURL || 'https://via.placeholder.com/28';
      userWelcome.textContent = `Welcome, ${user.displayName.split(' ')[0]}!`;
      
      await handleAuthSync(user.uid);
    } else {
      state.user = null;
      loginOverlay.style.display = 'flex';
      appDiv.style.display = 'none';
      if (unsubscribeFirestore) unsubscribeFirestore();
    }
  });
}

async function handleAuthSync(uid) {
  const userDocRef = doc(db, "planner", uid);
  const guestDocRef = doc(db, "planner", "pcm_tracker_user_1");
  
  // Check if migration is needed
  try {
    const userDocSnap = await getDoc(userDocRef);
    if (!userDocSnap.exists()) {
      const guestDocSnap = await getDoc(guestDocRef);
      if (guestDocSnap.exists()) {
        console.log("Migrating guest data to user...");
        await setDoc(userDocRef, guestDocSnap.data());
      }
    }
  } catch (e) { console.error("Migration error:", e); }

  // Real-time listener for current user
  if (unsubscribeFirestore) unsubscribeFirestore();
  unsubscribeFirestore = onSnapshot(userDocRef, (docSnap) => {
    if (docSnap.exists()) {
      const data = docSnap.data();
      state.tasks = data.tasks || [];
      state.ticks = data.ticks || {};
      renderAll();
    } else {
      // Initialize if empty
      state.tasks = [
        { id: "t1", name: "Physics", time: "10:00-12:00" },
        { id: "t2", name: "Chemistry", time: "12:00-2:00" },
        { id: "t3", name: "Maths", time: "2:00-4:00" }
      ];
      saveState();
    }
  });
}

function setupEventListeners() {
  loginBtn.addEventListener('click', () => signInWithPopup(auth, googleProvider));
  logoutBtn.addEventListener('click', () => signOut(auth));
  addTaskBtn.addEventListener('click', addNewTask);
  
  prevMonthBtn.addEventListener('click', () => {
    state.currentDate.setMonth(state.currentDate.getMonth() - 1);
    renderAll();
  });

  nextMonthBtn.addEventListener('click', () => {
    state.currentDate.setMonth(state.currentDate.getMonth() + 1);
    renderAll();
  });
}

// Rendering Logic
function renderAll() {
  renderHeader();
  renderRows();
  updateStats();
  
  monthYearDisplay.textContent = state.currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function renderHeader() {
  const year = state.currentDate.getFullYear();
  const month = state.currentDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  
  const taskHeader = '<th class="sticky-col header-cell">Task (Time)</th>';
  let dateHeaders = '';
  
  for (let d = 1; d <= daysInMonth; d++) {
    const date = new Date(year, month, d);
    const dayName = date.toLocaleDateString('en-US', { weekday: 'short' });
    dateHeaders += `
      <th class="date-col">
        <div class="day-header">
          <span class="num">${d}</span>
          <span class="name">${dayName}</span>
        </div>
      </th>
    `;
  }
  
  headerRow.innerHTML = taskHeader + dateHeaders;
}

function renderRows() {
  const year = state.currentDate.getFullYear();
  const month = state.currentDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  
  taskTableBody.innerHTML = '';
  
  state.tasks.forEach(task => {
    const tr = document.createElement('tr');
    tr.className = 'grid-row';
    
    let html = `
      <td class="sticky-col task-cell">
        <button class="btn-delete" onclick="window.deleteTask('${task.id}')">×</button>
        <div class="task-info">
          <span>${task.name}</span>
          <span class="time">(${task.time})</span>
        </div>
      </td>
    `;
    
    for (let d = 1; d <= daysInMonth; d++) {
      const dateKey = `${year}-${(month + 1).toString().padStart(2, '0')}-${d.toString().padStart(2, '0')}`;
      const tickKey = `${dateKey}-${task.id}`;
      const isChecked = state.ticks[tickKey] ? 'checked' : '';
      
      html += `
        <td>
          <div class="tick-area" onclick="window.toggleTick('${tickKey}')">
            <div class="dot ${isChecked}"></div>
          </div>
        </td>
      `;
    }
    
    tr.innerHTML = html;
    taskTableBody.appendChild(tr);
  });
}

function addNewTask() {
  const name = taskInput.value.trim();
  const time = timeInput.value.trim();
  if (!name) return;
  
  const newTask = {
    id: "t" + Date.now(),
    name,
    time: time || "Anytime"
  };
  
  state.tasks.push(newTask);
  taskInput.value = '';
  timeInput.value = '';
  
  saveState();
}

function deleteTask(taskId) {
  if (!confirm("Delete this task?")) return;
  state.tasks = state.tasks.filter(t => t.id !== taskId);
  Object.keys(state.ticks).forEach(key => { if (key.endsWith(`-${taskId}`)) delete state.ticks[key]; });
  saveState();
  renderAll();
}

function toggleTick(tickKey) {
  state.ticks[tickKey] = !state.ticks[tickKey];
  if (!state.ticks[tickKey]) delete state.ticks[tickKey];
  saveState();
  renderAll();
}

async function saveState() {
  if (!state.user) return;
  try {
    const userDocRef = doc(db, "planner", state.user.uid);
    await setDoc(userDocRef, {
      tasks: state.tasks,
      ticks: state.ticks
    });
  } catch (e) {
    console.error("Firebase Sync Error:", e);
  }
}

function updateStats() {
  const year = state.currentDate.getFullYear();
  const month = state.currentDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthPrefix = `${year}-${(month + 1).toString().padStart(2, '0')}`;
  let completed = 0;
  
  Object.keys(state.ticks).forEach(key => { if (key.startsWith(monthPrefix) && state.ticks[key]) completed++; });
  
  const totalSlots = state.tasks.length * daysInMonth;
  const rate = totalSlots > 0 ? Math.round((completed / totalSlots) * 100) : 0;
  completionRateText.textContent = `${rate}%`;
}

window.toggleTick = toggleTick;
window.deleteTask = deleteTask;

init();
