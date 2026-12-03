/**
 * হিসাব (Hisab) - Monefy-style Personal Finance Web App
 * Google Apps Script Backend (Code.gs)
 *
 * এই স্ক্রিপ্টটি আপনার Google Sheet-এ সব ডাটা সংরক্ষণ করে এবং
 * দুটি পদ্ধতিতে কাজ করে:
 * ১) সরাসরি Google Apps Script Web App হিসেবে (index.html সহ)
 * ২) REST API হিসেবে যেকোনো হোস্টেড/লোকাল ওয়েব অ্যাপের সাথে
 */

const SPREADSHEET_ID = '1krLfdTX7-s1Njc-NVXGu9dd0I2vLeDgIl_OJ-Ld6wcc';

const SHEET_NAMES = {
  TRANSACTIONS: 'Transactions',
  ACCOUNTS: 'Accounts',
  CATEGORIES: 'Categories',
  SETTINGS: 'Settings'
};

const HEADERS = {
  Transactions: ['id', 'type', 'amount', 'categoryId', 'accountId', 'date', 'time', 'note', 'createdAt'],
  Accounts: ['id', 'name', 'icon', 'color', 'initialBalance', 'note'],
  Categories: ['id', 'name', 'type', 'icon', 'color'],
  Settings: ['key', 'value']
};

function getSpreadsheet() {
  return SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.openById(SPREADSHEET_ID);
}

/**
 * ঐচ্ছিক: নিরাপত্তা বাড়াতে এখানে একটি গোপন কী সেট করতে পারেন।
 * খালি রাখলে কোনো কী লাগবে না।
 */
const API_SECRET = '';

/**
 * Web App GET Handler
 * ?action=getAll দিলে JSON ডাটা রিটার্ন করে।
 * কোনো action না দিলে সরাসরি index.html ওয়েব অ্যাপ লোড করে।
 */
function doGet(e) {
  const params = (e && e.parameter) ? e.parameter : {};

  if (params.action) {
    return handleApiRequest(params.action, params, null);
  }

  // সরাসরি Google Apps Script থেকে Web App হিসেবে রান করলে index.html সার্ভ করবে
  try {
    return HtmlService.createHtmlOutputFromFile('index')
      .setTitle('হিসাব — দৈনন্দিন আয়ব্যয়')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  } catch (err) {
    return jsonResponse({
      ok: true,
      message: 'Hisab Google Sheets API is running. Pass ?action=getAll to fetch data.',
      version: '1.0.0'
    });
  }
}

/**
 * Web App POST Handler (CORS-friendly text/plain JSON body)
 */
function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const body = JSON.parse(raw);
    const action = body.action || (e.parameter && e.parameter.action) || '';
    return handleApiRequest(action, e.parameter || {}, body);
  } catch (err) {
    return jsonResponse({ ok: false, error: 'Invalid JSON payload: ' + err.message });
  }
}

/**
 * google.script.run এর জন্য ডিরেক্ট ফাংশন (যদি Apps Script-এর ভেতর index.html হোস্ট করেন)
 */
function serverApi(action, payload) {
  return executeAction(action, payload || {});
}

function handleApiRequest(action, params, body) {
  try {
    if (API_SECRET) {
      const token = (body && body.secret) || (params && params.secret) || '';
      if (token !== API_SECRET) {
        return jsonResponse({ ok: false, error: 'Unauthorized: Invalid API secret' });
      }
    }
    const result = executeAction(action, body || params || {});
    return jsonResponse(result);
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  }
}

function executeAction(action, payload) {
  ensureInitialized();

  switch (action) {
    case 'ping':
      return { ok: true, message: 'Connected to Google Sheets', timestamp: new Date().toISOString() };

    case 'getAll':
      return {
        ok: true,
        data: {
          transactions: readRows(SHEET_NAMES.TRANSACTIONS).map(normalizeTransaction),
          accounts: readRows(SHEET_NAMES.ACCOUNTS).map(normalizeAccount),
          categories: readRows(SHEET_NAMES.CATEGORIES).map(normalizeCategory),
          settings: readSettings()
        },
        syncedAt: new Date().toISOString()
      };

    case 'upsertTransaction':
      upsertRow(SHEET_NAMES.TRANSACTIONS, HEADERS.Transactions, payload.item);
      return { ok: true, id: payload.item.id };

    case 'deleteTransaction':
      deleteRowById(SHEET_NAMES.TRANSACTIONS, payload.id);
      return { ok: true, id: payload.id };

    case 'deleteTransactionsBulk':
      deleteRowsByIds(SHEET_NAMES.TRANSACTIONS, payload.ids || []);
      return { ok: true, count: (payload.ids || []).length };

    case 'upsertAccount':
      upsertRow(SHEET_NAMES.ACCOUNTS, HEADERS.Accounts, payload.item);
      return { ok: true, id: payload.item.id };

    case 'deleteAccount':
      deleteRowById(SHEET_NAMES.ACCOUNTS, payload.id);
      return { ok: true, id: payload.id };

    case 'upsertCategory':
      upsertRow(SHEET_NAMES.CATEGORIES, HEADERS.Categories, payload.item);
      return { ok: true, id: payload.item.id };

    case 'deleteCategory':
      deleteRowById(SHEET_NAMES.CATEGORIES, payload.id);
      return { ok: true, id: payload.id };

    case 'importBatch':
      if (Array.isArray(payload.accounts) && payload.accounts.length) {
        payload.accounts.forEach(function(acc) {
          upsertRow(SHEET_NAMES.ACCOUNTS, HEADERS.Accounts, acc);
        });
      }
      if (Array.isArray(payload.categories) && payload.categories.length) {
        payload.categories.forEach(function(cat) {
          upsertRow(SHEET_NAMES.CATEGORIES, HEADERS.Categories, cat);
        });
      }
      if (Array.isArray(payload.transactions) && payload.transactions.length) {
        appendRows(SHEET_NAMES.TRANSACTIONS, HEADERS.Transactions, payload.transactions);
      }
      return { ok: true, imported: (payload.transactions || []).length };

    case 'syncAll':
      // সম্পূর্ণ লোকাল ডাটা গুগল শিটে রিপ্লেস করে সিঙ্ক করে
      if (Array.isArray(payload.accounts)) {
        replaceAllRows(SHEET_NAMES.ACCOUNTS, HEADERS.Accounts, payload.accounts);
      }
      if (Array.isArray(payload.categories)) {
        replaceAllRows(SHEET_NAMES.CATEGORIES, HEADERS.Categories, payload.categories);
      }
      if (Array.isArray(payload.transactions)) {
        replaceAllRows(SHEET_NAMES.TRANSACTIONS, HEADERS.Transactions, payload.transactions);
      }
      if (payload.settings && typeof payload.settings === 'object') {
        saveSettings(payload.settings);
      }
      return { ok: true, syncedAt: new Date().toISOString() };

    case 'saveSettings':
      saveSettings(payload.settings || {});
      return { ok: true };

    default:
      return { ok: false, error: 'Unknown action: ' + action };
  }
}

/**
 * প্রয়োজনীয় শিট এবং হেডার স্বয়ংক্রিয়ভাবে তৈরি করে
 */
function ensureInitialized() {
  const ss = getSpreadsheet();
  Object.keys(HEADERS).forEach(function(name) {
    let sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
      const headerRow = HEADERS[name];
      sheet.getRange(1, 1, 1, headerRow.length).setValues([headerRow]);
      sheet.getRange(1, 1, 1, headerRow.length)
        .setFontWeight('bold')
        .setBackground('#0f172a')
        .setFontColor('#ffffff');
      sheet.setFrozenRows(1);
    } else if (sheet.getLastRow() === 0) {
      const headerRow = HEADERS[name];
      sheet.getRange(1, 1, 1, headerRow.length).setValues([headerRow]);
      sheet.setFrozenRows(1);
    }
  });
}

function readRows(sheetName) {
  const ss = getSpreadsheet();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) return [];
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  if (lastRow < 2 || lastCol < 1) return [];

  const values = sheet.getRange(1, 1, lastRow, lastCol).getDisplayValues();
  const headers = values[0];
  const rows = [];

  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    if (!row[0]) continue; // skip empty id rows
    const obj = {};
    for (let j = 0; j < headers.length; j++) {
      obj[headers[j]] = row[j];
    }
    rows.push(obj);
  }
  return rows;
}

function upsertRow(sheetName, headers, item) {
  if (!item || !item.id) throw new Error('Item must have an id');
  const ss = getSpreadsheet();
  const sheet = ss.getSheetByName(sheetName);
  const lastRow = sheet.getLastRow();
  const rowValues = headers.map(function(h) {
    const v = item[h];
    return (v === undefined || v === null) ? '' : String(v);
  });

  if (lastRow >= 2) {
    const ids = sheet.getRange(2, 1, lastRow - 1, 1).getDisplayValues();
    for (let i = 0; i < ids.length; i++) {
      if (ids[i][0] === String(item.id)) {
        sheet.getRange(i + 2, 1, 1, headers.length).setValues([rowValues]);
        return;
      }
    }
  }
  sheet.appendRow(rowValues);
}

function appendRows(sheetName, headers, items) {
  if (!items || !items.length) return;
  const ss = getSpreadsheet();
  const sheet = ss.getSheetByName(sheetName);
  const matrix = items.map(function(item) {
    return headers.map(function(h) {
      const v = item[h];
      return (v === undefined || v === null) ? '' : String(v);
    });
  });
  const startRow = sheet.getLastRow() + 1;
  sheet.getRange(startRow, 1, matrix.length, headers.length).setValues(matrix);
}

function replaceAllRows(sheetName, headers, items) {
  const ss = getSpreadsheet();
  const sheet = ss.getSheetByName(sheetName);
  const lastRow = sheet.getLastRow();
  if (lastRow >= 2) {
    sheet.getRange(2, 1, lastRow - 1, headers.length).clearContent();
  }
  if (items && items.length > 0) {
    const matrix = items.map(function(item) {
      return headers.map(function(h) {
        const v = item[h];
        return (v === undefined || v === null) ? '' : String(v);
      });
    });
    sheet.getRange(2, 1, matrix.length, headers.length).setValues(matrix);
  }
}

function deleteRowById(sheetName, id) {
  if (!id) return;
  const ss = getSpreadsheet();
  const sheet = ss.getSheetByName(sheetName);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return;
  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getDisplayValues();
  for (let i = ids.length - 1; i >= 0; i--) {
    if (ids[i][0] === String(id)) {
      sheet.deleteRow(i + 2);
      return;
    }
  }
}

function deleteRowsByIds(sheetName, idsToDelete) {
  if (!idsToDelete || !idsToDelete.length) return;
  const set = {};
  idsToDelete.forEach(function(id) { set[String(id)] = true; });
  const ss = getSpreadsheet();
  const sheet = ss.getSheetByName(sheetName);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return;
  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getDisplayValues();
  for (let i = ids.length - 1; i >= 0; i--) {
    if (set[ids[i][0]]) {
      sheet.deleteRow(i + 2);
    }
  }
}

function readSettings() {
  const rows = readRows(SHEET_NAMES.SETTINGS);
  const out = {};
  rows.forEach(function(r) {
    if (r.key) out[r.key] = r.value;
  });
  return out;
}

function saveSettings(settingsObj) {
  const items = Object.keys(settingsObj).map(function(k) {
    return { key: k, value: String(settingsObj[k]) };
  });
  replaceAllRows(SHEET_NAMES.SETTINGS, HEADERS.Settings, items);
}

function normalizeTransaction(row) {
  return {
    id: String(row.id || ''),
    type: row.type === 'income' ? 'income' : 'expense',
    amount: parseFloat(row.amount) || 0,
    categoryId: String(row.categoryId || ''),
    accountId: String(row.accountId || ''),
    date: String(row.date || ''),
    time: String(row.time || '12:00'),
    note: String(row.note || ''),
    createdAt: String(row.createdAt || '')
  };
}

function normalizeAccount(row) {
  return {
    id: String(row.id || ''),
    name: String(row.name || ''),
    icon: String(row.icon || 'wallet'),
    color: String(row.color || '#0d9488'),
    initialBalance: parseFloat(row.initialBalance) || 0,
    note: String(row.note || '')
  };
}

function normalizeCategory(row) {
  return {
    id: String(row.id || ''),
    name: String(row.name || ''),
    type: row.type === 'income' ? 'income' : 'expense',
    icon: String(row.icon || 'tag'),
    color: String(row.color || '#64748b')
  };
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
