import { saveFile, readStoredFile, removeStoredFile } from './src/modules/attachments/storage.service.js';

const key = await saveFile(Buffer.from('CDRD storage test'));

console.log('Saved:', key);
console.log('Content:', (await readStoredFile(key)).toString());

await removeStoredFile(key);
console.log('Test file removed');
