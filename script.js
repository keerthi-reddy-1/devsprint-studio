const STORAGE_KEY = "devsprint_studio_v1";
const MAX_SQUAD_FRIENDS = 5;

const defaultState = {
  subjects: [],
  notes: [],
  readinessItems: [
    { id: 1, label: "Clean 1-page ATS-friendly layout (consistent fonts, zero typos, PDF export)", done: false },
    { id: 2, label: "Header links verified (GitHub, LinkedIn, Portfolio/Email clickable)", done: false },
    { id: 3, label: "2+ deployed projects with live URLs, clean READMEs & tech stack tags", done: false },
    { id: 4, label: "Project bullets written with action verbs + measurable impact metrics", done: false },
    { id: 5, label: "Categorized technical skills (Languages, Frameworks, Databases, Tools)", done: false },
    { id: 6, label: "Consistent DSA & problem-solving practice log (Arrays, Trees, DP, Graphs)", done: false },
    { id: 7, label: "Core CS fundamentals revised (OOP, DBMS, OS, Computer Networks)", done: false },
    { id: 8, label: "Git & GitHub workflow active (meaningful commits, branches, PR hygiene)", done: false },
    { id: 9, label: "Internships, hackathons, open-source, or leadership roles highlighted", done: false },
    { id: 10, label: "Peer/mentor review completed & tailored to target role keywords", done: false }
  ],
  myStatus: {
    text: "Setting up DevSprint Studio workspace",
    focusMinutesToday: 0
  },
  squadFriends: []
};

let state = loadState();
let timerSeconds = 25 * 60;
let timerInterval = null;
let currentMode = { type: "focus", minutes: 25 };

let fbApp = null;
let fbAuth = null;
let fbDb = null;
let currentUser = null;
let currentHandle = "";
let incomingRequests = {};
let approvedFriendFeeds = {};
let friendListeners = [];

function normalizeHandle(raw) {
  return (raw || "").trim().toLowerCase().replace(/^@+/, "").replace(/[^a-z0-9_]/g, "");
}

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved) return structuredClone(defaultState);
    return {
      ...structuredClone(defaultState),
      ...saved,
      myStatus: { ...structuredClone(defaultState.myStatus), ...(saved.myStatus || {}) }
    };
  } catch {
    return structuredClone(defaultState);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  syncMyFeedToFirebase();
  renderAll();
}

function addSubject(event) {
  event.preventDefault();
  const input = document.getElementById("newSubjectInput");
  const name = input.value.trim();
  if (!name) return;

  state.subjects.push({
    id: Date.now(),
    name,
    focusMinutes: 0,
    topics: []
  });

  input.value = "";
  saveState();
}

function removeSubject(subjectId) {
  state.subjects = state.subjects.filter((s) => s.id !== subjectId);
  saveState();
}

function addTopic(event, subjectId) {
  event.preventDefault();
  const input = document.getElementById(`topic-input-${subjectId}`);
  const title = input.value.trim();
  if (!title) return;

  const subject = state.subjects.find((s) => s.id === subjectId);
  if (!subject) return;

  subject.topics.push({
    id: Date.now(),
    title,
    status: "Pending"
  });

  input.value = "";
  saveState();
}

function cycleTopicStatus(subjectId, topicId) {
  const order = ["Pending", "In Progress", "Revised"];
  const subject = state.subjects.find((s) => s.id === subjectId);
  if (!subject) return;
  const topic = subject.topics.find((t) => t.id === topicId);
  if (!topic) return;

  const nextIdx = (order.indexOf(topic.status) + 1) % order.length;
  topic.status = order[nextIdx];
  saveState();
}

function getTopicBadgeClass(status) {
  if (status === "Revised") return "text-bg-success";
  if (status === "In Progress") return "text-bg-warning";
  return "text-bg-secondary";
}

function setTimerMode(type, minutes) {
  pauseTimer();
  currentMode = { type, minutes };
  timerSeconds = minutes * 60;

  document.getElementById("modeFocusBtn").classList.toggle("active", type === "focus");
  document.getElementById("modeLabBtn").classList.toggle("active", type === "lab");
  document.getElementById("modeBreakBtn").classList.toggle("active", type === "break");
  updateTimerDisplay();
}

function updateTimerDisplay() {
  const mins = String(Math.floor(timerSeconds / 60)).padStart(2, "0");
  const secs = String(timerSeconds % 60).padStart(2, "0");
  document.getElementById("timerDisplay").textContent = `${mins}:${secs}`;
}

function startTimer() {
  if (timerInterval) return;
  timerInterval = setInterval(() => {
    if (timerSeconds > 0) {
      timerSeconds -= 1;
      updateTimerDisplay();
      return;
    }

    pauseTimer();
    if (currentMode.type !== "break") {
      const subjectId = Number(document.getElementById("timerSubjectSelect").value);
      const subject = state.subjects.find((s) => s.id === subjectId);
      if (subject) {
        subject.focusMinutes += currentMode.minutes;
      }
      state.myStatus.focusMinutesToday += currentMode.minutes;
      saveState();
    }
    resetTimer();
  }, 1000);
}

function pauseTimer() {
  clearInterval(timerInterval);
  timerInterval = null;
}

function resetTimer() {
  pauseTimer();
  timerSeconds = currentMode.minutes * 60;
  updateTimerDisplay();
}

function toggleReadinessItem(id) {
  const item = state.readinessItems.find((r) => r.id === id);
  if (!item) return;
  item.done = !item.done;
  saveState();
}

function addRevisionNote(event) {
  event.preventDefault();
  const subject = document.getElementById("noteSubjectSelect").value || "General";
  const title = document.getElementById("noteTitleInput").value.trim();
  const body = document.getElementById("noteBodyInput").value.trim();
  if (!title || !body) return;

  state.notes.unshift({
    id: Date.now(),
    subject,
    title,
    body
  });

  document.getElementById("noteTitleInput").value = "";
  document.getElementById("noteBodyInput").value = "";
  saveState();
}

function deleteRevisionNote(id) {
  state.notes = state.notes.filter((n) => n.id !== id);
  saveState();
}

function updateMySquadStatus() {
  const input = document.getElementById("myDailyUpdateInput");
  const text = input.value.trim();
  if (!text) return;
  state.myStatus.text = text;
  input.value = "";
  saveState();
}

function exportWorkspaceJSON() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "devsprint-studio-backup.json";
  link.click();
  URL.revokeObjectURL(url);
}

function importWorkspaceJSON(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      state = {
        ...structuredClone(defaultState),
        ...parsed,
        myStatus: { ...structuredClone(defaultState.myStatus), ...(parsed.myStatus || {}) }
      };
      saveState();
    } catch {
      alert("Invalid JSON backup file.");
    }
  };
  reader.readAsText(file);
  event.target.value = "";
}

function isFirebaseConfigured() {
  return typeof firebase !== "undefined" &&
    typeof FIREBASE_CONFIG !== "undefined" &&
    FIREBASE_CONFIG.apiKey &&
    !FIREBASE_CONFIG.apiKey.startsWith("PASTE_");
}

function initFirebaseSync() {
  const badge = document.getElementById("cloudSyncBadge");
  if (!isFirebaseConfigured()) {
    badge.textContent = "Local Mode";
    return;
  }

  fbApp = firebase.apps.length ? firebase.app() : firebase.initializeApp(FIREBASE_CONFIG);
  fbAuth = firebase.auth();
  fbDb = firebase.database();
  badge.textContent = "Cloud Ready";

  fbAuth.onAuthStateChanged(async (user) => {
    clearFriendListeners();
    approvedFriendFeeds = {};
    incomingRequests = {};

    if (!user) {
      currentUser = null;
      currentHandle = "";
      document.getElementById("authPanel").classList.remove("d-none");
      document.getElementById("signedInBanner").classList.add("d-none");
      document.getElementById("logoutBtn").classList.add("d-none");
      badge.textContent = "Signed Out";
      renderSquad();
      renderStats();
      return;
    }

    currentUser = user;
    document.getElementById("authPanel").classList.add("d-none");
    document.getElementById("signedInBanner").classList.remove("d-none");
    document.getElementById("logoutBtn").classList.remove("d-none");
    badge.textContent = "Live Squad Sync";

    const profileSnap = await fbDb.ref(`users/${user.uid}/profile`).get();
    const typedHandle = normalizeHandle(document.getElementById("squadHandleInput").value);
    const handle = profileSnap.val()?.handle || typedHandle || user.email.split("@")[0].replace(/[^a-z0-9_]/g, "");
    currentHandle = handle;

    if (handle) {
      await fbDb.ref(`handles/${handle}`).set({ uid: user.uid, email: user.email });
    }
    await fbDb.ref(`users/${user.uid}/profile`).set({
      handle: currentHandle,
      email: user.email
    });

    await syncMyFeedToFirebase();
    listenToSquadData(user.uid);
  });
}

async function handleSquadAuth(event) {
  event.preventDefault();
  if (!isFirebaseConfigured()) {
    alert("Add your real Firebase keys in firebase-config.js first.");
    return;
  }

  const action = event.submitter?.value || "login";
  const email = document.getElementById("squadEmailInput").value.trim();
  const password = document.getElementById("squadPasswordInput").value;
  const handle = normalizeHandle(document.getElementById("squadHandleInput").value);

  try {
    if (action === "signup") {
      if (!handle) {
        alert("Enter a unique handle (e.g., keerthi) to create an account.");
        return;
      }
      const existingHandle = await fbDb.ref(`handles/${handle}`).get();
      if (existingHandle.exists()) {
        alert(`Handle @${handle} is already taken.`);
        return;
      }
      await fbAuth.createUserWithEmailAndPassword(email, password);
    } else {
      await fbAuth.signInWithEmailAndPassword(email, password);
    }
  } catch (err) {
    alert(err.message);
  }
}

async function signOutSquadUser() {
  if (!fbAuth) return;
  await fbAuth.signOut();
}

async function syncMyFeedToFirebase() {
  if (!fbDb || !currentUser) return;
  const totalRevised = state.subjects.reduce(
    (sum, s) => sum + s.topics.filter((t) => t.status === "Revised").length,
    0
  );
  await fbDb.ref(`users/${currentUser.uid}/feed`).set({
    handle: currentHandle || currentUser.email,
    statusText: state.myStatus.text,
    focusMinutesToday: state.myStatus.focusMinutesToday,
    subjectsCount: state.subjects.length,
    revisedTopics: totalRevised,
    updatedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  });
}

function clearFriendListeners() {
  friendListeners.forEach(({ ref, cb }) => ref.off("value", cb));
  friendListeners = [];
}

function listenToSquadData(uid) {
  const incomingRef = fbDb.ref(`squads/${uid}/incoming`);
  const incomingCb = (snap) => {
    incomingRequests = snap.val() || {};
    renderSquad();
  };
  incomingRef.on("value", incomingCb);
  friendListeners.push({ ref: incomingRef, cb: incomingCb });

  const approvedRef = fbDb.ref(`squads/${uid}/approved`);
  const approvedCb = (snap) => {
    const approvedMap = snap.val() || {};
    const friendUids = Object.keys(approvedMap).filter((k) => approvedMap[k] === true).slice(0, MAX_SQUAD_FRIENDS);

    clearFriendListeners();
    friendListeners.push({ ref: incomingRef, cb: incomingCb });
    friendListeners.push({ ref: approvedRef, cb: approvedCb });

    approvedFriendFeeds = {};
    friendUids.forEach((fUid) => {
      const fFeedRef = fbDb.ref(`users/${fUid}/feed`);
      const fFeedCb = (fSnap) => {
        if (fSnap.exists()) {
          approvedFriendFeeds[fUid] = fSnap.val();
        } else {
          delete approvedFriendFeeds[fUid];
        }
        renderSquad();
        renderStats();
      };
      fFeedRef.on("value", fFeedCb);
      friendListeners.push({ ref: fFeedRef, cb: fFeedCb });
    });

    renderSquad();
    renderStats();
  };
  approvedRef.on("value", approvedCb);
  friendListeners.push({ ref: approvedRef, cb: approvedCb });
}

async function sendSquadRequest(event) {
  event.preventDefault();
  if (!fbDb || !currentUser) {
    alert("Sign in first to send a Study Squad request.");
    return;
  }

  const targetHandle = normalizeHandle(document.getElementById("requestFriendHandleInput").value);
  if (!targetHandle) return;
  if (targetHandle === currentHandle) {
    alert("You cannot send a request to yourself.");
    return;
  }

  const approvedSnap = await fbDb.ref(`squads/${currentUser.uid}/approved`).get();
  const approvedCount = Object.keys(approvedSnap.val() || {}).length;
  if (approvedCount >= MAX_SQUAD_FRIENDS) {
    alert(`Study Squad limit reached (${MAX_SQUAD_FRIENDS} approved friends max).`);
    return;
  }

  const handleSnap = await fbDb.ref(`handles/${targetHandle}`).get();
  if (!handleSnap.exists()) {
    alert(`No user found with handle @${targetHandle}.`);
    return;
  }

  const targetUid = handleSnap.val().uid;
  await fbDb.ref(`squads/${targetUid}/incoming/${currentUser.uid}`).set({
    fromUid: currentUser.uid,
    fromHandle: currentHandle || currentUser.email,
    statusText: state.myStatus.text,
    sentAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  });
  await fbDb.ref(`squads/${currentUser.uid}/outgoing/${targetUid}`).set({
    toHandle: targetHandle,
    sentAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  });

  document.getElementById("requestFriendHandleInput").value = "";
  alert(`Squad request sent to @${targetHandle}. They will see your updates once they accept.`);
}

async function approveSquadRequest(requesterUid) {
  if (!fbDb || !currentUser) return;
  const approvedSnap = await fbDb.ref(`squads/${currentUser.uid}/approved`).get();
  const approvedCount = Object.keys(approvedSnap.val() || {}).length;
  if (approvedCount >= MAX_SQUAD_FRIENDS) {
    alert(`You already have ${MAX_SQUAD_FRIENDS} approved friends in your squad.`);
    return;
  }

  await fbDb.ref(`squads/${currentUser.uid}/approved/${requesterUid}`).set(true);
  await fbDb.ref(`squads/${requesterUid}/approved/${currentUser.uid}`).set(true);
  await fbDb.ref(`squads/${currentUser.uid}/incoming/${requesterUid}`).remove();
}

async function declineSquadRequest(requesterUid) {
  if (!fbDb || !currentUser) return;
  await fbDb.ref(`squads/${currentUser.uid}/incoming/${requesterUid}`).remove();
}

async function removeApprovedFriend(friendUid) {
  if (!fbDb || !currentUser) return;
  await fbDb.ref(`squads/${currentUser.uid}/approved/${friendUid}`).remove();
  await fbDb.ref(`squads/${friendUid}/approved/${currentUser.uid}`).remove();
}

function renderSubjects() {
  const container = document.getElementById("subjectsContainer");
  const timerSelect = document.getElementById("timerSubjectSelect");
  const noteSelect = document.getElementById("noteSubjectSelect");

  if (!state.subjects.length) {
    container.innerHTML = `<p class="text-muted mb-0">No subjects added yet. Type a subject name above and click <strong>Add Subject</strong> to begin tracking.</p>`;
    timerSelect.innerHTML = `<option value="">Add a subject first</option>`;
    noteSelect.innerHTML = `<option value="General">General</option>`;
    return;
  }

  const optionsHtml = state.subjects
    .map((s) => `<option value="${s.id}">${s.name}</option>`)
    .join("");
  timerSelect.innerHTML = optionsHtml;
  noteSelect.innerHTML = state.subjects
    .map((s) => `<option value="${s.name}">${s.name}</option>`)
    .join("");

  container.innerHTML = state.subjects
    .map((subj) => {
      const total = subj.topics.length;
      const revised = subj.topics.filter((t) => t.status === "Revised").length;
      const pct = total ? Math.round((revised / total) * 100) : 0;

      const topicsHtml = subj.topics
        .map(
          (t) => `
          <span class="badge topic-badge ${getTopicBadgeClass(t.status)}"
                onclick="cycleTopicStatus(${subj.id}, ${t.id})"
                title="Click to cycle status">
            ${t.title} · ${t.status}
          </span>`
        )
        .join("");

      return `
        <div class="border rounded p-3 mb-3 bg-light-subtle">
          <div class="d-flex justify-content-between align-items-center mb-2">
            <div>
              <strong>${subj.name}</strong>
              <span class="badge text-bg-light border ms-2">${subj.focusMinutes}m logged</span>
            </div>
            <button class="btn btn-sm btn-outline-danger" onclick="removeSubject(${subj.id})" title="Remove subject">
              <i class="bi bi-trash"></i>
            </button>
          </div>
          <div class="progress mb-2" style="height: 8px;">
            <div class="progress-bar bg-success" style="width: ${pct}%"></div>
          </div>
          <div class="small text-muted mb-2">${revised} of ${total} topics revised (${pct}%)</div>
          <div class="d-flex flex-wrap gap-1 mb-2">${topicsHtml || `<span class="text-muted small">No topics yet.</span>`}</div>
          <form class="d-flex gap-2" onsubmit="addTopic(event, ${subj.id})">
            <input type="text" id="topic-input-${subj.id}" class="form-control form-control-sm"
              placeholder="Add topic or problem set..." required />
            <button type="submit" class="btn btn-sm btn-outline-primary text-nowrap">Add Topic</button>
          </form>
        </div>`;
    })
    .join("");
}

function renderReadiness() {
  const container = document.getElementById("readinessChecklist");
  container.innerHTML = state.readinessItems
    .map(
      (item) => `
      <div class="form-check mb-2">
        <input class="form-check-input" type="checkbox" id="ready-${item.id}"
          ${item.done ? "checked" : ""} onchange="toggleReadinessItem(${item.id})" />
        <label class="form-check-label small ${item.done ? "text-decoration-line-through text-muted" : ""}" for="ready-${item.id}">
          ${item.label}
        </label>
      </div>`
    )
    .join("");
}

function renderNotes() {
  const container = document.getElementById("revisionNotesList");
  if (!state.notes.length) {
    container.innerHTML = `<div class="col-12"><p class="text-muted small mb-0">No revision notes saved yet.</p></div>`;
    return;
  }

  container.innerHTML = state.notes
    .map(
      (n) => `
      <div class="col-md-6">
        <div class="note-card">
          <div class="d-flex justify-content-between align-items-start gap-2">
            <div>
              <span class="badge text-bg-info-subtle text-dark border mb-1">${n.subject}</span>
              <div class="fw-semibold small">${n.title}</div>
            </div>
            <button class="btn btn-sm btn-link text-danger p-0" onclick="deleteRevisionNote(${n.id})" title="Delete note">
              <i class="bi bi-x-lg"></i>
            </button>
          </div>
          <p class="small text-muted mb-0 mt-1">${n.body}</p>
        </div>
      </div>`
    )
    .join("");
}

function renderSquad() {
  document.getElementById("mySquadStatusPreview").textContent =
    `Current status: "${state.myStatus.text}" · ${state.myStatus.focusMinutesToday}m today`;

  if (currentUser) {
    document.getElementById("myHandleLabel").textContent = `Signed in as @${currentHandle || currentUser.email}`;
    document.getElementById("myUidLabel").textContent = `Share your handle @${currentHandle} with up to 5 squad peers`;
  }

  const reqContainer = document.getElementById("incomingRequestsList");
  const reqEntries = Object.entries(incomingRequests);
  if (!reqEntries.length) {
    reqContainer.innerHTML = `<div class="text-muted small">No pending friend requests.</div>`;
  } else {
    reqContainer.innerHTML = reqEntries
      .map(
        ([reqUid, req]) => `
        <div class="squad-member-card d-flex justify-content-between align-items-center gap-2">
          <div>
            <div class="fw-semibold small">@${req.fromHandle || "peer"}</div>
            <div class="small text-muted">Wants to connect (${req.sentAt || "now"})</div>
          </div>
          <div class="d-flex gap-1">
            <button class="btn btn-sm btn-success py-0 px-2" onclick="approveSquadRequest('${reqUid}')">Accept</button>
            <button class="btn btn-sm btn-outline-danger py-0 px-2" onclick="declineSquadRequest('${reqUid}')">Decline</button>
          </div>
        </div>`
      )
      .join("");
  }

  const list = document.getElementById("squadList");
  const approvedEntries = Object.entries(approvedFriendFeeds).slice(0, MAX_SQUAD_FRIENDS);
  if (!approvedEntries.length) {
    list.innerHTML = `<p class="text-muted small mb-0">No approved squad peers yet (${MAX_SQUAD_FRIENDS} slots available).</p>`;
    return;
  }

  list.innerHTML = approvedEntries
    .map(
      ([fUid, feed]) => `
      <div class="squad-member-card d-flex justify-content-between align-items-start gap-2">
        <div>
          <div class="fw-semibold small">
            @${feed.handle || "peer"}
            <span class="badge text-bg-light border ms-1">${feed.focusMinutesToday || 0}m today</span>
          </div>
          <div class="small text-muted">${feed.statusText || "Active today"}</div>
          <div class="text-muted" style="font-size: 0.75rem;">
            ${feed.subjectsCount || 0} subjects · ${feed.revisedTopics || 0} revised · ${feed.updatedAt || ""}
          </div>
        </div>
        <button class="btn btn-sm btn-outline-secondary py-0 px-2" onclick="removeApprovedFriend('${fUid}')" title="Revoke &amp; Remove">
          <i class="bi bi-person-dash"></i>
        </button>
      </div>`
    )
    .join("");
}

function renderStats() {
  const completedCount = state.readinessItems.filter((r) => r.done).length;
  const readinessPct = Math.round((completedCount / state.readinessItems.length) * 100);
  const approvedCount = Math.min(Object.keys(approvedFriendFeeds).length, MAX_SQUAD_FRIENDS);

  document.getElementById("statSubjects").textContent = state.subjects.length;
  document.getElementById("statFocusMins").textContent = `${state.myStatus.focusMinutesToday}m`;
  document.getElementById("statReadiness").textContent = `${readinessPct}%`;
  document.getElementById("statSquadCount").textContent = `${approvedCount} / ${MAX_SQUAD_FRIENDS}`;
}

function renderAll() {
  renderSubjects();
  renderReadiness();
  renderNotes();
  renderSquad();
  renderStats();
  updateTimerDisplay();
}

renderAll();
initFirebaseSync();