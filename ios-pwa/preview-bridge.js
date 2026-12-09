// iPhone/Safari bridge: browser storage replaces Android SQLite for this PWA copy.
(() => {
  const restaurants = [
    ['Dago Kitchen','Nusantara','Jl. Ir. H. Juanda, Dago',-6.8848,107.6134,4.8],
    ['Kopi & Nasi Cikapayang','Kopi, Rice Bowl','Jl. Cikapayang, Dago',-6.8918,107.6122,4.7],
    ['Warung Sari Sunda','Sunda','Jl. Tubagus Ismail, Coblong',-6.8857,107.6170,4.6],
    ['Mie Kocok Ciumbuleuit','Mi, Sup','Jl. Ciumbuleuit, Hegarmanah',-6.8729,107.6068,4.7],
    ['Ayam Bakar Taman Sari','Ayam, Nusantara','Jl. Tamansari, Bandung Wetan',-6.8990,107.6087,4.5],
    ['Bowl Sehat Setiabudi','Sehat, Rice Bowl','Jl. Setiabudi, Hegarmanah',-6.8739,107.5968,4.8],
    ['Roti Bakar Ganesha','Roti, Camilan','Jl. Ganesha, Coblong',-6.8910,107.6100,4.6],
    ['Bakso Merapi Dago','Bakso, Mi','Jl. Hasanudin, Lebak Gede',-6.8951,107.6151,4.5],
    ['Sate Maranggi Pahlawan','Sate, Sunda','Jl. Pahlawan, Cibeunying Kaler',-6.9002,107.6303,4.7],
    ['Nasi Goreng Dipatiukur','Nasi, Chinese','Jl. Dipatiukur, Lebak Gede',-6.8892,107.6154,4.4]
  ].map((r, i) => ({ restaurant_id:i+1,name:r[0],category:r[1],address:r[2],latitude:r[3],longitude:r[4],rating:r[5],open_now:1 }));

  const names = ['Nasi Ayam Lengkuas','Soto Bandung','Rice Bowl Sambal Matah','Es Kopi Susu Gula Aren','Nasi Liwet Komplit','Karedok Segar','Mie Kocok Spesial','Batagor Kuah','Ayam Bakar Madu','Tahu Gejrot','Bowl Ayam Teriyaki','Smoothie Pisang','Roti Bakar Cokelat Keju','Pisang Keju','Bakso Urat','Yamin Manis','Sate Maranggi','Nasi Tutug Oncom','Nasi Goreng Kampung','Kwetiau Goreng','Lotek Bandung','Cuanki Bandung','Surabi Oncom Pedas','Seblak Ceker','Kupat Tahu Bandung','Cireng Bumbu Rujak','Colenak Peuyeum','Batagor Bandung','Nasi Timbel Komplit','Es Goyobod Bandung'];
  const prices = [28000,30000,27000,19000,32000,22000,30000,24000,31000,16000,33000,21000,23000,20000,27000,26000,35000,29000,25000,28000,24000,22000,18000,25000,22000,16000,20000,28000,32000,18000];
  const emojis = ['🍗','🍲','🍚','🧋','🍛','🥗','🍜','🥣','🍗','🥢','🥙','🍌','🍞','🍌','🍲','🍜','🍢','🍱','🍳','🍝','🥗','🍲','🥞','🌶️','🥜','🍘','🍠','🥟','🍱','🥤'];
  const localDescriptions = ['Sayuran, tahu, dan bumbu kacang khas Sunda.','Bakso, tahu, siomai, dan pangsit dengan kuah kaldu.','Surabi tepung beras dengan topping oncom.','Kerupuk, telur, ceker, dan kuah kencur pedas.','Ketupat, tahu, tauge, dan saus kacang.','Aci goreng kenyal dengan sambal rujak.','Peuyeum bakar dengan kelapa dan gula.','Bakso tahu goreng dengan saus kacang.','Nasi daun pisang, ayam, tahu, tempe, dan lalapan.','Minuman dingin berbahan santan, alpukat, dan hunkwe.'];
  const foods = names.map((name,i) => {
    const restaurantId = i < 20 ? Math.floor(i/2)+1 : i-19;
    return { food_id:i+1,restaurant_id:restaurantId,name,description:i<20?'Menu pilihan dengan bahan segar.':localDescriptions[i-20],price:prices[i],emoji:emojis[i],photo:`./images/food/food-${String(restaurantId).padStart(2,'0')}.jpg` };
  });
  const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback)); } catch { return fallback; } };
  const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));
  const users = () => read('rr-ios-users', []);
  const orders = () => {
    const rows=read('rr-ios-orders',[]),legacy={'Dalam perjalanan':'Dalam perjalanan mengantar','Selesai':'Selesai diantarkan'};
    let changed=false;
    rows.forEach(order=>{if(legacy[order.status]){order.status=legacy[order.status];changed=true}if(order.courier_id===undefined){order.courier_id=null;order.courier_name=null;changed=true}});
    if(changed)write('rr-ios-orders',rows);
    return rows;
  };
  const locations = () => read('rr-ios-locations', []);
  const toB64 = bytes => btoa(String.fromCharCode(...bytes));
  const fromB64 = text => Uint8Array.from(atob(text), char => char.charCodeAt(0));

  async function passwordHash(password, saltText) {
    if (!crypto.subtle) throw new Error('secure context required');
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name:'PBKDF2', salt:fromB64(saltText), iterations:120000, hash:'SHA-256' }, key, 256);
    return toB64(new Uint8Array(bits));
  }

  let position = null;
  let locating = false;
  window.FoodGIS = {
    getAllData: userId => {
      const account=users().find(item=>item.userId===Number(userId));
      const visibleOrders=account?.role==='courier'?orders().filter(order=>order.courier_id==null||Number(order.courier_id)===account.userId):account?.role==='customer'?orders().filter(order=>order.user_id===account.userId):[];
      const visibleIds=new Set(visibleOrders.map(order=>order.order_id));
      return JSON.stringify({restaurants,foods,orders:visibleOrders,couriers:users().filter(item=>item.role==='courier').map(item=>({courier_id:item.userId,name:item.name})),deliveryLocations:locations().filter(point=>visibleIds.has(point.order_id))});
    },
    register: async (name, email, password, role) => {
      const cleanEmail = String(email).trim().toLowerCase();
      if (users().some(user => user.email === cleanEmail)) return JSON.stringify({ error:'Email sudah terdaftar di perangkat ini.' });
      const salt = new Uint8Array(16);
      crypto.getRandomValues(salt);
      const saltText = toB64(salt);
      const user = { userId:Date.now(), name:String(name).trim(), email:cleanEmail, role, salt:saltText, hash:await passwordHash(password,saltText) };
      const all = users(); all.push(user); write('rr-ios-users', all);
      return JSON.stringify({ ok:true,userId:user.userId,name:user.name,email:user.email,role:user.role });
    },
    login: async (email, password) => {
      const cleanEmail = String(email).trim().toLowerCase();
      const user = users().find(candidate => candidate.email === cleanEmail);
      if (!user || await passwordHash(password,user.salt) !== user.hash) return JSON.stringify({ error:'Email atau kata sandi tidak cocok.' });
      return JSON.stringify({ ok:true,userId:user.userId,name:user.name,email:user.email,role:user.role });
    },
    requestLocationPermission: () => {
      window.FoodGIS.requestFreshLocation();
    },
    requestFreshLocation: () => {
      if (!navigator.geolocation) { const error='Safari tidak menyediakan GPS pada alamat ini. Buka aplikasi melalui HTTPS.'; window.onNativeLocationError(error); return JSON.stringify({ error }); }
      if (locating) return JSON.stringify({ pending:true });
      locating = true;
      navigator.geolocation.getCurrentPosition(result => {
        locating = false;
        position = { latitude:result.coords.latitude, longitude:result.coords.longitude, accuracy:result.coords.accuracy };
        window.onNativeLocationFix(position.latitude,position.longitude,position.accuracy);
      }, error => {
        locating = false;
        const message = error.code === 1 ? 'Izin lokasi ditolak. Aktifkan izin lokasi Safari di Pengaturan.' : error.code === 3 ? 'Pencarian lokasi terlalu lama. Coba lagi di tempat terbuka.' : 'Lokasi belum tersedia. Pastikan Layanan Lokasi aktif.';
        window.onNativeLocationError(message);
      }, { enableHighAccuracy:true, timeout:20000, maximumAge:0 });
      return JSON.stringify({ pending:true });
    },
    currentLocation: () => JSON.stringify(position || (locating ? { pending:true } : navigator.geolocation ? { permission:true } : { error:'GPS membutuhkan alamat HTTPS.' })),
    placeOrder: raw => {
      const payload = JSON.parse(raw);
      const customer = users().find(user => user.userId === Number(payload.userId) && user.role === 'customer');
      if (!customer) return JSON.stringify({ error:'Masuk sebagai pelanggan untuk membuat pesanan.' });
      const restaurant = restaurants.find(item => item.restaurant_id === Number(payload.restaurantId));
      if (!restaurant || !Array.isArray(payload.items) || !payload.items.length) return JSON.stringify({ error:'Isi keranjang dengan menu yang tersedia.' });
      if (!String(payload.address || '').trim()) return JSON.stringify({ error:'Alamat pengantaran harus diisi.' });
      const checkedItems = payload.items.map(item => {
        const food = foods.find(menu => menu.food_id === Number(item.foodId) && menu.restaurant_id === restaurant.restaurant_id);
        return food ? { foodId:food.food_id, name:food.name, price:food.price, quantity:Math.max(1,Number(item.quantity)||1) } : null;
      });
      if (checkedItems.some(item => !item)) return JSON.stringify({ error:'Menu pesanan tidak valid.' });
      const orderId = Date.now();
      const order = { order_id:orderId,user_id:Number(payload.userId),restaurant_id:restaurant.restaurant_id,restaurant_name:restaurant.name,customer_name:customer.name,created_at:new Date().toISOString(),total:checkedItems.reduce((sum,item)=>sum+item.price*item.quantity,0)+7000,address:String(payload.address),status:'Pesanan diterima',latitude:payload.latitude??null,longitude:payload.longitude??null,courier_id:null,courier_name:null,items_summary:checkedItems.map(item=>`${item.name} ×${item.quantity}`).join(', ') };
      const all = orders(); all.unshift(order); write('rr-ios-orders',all);
      return JSON.stringify({ ok:true,orderId,total:order.total });
    },
    claimOrder: (id,userId) => {
      const courier=users().find(item=>item.userId===Number(userId)&&item.role==='courier');
      if(!courier)return JSON.stringify({error:'Masuk sebagai kurir untuk mengambil pesanan.'});
      const all=orders();
      const order=all.find(item=>item.order_id===Number(id));
      if(!order)return JSON.stringify({error:'Pesanan tidak ditemukan.'});
      if(order.courier_id!=null&&Number(order.courier_id)!==courier.userId)return JSON.stringify({error:'Pesanan sudah diambil oleh kurir lain.'});
      order.courier_id=courier.userId;order.courier_name=courier.name;write('rr-ios-orders',all);
      return JSON.stringify({ok:true,orderId:Number(id),courierId:courier.userId});
    },
    updateOrder: (id, userId, status) => {
      const courier = users().find(user => user.userId === Number(userId) && user.role === 'courier');
      if (!courier) return JSON.stringify({ error:'Masuk sebagai kurir untuk memperbarui pesanan.' });
      const all = orders();
      const order = all.find(item => item.order_id === Number(id));
      if (!order) return JSON.stringify({ error:'Pesanan tidak ditemukan.' });
      const steps=['Pesanan diterima','Sedang disiapkan','Kurir menuju restoran','Kurir tiba di restoran','Pesanan diambil kurir','Dalam perjalanan mengantar','Kurir tiba di lokasi pengantaran','Selesai diantarkan'];
      const index=steps.indexOf(order.status);
      if(Number(order.courier_id)!==courier.userId)return JSON.stringify({error:'Ambil pesanan ini sebelum memperbarui tahap.'});
      if(index<0||steps[index+1]!==status)return JSON.stringify({error:'Perbarui tahap satu per satu sesuai alur.'});
      order.status = status; write('rr-ios-orders',all);
      return JSON.stringify({ ok:true,status });
    },
    saveCourierLocation: (id, userId, lat, lng) => {
      const courier = users().find(user => user.userId === Number(userId) && user.role === 'courier');
      if (!courier) return JSON.stringify({ error:'Masuk sebagai kurir untuk membagikan posisi.' });
      const order=orders().find(item=>item.order_id===Number(id));
      if(!order)return JSON.stringify({error:'Pesanan tidak ditemukan.'});
      if(Number(order.courier_id)!==courier.userId)return JSON.stringify({error:'Ambil pesanan ini sebelum membagikan posisi.'});
      if(order.status==='Selesai diantarkan')return JSON.stringify({error:'Pengantaran sudah selesai.'});
      const all = locations().filter(item => item.order_id !== Number(id));
      all.unshift({ order_id:Number(id),latitude:Number(lat),longitude:Number(lng),updated_at:new Date().toISOString() });
      write('rr-ios-locations',all);
      return JSON.stringify({ ok:true });
    }
  };
})();
