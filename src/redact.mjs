import { loadConfig } from './config.mjs';
import { createStore } from './store.mjs';

const store = createStore(loadConfig());
try {
  const apply = process.argv.includes('--apply');
  console.log(`${apply ? 'Số hồ sơ đã ẩn danh' : 'Số hồ sơ đủ điều kiện ẩn danh'}: ${store.redact(apply)}`);
} finally {
  store.close();
}
