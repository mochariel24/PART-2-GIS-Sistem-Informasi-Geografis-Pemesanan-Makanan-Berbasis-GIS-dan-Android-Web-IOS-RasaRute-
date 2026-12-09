(() => {
  'use strict';
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const CAMPUS = {lat:-6.89148,lng:107.61066};
  const DELIVERY_STEPS = ['Pesanan diterima','Sedang disiapkan','Kurir menuju restoran','Kurir tiba di restoran','Pesanan diambil kurir','Dalam perjalanan mengantar','Kurir tiba di lokasi pengantaran','Selesai diantarkan'];
  const DELIVERY_ACTIONS = ['Tandai sedang disiapkan','Berangkat ke restoran','Tiba di restoran','Tandai pesanan sudah diambil','Mulai antar makanan','Tiba di lokasi pengantaran','Selesaikan pengantaran'];
  const categories = [['Semua','✦'],['Nusantara','🍛'],['Mi, Sup','🍜'],['Sunda','🥗'],['Rice Bowl','🍚'],['Kopi, Rice Bowl','🧋']];
  let user = null, data = JSON.parse(FoodGIS.getAllData(0)), userPoint = null, selectedCategory='Semua', selectedRestaurant=null, activeView='home', map=null, trackMap=null, currentTrackId=null, routeLayer=null;
  let pendingCourierShare=false, pendingCourierOrderId=null, trackRefreshSequence=0, trackingBusy=false, syncLoopBusy=false, lastSyncError=null;
  let cart = JSON.parse(localStorage.getItem('rr-cart')||'[]');
  const fmt = n => 'Rp'+Number(n||0).toLocaleString('id-ID');
  const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const distanceKm = (a,b) => {const rad=n=>n*Math.PI/180, dLat=rad(b.lat-a.lat),dLng=rad(b.lng-a.lng),x=Math.sin(dLat/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dLng/2)**2;return 6371*2*Math.atan2(Math.sqrt(x),Math.sqrt(1-x))};
  const origin = () => userPoint || CAMPUS;
  const distLabel = r => {const d=distanceKm(origin(),{lat:Number(r.latitude),lng:Number(r.longitude)});return d<1?Math.round(d*1000)+' m':d.toFixed(1)+' km'};
  const restaurants = () => [...data.restaurants].map(r=>({...r,distance:distanceKm(origin(),{lat:+r.latitude,lng:+r.longitude})}));
  const restaurantById = id => data.restaurants.find(r=>+r.restaurant_id===+id);
  const foodsFor = id => data.foods.filter(f=>+f.restaurant_id===+id);
  const emojiFor = r => ({'Nusantara':'🍛','Kopi, Rice Bowl':'🍱','Sunda':'🥗','Mi, Sup':'🍜','Ayam, Nusantara':'🍗','Sehat, Rice Bowl':'🥙','Roti, Camilan':'🍞','Bakso, Mi':'🍲','Sate, Sunda':'🍢','Nasi, Chinese':'🍳'}[r.category]||'🍽️');
  function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.classList.remove('show'),2600)}
  function authMode(mode){const isReg=mode==='register';$$('.auth-tab').forEach(b=>b.classList.toggle('active',b.dataset.auth===mode));$('#nameLabel').hidden=!isReg;$('#nameField').required=isReg;$('#roleLabel').hidden=!isReg;$('#courierCodeLabel').hidden=!(isReg&&$('#roleField').value==='courier');$('#authSubmit').innerHTML=isReg?'Buat akun <span>→</span>':'Masuk <span>→</span>';$('#authError').hidden=true}
  async function refreshData(silent=true){try{const raw=await FoodGIS.syncData(user?.userId||0);const latest=JSON.parse(raw);if(latest.error)throw new Error(latest.error);data=latest;lastSyncError=null;return true}catch(error){lastSyncError=error;if(error.status===401&&user){toast('Sesi server berakhir. Masuk kembali untuk melanjutkan.');logout()}else if(!silent)toast(error.message||'Data bersama belum dapat diperbarui.');return false}}
  async function activate(){if(!user)return;const online=await FoodGIS.isOnline();$('#accountStorage').textContent=online?'Data online bersama':'Data tersimpan di perangkat ini';const synced=await refreshData(true);if(!user)return;if(online&&!synced&&!FoodGIS.hasOnlineSession()){toast('Masuk kembali dengan akun server bersama.');logout();return}$('#auth').hidden=true;$('#app').hidden=false;$('#userName').textContent=user.name;$('#welcomeName').textContent=user.name.split(' ')[0]+'?';$('.profile-chip .avatar').textContent=user.name.slice(0,1).toUpperCase();$('#profileButton').setAttribute('aria-label',`Akun ${user.name}. Buka menu akun`);$('#accountName').textContent=user.name;$('#accountEmail').textContent=user.email||'';$('#accountAvatar').textContent=user.name.slice(0,1).toUpperCase();$('#accountRole').textContent=user.role==='courier'?'Kurir':'Pelanggan';if(user.role==='courier'){$$('.nav-item[data-view="cart"],.mobile-nav [data-view="cart"],#topCart').forEach(x=>x.hidden=true);$('.side-nav .nav-label').textContent='PENGANTARAN';$('.campus-card small').textContent='Bandung Utara'}else{$$('.nav-item[data-view="cart"],.mobile-nav [data-view="cart"],#topCart').forEach(x=>x.hidden=false);$('.side-nav .nav-label').textContent='JELAJAHI';$('.campus-card small').textContent='Bandung Utara'}renderAll();go(user.role==='courier'?'tracking':'home')}
  function closeAccountSheet(returnFocus=true){$('#accountSheet').hidden=true;document.body.classList.remove('account-open');$('#profileButton').setAttribute('aria-expanded','false');if(returnFocus&&user)$('#profileButton').focus()}
  function openAccountSheet(){if(!user)return;$('#accountSheet').hidden=false;document.body.classList.add('account-open');$('#profileButton').setAttribute('aria-expanded','true');$('#accountClose').focus()}
  function logout(){FoodGIS.logout?.();localStorage.removeItem('rr-user');sessionStorage.removeItem('rr-user');closeAccountSheet(false);user=null;$('#app').hidden=true;$('#auth').hidden=false;authMode('login');$('#passwordField').value='';$('#emailField').focus()}
  function go(name){activeView=name;$$('.view').forEach(x=>x.hidden=x.id!==name+'View');$$('[data-view]').forEach(x=>x.classList.toggle('active',x.dataset.view===name));if(name==='map')initMap();if(name==='tracking')renderOrders();if(name==='cart')renderCart();if(name==='detail')renderDetail();$('#content').scrollTo({top:0,behavior:'smooth'})}
  function renderCategories(){ $('#categoryRow').innerHTML=categories.map(([name,icon])=>`<button class="category-pill ${selectedCategory===name?'active':''}" data-category="${esc(name)}"><span>${icon}</span>${esc(name)}</button>`).join(''); $('#restaurantFilters').innerHTML=categories.map(([name,icon])=>`<button class="filter-pill ${selectedCategory===name?'active':''}" data-category="${esc(name)}">${icon} ${esc(name)}</button>`).join('') }
  function card(r){const photo=foodsFor(r.restaurant_id)[0]?.photo;return `<article class="restaurant-card" data-restaurant="${r.restaurant_id}"><div class="restaurant-cover">${photo?`<img src="${esc(photo)}" alt="Hidangan ${esc(r.name)}" loading="lazy" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><span class="photo-fallback" hidden>${emojiFor(r)}</span>`:emojiFor(r)}<span class="cover-stamp">★ ${Number(r.rating).toFixed(1)}</span></div><div class="restaurant-info"><div class="restaurant-title-row"><h3>${esc(r.name)}</h3><span class="rating">★ ${Number(r.rating).toFixed(1)}</span></div><div class="restaurant-meta">${esc(r.category)}<span class="dot">·</span>${foodsFor(r.restaurant_id).length} menu</div><div class="restaurant-distance"><span>⌖ ${distLabel(r)}</span><span>25–35 mnt</span></div></div></article>`}
  function renderRestaurants(){const list=restaurants().sort((a,b)=>a.distance-b.distance);const filt=list.filter(r=>selectedCategory==='Semua'||r.category===selectedCategory);$('#nearbyRestaurants').innerHTML=list.slice(0,3).map(card).join('');$('#allRestaurants').innerHTML=filt.map(card).join('')||'<div class="empty-state">Tidak ada restoran untuk kategori ini.</div>';$('#mapRestaurantList').innerHTML=list.map(compact).join('')}
  function compact(r){return `<div class="compact-row" data-restaurant="${r.restaurant_id}"><span class="compact-emoji">${emojiFor(r)}</span><span class="compact-copy"><b>${esc(r.name)}</b><small>${esc(r.category)} · ★ ${Number(r.rating).toFixed(1)}</small></span><span class="compact-dist">${distLabel(r)}</span></div>`}
  function foodCard(f){const r=restaurantById(f.restaurant_id);return `<article class="food-card"><div class="food-art">${f.photo?`<img src="${esc(f.photo)}" alt="Foto ${esc(f.name)}" loading="lazy" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><span class="photo-fallback" hidden>${esc(f.emoji)}</span>`:esc(f.emoji)}</div><h3>${esc(f.name)}</h3><small>${esc(r?.name||'')}</small><div class="food-price"><span>${fmt(f.price)}</span><button class="add-food" data-add="${f.food_id}" aria-label="Tambah ${esc(f.name)}">+</button></div></article>`}
  function renderFoods(){const featured=[...data.foods.slice(0,6),...data.foods.filter(food=>+food.food_id>=21).slice(0,4)];$('#popularFoods').innerHTML=featured.map(foodCard).join('')}
  function renderDetail(){const r=restaurantById(selectedRestaurant);if(!r){go('restaurants');return}const rating=Number(r.rating).toFixed(1);$('#restaurantDetail').innerHTML=`<div class="detail-hero"><span class="detail-emoji">${emojiFor(r)}</span><span class="detail-rating" aria-label="Rating ${rating} dari 5"><span aria-hidden="true">&#9733;</span><strong>${rating}</strong><small>/ 5</small></span></div><div class="detail-main"><div><h1>${esc(r.name)}</h1><p>${esc(r.address)} · ${distLabel(r)} dari lokasi kamu</p></div><button class="button outline" data-route="${r.restaurant_id}">&#8982; Lihat rute</button></div><p class="detail-description">Pilihan ${esc(r.category.toLowerCase())} untuk menemani aktivitasmu di sekitar Bandung Utara.</p><div class="section-head"><div><span class="eyebrow">MENU TERSEDIA</span><h2>Pilih menu favoritmu</h2></div></div><div class="detail-foods">${foodsFor(r.restaurant_id).map(foodCard).join('')}</div>`}
  function renderAll(){renderCategories();renderRestaurants();renderFoods();renderCartBadge();if(activeView==='map'&&map)drawMap()}
  function initMap(){if(!window.L){$('#mainMap').innerHTML='<div class="empty-state">Peta perlu koneksi internet untuk dimuat.</div>';return}setTimeout(()=>{if(!map){map=L.map('mainMap',{zoomControl:false}).setView([origin().lat,origin().lng],14);L.control.zoom({position:'bottomright'}).addTo(map);L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap contributors'}).addTo(map)}map.invalidateSize();drawMap()},80)}
  function icon(cls){return L.divIcon({className:'',html:`<div class="${cls}"></div>`,iconSize:[20,20],iconAnchor:[10,10]})}
  function drawMap(){if(!map)return;map.eachLayer(l=>{if(l instanceof L.Marker||l instanceof L.Polyline)map.removeLayer(l)});const p=origin();L.marker([p.lat,p.lng],{icon:icon('user-marker')}).addTo(map).bindPopup('<b>Lokasi kamu</b>');restaurants().forEach(r=>L.marker([r.latitude,r.longitude],{icon:icon('restaurant-marker')}).addTo(map).bindPopup(`<b>${esc(r.name)}</b><br>${esc(r.category)} · ${distLabel(r)}<br><button onclick="window.openRestaurant(${r.restaurant_id})">Lihat menu</button>`));map.setView([p.lat,p.lng],14)}
  window.openRestaurant=id=>{selectedRestaurant=+id;go('detail')};
  function renderCartBadge(){const count=cart.reduce((s,x)=>s+x.quantity,0);$('#cartBadge').textContent=count;$('#cartBadge').hidden=!count;$('#navCartCount').textContent=count;$('#navCartCount').hidden=!count}
  function addFood(id){if(user?.role==='courier'){toast('Akun kurir tidak dapat membuat pesanan.');return}const f=data.foods.find(x=>+x.food_id===+id);if(!f)return;if(cart.length&&+cart[0].restaurantId!==+f.restaurant_id){toast('Selesaikan pesanan restoran sebelumnya dahulu.');return}const item=cart.find(x=>+x.foodId===+id);if(item)item.quantity++;else cart.push({foodId:+f.food_id,restaurantId:+f.restaurant_id,name:f.name,price:+f.price,emoji:f.emoji,quantity:1});localStorage.setItem('rr-cart',JSON.stringify(cart));renderCartBadge();toast(`${f.name} ditambahkan ke keranjang.`)}
  function renderCart(){const area=$('#cartItems');if(!cart.length){area.innerHTML='<div class="empty-state"><b>Keranjangmu masih kosong</b>Pilih makanan dari restoran terdekat.<br><button class="button outline" data-view="restaurants">Jelajahi restoran</button></div>';$('#subtotal').textContent=fmt(0);$('#grandTotal').textContent=fmt(0);$('#deliveryFee').textContent=fmt(0);return}area.innerHTML=cart.map(i=>`<div class="cart-row"><span class="compact-emoji">${esc(i.emoji)}</span><span class="cart-row-copy"><b>${esc(i.name)}</b><small>${fmt(i.price)} · ${esc(restaurantById(i.restaurantId)?.name)}</small></span><span class="quantity"><button data-qty="${i.foodId}" data-change="-1">−</button><b>${i.quantity}</b><button data-qty="${i.foodId}" data-change="1">+</button></span></div>`).join('');const sub=cart.reduce((s,x)=>s+x.price*x.quantity,0),fee=sub?7000:0;$('#subtotal').textContent=fmt(sub);$('#deliveryFee').textContent=fmt(fee);$('#grandTotal').textContent=fmt(sub+fee)}
  function currentLocation(){try{return JSON.parse(FoodGIS.currentLocation())}catch{return {error:'GPS tidak tersedia.'}}}
  function setGps(){const p=currentLocation();if(p.error){toast(p.error);return}if(p.permission){FoodGIS.requestLocationPermission();toast('Izinkan akses lokasi perangkat ketika diminta.');return}if(p.pending){toast('Sedang mencari lokasi GPS…');return}userPoint={lat:p.latitude,lng:p.longitude};const address=$('#addressInput');if(address&&!address.value.trim())address.value=`Koordinat GPS: ${p.latitude.toFixed(6)}, ${p.longitude.toFixed(6)}`;renderAll();if(map)drawMap();toast('Lokasi GPS diperbarui.')}
  async function renderOrders(sync=true){if(sync)await refreshData(true);let list=data.orders||[];if(user?.role==='customer')list=list.filter(o=>+o.user_id===+user.userId);const cards=list.map(o=>{const claimed=o.courier_id!=null,assigned=claimed&&+o.courier_id===+user?.userId;const summary=o.items_summary?`<small class="order-items">${esc(o.items_summary)}</small>`:'';const courier=user?.role==='customer'&&o.courier_name?`<small class="order-courier">Kurir: ${esc(o.courier_name)}</small>`:'';const actions=user?.role==='courier'?`${!claimed?`<button class="button primary" data-claim="${o.order_id}">Ambil pesanan</button>`:assigned?'<span class="assigned-label">Ditangani oleh kamu</span>':`<span class="assigned-label">Kurir: ${esc(o.courier_name||'ditugaskan')}</span>`}<button class="button outline" data-track="${o.order_id}">Lihat alur</button>`:`<button class="button outline" data-track="${o.order_id}">⌖ Lihat pengantaran</button>`;return `<article class="order-card"><div><h3>Pesanan #RR-${String(o.order_id).padStart(4,'0')} · ${esc(o.restaurant_name)}</h3><p>${new Date(o.created_at).toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'})} · ${esc(o.address)}</p>${summary}${courier}</div><span class="status-pill">${esc(o.status)}</span><div class="order-card-foot"><b>${fmt(o.total)}</b><div class="order-card-actions">${actions}</div></div></article>`}).join('');$('#ordersList').innerHTML=cards||'<div class="surface empty-state"><b>'+(user?.role==='courier'?'Belum ada pesanan yang tersedia':'Belum ada pesanan')+'</b>'+(user?.role==='courier'?'Pesanan pelanggan yang belum diambil kurir akan muncul di sini.':'Pesanan yang kamu buat akan muncul di sini.')+'</div>';if(user?.role==='courier')$('#ordersList').insertAdjacentHTML('afterbegin','<div class="courier-intro"><span class="eyebrow">PANEL KURIR</span><b>Ambil pesanan, antar, lalu selesaikan.</b><small>Pesanan yang sudah diambil akan ditugaskan khusus ke akun kurir ini.</small></div>')}
  function latestCourierLocation(orderId){
    const stamp=value=>{const n=Date.parse(value||'');return Number.isFinite(n)?n:0};
    return [...(data.deliveryLocations||[])].filter(point=>+point.order_id===+orderId)
      .sort((a,b)=>stamp(b.timestamp||b.updated_at)-stamp(a.timestamp||a.updated_at))[0]||null;
  }
  function trackingProgress(status){
    const active=Math.max(0,DELIVERY_STEPS.indexOf(status));
    return '<ol class="delivery-progress" aria-label="Tahap pengantaran">'+DELIVERY_STEPS.map((step,i)=>'<li class="delivery-step '+(i<active?'done':i===active?'current':'')+'"><span>'+(i<active?'&#10003;':i+1)+'</span><small>'+step+'</small></li>').join('')+'</ol>';
  }
  function locationTime(point){
    const raw=point&&(point.timestamp||point.updated_at);
    if(!raw)return 'waktu tidak tercatat';
    const value=new Date(raw);
    return Number.isNaN(value.getTime())?'waktu tidak tercatat':value.toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'});
  }
  async function updateTrack(id,sync=true){
    const sequence=++trackRefreshSequence;
    if(sync)await refreshData(true);
    const order=data.orders.find(item=>+item.order_id===+id);
    if(!order)return;
    currentTrackId=+id;
    const restaurant=restaurantById(order.restaurant_id);
    if(!restaurant)return;
    const hasDestination=order.latitude!=null&&order.longitude!=null;
    const destination=hasDestination?{lat:+order.latitude,lng:+order.longitude}:null;
    const latest=latestCourierLocation(id);
    const courierPoint=latest?{lat:+latest.latitude,lng:+latest.longitude}:null;
    const courierNote=latest?'Posisi kurir terakhir dibagikan '+locationTime(latest)+'.':'Kurir belum membagikan posisi GPS. Rute awal dihitung dari restoran ke alamat tujuan.';
    const isClaimed=order.courier_id!=null,isAssigned=isClaimed&&+order.courier_id===+user?.userId;
    const stepIndex=DELIVERY_STEPS.indexOf(order.status),nextAction=DELIVERY_ACTIONS[stepIndex];
    const courierControls=user?.role==='courier'
      ? !isClaimed?'<button class="button primary" data-claim="'+id+'">Ambil pesanan ini</button>':isAssigned?'<button class="button primary" id="advanceStatus" '+(!nextAction?'disabled':'')+'>'+(nextAction||'Pengantaran selesai')+'</button>'+(!nextAction?'':'<button class="button outline" id="shareCourierLocation" '+(pendingCourierShare?'disabled':'')+'>'+(pendingCourierShare?'Mencari GPS...':'Kirim posisi GPS')+'</button>'):'<span class="assigned-label">Pesanan ditangani kurir lain</span>'
      : '<button class="button outline" id="refreshTrack" '+(trackingBusy?'disabled':'')+'>'+(trackingBusy?'Memuat rute...':'Perbarui peta')+'</button>';
    $('#trackPanel').hidden=false;
    $('#trackInfo').innerHTML='<div class="tracking-heading"><div><span class="eyebrow">STATUS PENGANTARAN</span><h3>Pesanan #RR-'+String(id).padStart(4,'0')+' &middot; '+esc(order.restaurant_name)+'</h3><p>'+esc(order.status)+' &middot; Tujuan '+esc(order.address)+(order.courier_name?' &middot; Kurir '+esc(order.courier_name):' &middot; Menunggu kurir mengambil pesanan')+'</p></div><div class="track-controls">'+courierControls+'</div></div>'+trackingProgress(order.status)+'<p class="tracking-note" id="trackingNote">'+esc(courierNote)+'</p><p class="route-metric" id="routeMetric" role="status" aria-live="polite">'+(destination?'Menghitung rute jalan...':'Gunakan GPS saat checkout agar titik tujuan dapat ditampilkan.')+'</p>';
    if(!window.L)return;
    if(!trackMap){
      trackMap=L.map('trackMap',{zoomControl:false}).setView([restaurant.latitude,restaurant.longitude],14);
      L.control.zoom({position:'bottomright'}).addTo(trackMap);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&#169; OpenStreetMap contributors'}).addTo(trackMap);
    }
    trackMap.invalidateSize();
    trackMap.eachLayer(layer=>{if(layer instanceof L.Marker||layer instanceof L.Polyline)trackMap.removeLayer(layer)});
    L.marker([restaurant.latitude,restaurant.longitude],{icon:icon('restaurant-marker')}).addTo(trackMap).bindPopup('<b>'+esc(restaurant.name)+'</b><br>Restoran');
    if(destination)L.marker([destination.lat,destination.lng],{icon:icon('user-marker')}).addTo(trackMap).bindPopup('Alamat tujuan');
    if(courierPoint)L.marker([courierPoint.lat,courierPoint.lng],{icon:icon('courier-marker')}).addTo(trackMap).bindPopup('Posisi kurir terakhir<br>'+esc(locationTime(latest)));
    const start=courierPoint||{lat:+restaurant.latitude,lng:+restaurant.longitude};
    const boundsPoints=[[start.lat,start.lng]];
    if(destination)boundsPoints.push([destination.lat,destination.lng]);
    if(!destination){trackMap.setView([restaurant.latitude,restaurant.longitude],14);return}
    const route=await getRoute(start,destination);
    if(sequence!==trackRefreshSequence)return;
    if(route){
      L.polyline(route.coordinates,{color:'#267253',weight:5,opacity:.88}).addTo(trackMap);
      trackMap.fitBounds(route.coordinates,{padding:[35,35]});
      const distance=(route.distanceMeters/1000).toFixed(1);
      const minutes=Math.max(1,Math.round(route.durationSeconds/60));
      const label=courierPoint?'Jarak tersisa dari posisi kurir':'Rute awal dari restoran';
      const note=courierPoint?'Rute memakai posisi GPS terakhir yang dibagikan kurir.':'Jarak berubah setelah kurir membagikan posisi GPS.';
      $('#routeMetric').innerHTML='<strong>'+label+': '+distance+' km &middot; perkiraan '+minutes+' menit</strong><small>'+note+'</small>';
    }else{
      trackMap.fitBounds(boundsPoints,{padding:[35,35]});
      const direct=distanceKm(start,destination).toFixed(1);
      $('#routeMetric').innerHTML='<strong>Rute jalan belum tersedia.</strong><small>Jarak garis lurus sekitar '+direct+' km, bukan jarak jalan. Periksa internet lalu coba lagi.</small>';
    }
  }
  async function refreshTrack(id){
    if(trackingBusy)return;
    trackingBusy=true;
    try{
      await refreshData(false);
      await renderOrders(false);
      await updateTrack(id,false);
    }catch{
      toast('Data pengantaran belum dapat diperbarui. Coba lagi.');
    }finally{
      trackingBusy=false;
      const button=$('#refreshTrack');
      if(button){button.disabled=false;button.textContent='Perbarui peta';}
    }
  }
  async function getRoute(a,b){
    const q=a.lng+','+a.lat+';'+b.lng+','+b.lat;
    for(const base of ['https://router.project-osrm.org','https://routing.openstreetmap.de/routed-car']){
      const controller=new AbortController();
      const timeout=setTimeout(()=>controller.abort(),7000);
      try{
        const response=await fetch(base+'/route/v1/driving/'+q+'?overview=full&geometries=geojson',{signal:controller.signal});
        if(!response.ok)continue;
        const json=await response.json();
        if(json.code==='Ok'&&json.routes?.[0]?.geometry?.coordinates?.length>1){
          const route=json.routes[0];
          return {coordinates:route.geometry.coordinates.map(([lng,lat])=>[lat,lng]),distanceMeters:route.distance,durationSeconds:route.duration};
        }
      }catch{}finally{clearTimeout(timeout)}
    }
    return null;
  }
  async function placeOrder(){if(!cart.length){toast('Tambahkan menu ke keranjang terlebih dahulu.');return}const address=$('#addressInput').value.trim();if(!address){toast('Isi alamat pengantaran terlebih dahulu.');$('#addressInput').focus();return}const p=userPoint||null;const payload={userId:user.userId,restaurantId:cart[0].restaurantId,address,items:cart.map(i=>({foodId:i.foodId,price:i.price,quantity:i.quantity}))};if(p){payload.latitude=p.lat;payload.longitude=p.lng}$('#placeOrder').disabled=true;try{const out=JSON.parse(await FoodGIS.placeOrder(JSON.stringify(payload)));if(out.error){toast(out.error);return}cart=[];localStorage.removeItem('rr-cart');renderCartBadge();await refreshData(true);toast(`Pesanan #RR-${String(out.orderId).padStart(4,'0')} berhasil dibuat.`);go('tracking')}catch{toast('Pesanan belum tersimpan. Periksa koneksi lalu coba lagi.')}finally{$('#placeOrder').disabled=false}}
  async function claimOrder(id){
    if(user?.role!=='courier')return;
    const button=$(`[data-claim="${id}"]`);
    if(button){button.disabled=true;button.textContent='Menyimpan penugasan...'}
    const showAssigned=async()=>{
      if(!user)return false;
      const order=data.orders.find(item=>+item.order_id===+id);
      if(!order||+order.courier_id!==+user.userId)return false;
      order.courier_name=order.courier_name||user.name;
      await renderOrders(false);
      currentTrackId=+id;
      await updateTrack(id,false);
      return true;
    };
    try{
      const result=JSON.parse(await FoodGIS.claimOrder(+id,user.userId));
      if(result.error){
        await refreshData(true);
        if(await showAssigned())toast('Pesanan ini sudah ditugaskan ke akun kurir ini.');
        else{await renderOrders(false);toast(result.error)}
        return;
      }
      const order=data.orders.find(item=>+item.order_id===+id);
      if(order){order.courier_id=+user.userId;order.courier_name=user.name}
      await renderOrders(false);
      currentTrackId=+id;
      await refreshData(true);
      await showAssigned();
      toast('Pesanan berhasil ditugaskan ke akun kurir ini.');
    }catch{
      await refreshData(true);
      if(await showAssigned())toast('Pesanan ini sudah ditugaskan ke akun kurir ini.');
      else{await renderOrders(false);toast('Pesanan belum dapat diambil. Periksa koneksi dan muat ulang.')}
    }finally{
      const current=$(`[data-claim="${id}"]`);
      if(current){current.disabled=false;current.textContent='Ambil pesanan'}
    }
  }
  async function courierAdvance(id){const order=data.orders.find(x=>+x.order_id===+id);if(!order||+order.courier_id!==+user?.userId){toast('Ambil pesanan ini sebelum mengubah tahapnya.');return}const index=DELIVERY_STEPS.indexOf(order.status),next=DELIVERY_STEPS[index+1];if(!next){toast('Pengantaran sudah selesai.');return}const button=$('#advanceStatus');if(button){button.disabled=true;button.textContent='Menyimpan tahap...'}try{const result=JSON.parse(await FoodGIS.updateOrder(+id,user.userId,next));if(result.error){toast(result.error);return}await refreshData(true);await renderOrders(false);await updateTrack(id,false);toast(`Status diperbarui: ${next}`)}catch{toast('Tahap belum tersimpan. Periksa koneksi lalu coba lagi.')}finally{const current=$('#advanceStatus');if(current)current.disabled=false}}
  function resetCourierShare(){
    pendingCourierShare=false;
    pendingCourierOrderId=null;
    const button=$('#shareCourierLocation');
    if(button){button.disabled=false;button.textContent='Kirim posisi GPS';}
  }
  function courierShare(){
    if(pendingCourierShare)return;
    pendingCourierShare=true;
    pendingCourierOrderId=currentTrackId;
    const button=$('#shareCourierLocation');
    if(button){button.disabled=true;button.textContent='Mencari GPS...';}
    try{
      const request=JSON.parse(FoodGIS.requestFreshLocation());
      if(request.permission){FoodGIS.requestLocationPermission();toast('Izinkan akses lokasi, lalu tunggu posisi GPS terbaru.');return}
      if(request.error){resetCourierShare();toast(request.error);return}
      toast('Mencari posisi GPS kurir terkini...');
    }catch{
      resetCourierShare();
      toast('GPS belum tersedia. Periksa izin lokasi dan coba lagi.');
    }
  }
  async function persistFreshCourierLocation(latitude,longitude){
    if(!pendingCourierShare||user?.role!=='courier')return;
    const orderId=pendingCourierOrderId||currentTrackId;
    const result=JSON.parse(await FoodGIS.saveCourierLocation(orderId,user.userId,Number(latitude),Number(longitude)));
    resetCourierShare();
    if(result.error){toast(result.error);return}
    await refreshData(true);
    await renderOrders(false);
    await updateTrack(orderId,false);
    toast('Posisi GPS terbaru tersimpan.');
  }
  function renderSearch(q){const term=q.trim().toLowerCase();if(!term){renderRestaurants();return}const hits=restaurants().filter(r=>r.name.toLowerCase().includes(term)||r.category.toLowerCase().includes(term)).map(r=>({...r,kind:'r'}));const foods=data.foods.filter(f=>f.name.toLowerCase().includes(term)).map(f=>({...f,kind:'f'}));$('#allRestaurants').innerHTML=hits.map(card).join('')+foods.map(foodCard).join('')||'<div class="empty-state">Belum ada hasil yang cocok.</div>';go('restaurants')}

  $$('.auth-tab').forEach(b=>b.addEventListener('click',()=>authMode(b.dataset.auth)));
  $('#authForm').addEventListener('submit',async e=>{e.preventDefault();const mode=$('.auth-tab.active').dataset.auth,err=$('#authError');err.hidden=true;try{const raw=mode==='register'?await FoodGIS.register($('#nameField').value,$('#emailField').value,$('#passwordField').value,$('#roleField').value,$('#courierCodeField').value):await FoodGIS.login($('#emailField').value,$('#passwordField').value);const out=JSON.parse(raw);if(out.error){err.textContent=out.error;err.hidden=false;return}user={userId:out.userId,name:out.name,email:out.email||$('#emailField').value,role:out.role};localStorage.setItem('rr-user',JSON.stringify(user));await activate()}catch(error){err.textContent=error.message||'Tidak dapat memproses akun. Periksa koneksi internet lalu coba lagi.';err.hidden=false}});
  $('#roleField').addEventListener('change',()=>authMode($('.auth-tab.active').dataset.auth));
  document.addEventListener('click',e=>{const nav=e.target.closest('[data-view]');if(nav){if(nav.closest('#accountSheet'))closeAccountSheet(false);go(nav.dataset.view);return}const rest=e.target.closest('[data-restaurant]');if(rest){selectedRestaurant=+rest.dataset.restaurant;go('detail');return}const add=e.target.closest('[data-add]');if(add){addFood(add.dataset.add);return}const cat=e.target.closest('[data-category]');if(cat){selectedCategory=cat.dataset.category;renderCategories();renderRestaurants();return}const qty=e.target.closest('[data-qty]');if(qty){const item=cart.find(x=>+x.foodId===+qty.dataset.qty);item.quantity+=+qty.dataset.change;if(item.quantity<=0)cart=cart.filter(x=>x!==item);localStorage.setItem('rr-cart',JSON.stringify(cart));renderCart();renderCartBadge();return}const claim=e.target.closest('[data-claim]');if(claim){claimOrder(claim.dataset.claim);return}const tr=e.target.closest('[data-track]');if(tr){updateTrack(tr.dataset.track);return}const route=e.target.closest('[data-route]');if(route){selectedRestaurant=+route.dataset.route;go('map');setTimeout(()=>showRestaurantRoute(selectedRestaurant),350);return}});
  async function showRestaurantRoute(id){const r=restaurantById(id);if(!r)return;initMap();const route=await getRoute(origin(),{lat:+r.latitude,lng:+r.longitude});if(route){routeLayer=L.polyline(route.coordinates,{color:'#267253',weight:5}).addTo(map);map.fitBounds(routeLayer.getBounds(),{padding:[35,35]});const minutes=Math.max(1,Math.round(route.durationSeconds/60));$('#mapDistanceHint').textContent=`${r.name} · jarak jalan ${(route.distanceMeters/1000).toFixed(1)} km · sekitar ${minutes} menit`}}
  $('#topCart').addEventListener('click',()=>go('cart'));$('#clearCart').addEventListener('click',()=>{cart=[];localStorage.removeItem('rr-cart');renderCart();renderCartBadge()});$('#placeOrder').addEventListener('click',placeOrder);$('#useGpsAddress').addEventListener('click',setGps);$('#locateMap').addEventListener('click',()=>{setGps();if(map)map.setView([origin().lat,origin().lng],15)});$('#locationButton').addEventListener('click',()=>{setGps();if(userPoint)$('#locationButton').innerHTML='GPS aktif <span>⌄</span>'});$('#sortNearest').addEventListener('click',()=>{renderRestaurants();toast('Restoran diurutkan dari titik terdekat.')});$('#searchInput').addEventListener('input',e=>{if(e.target.value.trim())renderSearch(e.target.value);else go('home')});$$('#logoutButton,#logoutButtonMobile').forEach(button=>button.addEventListener('click',logout));$('#profileButton').addEventListener('click',openAccountSheet);$('#accountClose').addEventListener('click',()=>closeAccountSheet());$('#accountSheet').addEventListener('click',e=>{if(e.target===$('#accountSheet'))closeAccountSheet()});document.addEventListener('keydown',e=>{if($('#accountSheet').hidden)return;if(e.key==='Escape'){closeAccountSheet();return}if(e.key==='Tab'){const items=$$('#accountSheet button:not([disabled])');const first=items[0],last=items[items.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}});$('#ordersList').addEventListener('click',e=>{const a=e.target.closest('#advanceStatus'),s=e.target.closest('#shareCourierLocation'),r=e.target.closest('#refreshTrack');if(a)courierAdvance(currentTrackId);if(s)courierShare();if(r&&currentTrackId)refreshTrack(currentTrackId)});$('#trackInfo').addEventListener('click',e=>{if(e.target.id==='advanceStatus')courierAdvance(currentTrackId);if(e.target.id==='shareCourierLocation')courierShare();if(e.target.id==='refreshTrack')refreshTrack(currentTrackId)});$('#searchInput').addEventListener('keydown',e=>{if(e.key==='Escape'){e.target.value='';go('home')}});
  setInterval(async()=>{if(syncLoopBusy||!user||activeView!=='tracking')return;syncLoopBusy=true;try{const previous=JSON.stringify([data.orders,data.deliveryLocations]);if(await refreshData(true)&&previous!==JSON.stringify([data.orders,data.deliveryLocations])){await renderOrders(false);if(currentTrackId)await updateTrack(currentTrackId,false)}}finally{syncLoopBusy=false}},9000);
  window.onNativeLocationPermission=granted=>{
    if(pendingCourierShare){
      if(granted===false){resetCourierShare();toast('Izin lokasi ditolak. Aktifkan lokasi untuk membagikan posisi kurir.');return}
      try{
        const request=JSON.parse(FoodGIS.requestFreshLocation());
        if(request.error||request.permission){resetCourierShare();toast(request.error||'Izin lokasi belum diberikan.');return}
        toast('Mencari posisi GPS kurir terkini...');
      }catch{resetCourierShare();toast('GPS belum tersedia. Coba lagi.')}
      return;
    }
    const p=currentLocation();
    if(p.latitude){userPoint={lat:p.latitude,lng:p.longitude};renderAll();if(map)drawMap();toast('Lokasi perangkat ditemukan.')}
    else if(p.error)toast(p.error);
    else if(p.permission)toast('Izin lokasi belum diberikan.');
  };
  window.onNativeLocationFix=(latitude,longitude)=>{
    userPoint={lat:Number(latitude),lng:Number(longitude)};
    $('#locationButton').innerHTML='GPS aktif <span>&#8964;</span>';
    const address=$('#addressInput');
    if(address&&!address.value.trim())address.value='Koordinat GPS: '+userPoint.lat.toFixed(6)+', '+userPoint.lng.toFixed(6);
    renderAll();
    if(map)drawMap();
    if(pendingCourierShare){persistFreshCourierLocation(userPoint.lat,userPoint.lng).catch(()=>toast('Posisi GPS belum tersimpan. Periksa koneksi lalu coba lagi.'));return}
    toast('Lokasi GPS ditemukan.');
  };
  window.onNativeLocationError=message=>{if(pendingCourierShare)resetCourierShare();toast(String(message||'GPS belum tersedia.'))};
  FoodGIS.isOnline().then(online=>{if($('#authPrivacy'))$('#authPrivacy').textContent=online?'Akun dan pesanan tersimpan di server bersama.':'Penyimpanan lokal di perangkat ini.'}).catch(()=>{});
  try{const stored=localStorage.getItem('rr-user')||sessionStorage.getItem('rr-user');if(stored){user=JSON.parse(stored);activate().catch(()=>{})}}catch{}
})();
