/* ========================================
   のみべチェッカー - App
   ======================================== */

// ---- Firebase 設定 (★ ここを自分のプロジェクトに書き換えてな) ----
const firebaseConfig = {
    apiKey: "AIzaSyDpKuBZ3njG_GVM-2EGvUZY5d6yBbW2Vw8",
    authDomain: "nomibe26.firebaseapp.com",
    databaseURL: "https://nomibe26-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "nomibe26",
    storageBucket: "nomibe26.firebasestorage.app",
    messagingSenderId: "468102094425",
    appId: "1:468102094425:web:63f413fba63c2b66039b48"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.database();

// ---- メンバー一覧（五十音順・中下さん除外済み） ----
const MEMBERS = [
    "飯塚奈津子",
    "猪口成美",
    "石井晃斗",
    "石井泰斗",
    "石井茉莉子",
    "岩崎柊哉",
    "内田彩渚",
    "大石航世",
    "大塚彩愛",
    "小川クルミ",
    "織田陽介",
    "海野なずな",
    "久保田優花",
    "兒玉伊吹",
    "小松京平",
    "齋藤大翔",
    "里中壮駿",
    "白石さくら",
    "白地昭豊鏡",
    "鈴木尚悟",
    "田中葉音",
    "田中愛珠",
    "田中稜真",
    "鳥海航生",
    "仲井志帆",
    "中谷紗菜",
    "新田莉央",
    "伴円",
    "原野翔太",
    "福田さくら",
    "古川怜",
    "増子奏美",
    "増山祐紀",
    "松本匡司",
    "谷内彩那",
    "山田凜",
    "山元千尋",
    "瑠川にゅー",
    "和田珠実",
];

// ---- 定数 ----
const LEVELS = {
    1: { emoji: "😴", label: "パス" },
    2: { emoji: "😅", label: "微妙" },
    3: { emoji: "🤔", label: "ふつう" },
    4: { emoji: "🍻", label: "行きたい" },
    5: { emoji: "🔥", label: "最高！" },
};

const DAYS = ["日", "月", "火", "水", "木", "金", "土"];

// ---- ユーティリティ ----
function getTodayJST() {
    return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Tokyo" });
}

function formatDateJP(dateStr) {
    const d = new Date(dateStr + "T00:00:00+09:00");
    return `${d.getMonth() + 1}月${d.getDate()}日（${DAYS[d.getDay()]}）`;
}

function generateId() {
    return crypto.randomUUID
        ? crypto.randomUUID()
        : Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function escapeHtml(str) {
    const d = document.createElement("div");
    d.textContent = str;
    return d.innerHTML;
}

// ---- ユーザー管理 ----
function getUserId() {
    let id = localStorage.getItem("nomibe-uid");
    if (!id) {
        id = generateId();
        localStorage.setItem("nomibe-uid", id);
    }
    return id;
}

function getUserName() {
    return localStorage.getItem("nomibe-name") || "";
}

function setUserName(name) {
    localStorage.setItem("nomibe-name", name);
}

// ---- DOM 要素 ----
const $modal = document.getElementById("name-modal");
const $nameSelect = document.getElementById("name-select");
const $nameSubmit = document.getElementById("name-submit");
const $nameDisplay = document.getElementById("user-name-display");
const $dateDisplay = document.getElementById("today-date");
const $avgNomibe = document.getElementById("avg-nomibe");
const $avgEmoji = document.getElementById("avg-emoji");
const $voteCount = document.getElementById("vote-count");
const $distribution = document.getElementById("distribution");
const $voteSection = document.getElementById("vote-section");
const $votedBanner = document.getElementById("voted-banner");
const $submitVote = document.getElementById("submit-vote");
const $changeName = document.getElementById("change-name");
const $voteBtns = document.querySelectorAll(".vote-btn");

// ---- 状態 ----
let currentDate = getTodayJST();
let currentVotes = {};
let userId = getUserId();
let selectedLevel = null;
let hasVoted = false;
let openLevel = null;

// ---- 初期化 ----
function init() {
    $dateDisplay.textContent = formatDateJP(currentDate);
    populateNameSelect();

    if (!getUserName()) {
        showModal();
    } else {
        $nameDisplay.textContent = getUserName();
    }

    renderDistribution({});
    listenVotes();
    startMidnightCheck();
}

// ---- 名前ドロップダウン ----
function populateNameSelect() {
    MEMBERS.forEach((name) => {
        const opt = document.createElement("option");
        opt.value = name;
        opt.textContent = name;
        $nameSelect.appendChild(opt);
    });

    // 既に名前が保存されていれば選択
    const saved = getUserName();
    if (saved) $nameSelect.value = saved;
}

$nameSelect.addEventListener("change", () => {
    $nameSubmit.disabled = !$nameSelect.value;
});

// ---- モーダル ----
function showModal() {
    $modal.classList.remove("hidden");
    const saved = getUserName();
    if (saved) $nameSelect.value = saved;
    $nameSubmit.disabled = !$nameSelect.value;
}

function hideModal() {
    $modal.classList.add("hidden");
}

$nameSubmit.addEventListener("click", submitName);

function submitName() {
    const name = $nameSelect.value;
    if (!name) return;

    setUserName(name);
    $nameDisplay.textContent = name;
    hideModal();

    // 既に投票済みなら名前を更新
    if (hasVoted) {
        db.ref(`votes/${currentDate}/${userId}`).update({ name });
    }
}

$changeName.addEventListener("click", showModal);

// ---- 投票選択 ----
$voteBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
        if (hasVoted) return;
        selectedLevel = parseInt(btn.dataset.level);
        $voteBtns.forEach((b) => b.classList.remove("selected"));
        btn.classList.add("selected");
        $submitVote.disabled = false;
    });
});

// ---- 投票確定 ----
$submitVote.addEventListener("click", () => {
    if (hasVoted || selectedLevel === null) return;

    const name = getUserName();
    if (!name) {
        showModal();
        return;
    }

    db.ref(`votes/${currentDate}/${userId}`).set({
        name,
        level: selectedLevel,
        timestamp: firebase.database.ServerValue.TIMESTAMP,
    });

    showVotedState(selectedLevel, name);
});

function showVotedState(level, name) {
    hasVoted = true;
    const info = LEVELS[level];

    // 投票セクション非表示
    $voteSection.classList.add("hidden");

    // バナー表示
    document.getElementById("banner-emoji").textContent = info.emoji;
    document.getElementById("banner-name").textContent = name || getUserName();
    document.getElementById("banner-label").textContent = `のみべ ${level}：${info.label}`;
    $votedBanner.classList.remove("hidden");
}

// ---- リアルタイム取得 ----
let unsubscribe = null;

function listenVotes() {
    if (unsubscribe) unsubscribe();

    const ref = db.ref(`votes/${currentDate}`);
    const callback = ref.on("value", (snap) => {
        currentVotes = snap.val() || {};

        // 自分が既に投票済みか確認
        const myVote = currentVotes[userId];
        if (myVote && !hasVoted) {
            showVotedState(myVote.level, myVote.name);
        }

        renderAll();
    });

    unsubscribe = () => ref.off("value", callback);
}

// ---- 描画 ----
function renderAll() {
    const entries = Object.entries(currentVotes);
    const levels = entries.map(([, v]) => v.level);
    const total = levels.length;

    // サマリー
    if (total === 0) {
        $avgNomibe.textContent = "-";
        $avgEmoji.textContent = "";
    } else {
        const avg = levels.reduce((a, b) => a + b, 0) / total;
        $avgNomibe.textContent = avg.toFixed(1);
        $avgEmoji.textContent = LEVELS[Math.round(avg)].emoji;
    }
    $voteCount.textContent = total;

    // 各レベルごとの名前リスト作成
    const grouped = { 5: [], 4: [], 3: [], 2: [], 1: [] };
    entries.forEach(([uid, v]) => {
        grouped[v.level].push({ uid, name: v.name });
    });

    renderDistribution(grouped, total);
}

function renderDistribution(grouped, total) {
    const counts = {};
    let maxCount = 1;
    for (let l = 5; l >= 1; l--) {
        counts[l] = grouped[l] ? grouped[l].length : 0;
        if (counts[l] > maxCount) maxCount = counts[l];
    }

    let html = "";
    for (let level = 5; level >= 1; level--) {
        const count = counts[level];
        const pct = total ? (count / maxCount) * 100 : 0;
        const isOpen = openLevel === level;
        const names = grouped[level] || [];

        html += `
            <div class="dist-row" data-level="${level}">
                <span class="dist-emoji">${LEVELS[level].emoji}</span>
                <div class="dist-bar-wrap">
                    <div class="dist-bar" data-level="${level}" style="width:${pct}%"></div>
                </div>
                <span class="dist-count">${count}人</span>
                <span class="dist-toggle ${isOpen ? "open" : ""}">▼</span>
            </div>
            <div class="dist-names ${isOpen ? "open" : ""}" data-level="${level}">
                ${names.length > 0
                    ? `<div class="dist-names-inner">${names
                          .map(
                              (n) =>
                                  `<span class="name-tag${n.uid === userId ? " is-me" : ""}">${escapeHtml(n.name)}</span>`
                          )
                          .join("")}</div>`
                    : `<p class="dist-empty">まだおらんで</p>`
                }
            </div>`;
    }
    $distribution.innerHTML = html;

    // クリックイベント設定
    $distribution.querySelectorAll(".dist-row").forEach((row) => {
        row.addEventListener("click", () => {
            const level = parseInt(row.dataset.level);
            openLevel = openLevel === level ? null : level;
            renderAll();
        });
    });
}

// ---- 日付変更チェック（1分ごと） ----
function startMidnightCheck() {
    setInterval(() => {
        const today = getTodayJST();
        if (today !== currentDate) {
            currentDate = today;
            $dateDisplay.textContent = formatDateJP(currentDate);
            hasVoted = false;
            selectedLevel = null;
            openLevel = null;
            $voteSection.classList.remove("hidden");
            $votedBanner.classList.add("hidden");
            $submitVote.disabled = true;
            $voteBtns.forEach((b) => b.classList.remove("selected"));
            listenVotes();
        }
    }, 60_000);
}

// ---- 起動 ----
init();
