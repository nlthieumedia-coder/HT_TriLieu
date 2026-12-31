import { loadConfig } from './config.mjs';
import { createStore } from './store.mjs';

const [, , username, role, expertSlug] = process.argv;
if (!username || !['coordinator', 'expert'].includes(role) || username === 'admin') {
  throw new Error('Dùng: node --env-file-if-exists=.env src/staff.mjs <ten> <coordinator|expert> [slug-chuyen-gia]');
}
const store = createStore(loadConfig());
try {
  store.setStaff(username, process.env.STAFF_PASSWORD, role, role === 'expert' ? expertSlug : null);
  console.log(`Đã lưu tài khoản ${username}.`);
} finally {
  store.close();
}
