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
      const id = $('productId').value || null;
      const existing = id ? currentProducts.find(p => p.id === id) : null;
      const imageFiles = $('productImages').files;
      const videoFiles = $('productVideos').files;
      const newImages = await uploadFiles(imageFiles, 'products/images');
      const newVideos = await uploadFiles(videoFiles, 'products/videos');
      const images = [...(Array.isArray(existing?.images) ? existing.images : []), ...newImages];
      const videos = [...(Array.isArray(existing?.videos) ? existing.videos : []), ...newVideos];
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
