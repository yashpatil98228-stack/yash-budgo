// Budgo Hub - Fully Robust & Monthly Reset Logic
let students = JSON.parse(localStorage.getItem('budgo_students')) || [];
let activeStudentId = localStorage.getItem('budgo_active_student') || null;
let chart = null;

// Utility Helpers
const getEl = (id) => document.getElementById(id);
const saveData = () => localStorage.setItem('budgo_students', JSON.stringify(students));
const getActiveStudent = () => students.find(s => s.id === activeStudentId);

// Bootstrapping
document.addEventListener('DOMContentLoaded', () => {
    console.log("Budgo Systems: Booting Up...");
    
    // Core Logic
    startClock();
    renderStudents();
    
    // Restore Session
    if (activeStudentId && students.length > 0) {
        selectStudent(activeStudentId);
    } else {
        activeStudentId = null;
        localStorage.removeItem('budgo_active_student');
    }
    
    // Automatic Reset Check on Launch
    checkMonthlyReset();
    
    updateDashboard();
    setupEventListeners();
});

// Navigation & Event Binding
function setupEventListeners() {
    // Nav Page Switching
    const navItems = document.querySelectorAll('.nav-links li');
    const pages = document.querySelectorAll('.page');

    navItems.forEach(item => {
        item.addEventListener('click', function() {
            const section = this.getAttribute('data-section');
            if(!section) return;

            navItems.forEach(ni => ni.classList.remove('active'));
            this.classList.add('active');

            pages.forEach(p => p.classList.toggle('active', p.id === section));

            if(section === 'ai-insights') setTimeout(initChart, 80);
            if(section === 'expenses') updateExpenseLog();
            if(section === 'loans') updateLoanLog();
        });
    });

    // Global Modal Closures
    document.body.onclick = (e) => {
        if(e.target.classList.contains('closeModal')) {
            getEl('student-modal').style.display = 'none';
            getEl('expense-modal').style.display = 'none';
        }
    };

    // User Interactions
    getEl('add-expense-btn').onclick = () => {
        if(!activeStudentId) return alert("Identify your Explorer Profile first!");
        getEl('expense-modal').style.display = 'flex';
    };

    getEl('open-add-student').onclick = () => getEl('student-modal').style.display = 'flex';
    getEl('manual-reset-btn').onclick = confirmResetOperations;

    getEl('student-form').onsubmit = registerStudent;
    getEl('expense-form').onsubmit = logExpense;
    getEl('set-goal-btn').onclick = syncSavingGoal;
    getEl('whatsapp-summary-btn').onclick = triggerWhatsAppReport;
    getEl('add-loan-btn').onclick = handleNewLoan;
    
    // AI Chat
    const aiInput = getEl('ai-input-field');
    const aiBtn = getEl('ai-send-btn');
    if(aiBtn && aiInput) {
        aiBtn.onclick = submitAIChat;
        aiInput.onkeypress = (e) => { if(e.key === 'Enter') submitAIChat(); };
    }
}

// THE RESET LOGIC 📡
function checkMonthlyReset() {
    const s = getActiveStudent();
    if(!s) return;
    
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    const lastReset = s.lastReset || { month: currentMonth, year: currentYear };
    
    // If we've entered a new month (or year)
    if (currentMonth !== lastReset.month || currentYear !== lastReset.year) {
        console.log("BUDGO: NEW MONTH DETECTED! RESETTING MISSION DATA...");
        resetMissionData(s);
        addAIMessage(`NORA AI: NEW MONTH DETECTED! Mission logs have been reset for the new calendar cycle.`);
    }
}

function confirmResetOperations() {
    if(!activeStudentId) return alert("No active mission profile.");
    if(confirm("DANGER: This will wipe all current expenses and loans for this month. Proceed?")) {
        resetMissionData(getActiveStudent());
        addAIMessage(`NORA AI: Manual Reset Protocol Executed. Start fresh!`);
    }
}

function resetMissionData(student) {
    student.expenses = [];
    student.loans = [];
    student.lastReset = {
        month: new Date().getMonth(),
        year: new Date().getFullYear()
    };
    saveData();
    updateDashboard();
    updateExpenseLog();
    updateLoanLog();
}

// Student Handlers
function registerStudent(e) {
    e.preventDefault();
    const name = getEl('student-name').value;
    const allowance = parseFloat(getEl('student-allowance').value);
    const now = new Date();
    
    const s = {
        id: Date.now().toString(),
        name, allowance,
        savingGoal: 0, mobileNumber: "",
        expenses: [], loans: [],
        lastReset: { month: now.getMonth(), year: now.getFullYear() },
        photo: `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=random&size=128`
    };

    students.push(s);
    saveData();
    renderStudents();
    selectStudent(s.id);
    getEl('student-modal').style.display = 'none';
    e.target.reset();
}

function selectStudent(id) {
    activeStudentId = id;
    localStorage.setItem('budgo_active_student', id);
    const s = getActiveStudent();
    if(s) {
        getEl('current-user-name').innerText = s.name;
        getEl('current-user-img').src = s.photo;
        getEl('greeting').innerText = `Namaste, ${s.name}!`;
        getEl('mobile-input').value = s.mobileNumber || "";
        renderStudents();
        checkMonthlyReset(); // Check reset when switching students
        updateDashboard();
        updateExpenseLog();
        updateLoanLog();
    }
}

function renderStudents() {
    const list = getEl('student-list-container');
    if(!list) return;
    list.innerHTML = "";
    students.forEach(s => {
        const div = document.createElement('div');
        div.className = `student-card glass ${s.id === activeStudentId ? 'active-selection' : ''}`;
        div.innerHTML = `<img src="${s.photo}"><h3>${s.name}</h3><p>Budget: ₹${s.allowance.toLocaleString()}</p>`;
        div.onclick = () => selectStudent(s.id);
        list.appendChild(div);
    });
}

// Financial Handlers
function logExpense(e) {
    e.preventDefault();
    const s = getActiveStudent();
    if(!s) return;
    const amt = parseFloat(getEl('expense-amount').value);
    const cat = getEl('expense-category').value;
    const desc = getEl('expense-desc').value;
    const now = new Date();
    s.expenses.push({
        category: cat, amount: amt, desc,
        date: now.toLocaleDateString('en-IN'),
        day: now.toLocaleDateString('en-IN', { weekday: 'long' }),
        time: now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
    });
    saveData();
    updateDashboard();
    updateExpenseLog();
    getEl('expense-modal').style.display = 'none';
    e.target.reset();
    checkLimit(s, amt);
}

function handleNewLoan() {
    const s = getActiveStudent();
    const p = getEl('loan-person').value;
    const a = parseFloat(getEl('loan-amount').value);
    const t = getEl('loan-type').value;
    if(!s || !p || isNaN(a)) return alert("Incomplete loan mission data!");
    s.loans.push({
        id: Date.now(), person: p, amount: a, type: t,
        time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
    });
    saveData();
    updateLoanLog();
    updateDashboard();
    getEl('loan-person').value = ""; getEl('loan-amount').value = "";
    addAIMessage(`Logged: ₹${a} ${t === 'given' ? 'lent to' : 'borrowed from'} ${p}.`);
}

function syncSavingGoal() {
    const s = getActiveStudent();
    if(!s) return alert("Select profile first.");
    const val = parseFloat(getEl('goal-amount-input').value) || 0;
    s.savingGoal = val;
    saveData();
    updateDashboard();
    addAIMessage(`Goal Updated: ₹${val.toLocaleString()}`);
}

// WhatsApp
function triggerWhatsAppReport() {
    const s = getActiveStudent();
    const m = getEl('mobile-input').value.trim();
    if(!s || !m) return alert("Missing Profile/Mobile!");
    s.mobileNumber = m;
    saveData();
    const spent = s.expenses.reduce((sum, e) => sum + e.amount, 0);
    const msg = `BUDGO: ${s.name} | Goal: ₹${s.savingGoal} | Spent: ₹${spent}. Optimize Orbit!`;
    window.open(`https://wa.me/${m.replace(/\D/g,'')}?text=${encodeURIComponent(msg)}`, '_blank');
}

// AI & Display
function submitAIChat() {
    const inp = getEl('ai-input-field');
    const q = inp.value.trim().toLowerCase();
    if(!q) return;
    addChatBubble(inp.value, 'user-query');
    inp.value = "";
    setTimeout(() => { addAIMessage(q.includes('save') ? "Strategy: Analyze your social galaxy logs to identify spending leaks." : "NORA: Tactical analysis in progress."); }, 500);
}

function addAIMessage(t) { addChatBubble(t, 'ai-message'); }
function addChatBubble(t, c) {
    const area = getEl('ai-chat-container'); if(!area) return;
    const div = document.createElement('div');
    div.className = `ai-message ${c}`;
    div.innerText = t;
    area.appendChild(div);
    area.scrollTop = area.scrollHeight;
}

function updateDashboard() {
    const s = getActiveStudent(); if(!s) return;
    const spent = s.expenses.reduce((sum, e) => sum + e.amount, 0);
    getEl('dash-allowance').innerText = `₹${s.allowance.toLocaleString()}`;
    getEl('dash-spent').innerText = `₹${spent.toLocaleString()}`;
    getEl('dash-goal').innerText = `₹${(s.savingGoal || 0).toLocaleString()}`;
    const cats = { food: 0, college: 0, transport: 0, social: 0 };
    s.expenses.forEach(e => cats[e.category] += e.amount);
    ['food', 'college', 'transport', 'social'].forEach(c => {
        const el = getEl(`cat-${c}`); if(el) el.innerText = `₹${cats[c].toLocaleString()}`;
    });
}

function updateExpenseLog() {
    const s = getActiveStudent();
    const cont = getEl('expense-log-table'); if(!s || !cont) return;
    if(s.expenses.length === 0) { cont.innerHTML = `<div style="padding:20px;text-align:center">No Data.</div>`; return; }
    let h = `<table><thead><tr><th>Time</th><th>Note</th><th>Credits</th></tr></thead><tbody>`;
    s.expenses.slice().reverse().forEach(e => { h += `<tr><td>${e.time}</td><td>${e.category.toUpperCase()}<br>${e.desc}</td><td style="color:var(--accent-pink)">-₹${e.amount}</td></tr>`; });
    cont.innerHTML = h + `</tbody></table>`;
}

function updateLoanLog() {
    const s = getActiveStudent();
    const cont = getEl('loan-log-table'); if(!s || !cont) return;
    if(s.loans.length === 0) { cont.innerHTML = `<div style="padding:20px;text-align:center">No Active Loans.</div>`; return; }
    let h = `<table><thead><tr><th>Explorer</th><th>Type</th><th>Credits</th></tr></thead><tbody>`;
    s.loans.slice().reverse().forEach(l => { const color = l.type === 'given' ? 'var(--accent-blue)' : 'var(--accent-pink)'; h += `<tr><td>${l.person}</td><td style="color:${color}">${l.type.toUpperCase()}</td><td>₹${l.amount}</td></tr>`; });
    cont.innerHTML = h + `</tbody></table>`;
}

function initChart() {
    const canv = getEl('expenseChart'); if(!canv) return;
    if(chart) chart.destroy();
    const s = getActiveStudent();
    const cats = { food: 0, college: 0, transport: 0, social: 0 };
    if(s) s.expenses.forEach(e => cats[e.category] += e.amount);
    chart = new Chart(canv.getContext('2d'), { type: 'doughnut', data: { labels: ['Food', 'College', 'Transport', 'Social'], datasets: [{ data: [cats.food, cats.college, cats.transport, cats.social], backgroundColor: ['#00d2ff', '#9d50bb', '#f2709c', '#00f260'], borderWidth: 0 }] }, options: { cutout: '80%', plugins: { legend: { display: false } } } });
}

function startClock() { setInterval(() => { const now = new Date(); const t = getEl('current-time'); const d = getEl('current-date'); if(t) t.innerText = now.toLocaleTimeString('en-IN'); if(d) d.innerText = now.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }); }, 1000); }

function checkLimit(s, amt) { const spent = s.expenses.reduce((sum, e) => sum + e.amount, 0); const limit = s.allowance - s.savingGoal; const banner = getEl('over-goal-alert'); if(spent > limit) { if(banner) banner.style.display = 'block'; addAIMessage(`ALERT: Goal Compromised! ₹${amt} expense.`); } else { if(banner) banner.style.display = 'none'; } }
