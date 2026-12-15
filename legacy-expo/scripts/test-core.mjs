import assert from 'node:assert';

console.log('--- RUNNING PERSONAL FINANCE TRACKER VERIFICATION TESTS ---');

// 1. CURRENCY INTEGER PAISE CALCULATIONS
console.log('\n[TEST 1] Currency Integer Paise Math & Formatting');

function rupeesToPaise(input) {
  if (typeof input === 'number') {
    if (isNaN(input) || !isFinite(input)) return 0;
    return Math.round(input * 100);
  }
  if (!input) return 0;
  const sanitized = input.trim().replace(/,/g, '');
  const parsed = parseFloat(sanitized);
  if (isNaN(parsed) || !isFinite(parsed)) return 0;
  return Math.round(parsed * 100);
}

function formatPaise(paise, options = {}) {
  const { showSign = false, includeSymbol = true, forceIncomeSign = false } = options;
  const isNegative = paise < 0;
  const absPaise = Math.abs(Math.round(paise));
  const rupees = Math.floor(absPaise / 100);
  const remainderPaise = absPaise % 100;

  const rupeesStr = rupees.toLocaleString('en-IN');
  const paiseStr = remainderPaise.toString().padStart(2, '0');
  const formattedNumber = `${rupeesStr}.${paiseStr}`;

  const symbol = includeSymbol ? '₹' : '';
  let sign = '';

  if (isNegative) {
    sign = '−';
  } else if (showSign && paise > 0) {
    sign = '+';
  } else if (forceIncomeSign) {
    sign = '+';
  }

  return `${sign}${symbol}${formattedNumber}`;
}

// Assertions on currency
assert.strictEqual(rupeesToPaise('100.50'), 10050, 'rupeesToPaise("100.50") must equal 10050');
assert.strictEqual(rupeesToPaise('0.05'), 5, 'rupeesToPaise("0.05") must equal 5');
assert.strictEqual(rupeesToPaise('12,480.60'), 1248060, 'rupeesToPaise handles commas properly');
assert.strictEqual(rupeesToPaise('0'), 0, 'zero conversion');
assert.strictEqual(formatPaise(1248060), '₹12,480.60', 'formatPaise formatting check');
assert.strictEqual(formatPaise(500, { showSign: true }), '+₹5.00', 'formatPaise with positive sign');
assert.strictEqual(formatPaise(-1500), '−₹15.00', 'formatPaise with negative sign');

// Floating point proof:
const floatA = 0.1;
const floatB = 0.2;
assert.notStrictEqual(floatA + floatB, 0.3, 'Native JS float arithmetic exhibits precision drift');
const paiseA = rupeesToPaise(floatA); // 10
const paiseB = rupeesToPaise(floatB); // 20
assert.strictEqual(paiseA + paiseB, 30, 'Integer paise math guarantees exact precision');
console.log('✔ Currency integer paise calculations passed.');

// 2. FINANCIAL TRANSFERS & BALANCE INTEGRITY
console.log('\n[TEST 2] Financial Transfers & Balance Aggregation Simulation');

const accounts = {
  acc_a: { id: 'acc_a', name: 'Primary Bank', opening_balance_paise: 10000 }, // ₹100.00
  acc_b: { id: 'acc_b', name: 'Cash Wallet', opening_balance_paise: 5000 },   // ₹50.00
};

const transactions = [
  { id: '1', type: 'income', amount_paise: 20000, account_id: 'acc_a', to_account_id: null }, // +₹200.00 to A
  { id: '2', type: 'expense', amount_paise: 4000, account_id: 'acc_a', to_account_id: null }, // -₹40.00 from A
  { id: '3', type: 'transfer', amount_paise: 10000, account_id: 'acc_a', to_account_id: 'acc_b' }, // ₹100 from A -> B
];

function calculateAccountBalance(accId) {
  const acc = accounts[accId];
  let bal = acc.opening_balance_paise;
  for (const t of transactions) {
    if (t.type === 'income' && t.account_id === accId) {
      bal += t.amount_paise;
    } else if (t.type === 'expense' && t.account_id === accId) {
      bal -= t.amount_paise;
    } else if (t.type === 'transfer') {
      if (t.account_id === accId) bal -= t.amount_paise;
      if (t.to_account_id === accId) bal += t.amount_paise;
    }
  }
  return bal;
}

const balA = calculateAccountBalance('acc_a');
const balB = calculateAccountBalance('acc_b');

assert.strictEqual(balA, 16000, 'Account A balance must be 10000 + 20000 - 4000 - 10000 = 16000 paise (₹160.00)');
assert.strictEqual(balB, 15000, 'Account B balance must be 5000 + 10000 = 15000 paise (₹150.00)');

const totalNetWorth = balA + balB; // 31000 paise (₹310.00)
assert.strictEqual(totalNetWorth, 31000, 'Total net worth across accounts must equal 31000 paise');

// Verify cash flow strictly ignores transfers
const totalIncome = transactions
  .filter((t) => t.type === 'income')
  .reduce((sum, t) => sum + t.amount_paise, 0);

const totalExpenses = transactions
  .filter((t) => t.type === 'expense')
  .reduce((sum, t) => sum + t.amount_paise, 0);

assert.strictEqual(totalIncome, 20000, 'Total Income must strictly equal 20000 paise (transfers excluded)');
assert.strictEqual(totalExpenses, 4000, 'Total Expenses must strictly equal 4000 paise (transfers excluded)');
assert.strictEqual(totalNetWorth, (10000 + 5000) + totalIncome - totalExpenses, 'Total Net Worth must match (Openings + Total Income - Total Expenses)');
console.log('✔ Financial transfer logic & balance aggregation passed.');

// 3. PIN SECURITY & CRYPTOGRAPHIC VERIFICATION
console.log('\n[TEST 3] PIN Hashing & Verification');

function sha256(ascii) {
  function rightRotate(value, amount) {
    return (value >>> amount) | (value << (32 - amount));
  }
  const mathPow = Math.pow;
  const maxWord = mathPow(2, 32);
  let result = '';
  const words = [];
  const asciiBitLength = ascii.length * 8;
  const hash = [];
  const k = [];
  let primeCounter = 0;

  const isPrime = (n) => {
    for (let factor = 2, max = Math.sqrt(n); factor <= max; factor++) {
      if (n % factor === 0) return false;
    }
    return true;
  };

  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (isPrime(candidate)) {
      if (primeCounter < 8) {
        hash[primeCounter] = (mathPow(candidate, 1 / 2) * maxWord) | 0;
      }
      k[primeCounter] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
      primeCounter++;
    }
  }

  ascii += '\x80';
  while ((ascii.length % 64) - 56) ascii += '\x00';

  for (let i = 0; i < ascii.length; i++) {
    const j = ascii.charCodeAt(i);
    words[i >> 2] |= j << ((3 - (i % 4)) * 8);
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength | 0;

  for (let j = 0; j < words.length; ) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash.slice(0);

    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15],
        w2 = w[i - 2];
      const s0 = rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3);
      const s1 = rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10);
      w[i] =
        i < 16
          ? w[i]
          : (w[i - 16] + s0 + w[i - 7] + s1) | 0;

      const s1h =
        rightRotate(hash[4], 6) ^ rightRotate(hash[4], 11) ^ rightRotate(hash[4], 25);
      const ch = (hash[4] & hash[5]) ^ (~hash[4] & hash[6]);
      const temp1 = (hash[7] + s1h + ch + k[i] + w[i]) | 0;
      const s0h =
        rightRotate(hash[0], 2) ^ rightRotate(hash[0], 13) ^ rightRotate(hash[0], 22);
      const maj = (hash[0] & hash[1]) ^ (hash[0] & hash[2]) ^ (hash[1] & hash[2]);
      const temp2 = (s0h + maj) | 0;

      hash[7] = hash[6];
      hash[6] = hash[5];
      hash[5] = hash[4];
      hash[4] = (hash[3] + temp1) | 0;
      hash[3] = hash[2];
      hash[2] = hash[1];
      hash[1] = hash[0];
      hash[0] = (temp1 + temp2) | 0;
    }
    for (let i = 0; i < 8; i++) {
      hash[i] = (hash[i] + oldHash[i]) | 0;
    }
  }

  for (let i = 0; i < 8; i++) {
    for (let j = 3; j >= 0; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? '0' : '') + b.toString(16);
    }
  }
  return result;
}

function hashPin(pin, salt) {
  return sha256(`${salt}:${pin.trim()}`);
}

const salt1 = 'a1b2c3d4e5f6g7h8';
const salt2 = 'z9y8x7w6v5u4t3s2';
const correctPin = '4921';
const wrongPin = '1234';

const hashA = hashPin(correctPin, salt1);
const hashB = hashPin(correctPin, salt2);

assert.strictEqual(hashPin(correctPin, salt1), hashA, 'Correct PIN must reproduce identical hash with same salt');
assert.notStrictEqual(hashA, hashB, 'Same PIN with different salt must produce distinct hashes');
assert.notStrictEqual(hashPin(wrongPin, salt1), hashA, 'Wrong PIN must produce non-matching hash');
console.log('✔ PIN hashing and cryptographic verification passed.');

// 4. SQLITE 3 BACKUP FILE VALIDATION
console.log('\n[TEST 4] SQLite 3 Backup Header Verification');

function validateSqliteHeader(headerString) {
  return headerString.startsWith('SQLite format 3');
}

assert.strictEqual(validateSqliteHeader('SQLite format 3\0\x04\0\x01\x01'), true, 'Valid SQLite 3 header accepted');
assert.strictEqual(validateSqliteHeader('PK\x03\x04ZIP_FILE_DATA'), false, 'ZIP file header rejected');
assert.strictEqual(validateSqliteHeader('{"type":"corrupt_json"}'), false, 'Corrupt JSON file rejected');
assert.strictEqual(validateSqliteHeader(''), false, 'Empty file rejected');
console.log('✔ SQLite 3 backup header verification passed.');

console.log('\nALL 4 CORE VERIFICATION TEST SUITES PASSED CLEANLY! ✅\n');
