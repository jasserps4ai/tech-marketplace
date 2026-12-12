'use strict';

const SUPABASE_URL = 'https://uglmcantsrnibtdjcemq.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_SD9VxJ4MeEt3UE_iCgbf_Q_Xf7K_Ho3';
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
const BUCKET = 'product-media';

document.addEventListener('DOMContentLoaded', () => {
  const $ = id => document.getElementById(id);
  const loginPanel = $('loginPanel');
  const dashboardPanel = $('dashboardPanel');
  const loginForm = $('loginForm');
  const loginMessage = $('loginMessage');
  const formMessage = $('formMessage');
  const productForm = $('productForm');
  const youtubeUrlsInput = $('productYoutubeUrls');
  const youtubePreviewBox = $('youtubePreviewBox');
  let currentProducts = [];

  const say = (element, message, kind = '') => {
    element.textContent = message;
    element.className = `admin-message ${kind}`.trim();
  };
  const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);
  const slugify = value => {
    const slug = String(value || '').trim().toLowerCase()
      .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');
    return slug || `electrova-${Date.now()}`;
  };
  const parseSpecs = text => {
    const result = {};
    String(text || '').split('\n').forEach(line => {
      const index = line.indexOf(':');
      if (index > 0) {
        const key = line.slice(0, index).trim();
        const value = line.slice(index + 1).trim();
        if (key && value) result[key] = value;
      }
    });
    return result;
  };
  const specsToText = specs => Object.entries(specs || {}).map(([k, v]) => `${k}: ${v}`).join('\n');

  function extractYouTubeId(rawUrl) {
    const input = String(rawUrl || '').trim();
    if (!input) return null;
    try {
      const parsed = new URL(input.startsWith('http') ? input : `https://${input}`);
      const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
      let candidate = '';
      if (host === 'youtu.be') {
        candidate = parsed.pathname.split('/').filter(Boolean)[0] || '';
      } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com' || host === 'youtube-nocookie.com') {
        if (parsed.pathname === '/watch') {
          candidate = parsed.searchParams.get('v') || '';
        } else {
          const parts = parsed.pathname.split('/').filter(Boolean);
          if (['embed', 'shorts', 'live', 'v'].includes(parts[0])) {
            candidate = parts[1] || '';
          }
        }
      }
      const cleanId = candidate.trim();
      return /^[A-Za-z0-9_-]{11}$/.test(cleanId) ? cleanId : null;
    } catch {
      return null;
    }
  }

  function parseYouTubeLines(text) {
    const lines = String(text || '').split('\n').map(l => l.trim()).filter(Boolean);
    const items = [];
    for (const line of lines) {
      const videoId = extractYouTubeId(line);
      if (!videoId) {
        throw new Error(`رابط يوتيوب غير صالح: ${line}`);
      }
      items.push({
        type: 'youtube',
        url: `https://www.youtube.com/watch?v=${videoId}`,
        videoId
      });
    }
    return items;
  }

  function normalizeVideos(videos) {
    if (!Array.isArray(videos)) return [];
    return videos.map(item => {
      if (typeof item === 'string') {
        const ytId = extractYouTubeId(item);
        return ytId
          ? { type: 'youtube', url: `https://www.youtube.com/watch?v=${ytId}`, videoId: ytId }
          : { type: 'upload', url: item };
      }
      if (item && typeof item === 'object') {
        if (item.type === 'youtube') {
          const ytId = item.videoId || extractYouTubeId(item.url);
          return ytId ? { type: 'youtube', url: item.url || `https://www.youtube.com/watch?v=${ytId}`, videoId: ytId } : null;
        }
        if (item.url) {
          return { type: 'upload', url: item.url };
        }
      }
      return null;
    }).filter(Boolean);
  }

  function renderYouTubeAdminPreview() {
    if (!youtubePreviewBox || !youtubeUrlsInput) return;
    const lines = String(youtubeUrlsInput.value || '').split('\n').map(l => l.trim()).filter(Boolean);
    if (!lines.length) {
      youtubePreviewBox.innerHTML = '';
      return;
    }
    const cards = lines.map(line => {
      const videoId = extractYouTubeId(line);
      if (!videoId) {
        return `<div class="yt-preview-card invalid"><span>رابط غير صالح: ${escapeHTML(line)}</span></div>`;
      }
      const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
      const embedUrl = `https://www.youtube-nocookie.com/embed/${videoId}`;
      return `
        <div class="yt-preview-card">
          <div class="yt-preview-header">
            <span class="yt-badge">YouTube</span>
            <a href="${escapeHTML(watchUrl)}" target="_blank" rel="noopener noreferrer" class="yt-watch-link">فتح على YouTube ↗</a>
          </div>
          <div class="yt-embed-frame">
            <iframe
              src="${escapeHTML(embedUrl)}"
              title="YouTube video preview"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowfullscreen
              loading="lazy"></iframe>
          </div>
        </div>
      `;
    });
    youtubePreviewBox.innerHTML = cards.join('');
  }

  youtubeUrlsInput?.addEventListener('input', renderYouTubeAdminPreview);

  async function verifyAdmin(user) {
    if (!user) return false;
    const { data, error } = await supabaseClient
      .from('admin_users').select('user_id').eq('user_id', user.id).maybeSingle();
    if (error) {
      console.error(error);
      return false;
    }
    return Boolean(data);
  }

  function showLogin(message = '') {
    loginPanel.hidden = false;
    dashboardPanel.hidden = true;
    if (message) say(loginMessage, message, 'error');
  }
  function showDashboard(user) {
    loginPanel.hidden = true;
    dashboardPanel.hidden = false;
    $('adminWelcome').textContent = `مرحبًا ${user.email} — أنت مسجل دخول كمدير.`;
    loadProducts();
  }

  async function checkSession() {
    const { data: { session } } = await supabaseClient.auth.getSession();
    if (!session) return showLogin();
    const allowed = await verifyAdmin(session.user);
    if (!allowed) {
      await supabaseClient.auth.signOut();
      return showLogin('هذا الحساب لا يمتلك صلاحية إدارة ELECTROVA.');
    }
    showDashboard(session.user);
  }

  loginForm.addEventListener('submit', async event => {
    event.preventDefault();
    say(loginMessage, 'جاري التحقق من بيانات الدخول...');
    const email = $('email').value.trim();
    const password = $('password').value;
    const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error) return say(loginMessage, 'تعذر تسجيل الدخول. راجع البريد وكلمة المرور.', 'error');
    const allowed = await verifyAdmin(data.user);
    if (!allowed) {
      await supabaseClient.auth.signOut();
      return say(loginMessage, 'تم تسجيل الدخول لكن الحساب غير مسجل كمدير.', 'error');
    }
    say(loginMessage, '');
    showDashboard(data.user);
  });

  $('logoutButton').addEventListener('click', async () => {
    await supabaseClient.auth.signOut();
    showLogin('تم تسجيل الخروج.');
  });

  supabaseClient.auth.onAuthStateChange((_event, session) => {
    if (!session) showLogin();
  });

  async function uploadFiles(files, folder) {
    const urls = [];
    for (const file of Array.from(files || [])) {
      if (file.size > 50 * 1024 * 1024) throw new Error(`الملف ${file.name} أكبر من 50MB.`);
      const safeName = file.name.replace(/[^\p{L}\p{N}._-]+/gu, '-');
      const path = `${folder}/${Date.now()}-${crypto.randomUUID()}-${safeName}`;
      const { error } = await supabaseClient.storage.from(BUCKET).upload(path, file, {
        cacheControl: '3600', upsert: false, contentType: file.type || undefined
      });
      if (error) throw error;
      const { data } = supabaseClient.storage.from(BUCKET).getPublicUrl(path);
      urls.push(data.publicUrl);
    }
    return urls;
  }

  function resetForm() {
    productForm.reset();
    $('productId').value = '';
    $('productStock').value = '0';
    if (youtubeUrlsInput) youtubeUrlsInput.value = '';
    renderYouTubeAdminPreview();
    $('formHeading').textContent = 'إضافة منتج جديد';
    $('saveProductButton').textContent = 'حفظ المنتج';
    say(formMessage, '');
  }
  $('resetFormButton').addEventListener('click', resetForm);

  $('productName').addEventListener('input', () => {
    if (!$('productId').value) $('productSlug').value = slugify($('productName').value);
  });

  productForm.addEventListener('submit', async event => {
    event.preventDefault();
    const button = $('saveProductButton');
    button.disabled = true;
    say(formMessage, 'جاري حفظ بيانات المنتج ورفع الملفات...');
    try {
      const ytEntries = parseYouTubeLines(youtubeUrlsInput?.value || '');
      const id = $('productId').value || null;
      const existing = id ? currentProducts.find(p => p.id === id) : null;
      const imageFiles = $('productImages').files;
      const videoFiles = $('productVideos').files;
      const newImages = await uploadFiles(imageFiles, 'products/images');
      const newVideoUrls = await uploadFiles(videoFiles, 'products/videos');
      const newUploadedVideos = newVideoUrls.map(url => ({ type: 'upload', url }));
      const images = [...(Array.isArray(existing?.images) ? existing.images : []), ...newImages];
      const existingVideos = normalizeVideos(existing?.videos);
      const videos = [...existingVideos, ...newUploadedVideos, ...ytEntries];
      const product = {
        name: $('productName').value.trim(),
        slug: slugify($('productSlug').value),
        description: $('productDescription').value.trim(),
        brand: $('productBrand').value.trim(),
        model: $('productModel').value.trim(),
        category: $('productCategory').value,
        price: Number($('productPrice').value),
        old_price: $('productOldPrice').value === '' ? null : Number($('productOldPrice').value),
        currency: 'EGP',
        stock: Number($('productStock').value || 0),
        specifications: parseSpecs($('productSpecs').value),
        main_image: images[0] || existing?.main_image || null,
        images,
        videos,
        status: $('productStatus').value,
        updated_at: new Date().toISOString()
      };
      if (!product.name || !product.slug || !Number.isFinite(product.price) || product.price < 0) {
        throw new Error('راجع اسم المنتج والرابط والسعر.');
      }
      const result = id
        ? await supabaseClient.from('products').update(product).eq('id', id).select().single()
        : await supabaseClient.from('products').insert(product).select().single();
      if (result.error) throw result.error;
      say(formMessage, 'تم حفظ المنتج بنجاح.', 'success');
      resetForm();
      await loadProducts();
    } catch (error) {
      console.error(error);
      say(formMessage, error.message || 'حدث خطأ أثناء حفظ المنتج.', 'error');
    } finally {
      button.disabled = false;
    }
  });

  async function loadProducts() {
    $('productsTableWrap').innerHTML = '<div class="empty-state">جاري تحميل المنتجات...</div>';
    const { data, error } = await supabaseClient.from('products')
      .select('*').order('created_at', { ascending: false });
    if (error) {
      console.error(error);
      $('productsTableWrap').innerHTML = '<div class="empty-state error">تعذر تحميل المنتجات. تحقق من صلاحيات قاعدة البيانات.</div>';
      return;
    }
    currentProducts = data || [];
    $('totalProducts').textContent = currentProducts.length;
    $('publishedProducts').textContent = currentProducts.filter(p => p.status === 'published').length;
    $('draftProducts').textContent = currentProducts.filter(p => p.status === 'draft').length;
    if (!currentProducts.length) {
      $('productsTableWrap').innerHTML = '<div class="empty-state">لا توجد منتجات بعد. أضف أول منتج من النموذج بالأعلى.</div>';
      return;
    }
    $('productsTableWrap').innerHTML = `<table class="admin-table">
      <thead><tr><th>المنتج</th><th>السعر</th><th>المخزون</th><th>الحالة</th><th>الإجراءات</th></tr></thead>
      <tbody>${currentProducts.map(p => `<tr>
        <td><strong>${escapeHTML(p.name)}</strong><small>${escapeHTML(p.brand || '')} ${escapeHTML(p.model || '')}</small></td>
        <td>${Number(p.price).toLocaleString('ar-EG')} ج.م</td><td>${Number(p.stock || 0)}</td>
        <td><span class="status-pill ${escapeHTML(p.status)}">${p.status === 'published' ? 'منشور' : p.status === 'archived' ? 'مؤرشف' : 'مسودة'}</span></td>
        <td><div class="row-actions"><button type="button" data-edit="${escapeHTML(p.id)}">تعديل</button><button type="button" data-delete="${escapeHTML(p.id)}" class="danger-button">حذف</button></div></td>
      </tr>`).join('')}</tbody></table>`;
    $('productsTableWrap').querySelectorAll('[data-edit]').forEach(button => {
      button.addEventListener('click', () => editProduct(button.dataset.edit));
    });
    $('productsTableWrap').querySelectorAll('[data-delete]').forEach(button => {
      button.addEventListener('click', () => deleteProduct(button.dataset.delete));
    });
  }

  function editProduct(id) {
    const p = currentProducts.find(item => item.id === id);
    if (!p) return;
    $('productId').value = p.id;
    $('productName').value = p.name || '';
    $('productSlug').value = p.slug || '';
    $('productBrand').value = p.brand || '';
    $('productModel').value = p.model || '';
    $('productCategory').value = p.category || '';
    $('productPrice').value = p.price ?? '';
    $('productOldPrice').value = p.old_price ?? '';
    $('productStock').value = p.stock ?? 0;
    $('productDescription').value = p.description || '';
    $('productSpecs').value = specsToText(p.specifications);
    $('productStatus').value = p.status || 'draft';
    $('productImages').value = '';
    $('productVideos').value = '';
    const existingYt = normalizeVideos(p.videos)
      .filter(v => v.type === 'youtube')
      .map(v => v.url);
    if (youtubeUrlsInput) youtubeUrlsInput.value = existingYt.join('\n');
    renderYouTubeAdminPreview();
    $('formHeading').textContent = 'تعديل المنتج';
    $('saveProductButton').textContent = 'حفظ التعديلات';
    say(formMessage, 'الملفات الجديدة ستضاف إلى ملفات المنتج الحالية.');
    $('productForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function deleteProduct(id) {
    const product = currentProducts.find(item => item.id === id);
    if (!product || !confirm(`هل أنت متأكد من حذف "${product.name}"؟ لا يمكن التراجع عن حذف سجل المنتج.`)) return;
    const { error } = await supabaseClient.from('products').delete().eq('id', id);
    if (error) {
      console.error(error);
      alert('تعذر حذف المنتج. راجع صلاحيات المدير.');
      return;
    }
    await loadProducts();
  }

  $('refreshButton').addEventListener('click', loadProducts);
  checkSession();
});
