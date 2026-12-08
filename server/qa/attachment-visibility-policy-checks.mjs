import assert from 'node:assert/strict';
import { canSeeAttachment } from '../src/modules/attachments/attachment.policy.js';

const publication = { ownerId: 1, status: 'PUBLISHED', wingId: 1 };
const user = name => ({ id: 2, wingId: 1, roles: [{ role: { name } }], permissions: ['publication:read', 'publication:download'] });
const expected = {
  'Intern': [true, false, false, false],
  'Research Officer': [true, true, false, false],
  'Wing Officer': [true, true, true, false],
  'Super Admin': [true, true, true, true]
};
const audiences = ['ALL', 'HIDE_INTERNS', 'HIDE_INTERNS_AND_RO', 'ADMIN_ONLY'];
let checks = 0;
const check = (actual, wanted) => { assert.equal(actual, wanted); checks++; };
for (const [role, allowed] of Object.entries(expected)) {
  audiences.forEach((visibility, i) => {
    const file = { visibility };
    check(canSeeAttachment(user(role), publication, file), allowed[i]);
    check(canSeeAttachment({ ...user(role), id: 1 }, publication, file), true);
    check(canSeeAttachment(user(role), publication, { ...file, isMainPaper: true }), true);
  });
}
const assessor = { ...user('Wing Officer'), permissions: ['publication:assess'] };
const pending = { ...publication, status: 'PENDING_REVIEW' };
check(canSeeAttachment(assessor, pending, { visibility: 'ADMIN_ONLY' }), true);
check(canSeeAttachment({ ...assessor, wingId: 2 }, pending, { visibility: 'ADMIN_ONLY' }), false);
check(canSeeAttachment(assessor, publication, { visibility: 'ADMIN_ONLY' }), false);
check(canSeeAttachment({ ...user('Intern'), permissions: ['admin:access'] }, publication, { visibility: 'ADMIN_ONLY' }), true);
check(canSeeAttachment(user('Intern'), publication, {}), true);
check(canSeeAttachment(user('Intern'), publication, { visibility: 'UNKNOWN' }), false);
for (const resource of [{ externalUrl: 'https://example.org' }, { youtubeVideoId: 'abcdefghijk' }, { datasetPath: '/data' }])
  check(canSeeAttachment(user('Intern'), publication, { ...resource, visibility: 'ADMIN_ONLY' }), false);
console.log(`${checks} attachment visibility policy checks passed.`);
