/**
 * 온다름 데모용 Apps Script.
 * 이 파일을 스크립트 편집기에 붙여 넣고 웹 앱으로 다시 배포해야
 * doGet이 manuals를 돌려주고 doPost가 save_manuals를 저장합니다.
 * 재배포 전에는 관리 화면이 기존 localStorage와 기본 매뉴얼로 동작합니다.
 */

const RESERVATION_SHEET = "reservations";
const MANUAL_SHEET = "manuals";

function json_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(ContentService.MimeType.JSON);
}

function sheet_(name, headers) {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = book.getSheetByName(name);
  if (!sheet) {
    sheet = book.insertSheet(name);
    sheet.appendRow(headers);
  }
  return sheet;
}

function readReservations_() {
  const sheet = sheet_(RESERVATION_SHEET, ["id", "type", "time", "name", "phone", "summary", "hopeDate", "status", "memo", "visitCount"]);
  const values = sheet.getDataRange().getValues();
  const headers = values[0] || [];
  return values.slice(1).map(function (row, index) {
    const record = { id: String(index + 2) };
    headers.forEach(function (header, column) {
      record[header] = row[column];
    });
    return record;
  });
}

function readManuals_() {
  const sheet = sheet_(MANUAL_SHEET, ["id", "biz", "category", "title", "body"]);
  const values = sheet.getDataRange().getValues();
  return values.slice(1).filter(function (row) {
    return row[0] && row[3] && row[4];
  }).map(function (row) {
    return { id: String(row[0]), biz: String(row[1] || "vet"), category: String(row[2]), title: String(row[3]), body: String(row[4]) };
  });
}

function writeManuals_(manuals) {
  const sheet = sheet_(MANUAL_SHEET, ["id", "biz", "category", "title", "body"]);
  sheet.clear();
  sheet.appendRow(["id", "biz", "category", "title", "body"]);
  (manuals || []).forEach(function (item) {
    sheet.appendRow([item.id || "", item.biz || "vet", item.category || "기타", item.title || "", item.body || ""]);
  });
}

function doGet() {
  return json_({ status: "ok", rows: readReservations_(), manuals: readManuals_() });
}

function doPost(e) {
  const body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
  if (body.action === "save_manuals") {
    writeManuals_(body.manuals);
    return json_({ status: "saved" });
  }
  if (body.action === "update") {
    const sheet = sheet_(RESERVATION_SHEET, ["id", "type", "time", "name", "phone", "summary", "hopeDate", "status", "memo", "visitCount"]);
    const values = sheet.getDataRange().getValues();
    const rowNumber = Number(body.id);
    if (rowNumber >= 2 && rowNumber <= values.length) {
      if (body.status) sheet.getRange(rowNumber, 8).setValue(body.status);
      if (typeof body.memo === "string") sheet.getRange(rowNumber, 9).setValue(body.memo);
    }
    return json_({ status: "updated" });
  }
  const sheet = sheet_(RESERVATION_SHEET, ["id", "type", "time", "name", "phone", "summary", "hopeDate", "status", "memo", "visitCount"]);
  sheet.appendRow([
    body.id || "",
    body.type || "vet_reservation",
    body.createdAt || new Date().toISOString(),
    body.name || "",
    body.phone || "",
    body.summary || "",
    body.hopeDate || body.preferredDate || "",
    body.status || "대기",
    body.memo || "",
    "",
  ]);
  return json_({ status: "saved", id: sheet.getLastRow() });
}
