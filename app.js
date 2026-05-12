const API_BASE = '/api';

let currentDate = new Date();
let currentData = {
    budget: {},
    expenses: []
};

const CATEGORIES = ['餐饮', '交通', '娱乐', '购物'];
const CATEGORY_COLORS = {
    '餐饮': 'food',
    '交通': 'transport',
    '娱乐': 'entertainment',
    '购物': 'shopping'
};

function toFen(yuan) {
    return Math.round(parseFloat(yuan) * 100);
}

function toYuan(fen) {
    return (parseInt(fen) / 100).toFixed(2);
}

function formatDate(date) {
    const d = new Date(date);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

async function fetchData() {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth() + 1;
    try {
        const response = await fetch(`${API_BASE}/data?year=${year}&month=${month}`);
        currentData = await response.json();
        return currentData;
    } catch (error) {
        console.error('获取数据失败:', error);
        return null;
    }
}

async function saveBudget() {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth() + 1;
    const budget = {};
    CATEGORIES.forEach(cat => {
        const value = document.getElementById(`budget${cat}`).value || 0;
        budget[cat] = toFen(value);
    });

    try {
        await fetch(`${API_BASE}/budget`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ year, month, budget })
        });
        alert('预算保存成功！');
        await refreshData();
    } catch (error) {
        console.error('保存预算失败:', error);
        alert('保存失败，请重试');
    }
}

async function addExpense() {
    const amount = document.getElementById('expenseAmount').value;
    const category = document.getElementById('expenseCategory').value;
    const date = document.getElementById('expenseDate').value;
    const note = document.getElementById('expenseNote').value;

    if (!amount || !date) {
        alert('请填写金额和日期');
        return;
    }

    const year = currentDate.getFullYear();
    const month = currentDate.getMonth() + 1;
    const expense = {
        amount: toFen(amount),
        category,
        date,
        note
    };

    try {
        await fetch(`${API_BASE}/expense`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ year, month, expense })
        });
        alert('支出添加成功！');
        clearExpenseForm();
        await refreshData();
    } catch (error) {
        console.error('添加支出失败:', error);
        alert('添加失败，请重试');
    }
}

async function updateExpense() {
    const id = parseInt(document.getElementById('editId').value);
    const amount = document.getElementById('editAmount').value;
    const category = document.getElementById('editCategory').value;
    const date = document.getElementById('editDate').value;
    const note = document.getElementById('editNote').value;

    if (!amount || !date) {
        alert('请填写金额和日期');
        return;
    }

    const year = currentDate.getFullYear();
    const month = currentDate.getMonth() + 1;
    const expense = {
        id,
        amount: toFen(amount),
        category,
        date,
        note
    };

    try {
        await fetch(`${API_BASE}/expense`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ year, month, id, expense })
        });
        alert('支出更新成功！');
        closeEditModal();
        await refreshData();
    } catch (error) {
        console.error('更新支出失败:', error);
        alert('更新失败，请重试');
    }
}

async function deleteExpense(id) {
    if (!confirm('确定要删除这条支出记录吗？')) {
        return;
    }

    const year = currentDate.getFullYear();
    const month = currentDate.getMonth() + 1;

    try {
        await fetch(`${API_BASE}/expense`, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ year, month, id })
        });
        await refreshData();
    } catch (error) {
        console.error('删除支出失败:', error);
        alert('删除失败，请重试');
    }
}

function openEditModal(expense) {
    document.getElementById('editId').value = expense.id;
    document.getElementById('editAmount').value = toYuan(expense.amount);
    document.getElementById('editCategory').value = expense.category;
    document.getElementById('editDate').value = expense.date;
    document.getElementById('editNote').value = expense.note || '';
    document.getElementById('editModal').style.display = 'block';
}

function closeEditModal() {
    document.getElementById('editModal').style.display = 'none';
}

function clearExpenseForm() {
    document.getElementById('expenseAmount').value = '';
    document.getElementById('expenseCategory').value = '餐饮';
    document.getElementById('expenseDate').value = formatDate(new Date());
    document.getElementById('expenseNote').value = '';
}

function renderBudget() {
    CATEGORIES.forEach(cat => {
        const budget = currentData.budget[cat] || 0;
        document.getElementById(`budget${cat}`).value = toYuan(budget);
    });
}

function renderProgressBars() {
    const container = document.getElementById('progressBars');
    container.innerHTML = '';

    CATEGORIES.forEach(cat => {
        const budget = currentData.budget[cat] || 0;
        const spent = currentData.expenses
            .filter(e => e.category === cat)
            .reduce((sum, e) => sum + e.amount, 0);

        const percentage = budget > 0 ? Math.min((spent / budget) * 100, 100) : 0;
        const isWarning = spent >= budget && budget > 0;

        const item = document.createElement('div');
        item.className = 'progress-item';
        item.innerHTML = `
            <div class="progress-header">
                <span class="category">${cat}</span>
                <span class="amount">¥${toYuan(spent)} / ¥${toYuan(budget)}</span>
            </div>
            <div class="progress-container">
                <div class="progress-bar ${isWarning ? 'warning' : CATEGORY_COLORS[cat]}" 
                     style="width: ${percentage}%">
                    ${percentage.toFixed(1)}%
                </div>
            </div>
        `;
        container.appendChild(item);
    });
}

function renderSummary() {
    const totalBudget = Object.values(currentData.budget).reduce((sum, b) => sum + b, 0);
    const totalExpense = currentData.expenses.reduce((sum, e) => sum + e.amount, 0);
    const remaining = totalBudget - totalExpense;

    document.getElementById('totalBudget').textContent = `¥${toYuan(totalBudget)}`;
    document.getElementById('totalExpense').textContent = `¥${toYuan(totalExpense)}`;
    document.getElementById('remainingBudget').textContent = `¥${toYuan(remaining)}`;
}

function renderBarChart() {
    const container = document.getElementById('barChart');
    container.innerHTML = '';

    const maxExpense = Math.max(
        ...CATEGORIES.map(cat => 
            currentData.expenses.filter(e => e.category === cat).reduce((sum, e) => sum + e.amount, 0)
        ),
        1
    );

    CATEGORIES.forEach(cat => {
        const budget = currentData.budget[cat] || 0;
        const spent = currentData.expenses
            .filter(e => e.category === cat)
            .reduce((sum, e) => sum + e.amount, 0);

        const budgetHeight = maxExpense > 0 ? (budget / maxExpense) * 100 : 0;
        const spentHeight = maxExpense > 0 ? (spent / maxExpense) * 100 : 0;

        const group = document.createElement('div');
        group.className = 'bar-group';
        group.innerHTML = `
            <div class="bar-label">${cat}</div>
            <div class="bar-container">
                <div class="bar budget" style="height: ${Math.min(budgetHeight, 100)}%;" title="预算: ¥${toYuan(budget)}"></div>
                <div class="bar expense" style="height: ${Math.min(spentHeight, 100)}%;" title="支出: ¥${toYuan(spent)}"></div>
            </div>
            <div class="bar-value">
                ¥${toYuan(spent)} / ¥${toYuan(budget)}
            </div>
        `;
        container.appendChild(group);
    });
}

function renderExpensesList() {
    const container = document.getElementById('expensesList');
    const expenses = [...currentData.expenses].sort((a, b) => new Date(b.date) - new Date(a.date));

    if (expenses.length === 0) {
        container.innerHTML = '<div class="empty-state">暂无支出记录</div>';
        return;
    }

    container.innerHTML = '';
    expenses.forEach(expense => {
        const item = document.createElement('div');
        item.className = 'expense-item';
        item.innerHTML = `
            <div class="expense-info">
                <div class="expense-main">
                    <span class="expense-amount">¥${toYuan(expense.amount)}</span>
                    <span class="expense-category ${expense.category}">${expense.category}</span>
                </div>
                <span class="expense-date">${expense.date}</span>
                ${expense.note ? `<span class="expense-note">${expense.note}</span>` : ''}
            </div>
            <div class="expense-actions">
                <button class="btn-edit" onclick="openEditModal(${JSON.stringify(expense).replace(/"/g, '&quot;')})">编辑</button>
                <button class="btn-delete" onclick="deleteExpense(${expense.id})">删除</button>
            </div>
        `;
        container.appendChild(item);
    });
}

function renderMonthSelector() {
    const select = document.getElementById('monthSelect');
    select.innerHTML = '';
    
    for (let y = 2020; y <= 2030; y++) {
        for (let m = 1; m <= 12; m++) {
            const option = document.createElement('option');
            option.value = `${y}-${m}`;
            option.textContent = `${y}年${m}月`;
            if (y === currentDate.getFullYear() && m === currentDate.getMonth() + 1) {
                option.selected = true;
            }
            select.appendChild(option);
        }
    }
}

async function refreshData() {
    await fetchData();
    renderBudget();
    renderProgressBars();
    renderSummary();
    renderBarChart();
    renderExpensesList();
}

function prevMonth() {
    currentDate.setMonth(currentDate.getMonth() - 1);
    renderMonthSelector();
    refreshData();
}

function nextMonth() {
    currentDate.setMonth(currentDate.getMonth() + 1);
    renderMonthSelector();
    refreshData();
}

function onMonthChange(event) {
    const [year, month] = event.target.value.split('-').map(Number);
    currentDate.setFullYear(year);
    currentDate.setMonth(month - 1);
    refreshData();
}

document.addEventListener('DOMContentLoaded', () => {
    renderMonthSelector();
    document.getElementById('expenseDate').value = formatDate(new Date());
    refreshData();

    document.getElementById('saveBudget').addEventListener('click', saveBudget);
    document.getElementById('addExpense').addEventListener('click', addExpense);
    document.getElementById('prevMonth').addEventListener('click', prevMonth);
    document.getElementById('nextMonth').addEventListener('click', nextMonth);
    document.getElementById('monthSelect').addEventListener('change', onMonthChange);
    document.getElementById('saveEdit').addEventListener('click', updateExpense);
    document.querySelector('.close').addEventListener('click', closeEditModal);

    window.onclick = function(event) {
        const modal = document.getElementById('editModal');
        if (event.target === modal) {
            closeEditModal();
        }
    };
});
