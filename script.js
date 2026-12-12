'use strict';

/*
  ELECTROVA public configuration.
  The Supabase publishable key is designed for browser use.
  Database security is enforced by Row Level Security (RLS), not by hiding this key.
*/
const SUPABASE_URL = 'https://uglmcantsrnibtdjcemq.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_SD9VxJ4MeEt3UE_iCgbf_Q_Xf7K_Ho3';

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);

document.addEventListener('DOMContentLoaded', () => {
  const menuToggle = document.getElementById('menuToggle');
  const mainNav = document.getElementById('mainNav');
  const header = document.getElementById('header');
  const yearElement = document.getElementById('year');
  const productsGrid = document.getElementById('productsGrid');
  const storeMessage = document.getElementById('storeMessage');
  const modal = document.getElementById('productModal');
  const modalContent = document.getElementById('modalProductContent');

  if (yearElement) yearElement.textContent = String(new Date().getFullYear());

  function closeMenu() {
    if (!menuToggle || !mainNav) return;
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.setAttribute('aria-label', 'فتح القائمة');
    mainNav.classList.remove('open');
  }

  if (menuToggle && mainNav) {
    menuToggle.addEventListener('click', () => {
      const nextState = menuToggle.getAttribute('aria-expanded') !== 'true';
      menuToggle.setAttribute('aria-expanded', String(nextState));
      menuToggle.setAttribute('aria-label', nextState ? 'إغلاق القائمة' : 'فتح القائمة');
      mainNav.classList.toggle('open', nextState);
    });
    mainNav.querySelectorAll('a[href^="#"]').forEach(link => link.addEventListener('click', closeMenu));
    document.addEventListener('keydown', event => { if (event.key === 'Escape') closeMenu(); });
    document.addEventListener('click', event => {
      if (mainNav.classList.contains('open') && !mainNav.contains(event.target) && !menuToggle.contains(event.target)) closeMenu();
    });
  }

  if (header) {
    let ticking = false;
    const updateHeader = () => {
      header.classList.toggle('scrolled', window.scrollY > 30);
      ticking = false;
    };
    window.addEventListener('scroll', () => {
      if (!ticking) { window.requestAnimationFrame(updateHeader); ticking = true; }
    }, { passive: true });
    updateHeader();
  }

  window.addEventListener('resize', () => { if (window.innerWidth > 760) closeMenu(); });

  const money = value => new Intl.NumberFormat('ar-EG', {
    style: 'currency', currency: 'EGP', maximumFractionDigits: 2
  }).format(Number(value || 0));

  const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);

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

  function renderVideosHTML(videos, productName) {
    if (!Array.isArray(videos) || !videos.length) return '';
    return videos.map((item, idx) => {
      if (item && typeof item === 'object' && item.type === 'youtube') {
        const videoId = item.videoId || extractYouTubeId(item.url);
        if (!videoId) return '';
        const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
        const embedUrl = `https://www.youtube-nocookie.com/embed/${videoId}`;
        return `
          <div class="video-tab-card">
            <div class="video-tab-bar">
              <span class="video-tab-title">فيديو #${idx + 1}</span>
              <a class="video-yt-link" href="${escapeHTML(watchUrl)}" target="_blank" rel="noopener noreferrer">YouTube ↗</a>
            </div>
            <div class="video-embed-box">
              <iframe
                src="${escapeHTML(embedUrl)}"
                title="${escapeHTML(productName || 'YouTube Video')}"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowfullscreen
                loading="lazy"></iframe>
            </div>
          </div>`;
      }
      const rawSrc = typeof item === 'string' ? item : item?.url;
      if (!rawSrc) return '';
      const ytId = extractYouTubeId(rawSrc);
      if (ytId) {
        const watchUrl = `https://www.youtube.com/watch?v=${ytId}`;
        const embedUrl = `https://www.youtube-nocookie.com/embed/${ytId}`;
        return `
          <div class="video-tab-card">
            <div class="video-tab-bar">
              <span class="video-tab-title">فيديو #${idx + 1}</span>
              <a class="video-yt-link" href="${escapeHTML(watchUrl)}" target="_blank" rel="noopener noreferrer">YouTube ↗</a>
            </div>
            <div class="video-embed-box">
              <iframe
                src="${escapeHTML(embedUrl)}"
                title="${escapeHTML(productName || 'YouTube Video')}"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowfullscreen
                loading="lazy"></iframe>
            </div>
          </div>`;
      }
      return `<video controls playsinline src="${escapeHTML(rawSrc)}"></video>`;
    }).join('');
  }

  function openProduct(product) {
    if (!modal || !modalContent) return;
    const images = Array.isArray(product.images) ? product.images : [];
    const image = product.main_image || images[0] || '';
    const specs = product.specifications && typeof product.specifications === 'object'
      ? Object.entries(product.specifications) : [];
    const videosHTML = renderVideosHTML(product.videos, product.name);
    modalContent.innerHTML = `
      <div class="modal-product-layout">
        <div class="modal-product-media">
          ${image ? `<img src="${escapeHTML(image)}" alt="${escapeHTML(product.name)}">` : '<div class="product-no-image">E.</div>'}
          ${videosHTML}
        </div>
        <div class="modal-product-info">
          <span class="eyebrow">ELECTROVA PRODUCT</span>
          <h2 id="modalProductName">${escapeHTML(product.name)}</h2>
          <div class="modal-price">${money(product.price)}</div>
          <p>${escapeHTML(product.description || 'تواصل معنا لمعرفة المزيد عن المنتج.')}</p>
          <div class="product-meta">${product.brand ? `<span>الماركة: ${escapeHTML(product.brand)}</span>` : ''}${product.model ? `<span>الموديل: ${escapeHTML(product.model)}</span>` : ''}${product.stock > 0 ? `<span>متاح بالمخزون</span>` : '<span>يرجى الاستفسار عن التوفر</span>'}</div>
          ${specs.length ? `<div class="spec-list"><h3>المواصفات</h3>${specs.map(([key, val]) => `<div><b>${escapeHTML(key)}</b><span>${escapeHTML(val)}</span></div>`).join('')}</div>` : ''}
        </div>
      </div>`;
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    history.replaceState(null, '', `${location.pathname}${location.search}#product-${encodeURIComponent(product.slug)}`);
  }

  function closeProduct() {
    if (!modal) return;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
    if (location.hash.startsWith('#product-')) history.replaceState(null, '', location.pathname + location.search);
  }

  modal?.querySelectorAll('[data-close-modal]').forEach(button => button.addEventListener('click', closeProduct));
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closeProduct(); });

  async function loadProducts(category = '') {
    if (!productsGrid || !storeMessage) return;
    storeMessage.textContent = 'جاري تحميل المنتجات...';
    productsGrid.innerHTML = '';
    let query = supabaseClient.from('products')
      .select('id,name,slug,description,brand,model,category,price,stock,main_image,images,videos,specifications,status')
      .eq('status', 'published')
      .order('created_at', { ascending: false });
    if (category) query = query.eq('category', category);

    const { data, error } = await query;
    if (error) {
      console.error('ELECTROVA products error:', error);
      storeMessage.textContent = 'تعذر تحميل المنتجات حاليًا. حاول مرة أخرى لاحقًا.';
      return;
    }
    if (!data || data.length === 0) {
      storeMessage.textContent = category ? 'لا توجد منتجات منشورة في هذا التصنيف حتى الآن.' : 'لسه مفيش منتجات منشورة. تابعنا قريبًا.';
      return;
    }
    storeMessage.textContent = '';
    productsGrid.innerHTML = data.map(product => {
      const images = Array.isArray(product.images) ? product.images : [];
      const image = product.main_image || images[0] || '';
      return `<button class="product-card" type="button" data-product-id="${escapeHTML(product.id)}">
        <div class="product-card-image">${image ? `<img loading="lazy" src="${escapeHTML(image)}" alt="${escapeHTML(product.name)}">` : '<span class="product-no-image">E.</span>'}</div>
        <div class="product-card-body"><span class="product-category">${escapeHTML(product.category || 'ELECTROVA')}</span>
          <h3>${escapeHTML(product.name)}</h3><p>${escapeHTML(product.brand || '')}${product.model ? ` · ${escapeHTML(product.model)}` : ''}</p>
          <strong>${money(product.price)}</strong><span class="product-card-arrow">↗</span></div>
      </button>`;
    }).join('');

    productsGrid.querySelectorAll('[data-product-id]').forEach(button => {
      button.addEventListener('click', () => {
        const selected = data.find(item => item.id === button.dataset.productId);
        if (selected) openProduct(selected);
      });
    });

    const hash = decodeURIComponent(location.hash.replace('#product-', ''));
    if (location.hash.startsWith('#product-')) {
      const selected = data.find(item => item.slug === hash);
      if (selected) openProduct(selected);
    }
  }

  document.querySelectorAll('.category-card[data-category]').forEach(card => {
    card.addEventListener('click', () => {
      const category = card.dataset.category || '';
      setTimeout(() => loadProducts(category), 0);
    });
  });

  loadProducts();
});
