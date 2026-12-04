import assert from 'node:assert/strict';
import AdmZip from 'adm-zip';
import { getFileType } from '../src/modules/attachments/fileValidation.js';
import { documentTypes } from '../src/modules/attachments/attachment.types.js';

const detect = (originalname, buffer) => getFileType({ originalname, buffer });
const packageFile = (mainPart, mime, extra = []) => {
  const zip = new AdmZip();
  zip.addFile('[Content_Types].xml', Buffer.from(`<Types><Override ContentType="${mime}.main+xml"/></Types>`));
  zip.addFile(mainPart, Buffer.from('<document/>'));
  for (const [name, contents] of extra) zip.addFile(name, Buffer.from(contents));
  return zip.toBuffer();
};

let checks = 0;
function check(name, run) { run(); checks++; }
for (const [ext, part, mime] of [
  ['docx', 'word/document.xml', documentTypes[2]],
  ['xlsx', 'xl/workbook.xml', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  ['pptx', 'ppt/presentation.xml', 'application/vnd.openxmlformats-officedocument.presentationml.presentation']
]) {
  const bytes = packageFile(part, mime);
  check(`${ext} package accepted`, () => assert.equal(detect(`sample.${ext}`, bytes), mime));
  check(`${ext} renamed binary rejected`, () => assert.equal(detect(`sample.${ext}`, Buffer.from('MZ fake')), null));
  check(`${ext} macros rejected`, () => assert.equal(detect(`sample.${ext}`, packageFile(part, mime, [['vbaProject.bin', 'macro']])), null));
  check(`${ext} macro content type rejected`, () => assert.equal(detect(`sample.${ext}`, packageFile(part, 'application/vnd.ms-office.macroEnabled')), null));
}
const odt = new AdmZip();
odt.addFile('mimetype', Buffer.from('application/vnd.oasis.opendocument.text'));
odt.addFile('content.xml', Buffer.from('<document/>'));
odt.addFile('META-INF/manifest.xml', Buffer.from('<manifest/>'));
check('ODT accepted', () => assert.equal(detect('paper.odt', odt.toBuffer()), 'application/vnd.oasis.opendocument.text'));
odt.addFile('Basic/Standard/Module1.xml', Buffer.from('macro'));
check('ODT macros rejected', () => assert.equal(detect('paper.odt', odt.toBuffer()), null));
for (const ext of ['txt', 'csv']) {
  check(`${ext} UTF-8 accepted`, () => assert.equal(detect(`sample.${ext}`, Buffer.from('Title,Value\nResearch,සිංහල தமிழ்')), ext === 'txt' ? 'text/plain' : 'text/csv'));
  check(`${ext} binary rejected`, () => assert.equal(detect(`sample.${ext}`, Buffer.from([0x4d, 0x5a, 0, 0])), null));
  check(`${ext} invalid UTF-8 rejected`, () => assert.equal(detect(`sample.${ext}`, Buffer.from([0xff, 0xfe, 0x80])), null));
  check(`${ext} empty rejected`, () => assert.equal(detect(`sample.${ext}`, Buffer.alloc(0)), null));
}
check('Wrong Office package rejected', () => assert.equal(detect('paper.xlsx', packageFile('ppt/presentation.xml', 'application/vnd.openxmlformats-officedocument.presentationml.presentation')), null));
check('Damaged ZIP rejected', () => assert.equal(detect('paper.odt', Buffer.from('504b0304000000', 'hex')), null));
check('Executable extension rejected', () => assert.equal(detect('run.exe', Buffer.from('MZ binary')), null));
check('Macro-enabled extension rejected', () => assert.equal(detect('paper.xlsm', packageFile('xl/workbook.xml', 'application/vnd.ms-excel.sheet.macroEnabled')), null));
check('Legacy DOC macros rejected', () => assert.equal(detect('paper.doc', Buffer.concat([Buffer.from('d0cf11e0a1b11ae1', 'hex'), Buffer.from('VBA\0', 'utf16le')])), null));
check('Supporting formats do not count as main papers', () => assert.equal(documentTypes.length, 3));
console.log(`${checks} supporting-file validation checks passed.`);
