#!/usr/bin/env python3
import json
import sqlite3
import os
from http.server import HTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs
from datetime import datetime

DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'budget.db')

CATEGORIES = ['餐饮', '交通', '娱乐', '购物']

def init_db():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS budget (
            year INTEGER,
            month INTEGER,
            category TEXT,
            amount INTEGER,
            PRIMARY KEY (year, month, category)
        )
    ''')
    
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS expenses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            year INTEGER,
            month INTEGER,
            date TEXT,
            category TEXT,
            amount INTEGER,
            note TEXT
        )
    ''')
    
    conn.commit()
    conn.close()

def get_budget(year, month):
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute('SELECT category, amount FROM budget WHERE year = ? AND month = ?', (year, month))
    rows = cursor.fetchall()
    conn.close()
    
    budget = {cat: 0 for cat in CATEGORIES}
    for row in rows:
        budget[row[0]] = row[1]
    return budget

def save_budget(year, month, budget):
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    
    for category, amount in budget.items():
        cursor.execute('''
            INSERT OR REPLACE INTO budget (year, month, category, amount)
            VALUES (?, ?, ?, ?)
        ''', (year, month, category, amount))
    
    conn.commit()
    conn.close()

def get_expenses(year, month):
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute('''
        SELECT id, date, category, amount, note FROM expenses
        WHERE year = ? AND month = ?
        ORDER BY date DESC
    ''', (year, month))
    rows = cursor.fetchall()
    conn.close()
    
    expenses = []
    for row in rows:
        expenses.append({
            'id': row[0],
            'date': row[1],
            'category': row[2],
            'amount': row[3],
            'note': row[4] or ''
        })
    return expenses

def add_expense(year, month, expense):
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute('''
        INSERT INTO expenses (year, month, date, category, amount, note)
        VALUES (?, ?, ?, ?, ?, ?)
    ''', (year, month, expense['date'], expense['category'], expense['amount'], expense.get('note', '')))
    expense_id = cursor.lastrowid
    conn.commit()
    conn.close()
    return expense_id

def update_expense(year, month, expense_id, expense):
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute('''
        UPDATE expenses
        SET date = ?, category = ?, amount = ?, note = ?
        WHERE id = ? AND year = ? AND month = ?
    ''', (expense['date'], expense['category'], expense['amount'], expense.get('note', ''), expense_id, year, month))
    conn.commit()
    conn.close()
    return cursor.rowcount > 0

def delete_expense(year, month, expense_id):
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute('''
        DELETE FROM expenses WHERE id = ? AND year = ? AND month = ?
    ''', (expense_id, year, month))
    conn.commit()
    conn.close()
    return cursor.rowcount > 0

def get_monthly_summary():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute('''
        SELECT strftime('%Y-%m', date) as month, category, SUM(amount)
        FROM expenses
        GROUP BY month, category
        ORDER BY month DESC, category
    ''')
    rows = cursor.fetchall()
    conn.close()
    
    result = {}
    for row in rows:
        month = row[0]
        category = row[1]
        total = row[2]
        if month not in result:
            result[month] = {}
        result[month][category] = total
    return result

class BudgetHandler(BaseHTTPRequestHandler):
    def _set_headers(self, status=200, content_type='application/json'):
        self.send_response(status)
        self.send_header('Content-Type', content_type)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.end_headers()

    def do_OPTIONS(self):
        self._set_headers()

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path
        
        if path == '/' or path == '':
            self._set_headers(200, 'text/html')
            with open('index.html', 'r', encoding='utf-8') as f:
                self.wfile.write(f.read().encode())
            return
        
        if path == '/style.css':
            self._set_headers(200, 'text/css')
            with open('style.css', 'r', encoding='utf-8') as f:
                self.wfile.write(f.read().encode())
            return
        
        if path == '/app.js':
            self._set_headers(200, 'application/javascript')
            with open('app.js', 'r', encoding='utf-8') as f:
                self.wfile.write(f.read().encode())
            return
        
        if path == '/api/data':
            query = parse_qs(parsed.query)
            year = int(query.get('year', [datetime.now().year])[0])
            month = int(query.get('month', [datetime.now().month])[0])
            budget = get_budget(year, month)
            expenses = get_expenses(year, month)
            data = {'budget': budget, 'expenses': expenses}
            self._set_headers()
            self.wfile.write(json.dumps(data, ensure_ascii=False).encode())
            return
        
        if path == '/api/monthly-summary':
            summary = get_monthly_summary()
            self._set_headers()
            self.wfile.write(json.dumps(summary, ensure_ascii=False).encode())
            return
        
        self._set_headers(404)
        self.wfile.write(json.dumps({'error': 'Not found'}).encode())

    def do_POST(self):
        parsed = urlparse(self.path)
        path = parsed.path
        
        content_length = int(self.headers['Content-Length'])
        post_data = self.rfile.read(content_length)
        data = json.loads(post_data.decode())
        
        if path == '/api/budget':
            year = data['year']
            month = data['month']
            budget = data['budget']
            save_budget(year, month, budget)
            self._set_headers()
            self.wfile.write(json.dumps({'success': True}).encode())
            return
        
        if path == '/api/expense':
            year = data['year']
            month = data['month']
            expense = data['expense']
            expense_id = add_expense(year, month, expense)
            self._set_headers()
            self.wfile.write(json.dumps({'success': True, 'id': expense_id}).encode())
            return
        
        self._set_headers(404)
        self.wfile.write(json.dumps({'error': 'Not found'}).encode())

    def do_PUT(self):
        parsed = urlparse(self.path)
        path = parsed.path
        
        content_length = int(self.headers['Content-Length'])
        put_data = self.rfile.read(content_length)
        data = json.loads(put_data.decode())
        
        if path == '/api/expense':
            year = data['year']
            month = data['month']
            expense_id = data['id']
            expense = data['expense']
            success = update_expense(year, month, expense_id, expense)
            if success:
                self._set_headers()
                self.wfile.write(json.dumps({'success': True}).encode())
            else:
                self._set_headers(404)
                self.wfile.write(json.dumps({'error': 'Expense not found'}).encode())
            return
        
        self._set_headers(404)
        self.wfile.write(json.dumps({'error': 'Not found'}).encode())

    def do_DELETE(self):
        parsed = urlparse(self.path)
        path = parsed.path
        
        content_length = int(self.headers['Content-Length'])
        delete_data = self.rfile.read(content_length)
        data = json.loads(delete_data.decode())
        
        if path == '/api/expense':
            year = data['year']
            month = data['month']
            expense_id = data['id']
            success = delete_expense(year, month, expense_id)
            if success:
                self._set_headers()
                self.wfile.write(json.dumps({'success': True}).encode())
            else:
                self._set_headers(404)
                self.wfile.write(json.dumps({'error': 'Expense not found'}).encode())
            return
        
        self._set_headers(404)
        self.wfile.write(json.dumps({'error': 'Not found'}).encode())

    def log_message(self, format, *args):
        pass

def run(server_class=HTTPServer, handler_class=BudgetHandler, port=8000):
    init_db()
    server_address = ('', port)
    httpd = server_class(server_address, handler_class)
    print(f'服务器运行在 http://localhost:{port}')
    httpd.serve_forever()

if __name__ == '__main__':
    run()
