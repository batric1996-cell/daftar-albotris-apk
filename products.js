// ============================
// الأصناف (كتالوج المنتجات)
// ============================

let productsScreenMode = 'list';
let productsScreenEditId = null;

function renderProductsScreen(app) {
  productsScreenMode = 'list';
  productsScreenEditId = null;
  renderProductsListScreen(app);
}

function renderProductsListScreen(app) {
  app.innerHTML = `
    <div class="page">
      <div class="screen-header">
        <h2 class="screen-title">الأصناف</h2>
        <div style="display:flex; gap:8px;">
          <button id="btn-import-products" class="btn btn-secondary">استيراد</button>
          <button id="btn-export-products" class="btn btn-secondary">تصدير</button>
          <button id="btn-new-product" class="btn btn-primary">+ صنف جديد</button>
        </div>
      </div>
      <input type="file" id="import-products-file" accept=".json,application/json" style="display:none;">
      <div class="search-box">
        <input type="text" id="search-products" class="input-field" placeholder="ابحث بالاسم أو الباركود..." autocomplete="off">
      </div>
      <div id="products-list" class="customers-list">
        <div class="empty-state">جاري التحميل...</div>
      </div>
    </div>
  `;

  document.getElementById('btn-new-product').addEventListener('click', () => {
    productsScreenMode = 'add';
    productsScreenEditId = null;
    renderProductFormContent(app, null);
  });

  document.getElementById('btn-export-products').addEventListener('click', () => {
    exportProductsJson();
  });

  document.getElementById('btn-import-products').addEventListener('click', () => {
    document.getElementById('import-products-file').click();
  });

  document.getElementById('import-products-file').addEventListener('change', (event) => {
    const file = event.target.files && event.target.files[0];
    if (file) openProductImportFile(file, app);
  });

  const searchEl = document.getElementById('search-products');
  if (searchEl) {
    searchEl.addEventListener('input', (e) => loadProductsList(e.target.value, app));
  }

  loadProductsList('', app);
}

function loadProductsList(searchTerm, app) {
  const listEl = document.getElementById('products-list');
  if (!listEl) return;

  dbGetAll('products').then((products) => {
    const term = (searchTerm || '').trim().toLowerCase();
    const filtered = products.filter((p) => {
      if (!term) return true;
      return (p.name || '').toLowerCase().includes(term) ||
             String(p.barcode || '').includes(term);
    });

    filtered.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ar'));

    if (filtered.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">📦</div>
          <div class="empty-title">${term ? 'لا نتائج مطابقة' : 'لا يوجد أصناف بعد'}</div>
          <div class="empty-desc">${term ? 'جرّب بحثاً آخر' : 'اضغط «صنف جديد» لإضافة أول صنف'}</div>
        </div>
      `;
      return;
    }

    listEl.innerHTML = filtered.map((p) => {
      const barcodeTxt = p.barcode ? ('باركود: ' + escapeHtml(p.barcode)) : 'بدون باركود';
      return `
        <div class="customer-item product-item" data-id="${p.id}" style="cursor: pointer;">
          <div class="customer-item-info">
            <div class="customer-item-name">${escapeHtml(p.name)}</div>
            <div class="customer-item-phone">${barcodeTxt}</div>
          </div>
          <div class="customer-item-balance balance-owed">
            <div class="balance-value">${formatNumber(p.price)}</div>
            <div class="balance-label">ريال</div>
          </div>
        </div>
      `;
    }).join('');

    listEl.querySelectorAll('.product-item').forEach((item) => {
      item.addEventListener('click', () => {
        const id = parseInt(item.dataset.id);
        dbGet('products', id).then((product) => {
          if (product) {
            productsScreenMode = 'edit';
            productsScreenEditId = id;
            renderProductFormContent(app, product);
          }
        });
      });
    });
  }).catch((err) => {
    console.error('خطأ في تحميل الأصناف', err);
    listEl.innerHTML = '<div class="empty-state">حدث خطأ في التحميل</div>';
  });
}

function renderProductFormContent(app, product) {
  const isEdit = product !== null;
  const title = isEdit ? 'تعديل صنف' : 'صنف جديد';
  const nameVal = isEdit ? escapeHtml(product.name) : '';
  const priceVal = isEdit ? String(product.price) : '';
  const barcodeVal = isEdit ? escapeHtml(product.barcode || '') : '';

  app.innerHTML = `
    <div class="page">
      <div class="screen-header">
        <a href="#/products" id="btn-back-products" class="btn-back">→ الأصناف</a>
        <h2 class="screen-title">${title}</h2>
      </div>

      <div class="form-card">
        <div class="form-group">
          <label class="form-label">اسم الصنف *</label>
          <input type="text" id="product-name" class="input-field" value="${nameVal}" placeholder="مثال: عسل يمني" autocomplete="off">
        </div>

        <div class="form-group">
          <label class="form-label">السعر (ريال) *</label>
          <input type="number" id="product-price" class="input-field" value="${priceVal}" placeholder="مثال: 25000" inputmode="numeric" min="1">
        </div>

        <div class="form-group">
          <label class="form-label">الباركود (اختياري)</label>
          <div id="product-scanner-slot"></div>
          <div style="display: flex; gap: 8px;">
            <input type="text" id="product-barcode" class="input-field" value="${barcodeVal}" placeholder="امسح أو اكتب الباركود" autocomplete="off" inputmode="numeric" style="flex: 1;">
            <button type="button" id="btn-scan-barcode" class="btn btn-primary" style="padding: 12px 18px; font-size: 18px;">📷</button>
          </div>
          <div style="font-size: 12px; color: var(--text-secondary); margin-top: 4px;">
            اتركه فارغاً للأصناف بدون باركود (خبز، روتي...)
          </div>
        </div>

        <div id="form-error" class="form-error" style="display:none;"></div>

        <div class="form-actions">
          <button class="btn btn-primary" id="btn-save-product" style="flex: 2;">حفظ</button>
          <a href="#/products" id="btn-cancel-product" class="btn btn-secondary" style="flex: 1;">إلغاء</a>
        </div>

        ${isEdit ? '<button class="btn btn-danger" id="btn-delete-product" style="width: 100%;">حذف الصنف</button>' : ''}
      </div>
    </div>
  `;

  const goList = (e) => {
    if (e) e.preventDefault();
    productsScreenMode = 'list';
    productsScreenEditId = null;
    renderProductsListScreen(app);
  };

  document.getElementById('btn-back-products').addEventListener('click', goList);
  document.getElementById('btn-cancel-product').addEventListener('click', goList);

  const scanBtn = document.getElementById('btn-scan-barcode');
  if (scanBtn) {
    scanBtn.addEventListener('click', () => {
      if (typeof openEmbeddedScanner === 'function') {
        openEmbeddedScanner('product-scanner-slot', (code) => {
          const bcEl = document.getElementById('product-barcode');
          if (bcEl) bcEl.value = code;
          setTimeout(() => { try { closeEmbeddedScanner(); } catch (e) {} }, 100);
          return 'close';
        }, { hideBtn: 'btn-scan-barcode' });
      }
    });
  }

  document.getElementById('btn-save-product').addEventListener('click', () => {
    saveProduct(isEdit, product, app);
  });

  if (isEdit) {
    const delBtn = document.getElementById('btn-delete-product');
    if (delBtn) {
      delBtn.addEventListener('click', () => {
        if (!confirm('هل أنت متأكد من حذف «' + product.name + '» نهائياً؟')) return;
        deleteProduct(product, app);
      });
    }
  }
}

function saveProduct(isEdit, product, app) {
  const nameEl = document.getElementById('product-name');
  const priceEl = document.getElementById('product-price');
  const barcodeEl = document.getElementById('product-barcode');
  const errorEl = document.getElementById('form-error');
  const btn = document.getElementById('btn-save-product');

  if (!nameEl || !priceEl || !errorEl || !btn) return;

  const name = nameEl.value.trim();
  const price = Math.round(Number(priceEl.value) || 0);
  const barcode = (barcodeEl ? barcodeEl.value.trim() : '');

  if (!name) {
    errorEl.textContent = 'الرجاء إدخال اسم الصنف';
    errorEl.style.display = 'block';
    return;
  }
  if (price <= 0) {
    errorEl.textContent = 'السعر يجب أن يكون أكبر من صفر';
    errorEl.style.display = 'block';
    return;
  }

  btn.disabled = true;
  btn.textContent = 'جاري الحفظ...';
  errorEl.style.display = 'none';

  const checkPromise = barcode
    ? dbGetAll('products').then((all) => {
        const duplicates = all.filter((p) =>
          p.barcode !== '' &&
          p.barcode !== null &&
          String(p.barcode).trim() === barcode &&
          (!isEdit || p.id !== product.id)
        );
        return duplicates.length === 1 ? duplicates[0] : (duplicates.length > 1 ? duplicates : null);
      })
    : Promise.resolve(null);

  checkPromise.then((duplicate) => {
    if (duplicate) {
      if (Array.isArray(duplicate)) {
        throw new Error('MULTIPLE_CURRENT_DUPLICATES');
      }
      btn.disabled = false;
      btn.textContent = 'حفظ';
      showProductBarcodeDuplicateModal(app, duplicate);
      return null;
    }

    const now = new Date().toISOString();

    if (isEdit) {
      const updated = Object.assign({}, product, {
        name: name,
        price: price,
        barcode: barcode,
        updated_at: now
      });
      return dbPut('products', updated)
        .then(() => logAudit('product', product.id, 'edit',
          { name: product.name, price: product.price, barcode: product.barcode },
          { name: name, price: price, barcode: barcode }
        ))
        .then(() => {
          if (typeof invalidateInvoiceProductsCache === 'function') invalidateInvoiceProductsCache();
          productsScreenMode = 'list';
          productsScreenEditId = null;
          renderProductsListScreen(app);
        });
    } else {
      const newProduct = {
        name: name,
        price: price,
        barcode: barcode,
        created_at: now,
        updated_at: now
      };
      return dbAdd('products', newProduct)
        .then((id) => logAudit('product', id, 'add', null, newProduct))
        .then(() => {
          if (typeof invalidateInvoiceProductsCache === 'function') invalidateInvoiceProductsCache();
          productsScreenMode = 'list';
          productsScreenEditId = null;
          renderProductsListScreen(app);
        });
    }
  }).catch((err) => {
    if (err && err.message === 'DUPLICATE_BARCODE') {
      errorEl.textContent = 'هذا الباركود مسجل لصنف آخر';
    } else if (err && err.message === 'MULTIPLE_CURRENT_DUPLICATES') {
      errorEl.textContent = 'يوجد أكثر من سجل حالي لنفس الباركود؛ توقف الحفظ لتجنب التعديل العشوائي';
    } else {
      console.error('خطأ في الحفظ', err);
      errorEl.textContent = 'حدث خطأ في الحفظ، حاول مرة أخرى';
    }
    errorEl.style.display = 'block';
    btn.disabled = false;
    btn.textContent = 'حفظ';
  });
}

function deleteProduct(product, app) {
  dbDelete('products', product.id)
    .then(() => logAudit('product', product.id, 'delete',
      { name: product.name, price: product.price, barcode: product.barcode }, null
    ))
    .then(() => {
      if (typeof invalidateInvoiceProductsCache === 'function') invalidateInvoiceProductsCache();
      productsScreenMode = 'list';
      productsScreenEditId = null;
      renderProductsListScreen(app);
    })
    .catch((err) => {
      console.error('خطأ في الحذف', err);
      alert('حدث خطأ في الحذف');
    });
}

function showProductBarcodeDuplicateModal(app, duplicate) {
  const existingModal = document.getElementById('barcode-duplicate-modal');
  if (existingModal) existingModal.remove();

  const modal = document.createElement('div');
  modal.id = 'barcode-duplicate-modal';
  modal.innerHTML = `
    <style>
      #barcode-duplicate-modal {
        position: fixed; inset: 0;
        background: rgba(0,0,0,0.85); z-index: 10000;
        display:flex; align-items:center; justify-content:center;
        padding:20px; font-family:inherit;
      }
      #barcode-duplicate-modal .npm-card {
        background: #fff; border-radius: 16px;
        padding: 24px; width: 100%; max-width: 400px;
        box-sizing: border-box;
      }
      #barcode-duplicate-modal .npm-header {
        font-size: 20px; font-weight: 800; color: #0002f3;
        text-align: center; margin-bottom: 8px;
      }
      #barcode-duplicate-modal .npm-barcode {
        font-size: 12px; color: #666;
        text-align: center; margin-bottom: 16px;
        direction: ltr;
      }
      #barcode-duplicate-modal .npm-actions {
        display: flex; gap: 10px; margin-top: 16px;
      }
      #barcode-duplicate-modal .npm-btn {
        flex: 1; padding: 12px; border-radius: 10px;
        font-family: inherit; font-size: 14px; font-weight: 800;
        cursor: pointer; border: none;
      }
      #barcode-duplicate-modal .npm-btn-save {
        background: #0002f3; color: #fff;
      }
      #barcode-duplicate-modal .npm-btn-cancel {
        background: #f0f0f0; color: #111;
      }
    </style>
    <div class="npm-card">
      <div class="npm-header">الباركود مسجل مسبقاً</div>
      <div class="npm-barcode">${escapeHtml(String(duplicate.barcode || ''))}</div>
      <div style="text-align:right; line-height:1.8; margin:12px 0;">
        <div><strong>اسم الصنف:</strong> ${escapeHtml(duplicate.name || '')}</div>
        <div><strong>السعر:</strong> ${formatNumber(duplicate.price)} ريال</div>
      </div>
      <div class="npm-actions">
        <button type="button" class="npm-btn npm-btn-save" id="btn-edit-duplicate">تعديل الصنف المسجل</button>
        <button type="button" class="npm-btn npm-btn-cancel" id="btn-cancel-duplicate">إلغاء</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  document.getElementById('btn-cancel-duplicate').addEventListener('click', () => modal.remove());
  document.getElementById('btn-edit-duplicate').addEventListener('click', () => {
    modal.remove();
    productsScreenMode = 'edit';
    productsScreenEditId = duplicate.id;
    const appEl = document.getElementById('app');
    renderProductFormContent(appEl, duplicate);
  });
}

function downloadProductExport(jsonText, filename) {
  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function exportProductsJson() {
  try {
    const existing = await dbGetAll('products');
    existing.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ar'));

    const payload = {
      app: 'daftar-albotris',
      format_version: 1,
      exported_at: new Date().toISOString(),
      count: existing.length,
      products: existing.map((product) => ({
        id: product.id,
        name: String(product.name || ''),
        price: Math.round(Number(product.price) || 0),
        barcode: product.barcode === null || product.barcode === undefined
          ? ''
          : String(product.barcode).trim(),
        created_at: product.created_at || null,
        updated_at: product.updated_at || null
      }))
    };

    const jsonText = JSON.stringify(payload, null, 2);
    const filename = 'daftar-albotris-products-' +
      new Date().toISOString().slice(0, 10) + '.json';
    let file = null;
    if (typeof File === 'function') {
      file = new File([jsonText], filename, { type: 'application/json' });
    }

    if (file && navigator.share && navigator.canShare) {
      try {
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: 'تصدير أصناف بقالة البوتريس',
            text: 'ملف أصناف بصيغة JSON',
            files: [file]
          });
          return;
        }
      } catch (shareError) {
        if (shareError && shareError.name === 'AbortError') return;
      }
    }

    downloadProductExport(jsonText, filename);
  } catch (err) {
    console.error('خطأ في تصدير الأصناف', err);
    alert('تعذر تصدير الأصناف');
  }
}

function normalizeImportedBarcode(value, fieldLabel) {
  if (value === undefined || value === null || value === '') return '';
  if (typeof value !== 'string') {
    throw new Error(fieldLabel + ': الباركود يجب أن يكون نصاً');
  }
  return value.trim();
}

function validateProductImportPayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('محتوى الملف غير صالح');
  }
  if (payload.app !== 'daftar-albotris') {
    throw new Error('الملف ليس ملف أصناف صادر من بقالة البوتريس');
  }
  if (payload.format_version !== 1) {
    throw new Error('إصدار صيغة الملف غير مدعوم');
  }
  if (typeof payload.exported_at !== 'string') {
    throw new Error('حقل exported_at مطلوب ويجب أن يكون تاريخاً صالحاً');
  }
  const exportedAt = new Date(payload.exported_at);
  if (!Number.isFinite(exportedAt.getTime()) || exportedAt.toISOString() !== payload.exported_at) {
    throw new Error('حقل exported_at ليس بصيغة تاريخ ISO صالحة');
  }
  if (!Array.isArray(payload.products)) {
    throw new Error('حقل products يجب أن يكون مصفوفة');
  }
  if (typeof payload.count !== 'number' || payload.count !== payload.products.length) {
    throw new Error('عدد الأصناف في الملف لا يطابق count');
  }

  const normalized = [];
  const barcodeOwners = new Map();

  payload.products.forEach((item, index) => {
    const label = 'الصنف رقم ' + (index + 1);
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new Error(label + ': بيانات الصنف غير صالحة');
    }
    if (typeof item.name !== 'string' || !item.name.trim()) {
      throw new Error(label + ': الاسم مطلوب');
    }
    if (typeof item.price !== 'number' || !Number.isFinite(item.price) || !Number.isInteger(item.price) || item.price <= 0) {
      throw new Error(label + ': السعر يجب أن يكون عدداً صحيحاً أكبر من صفر');
    }

    const barcode = normalizeImportedBarcode(item.barcode, label);
    if (barcode) {
      if (barcodeOwners.has(barcode)) {
        const firstIndex = barcodeOwners.get(barcode);
        throw new Error(
          'الباركود المكرر داخل الملف: «' + barcode + '» بين ' +
          'الصنف رقم ' + (firstIndex + 1) + ' («' + payload.products[firstIndex].name + '») و' +
          'الصنف رقم ' + (index + 1) + ' («' + item.name + '»)'
        );
      }
      barcodeOwners.set(barcode, index);
    }

    normalized.push({
      name: item.name.trim(),
      price: item.price,
      barcode: barcode
    });
  });

  return normalized;
}

function openProductImportFile(file, app) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const payload = JSON.parse(String(reader.result || ''));
      const products = validateProductImportPayload(payload);
      showProductImportPreview(app, products);
    } catch (err) {
      alert('تعذر استيراد الملف:\n' + (err && err.message ? err.message : 'JSON غير صالح'));
    }
  };
  reader.onerror = () => alert('تعذر قراءة ملف JSON');
  reader.readAsText(file);
}

function showProductImportPreview(app, importedProducts) {
  dbGetAll('products').then((existingProducts) => {
    const existingMap = new Map();
    const currentDuplicateBarcodes = new Set();

    existingProducts.forEach((product) => {
      if (product.barcode !== '' && product.barcode !== null && product.barcode !== undefined) {
        const barcode = String(product.barcode).trim();
        if (!barcode) return;
        if (!existingMap.has(barcode)) existingMap.set(barcode, []);
        existingMap.get(barcode).push(product);
      }
    });

    existingMap.forEach((matches, barcode) => {
      if (matches.length > 1) currentDuplicateBarcodes.add(barcode);
    });
    if (currentDuplicateBarcodes.size > 0) {
      const details = Array.from(currentDuplicateBarcodes).join('، ');
      alert('تعذر الاستيراد: يوجد أكثر من سجل حالي لنفس الباركود (' + details + ')');
      return;
    }

    let duplicateCount = 0;
    let newCount = 0;
    const importedBarcodes = new Set(
      importedProducts.filter((product) => product.barcode).map((product) => product.barcode)
    );
    importedProducts.forEach((product) => {
      if (!product.barcode) {
        newCount++;
      } else {
        const matches = existingMap.get(product.barcode);
        if (matches && matches.length > 1) {
          currentDuplicateBarcodes.add(product.barcode);
        } else if (matches && matches.length === 1) {
          duplicateCount++;
        } else {
          newCount++;
        }
      }
    });

    if (currentDuplicateBarcodes.size > 0) {
      const details = Array.from(currentDuplicateBarcodes).join('، ');
      alert('تعذر الاستيراد: يوجد أكثر من سجل حالي لنفس الباركود (' + details + ')');
      return;
    }

    const deleteCount = existingProducts.filter((product) => {
      const barcode = product.barcode === null || product.barcode === undefined
        ? ''
        : String(product.barcode).trim();
      return !barcode || !importedBarcodes.has(barcode);
    }).length;

    const existingModal = document.getElementById('product-import-modal');
    if (existingModal) existingModal.remove();

    const modal = document.createElement('div');
    modal.id = 'product-import-modal';
    modal.innerHTML = `
      <style>
        #product-import-modal {
          position: fixed; inset: 0;
          background: rgba(0,0,0,0.85); z-index: 10000;
          display:flex; align-items:center; justify-content:center;
          padding:20px; font-family:inherit;
        }
        #product-import-modal .npm-card {
          background: #fff; border-radius: 16px;
          padding: 24px; width: 100%; max-width: 400px;
          box-sizing: border-box;
        }
        #product-import-modal .npm-header {
          font-size: 20px; font-weight: 800; color: #0002f3;
          text-align: center; margin-bottom: 8px;
        }
        #product-import-modal .npm-actions {
          display: flex; gap: 10px; margin-top: 16px;
        }
        #product-import-modal .npm-btn {
          flex: 1; padding: 12px; border-radius: 10px;
          font-family: inherit; font-size: 14px; font-weight: 800;
          cursor: pointer; border: none;
        }
        #product-import-modal .npm-btn-save {
          background: #0002f3; color: #fff;
        }
        #product-import-modal .npm-btn-cancel {
          background: #f0f0f0; color: #111;
        }
      </style>
      <div class="npm-card">
        <div class="npm-header">معاينة استيراد الأصناف</div>
        <div style="text-align:right; line-height:1.9; margin:12px 0;">
          <div><strong>إجمالي الأصناف في الملف:</strong> ${importedProducts.length}</div>
          <div><strong>أصناف جديدة:</strong> ${newCount}</div>
          <div><strong>أصناف مكررة بحسب الباركود:</strong> ${duplicateCount}</div>
          <div id="import-delete-count" style="display:none;"><strong>أصناف ستحذف عند الاستبدال:</strong> ${deleteCount}</div>
        </div>
        <div class="form-group" style="margin-top:12px;">
          <label class="form-label">
            <input type="radio" name="import-mode" value="merge" checked>
            دمج — تحديث المكررات والإبقاء على الأصناف الحالية
          </label>
          <label class="form-label" style="margin-top:10px;">
            <input type="radio" name="import-mode" value="replace">
            استبدال — حذف الأصناف الحالية غير الموجودة في الملف
          </label>
        </div>
        <div id="import-preview-warning" style="display:none; color:#b91c1c; background:#fef2f2; padding:10px; border-radius:8px; font-size:13px; font-weight:700;">
          تحذير: الاستبدال يحذف الأصناف الحالية غير المطابقة للملف ولا يمكن التراجع عنه إلا بوجود نسخة احتياطية.
        </div>
        <div class="npm-actions">
          <button type="button" class="npm-btn npm-btn-save" id="btn-confirm-product-import">تنفيذ الاستيراد</button>
          <button type="button" class="npm-btn npm-btn-cancel" id="btn-cancel-product-import">إلغاء</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const warning = document.getElementById('import-preview-warning');
    const deleteCountEl = document.getElementById('import-delete-count');
    modal.querySelectorAll('input[name="import-mode"]').forEach((radio) => {
      radio.addEventListener('change', () => {
        warning.style.display = radio.value === 'replace' && radio.checked ? 'block' : 'none';
        deleteCountEl.style.display = radio.value === 'replace' && radio.checked ? 'block' : 'none';
      });
    });

    document.getElementById('btn-cancel-product-import').addEventListener('click', () => modal.remove());
    document.getElementById('btn-confirm-product-import').addEventListener('click', () => {
      const mode = modal.querySelector('input[name="import-mode"]:checked').value;
      if (mode === 'replace') {
        const approved = confirm(
          'تحذير حاسم: سيؤدي الاستبدال إلى حذف الأصناف الحالية غير الموجودة في الملف.\nهل تريد تأكيد الاستبدال؟'
        );
        if (!approved) return;
      }
      modal.remove();
      executeProductImport(importedProducts, mode, {
        added: newCount,
        updated: duplicateCount,
        deleted: mode === 'replace' ? deleteCount : 0
      }).then((result) => {
        if (typeof invalidateInvoiceProductsCache === 'function') invalidateInvoiceProductsCache();
        alert(
          'اكتمل الاستيراد بنجاح.\n' +
          'صنف مضاف: ' + result.added + '\n' +
          'صنف محدث: ' + result.updated + '\n' +
          'صنف محذوف: ' + result.deleted
        );
        renderProductsListScreen(app);
      }).catch((err) => {
        console.error('فشل استيراد الأصناف', err);
        alert('تعذر الاستيراد وتم إلغاء المعاملة كاملة:\n' + (err && err.message ? err.message : 'خطأ غير معروف'));
      });
    });
  }).catch((err) => {
    console.error('خطأ في معاينة الاستيراد', err);
    alert('تعذر فحص الأصناف الحالية');
  });
}

function executeProductImport(importedProducts, mode, previewCounts) {
  let added = 0;
  let updated = 0;
  let deleted = 0;

  return openDB().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction('products', 'readwrite');
    const store = tx.objectStore('products');
    const getAllRequest = store.getAll();
    let failed = false;

    getAllRequest.onerror = () => {
      failed = true;
      reject(getAllRequest.error);
      try { tx.abort(); } catch (e) {}
    };

    getAllRequest.onsuccess = () => {
      const existing = getAllRequest.result || [];
      const existingByBarcode = new Map();
      const existingDuplicateBarcodes = new Set();

      existing.forEach((product) => {
        if (product.barcode === '' || product.barcode === null || product.barcode === undefined) return;
        const barcode = String(product.barcode).trim();
        if (!barcode) return;
        if (!existingByBarcode.has(barcode)) existingByBarcode.set(barcode, []);
        existingByBarcode.get(barcode).push(product);
      });

      existingByBarcode.forEach((matches) => {
        if (matches.length > 1) existingDuplicateBarcodes.add(matches[0].barcode);
      });
      if (existingDuplicateBarcodes.size > 0) {
        const message = 'يوجد أكثر من سجل حالي لنفس الباركود: ' +
          Array.from(existingDuplicateBarcodes).join('، ');
        failed = true;
        reject(new Error(message));
        try { tx.abort(); } catch (e) {}
        return;
      }

      const now = new Date().toISOString();
      const importedBarcodes = new Set();
      let plannedAdded = 0;
      let plannedUpdated = 0;
      let plannedDeleted = 0;

      importedProducts.forEach((imported) => {
        const matches = imported.barcode ? existingByBarcode.get(imported.barcode) : null;
        if (matches && matches.length === 1) plannedUpdated++;
        else plannedAdded++;
      });

      if (mode === 'replace') {
        existing.forEach((product) => {
          const barcode = product.barcode === '' || product.barcode === null || product.barcode === undefined
            ? ''
            : String(product.barcode).trim();
          if (!barcode || !importedProducts.some((item) => item.barcode === barcode)) plannedDeleted++;
        });
      }

      if (previewCounts && (
        plannedAdded !== previewCounts.added ||
        plannedUpdated !== previewCounts.updated ||
        plannedDeleted !== previewCounts.deleted
      )) {
        failed = true;
        reject(new Error('تغيرت الأصناف منذ المعاينة؛ أعد فحص الملف قبل التنفيذ'));
        try { tx.abort(); } catch (e) {}
        return;
      }

      importedProducts.forEach((imported) => {
        if (imported.barcode) importedBarcodes.add(imported.barcode);
        const existingMatch = imported.barcode ? existingByBarcode.get(imported.barcode) : null;
        const match = existingMatch && existingMatch.length === 1 ? existingMatch[0] : null;

        if (match) {
          const updatedProduct = Object.assign({}, match, {
            name: imported.name,
            price: imported.price,
            barcode: imported.barcode,
            created_at: match.created_at,
            updated_at: now
          });
          const request = store.put(updatedProduct);
          request.onerror = () => {
            if (!failed) {
              failed = true;
              reject(request.error);
              try { tx.abort(); } catch (e) {}
            }
          };
          updated++;
        } else {
          const request = store.add({
            name: imported.name,
            price: imported.price,
            barcode: imported.barcode,
            created_at: now,
            updated_at: now
          });
          request.onerror = () => {
            if (!failed) {
              failed = true;
              reject(request.error);
              try { tx.abort(); } catch (e) {}
            }
          };
          added++;
        }
      });

      if (mode === 'replace') {
        existing.forEach((product) => {
          const barcode = product.barcode === '' || product.barcode === null || product.barcode === undefined
            ? ''
            : String(product.barcode).trim();
          const isImported = barcode ? importedBarcodes.has(barcode) : false;

          if (!isImported) {
            const request = store.delete(product.id);
            request.onerror = () => {
              if (!failed) {
                failed = true;
                reject(request.error);
                try { tx.abort(); } catch (e) {}
              }
            };
            deleted++;
          }
        });
      }
    };

    tx.oncomplete = () => {
      if (!failed) {
        resolve({ added: added, updated: updated, deleted: deleted });
      }
    };
    tx.onabort = () => {
      if (!failed) reject(tx.error || new Error('تم إلغاء المعاملة'));
    };
    tx.onerror = () => {
      if (!failed) reject(tx.error || new Error('فشلت المعاملة'));
    };
  }));
}

// ============================
// دوال مساعدة (للمسح والاقتراحات في الفواتير)
// ============================
function findProductByBarcode(barcode) {
  return dbGetAll('products').then((products) => {
    return products.find((p) => p.barcode === barcode) || null;
  });
}

function addProductQuick(barcode, name, price) {
  const now = new Date().toISOString();
  return dbAdd('products', {
    barcode: barcode,
    name: name,
    price: price,
    created_at: now,
    updated_at: now
  }).then((id) => {
    if (typeof invalidateInvoiceProductsCache === 'function') invalidateInvoiceProductsCache();
    return id;
  });
}
