// Chỉ ánh xạ biến cũ của nhà cung cấp đang hoạt động.
export const aliases = {
  local: { STORAGE_ENDPOINT: 'LOCAL_DATA_DIR' },
  blob: { STORAGE_PROJECT_ID: 'BLOB_STORE_ID', STORAGE_SECRET_KEY: 'BLOB_READ_WRITE_TOKEN' },
  firebase: { STORAGE_PROJECT_ID: 'FIREBASE_PROJECT_ID', STORAGE_CLIENT_ID: 'FIREBASE_CLIENT_EMAIL', STORAGE_SECRET_KEY: 'FIREBASE_PRIVATE_KEY', STORAGE_DATABASE: 'FIREBASE_DATABASE_ID' },
  supabase: { STORAGE_ENDPOINT: 'SUPABASE_URL', STORAGE_SECRET_KEY: 'SUPABASE_SECRET_KEY' },
};
export function config(env = process.env) {
  const driver = (env.STORAGE_DRIVER || 'blob').trim();
  if (!Object.hasOwn(aliases, driver)) throw Error('STORAGE_DRIVER không hợp lệ');
  if (driver === 'local' && (env.VERCEL || env.NODE_ENV === 'production')) throw Error('Không dùng lưu trữ local trong production');
  // Ưu tiên nhóm biến riêng; không lấy khóa từ nhóm provider khác.
  // Có thể chọn unified để giữ cách ưu tiên v1.6 trong giai đoạn chuyển đổi.
  const style = env.STORAGE_CONFIG_STYLE?.trim() || 'auto';
  if (!['auto','provider','unified'].includes(style)) throw Error('STORAGE_CONFIG_STYLE không hợp lệ');
  const native = aliases[driver];
  const hasUnified = Object.keys(native).some(k => env[k]?.trim());
  const useNative = style === 'provider' || (style === 'auto' && !hasUnified && !env.STORAGE_AUTH_MODE?.trim());
  const value = key => {
    const old = native[key];
    if (!old) return '';
    return useNative ? env[old]?.trim() || '' : env[key]?.trim() || env[old]?.trim() || '';
  };
  const namespace = env.STORAGE_NAMESPACE || 'elink';
  if (!/^[a-z][a-z0-9_]{0,39}$/.test(namespace)) throw Error('STORAGE_NAMESPACE không hợp lệ');
  const endpoint = value('STORAGE_ENDPOINT') || (driver === 'local' ? '.local-data' : '');
  const projectId = value('STORAGE_PROJECT_ID');
  const clientId = value('STORAGE_CLIENT_ID');
  const secretKey = value('STORAGE_SECRET_KEY');
  const database = value('STORAGE_DATABASE') || (driver === 'firebase' ? '(default)' : '');
  const modes = {local:['none'],blob:['oidc','token'],firebase:['service-account'],supabase:['secret-key']};
  const explicitMode = useNative ? (driver === 'blob' ? env.BLOB_AUTH_MODE?.trim() : '') : env.STORAGE_AUTH_MODE?.trim();
  const authMode = explicitMode || (driver === 'blob' && secretKey ? 'token' : modes[driver][0]);
  if (!modes[driver].includes(authMode)) throw Error('Phương thức xác thực không phù hợp với STORAGE_DRIVER');
  const required = driver === 'firebase' ? {FIREBASE_PROJECT_ID:projectId,FIREBASE_CLIENT_EMAIL:clientId,FIREBASE_PRIVATE_KEY:secretKey} : driver === 'supabase' ? {SUPABASE_URL:endpoint,SUPABASE_SECRET_KEY:secretKey} : driver === 'blob' ? (authMode === 'token' ? {BLOB_READ_WRITE_TOKEN:secretKey} : {BLOB_STORE_ID:projectId}) : {};
  const missing = Object.keys(required).filter(k => !required[k]);
  if (missing.length) throw Error('Thiếu cấu hình: '+missing.join(', '));
  if (driver === 'supabase') {
    let url; try { url = new URL(endpoint); } catch { throw Error('SUPABASE_URL không hợp lệ'); }
    if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw Error('SUPABASE_URL phải là URL gốc HTTPS');
    if (!secretKey.startsWith('sb_secret_')) {
      let role; try { role=JSON.parse(Buffer.from(secretKey.split('.')[1],'base64url').toString()).role; } catch {}
      if (role !== 'service_role') throw Error('Cần secret key hoặc service_role key phía máy chủ');
    }
  }
  return {driver,namespace,endpoint,projectId,clientId,secretKey,database,authMode};
}
// Không trả khóa hoặc endpoint ra API chẩn đoán.
export function publicConfig(cfg) { return {driver:cfg.driver,namespace:cfg.namespace,authMode:cfg.authMode}; }
export const groups = ['links','users','sessions','audit','backups','visits','visitpacks','auditpacks'];
export function safePath(p) {
  if (typeof p !== 'string' || !/^[a-z]+\/[a-f0-9]+\.enc$/.test(p) || !groups.includes(p.split('/')[0])) throw Error('Đường dẫn dữ liệu không hợp lệ');
  return p;
}
export function safeGroup(p) { if (!groups.includes(p)) throw Error('Nhóm dữ liệu không hợp lệ'); return p; }
