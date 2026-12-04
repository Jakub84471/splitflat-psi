const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;
const DATA_FILE = path.join(__dirname, 'mvp-data.json');

app.use(express.json());
app.use(express.static('public'));

const defaultData = {
  flat: { name: 'Mieszkanie Studenckie #4', inviteCode: 'FLT402' },
  users: ['Jakub', 'Kacper', 'Ania'],
  expenses: [
    { id: 1, title: 'Internet światłowód', amount: 90, paidBy: 'Jakub', createdAt: '2026-11-20' }
  ]
};

function readData() {
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(defaultData, null, 2));
  }
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
}

// Pobranie danych mieszkania i obliczenie sald (US-04)
app.get('/api/state', (req, res) => {
  const data = readData();
  const balances = {};
  data.users.forEach(u => (balances[u] = 0));

  data.expenses.forEach(exp => {
    const share = exp.amount / data.users.length;
    data.users.forEach(u => {
      if (u === exp.paidBy) {
        balances[u] += exp.amount - share;
      } else {
        balances[u] -= share;
      }
    });
  });

  res.json({ ...data, balances });
});

// Dodanie wydatku z równym podziałem (US-03)
app.post('/api/expenses', (req, res) => {
  const { title, amount, paidBy } = req.body;
  if (!title || !amount || !paidBy) {
    return res.status(400).json({ error: 'Brak wymaganych pól' });
  }
  const data = readData();
  data.expenses.push({
    id: Date.now(),
    title,
    amount: Number(amount),
    paidBy,
    createdAt: new Date().toISOString().slice(0, 10)
  });
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
  res.status(201).json({ ok: true });
});

app.listen(PORT, () => console.log(`SplitFlat MVP działa na http://localhost:${PORT}`));
