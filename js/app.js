// Multi-Student Hub Logic Hub Version 2.0
let profiles = JSON.parse(localStorage.getItem('budgo_profiles')) || [];
let currentProfileId = localStorage.getItem('budgo_active_profile_id') || null;

// Template for a new student
const createNewProfile = (name, pocketMoney) => {
    return {
        id: Date.now(),
        name: name,
        income: pocketMoney,
        expensesList: [],
        points: 0,
        goal: Math.round(pocketMoney * 0.2) // Auto-recommending 20% savings
    };
};

let appState = {
    activeProfile: profiles.find(p => p.id == currentProfileId) || null,
    categories: {
        food: { color: '#f97316', label: 'Street Food', icon: '🍔', budget: 3000 },
        college: { color: '#3b82f6', label: 'College', icon: '📚', budget: 2000 },
        friends: { color: '#a855f7', label: 'Friends', icon: '👯', budget: 3500 },
        transport: { color: '#22c55e', label: 'Transport', icon: '🚌', budget: 1500 },
        movies: { color: '#f43f5e', label: 'Movies', icon: '🎬', budget: 1500 },
        misc: { color: '#64748b', label: 'Miscellaneous', icon: '🛍', budget: 1000 }
    }
};

function save() {
    localStorage.setItem('budgo_profiles', JSON.stringify(profiles));
    localStorage.setItem('budgo_active_profile_id', currentProfileId);
}

function getTotals() {
    if (!appState.activeProfile) return { totalSpent: 0, balance: 0, categoryTotals: {} };
    const totalSpent = appState.activeProfile.expensesList.reduce((sum, exp) => sum + exp.amount, 0);
    const balance = appState.activeProfile.income - totalSpent;
    const categoryTotals = {};
    appState.activeProfile.expensesList.forEach(exp => {
        categoryTotals[exp.category] = (categoryTotals[exp.category] || 0) + exp.amount;
    });
    return { totalSpent, balance, categoryTotals };
}

// Chart Logic
let spendingChart;
const chartCtx = document.getElementById('spendingChart').getContext('2d');

function initChart(type = 'pie') {
    if (spendingChart) spendingChart.destroy();
    const { categoryTotals } = getTotals();
    const labels = Object.keys(categoryTotals).map(cat => appState.categories[cat].label);
    const data = Object.values(categoryTotals);
    const colors = Object.keys(categoryTotals).map(cat => appState.categories[cat].color);

    spendingChart = new Chart(chartCtx, {
        type: type,
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: colors,
                borderColor: 'rgba(255, 255, 255, 0.1)',
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'bottom', labels: { color: '#94a3b8' } }
            }
        }
    });
}

// UI Navigation Logic
const landingPage = document.getElementById('landing');
const dashboardPage = document.getElementById('dashboard');
const addModal = document.getElementById('add-modal');
const toastEl = document.getElementById('toast');

function showPage(pageId) {
    [landingPage, dashboardPage].forEach(p => p.classList.add('hidden'));
    document.getElementById(pageId).classList.remove('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

window.switchProfile = function(id) {
    currentProfileId = id;
    appState.activeProfile = profiles.find(p => p.id == id);
    save();
    addModal.classList.add('hidden');
    updateDashboardUI();
    showPage('dashboard');
};

window.showProfileSwitcher = () => {
    addModal.classList.remove('hidden');
    const modalContent = document.querySelector('.modal-content');
    modalContent.innerHTML = `
        <div class="modal-header"><h3>Switch Student</h3><button class="close-modal" id="close-sw">×</button></div>
        <div class="profiles-list">
            ${profiles.map(p => `<div class="profile-item glass-card ${p.id==currentProfileId?'active-profile':''}" onclick="switchProfile(${p.id})">
                <div class="profile-avatar">${p.name[0]}</div>
                <div class="profile-info"><strong>${p.name}</strong><span>Inc: ₹${p.income}</span></div>
            </div>`).join('')}
            <button class="btn btn-outline btn-block" onclick="showNewStudentForm()">+ Add New Student</button>
        </div>
    `;
    document.getElementById('close-sw').onclick = () => addModal.classList.add('hidden');
};

window.showNewStudentForm = () => {
    addModal.classList.remove('hidden');
    const mc = document.querySelector('.modal-content');
    mc.innerHTML = `
        <div class="modal-header"><h3>Add New Student</h3><button class="close-modal" id="close-sw">×</button></div>
        <form id="new-stu-form">
            <div class="form-group ink-input"><label>Name</label><input type="text" id="n" required></div>
            <div class="form-group ink-input"><label>Monthly Pocket Money (₹)</label><input type="number" id="i" required></div>
            <button type="submit" class="btn btn-primary btn-block">Set Up</button>
        </form>
    `;
    document.getElementById('new-stu-form').onsubmit = (e) => {
        e.preventDefault();
        const prof = createNewProfile(document.getElementById('n').value, Number(document.getElementById('i').value));
        profiles.push(prof);
        switchProfile(prof.id);
    };
};

function updateDashboardUI() {
    if (!appState.activeProfile) return showPage('landing');
    
    const { totalSpent, balance, categoryTotals } = getTotals();
    appState.activeProfile.goal = Math.round(appState.activeProfile.income * 0.2); // Recommend 20%
    
    document.getElementById('total-received').innerText = `₹${appState.activeProfile.income.toLocaleString()}`;
    document.getElementById('total-spent').innerText = `₹${totalSpent.toLocaleString()}`;
    document.getElementById('recommended-savings').innerText = `₹${appState.activeProfile.goal.toLocaleString()}`;
    document.getElementById('user-points').innerText = (appState.activeProfile.points || 0).toLocaleString();
    
    document.querySelector('.user-greeting h2').innerHTML = `Welcome, <span class="gradient-text">${appState.activeProfile.name}!</span>`;

    // Savings Progress Card Update
    const circle = document.querySelector('.circular-chart .circle');
    const pctTxt = document.querySelector('.percentage');
    const valTxt = document.querySelector('.goal-text .val');
    const pct = Math.min((balance / appState.activeProfile.goal) * 100, 100);
    if (circle) {
        circle.setAttribute('stroke-dasharray', `${pct}, 100`);
        pctTxt.innerText = `${Math.round(pct)}%`;
        valTxt.innerText = `₹${balance} Saved of ₹${appState.activeProfile.goal} Target`;
    }

    renderCategoryCards(categoryTotals);
    renderMonthlyCalendar();
    renderTransactions();
    initChart();
    startClock(); // Start the real-time clock
    lucide.createIcons();
}

function startClock() {
    // Only start once
    if (window.clockInterval) clearInterval(window.clockInterval);
    
    function updateClock() {
        const now = new Date();
        const timeStr = now.toLocaleTimeString();
        const dateStr = now.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
        const clockEl = document.getElementById('live-clock');
        if (clockEl) clockEl.innerHTML = `${dateStr} <br> <span class="gradient-text">${timeStr}</span>`;
    }
    
    updateClock();
    window.clockInterval = setInterval(updateClock, 1000);
}

function renderCategoryCards(totals) {
    document.querySelector('.categories-grid').innerHTML = Object.keys(appState.categories).map(catKey => {
        const cat = appState.categories[catKey];
        const spent = totals[catKey] || 0;
        const pct = Math.round((spent/cat.budget)*100);
        return `
            <div class="category-card glass-card">
                <div class="cat-header"><div class="cat-icon" style="background:${cat.color}15">${cat.icon}</div><span>${cat.label}</span></div>
                <div class="cat-amt">₹${spent}</div>
                <div class="progress-container"><div class="progress-bar" style="background:${cat.color};width:${Math.min(pct, 100)}%"></div></div>
                <div class="cat-footer"><span>${pct}% of Budget</span></div>
            </div>
        `;
    }).join('');
}

function renderMonthlyCalendar() {
    let calSec = document.getElementById('calendar-container');
    const now = new Date();
    const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const currentMonth = monthNames[now.getMonth()];
    const currentYear = now.getFullYear();
    const today = now.getDate();

    if (!calSec) {
        const dMain = document.querySelector('.dashboard-main-grid');
        const container = document.createElement('div');
        container.className = 'calendar-section glass-card';
        container.innerHTML = `<div class="section-header"><h3>Monthly Expense Calendar</h3><span class="label" id="cal-label">${currentMonth} ${currentYear}</span></div><div id="calendar-container" class="cal-grid"></div>`;
        dMain.parentNode.insertBefore(container, dMain.nextSibling);
        calSec = document.getElementById('calendar-container');
    } else {
        document.getElementById('cal-label').innerText = `${currentMonth} ${currentYear}`;
    }

    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    let calendarHTML = '';
    
    // Day wise expenses map
    const dayMap = {};
    appState.activeProfile.expensesList.forEach(e => {
        const dateParts = e.date.split('-');
        if (Number(dateParts[1]) === now.getMonth() + 1 && Number(dateParts[0]) === now.getFullYear()) {
            const d = dateParts[2];
            dayMap[Number(d)] = (dayMap[Number(d)] || 0) + e.amount;
        }
    });

    for (let i = 1; i <= daysInMonth; i++) {
        const spent = dayMap[i] || 0;
        const isToday = (i === today);
        calendarHTML += `
            <div class="cal-day ${spent > 0 ? 'had-expense' : ''} ${isToday ? 'is-today' : ''}">
                <span class="day-num">${i}</span>
                ${spent > 0 ? `<span class="day-spent">₹${spent}</span>` : ''}
            </div>
        `;
    }
    calSec.innerHTML = calendarHTML;
}

function renderTransactions() {
    let list = document.getElementById('trans-list');
    if (!list) {
        const sec = document.createElement('div');
        sec.className = 'transactions-section glass-card';
        sec.innerHTML = `<div class="section-header"><h3>Recent Expenses</h3></div><div id="trans-list"></div>`;
        const cal = document.querySelector('.calendar-section');
        cal.parentNode.insertBefore(sec, cal.nextSibling);
        list = document.getElementById('trans-list');
    }
    list.innerHTML = appState.activeProfile.expensesList.slice(0, 8).map(e => `
        <div class="trans-item">
            <div class="trans-main"><div class="trans-icon">${appState.categories[e.category].icon}</div><div><p>${e.note}</p><span>${e.date}</span></div></div>
            <div class="trans-amount">-₹${e.amount}</div>
        </div>
    `).join('');
}

// Fixed Add Expense
window.resetAddModal = () => {
    addModal.classList.remove('hidden');
    const mc = document.querySelector('.modal-content');
    mc.innerHTML = `
        <div class="modal-header"><h3>Log Expense</h3><button class="close-modal" id="cl">×</button></div>
        <form id="exp-form">
            <div class="form-group ink-input"><label>Amount (₹)</label><input type="number" id="a" required></div>
            <div class="form-group"><label>Category</label><div class="category-selector">
                ${Object.keys(appState.categories).map((c, i) => `<button type="button" class="cat-option ${i==0?'active':''}" data-cat="${c}">${appState.categories[c].icon}</button>`).join('')}
            </div></div>
            <div class="form-group ink-input"><label>Note</label><input type="text" id="nt" placeholder="What's this for?"></div>
            <button type="submit" class="btn btn-primary btn-block">Add to Calendar</button>
        </form>
    `;
    const opts = mc.querySelectorAll('.cat-option');
    opts.forEach(o => o.onclick = () => { opts.forEach(x => x.classList.remove('active')); o.classList.add('active'); });
    document.getElementById('cl').onclick = () => addModal.classList.add('hidden');
    document.getElementById('exp-form').onsubmit = (e) => {
        e.preventDefault();
        const amount = Number(document.getElementById('a').value);
        const cat = mc.querySelector('.cat-option.active').dataset.cat;
        const d = new Date();
        const dateStr = `${d.getFullYear()}-${(d.getMonth()+1).toString().padStart(2,'0')}-${d.getDate().toString().padStart(2,'0')}`;
        
        appState.activeProfile.expensesList.unshift({ id: Date.now(), category: cat, amount: amount, note: document.getElementById('nt').value || 'Expense', date: dateStr });
        appState.activeProfile.points = (appState.activeProfile.points || 0) + 50;
        save();
        addModal.classList.add('hidden');
        updateDashboardUI();
        showToast("Logged to Calendar! 📅");
    };
};

document.getElementById('get-started-btn').onclick = () => appState.activeProfile ? showPage('dashboard') : showNewStudentForm();
document.getElementById('track-btn-nav').onclick = () => appState.activeProfile ? resetAddModal() : showNewStudentForm();
document.getElementById('nav-profiles').onclick = (e) => { e.preventDefault(); showProfileSwitcher(); };
document.getElementById('add-expense-fab').onclick = () => resetAddModal();
document.getElementById('nav-home').onclick = (e) => { e.preventDefault(); showPage('landing'); };

function showToast(m) { toastEl.innerText = m; toastEl.classList.remove('hidden'); setTimeout(() => toastEl.classList.add('hidden'), 3000); }

if (appState.activeProfile) updateDashboardUI();
lucide.createIcons();
