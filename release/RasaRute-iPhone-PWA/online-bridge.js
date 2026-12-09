// Adds shared online storage while keeping the local bridge available for offline previews.
(() => {
  const local = window.FoodGIS || window.NativeFoodGIS;
  if (!local) return;

  const TOKEN_KEY = 'rr-cloud-token';
  const DATA_KEY = 'rr-cloud-data';
  const configuredBase = String(window.RASARUTE_API_BASE || '').trim().replace(/\/+$/, '');
  let detectedBase = configuredBase;
  let detectPromise = null;

  const token = () => localStorage.getItem(TOKEN_KEY) || '';
  const cachedData = () => { try { return localStorage.getItem(DATA_KEY); } catch { return null; } };
  const safeLocalData = userId => {
    try { return typeof local.getAllData === 'function' ? local.getAllData(userId || 0) : JSON.stringify({restaurants:[],foods:[],orders:[],couriers:[],deliveryLocations:[]}); }
    catch { return JSON.stringify({restaurants:[],foods:[],orders:[],couriers:[],deliveryLocations:[]}); }
  };

  async function apiBase() {
    if (detectedBase) return detectedBase;
    if (detectPromise) return detectPromise;
    detectPromise = (async () => {
      if (!/^https?:$/.test(location.protocol) || location.hostname === 'appassets.androidplatform.net') return '';
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 1800);
      try {
        const response = await fetch(location.origin + '/api/health', {signal:controller.signal, cache:'no-store'});
        const result = await response.json();
        if (response.ok && result.service === 'RasaRute') detectedBase = location.origin;
      } catch {} finally { clearTimeout(timeout); }
      return detectedBase;
    })();
    return detectPromise;
  }

  async function request(path, {method='GET', body, authenticated=true}={}) {
    const base = await apiBase();
    if (!base) throw new Error('Server bersama belum disetel.');
    const headers = {Accept:'application/json'};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (authenticated && token()) headers.Authorization = 'Bearer ' + token();
    let response;
    try {
      response = await fetch(base + path, {method, headers, body:body === undefined ? undefined : JSON.stringify(body), cache:'no-store'});
    } catch {
      throw new Error('Server bersama tidak dapat dihubungi. Periksa koneksi internet.');
    }
    let result;
    try { result = await response.json(); } catch { result = {}; }
    if (!response.ok) {
      const error = new Error(result.error || 'Permintaan ke server bersama gagal.');
      error.status = response.status;
      throw error;
    }
    return result;
  }

  async function authRequest(path, payload) {
    try {
      const result = await request(path, {method:'POST', body:payload, authenticated:false});
      localStorage.setItem(TOKEN_KEY, result.token);
      localStorage.removeItem(DATA_KEY);
      return JSON.stringify(result);
    } catch (error) { return JSON.stringify({error:error.message}); }
  }

  async function syncData(userId) {
    const base = await apiBase();
    if (!base) return safeLocalData(userId);
    if (!token()) throw new Error('Masuk kembali memakai akun server bersama.');
    const data = await request('/api/data');
    localStorage.setItem(DATA_KEY, JSON.stringify(data));
    return JSON.stringify(data);
  }

  async function action(path, body) {
    const base = await apiBase();
    if (!base) return null;
    try {
      const result = await request(path, {method:'POST', body});
      try { await syncData(); } catch {}
      return JSON.stringify(result);
    } catch (error) { return JSON.stringify({error:error.message}); }
  }

  window.FoodGIS = {
    getAllData: userId => token() && cachedData() ? cachedData() : safeLocalData(userId),
    syncData,
    isOnline: async () => Boolean(await apiBase()),
    register: async (name,email,password,role,courierCode='') => {
      if (!(await apiBase())) return local.register(name,email,password,role);
      return authRequest('/api/register', {name,email,password,role,courierCode});
    },
    login: async (email,password) => {
      if (!(await apiBase())) return local.login(email,password);
      return authRequest('/api/login', {email,password});
    },
    hasOnlineSession: () => Boolean(token()),
    logout: async () => {
      const oldToken = token(), basePromise = apiBase();
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(DATA_KEY);
      const base = await basePromise;
      if (base && oldToken) { try { await fetch(base + '/api/logout', {method:'POST',headers:{Authorization:'Bearer '+oldToken,'Content-Type':'application/json'},body:'{}'}); } catch {} }
    },
    placeOrder: async raw => {
      const base = await apiBase();
      if (!base) return local.placeOrder(raw);
      try { const result = await request('/api/orders', {method:'POST',body:JSON.parse(raw)}); try { await syncData(); } catch {} return JSON.stringify(result); }
      catch (error) { return JSON.stringify({error:error.message}); }
    },
    claimOrder: (orderId,userId) => action(`/api/orders/${Number(orderId)}/claim`, {userId:Number(userId)}).then(result => result || local.claimOrder(orderId,userId)),
    updateOrder: (orderId,userId,status) => action(`/api/orders/${Number(orderId)}/status`, {userId:Number(userId),status}).then(result => result || local.updateOrder(orderId,userId,status)),
    saveCourierLocation: (orderId,userId,latitude,longitude) => action(`/api/orders/${Number(orderId)}/location`, {userId:Number(userId),latitude:Number(latitude),longitude:Number(longitude)}).then(result => result || local.saveCourierLocation(orderId,userId,latitude,longitude)),
    currentLocation: (...args) => local.currentLocation(...args),
    requestLocationPermission: (...args) => local.requestLocationPermission(...args),
    requestFreshLocation: (...args) => local.requestFreshLocation(...args),
  };
})();
