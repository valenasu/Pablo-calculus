const KEY_PREFIX = "pablo_calculus_";
const LESSONS_PER_CHAPTER = 10;

function getProfileKey(name){ return KEY_PREFIX + "profile_" + name; }

let playerName = localStorage.getItem(KEY_PREFIX + "active") || "";

let totalXP = 0;
let totalCoins = 0;

// unlockedLessons[c] = câte lecții sunt deblocate (1..10). 0 înseamnă capitol blocat complet.
let unlockedLessons = { 1: 1, 2: 0, 3: 0 };

// stars[c][l] = 0..3
let stars = { 1: Array(LESSONS_PER_CHAPTER).fill(0), 2: Array(LESSONS_PER_CHAPTER).fill(0), 3: Array(LESSONS_PER_CHAPTER).fill(0) };

// bestXP[c][l] = cel mai bun scor pe lecția aceea
let bestXP = { 1: Array(LESSONS_PER_CHAPTER).fill(0), 2: Array(LESSONS_PER_CHAPTER).fill(0), 3: Array(LESSONS_PER_CHAPTER).fill(0) };

// sesiune (lecție curentă)
let lessonXP = 0;
let lessonCoins = 0;

let currentChapter = 1;
let currentLesson = 1;

let currentQuestion;
let questionCount = 0;
let maxQuestions = 10;

let timer;
let timeLeft = 10;
let wrongAttempts = 0;

function show(id){
  ["login","menu","lessons","game","shop"].forEach(s=>{
    document.getElementById(s).classList.add("hidden");
  });
  document.getElementById(id).classList.remove("hidden");
}

/* ================= PROFILE ================= */

function loadProfile(name){
  const raw = localStorage.getItem(getProfileKey(name));
  if(!raw){
    saveProfile(name);
    return;
  }
  const p = JSON.parse(raw);
  totalXP = p.totalXP ?? 0;
  totalCoins = p.totalCoins ?? 0;
  unlockedLessons = p.unlockedLessons ?? unlockedLessons;
  stars = p.stars ?? stars;
  bestXP = p.bestXP ?? bestXP;
}

function saveProfile(name){
  localStorage.setItem(getProfileKey(name), JSON.stringify({
    totalXP,
    totalCoins,
    unlockedLessons,
    stars,
    bestXP
  }));
}

/* ================= LOGIN / LOGOUT ================= */

function login(){
  const name = (document.getElementById("playerName").value || "").trim();
  if(!name) return alert("Scrie un nume.");

  playerName = name;
  localStorage.setItem(KEY_PREFIX + "active", playerName);

  loadProfile(playerName);
  refreshMenuUI();
  show("menu");
}

function logout(){
  clearInterval(timer);
  localStorage.removeItem(KEY_PREFIX + "active");
  playerName = "";
  document.getElementById("playerName").value = "";
  show("login");
}

if(playerName){
  loadProfile(playerName);
  refreshMenuUI();
  show("menu");
}else{
  show("login");
}

/* ================= MENU UI ================= */

function refreshMenuUI(){
  document.getElementById("who").innerText = playerName || "-";
  document.getElementById("totalXP").innerText = totalXP;
  document.getElementById("totalCoins").innerText = totalCoins;
}

/* ================= CHAPTER / LESSONS VIEW ================= */

function openChapter(chapter){
  currentChapter = chapter;

  document.getElementById("lessonsTitle").innerText = `📚 Capitolul ${chapter} – Lecții`;
  renderLessonsGrid(chapter);
  renderChapterProgress(chapter);

  show("lessons");
}

function renderChapterProgress(chapter){
  const sumStars = stars[chapter].reduce((a,b)=>a+b,0); // 0..30
  document.getElementById("chapterStars").innerText = sumStars;
  document.getElementById("progressFill").style.width = (sumStars / 30 * 100) + "%";
}

function renderLessonsGrid(chapter){
  const container = document.getElementById("lessonsList");
  container.innerHTML = "";

  const unlockedCount = unlockedLessons[chapter] || 0;

  for(let l=1; l<=LESSONS_PER_CHAPTER; l++){
    const isUnlocked = l <= unlockedCount;

    const btn = document.createElement("button");
    btn.className = "lessonBtn" + (isUnlocked ? "" : " locked");
    btn.disabled = !isUnlocked;

    const s = stars[chapter][l-1] || 0;
    const b = bestXP[chapter][l-1] || 0;

    btn.innerHTML = `L${l}<br><b>${"⭐".repeat(s)}${"☆".repeat(3-s)}</b><br><span style="font-size:12px;opacity:.85">Best ${b}</span>`;

    if(isUnlocked){
      btn.onclick = ()=>startLesson(chapter, l);
    }

    container.appendChild(btn);
  }
}

function backToMenu(){
  clearInterval(timer);
  refreshMenuUI();
  show("menu");
}

function backToLessons(){
  clearInterval(timer);
  // curățăm UI
  document.getElementById("resultBox").classList.add("hidden");
  document.getElementById("resultBox").innerHTML = "";
  document.getElementById("answers").innerHTML = "";
  renderLessonsGrid(currentChapter);
  renderChapterProgress(currentChapter);
  show("lessons");
}

/* ================= GAME ================= */

function startLesson(chapter, lesson){
  if(!playerName) return alert("Intră în cont mai întâi.");

  currentChapter = chapter;
  currentLesson = lesson;

  lessonXP = 0;
  lessonCoins = 0;
  questionCount = 0;
  wrongAttempts = 0;

  document.getElementById("resultBox").classList.add("hidden");
  document.getElementById("resultBox").innerHTML = "";

  updateGameUI();
  show("game");
  nextQuestion();
}

function updateGameUI(){
  document.getElementById("lessonXP").innerText = lessonXP;
  document.getElementById("lessonCoins").innerText = lessonCoins;
  document.getElementById("totalXP2").innerText = totalXP;
  document.getElementById("totalCoins2").innerText = totalCoins;
}

/* ================= DIFFICULTY (crește pe lecții) =================
   Lecția 1: numere mai mici
   Lecția 10: numere mai mari
*/
function difficultyScale(){
  // 1..10 => scale 0..9
  return currentLesson - 1;
}

function randInt(a,b){
  return Math.floor(Math.random()*(b-a+1))+a;
}

function generateQuestion(){
  const s = difficultyScale(); // 0..9

  if(currentChapter === 1){
    // adunare: cresc operandii
    const maxA = 20 + s*10;  // 20..110
    const maxB = 20 + s*10;
    const a = randInt(5, maxA);
    const b = randInt(5, maxB);
    return { q: `${a} + ${b} = ?`, answer: a + b };
  }

  if(currentChapter === 2){
    // înmulțire: cresc operandii, dar ținem control
    const maxA = 8 + Math.floor(s*1.5);   // 8..21
    const maxB = 8 + Math.floor(s*1.5);
    const a = randInt(2, maxA);
    const b = randInt(2, maxB);
    return { q: `${a} × ${b} = ?`, answer: a * b };
  }

  if(currentChapter === 3){
    // împărțire exactă: cresc factorii
    const maxA = 6 + s; // 6..15
    const maxB = 6 + s; // 6..15
    const a = randInt(2, maxA);
    const b = randInt(2, maxB);
    return { q: `${a*b} ÷ ${a} = ?`, answer: b };
  }
}

/* ================= TIMER =================
   Capitol 2 = dublu timp.
*/
function startTimer(){
  timeLeft = (currentChapter === 2) ? 20 : 10;
  updateTimerBar();

  clearInterval(timer);
  timer = setInterval(()=>{
    timeLeft--;
    updateTimerBar();
    if(timeLeft <= 0){
      clearInterval(timer);
      penalize();
    }
  }, 1000);
}

function updateTimerBar(){
  const maxTime = (currentChapter === 2) ? 20 : 10;
  const percent = (timeLeft / maxTime) * 100;
  document.getElementById("timerFill").style.width = percent + "%";
}

/* ================= QUESTIONS FLOW ================= */

function nextQuestion(){
  if(questionCount >= maxQuestions){
    endLesson();
    return;
  }

  questionCount++;
  wrongAttempts = 0;

  currentQuestion = generateQuestion();
  document.getElementById("question").innerText = currentQuestion.q;

  const answersDiv = document.getElementById("answers");
  answersDiv.innerHTML = "";

  const correct = currentQuestion.answer;
  const options = [correct];

  while(options.length < 4){
    const rand = correct + randInt(-8, 8);
    if(rand !== correct && rand > 0) options.push(rand);
  }

  options.sort(()=>Math.random() - 0.5);

  options.forEach(opt=>{
    const btn = document.createElement("button");
    btn.innerText = opt;
    btn.onclick = ()=>checkAnswer(opt);
    answersDiv.appendChild(btn);
  });

  startTimer();
}

/* ================= ANSWER RULES =================
   - Nu schimbă întrebarea până nu e corectă
   - prima greșeală: -5 XP (doar lecție)
   - a doua+ greșeală: -10 XP (doar lecție)
*/
function checkAnswer(val){
  if(val === currentQuestion.answer){
    clearInterval(timer);

    lessonXP += 10;
    lessonCoins += 5;

    totalXP += 10;
    totalCoins += 5;

    saveProfile(playerName);
    updateGameUI();

    playCorrect();
    explode();

    nextQuestion();
  }else{
    clearInterval(timer);
    penalize();
  }
}

function penalize(){
  wrongAttempts++;
  const penalty = (wrongAttempts === 1) ? 5 : 10;

  // scade doar din lecție (mai corect pedagogic)
  lessonXP = Math.max(0, lessonXP - penalty);

  saveProfile(playerName);
  updateGameUI();

  playWrong();
  startTimer(); // aceeași întrebare, timer reia
}

/* ================= STARS + UNLOCK =================
   Stele după XP lecție (max 100):
   0⭐  : <40
   1⭐  : 40..59
   2⭐  : 60..79
   3⭐  : 80..100
*/
function calcStars(x){
  if(x >= 80) return 3;
  if(x >= 60) return 2;
  if(x >= 40) return 1;
  return 0;
}

function endLesson(){
  clearInterval(timer);

  const earnedStars = calcStars(lessonXP);
  const idx = currentLesson - 1;

  // salvează best
  bestXP[currentChapter][idx] = Math.max(bestXP[currentChapter][idx] || 0, lessonXP);

  // salvează stele (păstrează max)
  stars[currentChapter][idx] = Math.max(stars[currentChapter][idx] || 0, earnedStars);

  // deblochează următoarea lecție (doar dacă tocmai ai terminat ultima deblocată)
  if(currentLesson === (unlockedLessons[currentChapter] || 0) && currentLesson < LESSONS_PER_CHAPTER){
    unlockedLessons[currentChapter] = currentLesson + 1;
  }

  // dacă ai terminat lecția 10 cu minim 1⭐, deblochează capitolul următor (lecția 1)
  if(currentLesson === 10 && earnedStars >= 1){
    if(currentChapter === 1 && (unlockedLessons[2] || 0) === 0) unlockedLessons[2] = 1;
    if(currentChapter === 2 && (unlockedLessons[3] || 0) === 0) unlockedLessons[3] = 1;
  }

  saveProfile(playerName);
  refreshMenuUI();

  document.getElementById("answers").innerHTML = "";
  document.getElementById("question").innerText = `🏆 Lecția ${currentLesson} terminată!`;

  const box = document.getElementById("resultBox");
  box.classList.remove("hidden");
  box.innerHTML = `
    ⭐ Stele: <b>${"⭐".repeat(earnedStars)}${"☆".repeat(3-earnedStars)}</b><br>
    🎯 Lecție: <b>${lessonXP} XP</b> • <b>${lessonCoins} 🪙</b><br>
    📌 Best lecție: <b>${bestXP[currentChapter][idx]}</b><br><br>
    <button onclick="backToLessons()">⬅ Înapoi la lecții</button>
    ${currentLesson < 10 && currentLesson < (unlockedLessons[currentChapter]||0)
      ? `<button onclick="startLesson(${currentChapter}, ${currentLesson+1})">➡ Lecția ${currentLesson+1}</button>`
      : ""}
  `;

  // update progress view if user goes back
  renderChapterProgress(currentChapter);
}

/* ================= EFFECTS + SOUND ================= */

function explode(){
  const div = document.createElement("div");
  div.className = "explosion";
  document.body.appendChild(div);
  setTimeout(()=>div.remove(), 400);
}

function playCorrect(){
  const audio = new Audio("https://assets.mixkit.co/sfx/preview/mixkit-winning-chimes-2015.mp3");
  audio.play();
}

function playWrong(){
  const audio = new Audio("https://assets.mixkit.co/sfx/preview/mixkit-wrong-answer-bass-buzzer-948.mp3");
  audio.play();
}

/* ================= SHOP ================= */

function openShop(){
  if(!playerName) return alert("Intră în cont mai întâi.");
  show("shop");
}

function buySkin(){
  if(totalCoins >= 50){
    totalCoins -= 50;
    saveProfile(playerName);
    refreshMenuUI();
    updateGameUI();
    alert("🦸 Costum deblocat!");
  }else{
    alert("Nu ai suficiente monede!");
  }
}



if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js');
}