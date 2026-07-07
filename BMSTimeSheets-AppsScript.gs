/**
 * Panta BMS timesheet upload receiver.
 * Receives a POST from the timesheet app and stores the xlsx in
 * Google Drive under BMSTimeSheets/<Staff Name>/.
 * A resend of the same filename replaces the previous copy.
 *
 * Deploy: script.google.com -> New project -> paste this -> Deploy ->
 * New deployment -> type "Web app" -> Execute as: Me ->
 * Who has access: Anyone -> Deploy. Copy the /exec URL.
 */

var ROOT_FOLDER = "BMSTimeSheets";
var MAX_BYTES = 5 * 1024 * 1024; /* 5 MB, far above a real timesheet */

function doPost(e) {
  try {
    var req = JSON.parse(e.postData.contents);
    var name = clean(req.name, 60);
    var filename = clean(req.filename, 80);
    if (!name || !filename || !req.data) return out({ ok: false, error: "missing fields" });
    if (!/^[A-Za-z0-9 _-]+Week[0-9]{4}\.xlsx$/.test(filename)) return out({ ok: false, error: "unexpected filename" });

    var bytes = Utilities.base64Decode(req.data);
    if (bytes.length > MAX_BYTES) return out({ ok: false, error: "file too large" });

    var person = getOrCreate(getOrCreate(DriveApp.getRootFolder(), ROOT_FOLDER), name);

    /* replace any previous copy of the same file */
    var existing = person.getFilesByName(filename);
    while (existing.hasNext()) existing.next().setTrashed(true);

    person.createFile(Utilities.newBlob(
      bytes,
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      filename
    ));
    return out({ ok: true });
  } catch (err) {
    return out({ ok: false, error: String(err) });
  }
}

function doGet() {
  return out({ ok: true, service: "Panta timesheet upload", folder: ROOT_FOLDER });
}

function clean(s, max) {
  return String(s || "").replace(/[\\/:*?"<>|]/g, "").trim().slice(0, max);
}

function getOrCreate(parent, name) {
  var it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

function out(o) {
  return ContentService.createTextOutput(JSON.stringify(o))
    .setMimeType(ContentService.MimeType.JSON);
}
