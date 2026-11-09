/**
 * 在新 Google 表格的「扩展程序 → Apps Script」中粘贴本文件。
 * 首次选 setup 运行并授权，再部署为 Web 应用：执行身份「我」，访问权限「任何人」。
 * 把部署得到的 /exec 地址填到 Shopify「展会 · 参观报名」的 Google Sheet Web App URL。
 */
const CONFIG = {
  SHEET_NAME: 'Registrations',
  EVENT_NAME: 'GITEX GLOBAL 2026',
  TIME_ZONE: 'Asia/Shanghai'
};
const HEADERS = [
  'Submitted At', 'Event', 'Full Name', 'Company / Organization',
  'Email Address', 'Phone Number', 'Which best describes you?', 'Message'
];

// 只需在编辑器手动运行一次；重复运行不会清空报名记录。
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('请从新 Google 表格的「扩展程序 → Apps Script」打开并运行 setup。');
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = registrationSheet_(ss);
    ss.setSpreadsheetTimeZone(CONFIG.TIME_ZONE);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    sheet.autoResizeColumns(1, HEADERS.length);
    PropertiesService.getScriptProperties().setProperty('REGISTRATION_SHEET_ID', ss.getId());
    SpreadsheetApp.flush();
    console.log('收集表已就绪：' + ss.getUrl());
  } finally {
    lock.releaseLock();
  }
}

// 打开部署网址只显示接口状态，不公开报名内容。
function doGet() {
  const ready = !!PropertiesService.getScriptProperties().getProperty('REGISTRATION_SHEET_ID');
  return json_({ ok: ready, message: ready ? 'Registration endpoint ready' : 'Run setup first' });
}

function doPost(e) {
  let lock;
  let acquired = false;
  try {
    const body = e && e.postData && e.postData.contents;
    if (!body || body.length > 20000) throw new Error('Invalid request body');
    const data = JSON.parse(body);
    if (!data || Array.isArray(data) || typeof data !== 'object') throw new Error('Invalid request');

    const name = text_(data, 'full_name', 200, true);
    const company = text_(data, 'company', 200, true);
    const email = text_(data, 'email', 254, true).toLowerCase();
    const phone = text_(data, 'phone', 80, false);
    const role = text_(data, 'interests', 200, true);
    const message = text_(data, 'message', 5000, false);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Invalid email address');

    const id = PropertiesService.getScriptProperties().getProperty('REGISTRATION_SHEET_ID');
    if (!id) throw new Error('Run setup first');
    lock = LockService.getScriptLock();
    lock.waitLock(10000);
    acquired = true;
    const ss = SpreadsheetApp.openById(id);
    const sheet = registrationSheet_(ss);
    const row = sheet.getLastRow() + 1;
    if (row > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 100);
    const values = [CONFIG.EVENT_NAME, name, company, email, phone, role, message].map(cellText_);
    sheet.getRange(row, 2, 1, values.length).setNumberFormat('@');
    sheet.getRange(row, 1, 1, HEADERS.length).setValues([[new Date()].concat(values)]);
    sheet.getRange(row, 1).setNumberFormat('yyyy-mm-dd hh:mm:ss');
    SpreadsheetApp.flush();
    return json_({ ok: true, message: 'Registration saved' });
  } catch (error) {
    console.error(error.message || String(error));
    return json_({ ok: false, error: 'Registration could not be saved. Check the Apps Script execution log.' });
  } finally {
    if (acquired) lock.releaseLock();
  }
}

function registrationSheet_(ss) {
  const sheet = ss.getSheetByName(CONFIG.SHEET_NAME) || ss.insertSheet(CONFIG.SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
  } else {
    const actual = sheet.getRange(1, 1, 1, HEADERS.length).getValues()[0];
    if (JSON.stringify(actual) !== JSON.stringify(HEADERS)) {
      throw new Error('表头不匹配。请为 CONFIG.SHEET_NAME 指定一个新的工作表名称。');
    }
  }
  return sheet;
}

function text_(data, key, maxLength, required) {
  const raw = data[key];
  if (raw !== undefined && raw !== null && typeof raw !== 'string') throw new Error('Invalid field: ' + key);
  const value = (raw || '').trim();
  if ((required && !value) || value.length > maxLength) throw new Error('Invalid field: ' + key);
  return value;
}

function cellText_(value) {
  // 用户填写的内容按文字写入，国际电话号码的 + 号也会保留。
  return /^[=+\-@]/.test(value) ? "'" + value : value;
}

function json_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}
