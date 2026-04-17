import { createSignal, onMount, For, Show } from 'solid-js';
import { useNavigate } from '@solidjs/router';
import api from '../utils/api';
import './CatalogPage.css';

export default function CatalogPage() {
  const navigate = useNavigate();
  const [products, setProducts] = createSignal([]);
  const [suppliers, setSuppliers] = createSignal([]);
  const [categories, setCategories] = createSignal([]);
  const [loading, setLoading] = createSignal(true);
  const [cart, setCart] = createSignal([]);
  const [filterCat, setFilterCat] = createSignal('');
  const [filterSup, setFilterSup] = createSignal('');
  const [search, setSearch] = createSignal('');
  const [showCart, setShowCart] = createSignal(false);
  const [showContact, setShowContact] = createSignal(false);
  const [contactForm, setContactForm] = createSignal({ name:'', email:'', subject:'', message:'' });
  const [sending, setSending] = createSignal(false);
  const [contactSent, setContactSent] = createSignal(false);

  onMount(async () => {
    try {
      const [pRes, sRes, cRes] = await Promise.all([
        api.get('/products?is_active=true'),
        api.get('/suppliers'),
        api.get('/products/categories'),
      ]);
      setProducts(pRes.data);
      setSuppliers(sRes.data);
      setCategories(cRes.data);
    } catch (_) {}
    setLoading(false);
  });

  const filtered = () => {
    let list = products();
    if (filterCat()) list = list.filter(p => p.category === filterCat());
    if (filterSup()) list = list.filter(p => p.supplier_id === filterSup());
    const q = search().toLowerCase();
    if (q) list = list.filter(p => p.name.toLowerCase().includes(q) || (p.sku||'').toLowerCase().includes(q));
    return list;
  };

  const getCartItem = (id) => cart().find(i => i.product_id === id);
  const cartTotal = () => cart().reduce((s, i) => s + i.unit_price * i.quantity, 0);
  const cartCount = () => cart().reduce((s, i) => s + i.quantity, 0);

  const addToCart = (product) => {
    const existing = getCartItem(product.id);
    if (existing) {
      setCart(c => c.map(i => i.product_id === product.id ? { ...i, quantity: i.quantity + product.moq } : i));
    } else {
      setCart(c => [...c, {
        product_id: product.id,
        name: product.name,
        supplier_id: product.supplier_id,
        supplier_name: product.supplier_name,
        unit_price: parseFloat(product.unit_price),
        unit: product.unit,
        moq: product.moq,
        quantity: product.moq,
      }]);
    }
  };

  const updateQty = (id, qty) => {
    const item = getCartItem(id);
    if (qty < item.moq) return;
    setCart(c => c.map(i => i.product_id === id ? { ...i, quantity: qty } : i));
  };

  const removeFromCart = (id) => setCart(c => c.filter(i => i.product_id !== id));

  const placeOrder = () => {
    const token = localStorage.getItem('token');
    if (!token) {
      if (confirm('You need to log in to place orders. Go to login page?')) navigate('/login');
      return;
    }
    navigate('/orders');
  };

  const sendContact = async (e) => {
    e.preventDefault();
    setSending(true);
    // Simulate send
    await new Promise(r => setTimeout(r, 1000));
    setContactSent(true);
    setSending(false);
  };

  const fmt = n => parseFloat(n||0).toFixed(2);

  return (
    <div class="catalog-page">
      {/* Header */}
      <header class="catalog-header">
        <div class="catalog-header-inner">
          <div class="catalog-logo">
            <span>⬡</span> VendorMgmt Catalog
          </div>
          <div style="display:flex;gap:12px;align-items:center">
            <button class="btn-ghost" onClick={() => setShowContact(true)}>📩 Contact</button>
            <button class="cart-btn" onClick={() => setShowCart(true)}>
              🛒 Cart
              {cartCount() > 0 && <span class="cart-badge">{cartCount()}</span>}
            </button>
            <button class="btn-primary" onClick={() => navigate('/login')}>Sign In</button>
          </div>
        </div>
      </header>

      <div class="catalog-hero">
        <h1>Product &amp; Service Catalog</h1>
        <p>Browse our suppliers' products and services. Log in to place orders.</p>
      </div>

      {/* Filters */}
      <div class="catalog-filters">
        <input placeholder="🔍 Search products..." value={search()} onInput={e => setSearch(e.target.value)} style="max-width:280px" />
        <select value={filterCat()} onInput={e => setFilterCat(e.target.value)}>
          <option value="">All categories</option>
          <For each={categories()}>{c => <option value={c}>{c}</option>}</For>
        </select>
        <select value={filterSup()} onInput={e => setFilterSup(e.target.value)}>
          <option value="">All suppliers</option>
          <For each={suppliers()}>{s => <option value={s.id}>{s.name}</option>}</For>
        </select>
      </div>

      {/* Products grid */}
      {loading()
        ? <div class="loading-center" style="padding:80px"><div class="spinner"/><span>Loading catalog...</span></div>
        : (
          <div class="catalog-grid">
            {filtered().length === 0
              ? <div class="empty-state" style="grid-column:1/-1"><div class="empty-state-icon">📦</div><div class="empty-state-title">No products found</div></div>
              : <For each={filtered()}>
                {p => {
                  const cartItem = () => getCartItem(p.id);
                  return (
                    <div class="product-card">
                      <div class="product-img">
                        <span style="font-size:40px">📦</span>
                      </div>
                      <div class="product-body">
                        <div class="product-supplier">{p.supplier_name}</div>
                        <h3 class="product-name">{p.name}</h3>
                        {p.sku && <div class="product-sku">SKU: {p.sku}</div>}
                        {p.description && <p class="product-desc">{p.description}</p>}
                        <div class="product-category">{p.category}</div>
                        <div class="product-footer">
                          <div>
                            <div class="product-price">RM {fmt(p.unit_price)}<span class="product-unit">/{p.unit}</span></div>
                            <div class="product-moq">MOQ: {p.moq} {p.unit}</div>
                          </div>
                          {cartItem()
                            ? (
                              <div class="qty-control">
                                <button onClick={() => updateQty(p.id, cartItem().quantity - p.moq)}>−</button>
                                <span>{cartItem().quantity}</span>
                                <button onClick={() => updateQty(p.id, cartItem().quantity + p.moq)}>+</button>
                                <button class="remove-btn" onClick={() => removeFromCart(p.id)}>✕</button>
                              </div>
                            )
                            : (
                              <button class="btn-primary btn-sm" onClick={() => addToCart(p)}>+ Add</button>
                            )
                          }
                        </div>
                      </div>
                    </div>
                  );
                }}
              </For>
            }
          </div>
        )
      }

      {/* Cart sidebar */}
      <Show when={showCart()}>
        <div class="modal-overlay" onClick={() => setShowCart(false)}>
          <div class="cart-panel" onClick={e => e.stopPropagation()}>
            <div class="modal-header">
              <h2 class="modal-title">🛒 Your Cart ({cartCount()} items)</h2>
              <button class="btn-ghost" onClick={() => setShowCart(false)}>✕</button>
            </div>
            {cart().length === 0
              ? <div class="empty-state"><div class="empty-state-icon">🛒</div><div class="empty-state-title">Cart is empty</div></div>
              : (
                <>
                  <div class="cart-items">
                    <For each={cart()}>
                      {item => (
                        <div class="cart-item">
                          <div class="cart-item-info">
                            <div class="cart-item-name">{item.name}</div>
                            <div class="cart-item-sup">{item.supplier_name}</div>
                            <div class="cart-item-moq">MOQ: {item.moq}</div>
                          </div>
                          <div class="cart-item-right">
                            <div class="qty-control sm">
                              <button onClick={() => updateQty(item.product_id, item.quantity - item.moq)}>−</button>
                              <span>{item.quantity}</span>
                              <button onClick={() => updateQty(item.product_id, item.quantity + item.moq)}>+</button>
                            </div>
                            <div class="cart-item-price">RM {fmt(item.unit_price * item.quantity)}</div>
                            <button class="btn-ghost btn-sm" onClick={() => removeFromCart(item.product_id)}>✕</button>
                          </div>
                        </div>
                      )}
                    </For>
                  </div>
                  <div class="cart-footer">
                    <div class="cart-total">
                      <span>Total:</span>
                      <span class="font-mono">RM {fmt(cartTotal())}</span>
                    </div>
                    <button class="btn-primary w-full btn-lg" onClick={placeOrder}>
                      Place Order →
                    </button>
                    <p style="font-size:12px;color:var(--text3);text-align:center;margin-top:8px">
                      Login required to complete order
                    </p>
                  </div>
                </>
              )
            }
          </div>
        </div>
      </Show>

      {/* Contact Modal */}
      <Show when={showContact()}>
        <div class="modal-overlay" onClick={() => setShowContact(false)}>
          <div class="modal" onClick={e => e.stopPropagation()}>
            <div class="modal-header">
              <h2 class="modal-title">📩 Contact Us</h2>
              <button class="btn-ghost" onClick={() => setShowContact(false)}>✕</button>
            </div>
            {contactSent()
              ? (
                <div class="empty-state">
                  <div class="empty-state-icon">✅</div>
                  <div class="empty-state-title">Message sent!</div>
                  <div class="empty-state-sub">We'll get back to you shortly.</div>
                </div>
              )
              : (
                <form onSubmit={sendContact}>
                  <div class="form-row" style="margin-bottom:14px">
                    <div class="form-group">
                      <label class="form-label">Your Name *</label>
                      <input required value={contactForm().name} onInput={e => setContactForm(f => ({...f, name: e.target.value}))} />
                    </div>
                    <div class="form-group">
                      <label class="form-label">Email *</label>
                      <input type="email" required value={contactForm().email} onInput={e => setContactForm(f => ({...f, email: e.target.value}))} />
                    </div>
                  </div>
                  <div class="form-group" style="margin-bottom:14px">
                    <label class="form-label">Subject</label>
                    <input value={contactForm().subject} onInput={e => setContactForm(f => ({...f, subject: e.target.value}))} />
                  </div>
                  <div class="form-group" style="margin-bottom:20px">
                    <label class="form-label">Message *</label>
                    <textarea rows="5" required value={contactForm().message} onInput={e => setContactForm(f => ({...f, message: e.target.value}))} />
                  </div>
                  <button type="submit" class="btn-primary w-full" disabled={sending()}>
                    {sending() ? <><span class="spinner"/> Sending...</> : '📤 Send Message'}
                  </button>
                </form>
              )
            }
          </div>
        </div>
      </Show>
    </div>
  );
}
