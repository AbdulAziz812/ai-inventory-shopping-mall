import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createClient } from '@supabase/supabase-js';
import './styles.css';
import './assistant-response.css';
import './staff.css';
import './landing.css';

const api = import.meta.env.VITE_API_URL || 'http://localhost:8000';
const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL || 'https://placeholder.supabase.co',
  import.meta.env.VITE_SUPABASE_ANON_KEY || 'placeholder'
);

function Login({ onSignedIn, onBack }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [selectedRole, setSelectedRole] = useState('staff');
  const [error, setError] = useState('');

  const submit = async e => {
    e.preventDefault();
    setError('');

    const { data, error: authError } =
      await supabase.auth.signInWithPassword({ email, password });

    if (authError) return setError(authError.message);

    const r = await fetch(`${api}/api/me`, {
      headers: {
        Authorization: `Bearer ${data.session.access_token}`,
      },
    });

    const p = await r.json();

    if (!r.ok) {
      await supabase.auth.signOut();
      return setError(p.detail || 'Account is inactive or has no profile.');
    }

    if (p.role !== selectedRole) {
      await supabase.auth.signOut();
      return setError(`This account is registered as ${p.role}.`);
    }

    onSignedIn(data.session, p);
  };

  return (
    <main className="login">
      <section className="login-card">
        {onBack && <button className="back-link" type="button" onClick={onBack}>← Back to overview</button>}
        <div className="brand-mark">S</div>
        <p className="eyebrow">Nowshera Shopping Mall</p>
        <h1>Welcome back</h1>
        <p className="muted">Sign in to manage your inventory workspace.</p>

        <form onSubmit={submit}>
          <label>
            Role
            <select
              value={selectedRole}
              onChange={e => setSelectedRole(e.target.value)}
            >
              <option value="manager">Manager</option>
              <option value="staff">Staff</option>
            </select>
          </label>

          <label>
            Email
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
            />
          </label>

          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
            />
          </label>

          <button className="primary full-width">
            Sign in <span>→</span>
          </button>
        </form>

        {error && <p className="error">{error}</p>}
      </section>
    </main>
  );
}

function LandingPage({ onSignedIn }) {
  const [showLogin, setShowLogin] = useState(false);

  if (showLogin) {
    return <Login onSignedIn={onSignedIn} onBack={() => setShowLogin(false)} />;
  }

  return (
    <main className="landing-page">
      <nav className="landing-nav">
        <div className="landing-brand">
          <span className="brand-mark">S</span>
          <span><strong>StockSense</strong><small>Nowshera Shopping Mall</small></span>
        </div>
        <button className="landing-login" onClick={() => setShowLogin(true)}>Staff sign in <span>→</span></button>
      </nav>

      <section className="landing-hero">
        <div className="hero-copy">
          <p className="eyebrow">Smarter stock. Smoother days.</p>
          <h1>Know what’s on the shelf before your customers ask.</h1>
          <p className="hero-lede">
            StockSense gives Nowshera Shopping Mall one clear view of inventory,
            stock movements, approvals, and the products that need attention.
          </p>
          <div className="hero-actions">
            <button className="primary hero-cta" onClick={() => setShowLogin(true)}>Open workspace <span>→</span></button>
            <a href="#features" className="quiet-link">Explore the platform ↓</a>
          </div>
          <div className="hero-proof"><span>●</span> Live inventory visibility <span>●</span> Audited movements <span>●</span> Role-based access</div>
        </div>

        <div className="hero-visual" aria-label="StockSense inventory overview illustration">
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
          <div className="floating-card card-stock"><span className="card-icon green">↗</span><small>Units in stock</small><strong>12,480</strong><em>+8.4% this month</em></div>
          <div className="floating-card card-alert"><span className="card-icon orange">!</span><small>Needs attention</small><strong>08 items</strong><em>Review low stock</em></div>
          <div className="hero-dashboard-card">
            <div className="mini-window-bar"><i /><i /><i /><span>Inventory pulse</span></div>
            <div className="pulse-title"><div><small>Today’s overview</small><strong>Everything in one place</strong></div><b>LIVE</b></div>
            <div className="pulse-chart"><span /><span /><span /><span /><span /><span /><span /></div>
            <div className="pulse-rows"><div><b>Rice 5kg</b><small>Healthy stock</small><em className="ok-dot" /></div><div><b>Cooking Oil</b><small>Reorder soon</small><em className="warn-dot" /></div><div><b>Milk Powder</b><small>Movement recorded</small><em className="blue-dot" /></div></div>
          </div>
        </div>
      </section>

      <section className="landing-stats"><div><strong>01</strong><span>Trusted stock records</span></div><div><strong>24/7</strong><span>Visibility for every shift</span></div><div><strong>100%</strong><span>Traceable movement history</span></div></section>

      <section className="landing-features" id="features">
        <div className="section-intro"><p className="eyebrow">Built for the floor and the office</p><h2>Less guesswork. More control.</h2><p>StockSense connects the everyday actions of staff with the decisions managers need to make.</p></div>
        <div className="feature-grid">
          <article><span className="feature-number">01</span><h3>Inventory clarity</h3><p>See quantities, reorder levels, prices, and product details without searching through spreadsheets.</p></article>
          <article><span className="feature-number">02</span><h3>Accountable movements</h3><p>Every arrival, sale, return, and adjustment records who changed what, when, and why.</p></article>
          <article><span className="feature-number">03</span><h3>Timely reminders</h3><p>Low-stock alerts surface early, with urgency, reorder guidance, and a clear resolution trail.</p></article>
        </div>
      </section>

      <footer className="landing-footer"><span>StockSense</span><span>Inventory intelligence for Nowshera Shopping Mall</span><button onClick={() => setShowLogin(true)}>Sign in →</button></footer>
    </main>
  );
}

function InventoryTable({ rows, role }) {
  if (!rows.length) {
    return (
      <div className="empty-state">
        <p>No inventory records found.</p>
      </div>
    );
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Product</th>
            <th>SKU</th>
            <th>Stock</th>
            <th>Reorder</th>
            {role === 'manager' && (
              <>
                <th>Cost</th>
                <th>Sell price</th>
              </>
            )}
          </tr>
        </thead>

        <tbody>
          {rows.map(row => {
            const q =
              row.inventory?.quantity ??
              row.inventory?.[0]?.quantity ??
              0;

            return (
              <tr key={row.id}>
                <td>
                  <span className="product-dot">
                    {row.name?.slice(0, 1)}
                  </span>
                  {row.name}
                </td>
                <td>{row.sku}</td>
                <td className={q <= row.reorder_level ? 'low-stock' : 'stock-ok'}>
                  {q} {row.unit}
                </td>
                <td>{row.reorder_level}</td>

                {role === 'manager' && (
                  <>
                    <td>{row.cost_price}</td>
                    <td>{row.selling_price}</td>
                  </>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function HistoryTable({ rows }) {
  if (!rows.length) {
    return (
      <div className="empty-state">
        <p>No activity recorded today.</p>
      </div>
    );
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Time</th>
            <th>Product</th>
            <th>Action</th>
            <th>Qty</th>
            <th>Source</th>
            <th>User</th>
            <th>Reason</th>
          </tr>
        </thead>

        <tbody>
          {rows.map(row => (
            <tr key={row.id}>
              <td>
                {new Date(row.created_at).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </td>
              <td>{row.products?.name || 'Unknown'}</td>
              <td>{row.movement_type.replace('_', ' ')}</td>
              <td>{row.quantity}</td>
              <td>{row.source}</td>
              <td>{row.profiles?.full_name || 'Unknown'}</td>
              <td>{row.reason}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function AuditTable({ rows }) {
  if (!rows.length) {
    return (
      <div className="empty-state">
        <p>No audit activity recorded yet.</p>
      </div>
    );
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Time</th>
            <th>Action</th>
            <th>Entity</th>
            <th>Actor</th>
            <th>Details</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(row => (
            <tr key={row.id}>
              <td>{new Date(row.created_at).toLocaleString()}</td>
              <td>{row.action.replaceAll('_', ' ')}</td>
              <td>{row.entity_type.replaceAll('_', ' ')}</td>
              <td>{row.profiles?.full_name || 'Unknown'}</td>
              <td>
                {row.metadata && Object.keys(row.metadata).length
                  ? JSON.stringify(row.metadata)
                  : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MovementForm({ rows, headers, onSaved }) {
  const [form, setForm] = useState({
    product_id: '',
    movement_type: 'stock_in',
    quantity: 1,
    reason: '',
  });

  const [message, setMessage] = useState('');

  const submit = async e => {
    e.preventDefault();
    setMessage('Saving movement...');

    const r = await fetch(`${api}/api/movements`, {
      method: 'POST',
      headers: {
        ...headers(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        ...form,
        quantity: Number(form.quantity),
        source: 'form',
      }),
    });

    const d = await r.json();

    if (!r.ok) {
      return setMessage(d.detail || 'Movement rejected.');
    }

    setMessage(
      `Saved. Stock changed from ${d.before_quantity} to ${d.after_quantity}.`
    );

    setForm({
      ...form,
      quantity: 1,
      reason: '',
    });

    onSaved();
  };

  return (
    <section className="panel form-panel">
      <h2>Record stock movement</h2>
      <p className="muted">
        Manual entry remains available when the AI Agent is unavailable.
      </p>

      <form onSubmit={submit}>
        <label>
          Product
          <select
            value={form.product_id}
            onChange={e =>
              setForm({
                ...form,
                product_id: e.target.value,
              })
            }
            required
          >
            <option value="">Select product</option>
            {rows.map(row => (
              <option value={row.id} key={row.id}>
                {row.name} ({row.sku})
              </option>
            ))}
          </select>
        </label>

        <label>
          Movement type
          <select
            value={form.movement_type}
            onChange={e =>
              setForm({
                ...form,
                movement_type: e.target.value,
              })
            }
          >
            <option value="stock_in">Add stock</option>
            <option value="sale">Record sold stock</option>
            <option value="damage">Record damaged stock</option>
            <option value="return">Record return</option>
            <option value="adjustment">Adjustment</option>
          </select>
        </label>

        <label>
          Quantity
          <input
            type="number"
            min="1"
            value={form.quantity}
            onChange={e =>
              setForm({
                ...form,
                quantity: e.target.value,
              })
            }
            required
          />
        </label>

        <label>
          Reason
          <input
            value={form.reason}
            onChange={e =>
              setForm({
                ...form,
                reason: e.target.value,
              })
            }
            required
          />
        </label>

        <button className="primary">Save movement</button>
      </form>

      <p role="status">{message}</p>
    </section>
  );
}

function NewProductForm({ headers, onSaved, onCancel, categories, suppliers }) {
  const [form, setForm] = useState({
    name: '',
    sku: '',
    unit: 'piece',
    category_id: null,
    supplier_id: null,
    cost_price: '',
    selling_price: '',
    reorder_level: 0,
    initial_quantity: 0,
    reason: '',
  });
  const [message, setMessage] = useState('');

  const submit = async e => {
    e.preventDefault();
    setMessage('Creating product...');

    const r = await fetch(`${api}/api/products`, {
      method: 'POST',
      headers: {
        ...headers(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        ...form,
        cost_price: Number(form.cost_price),
        selling_price: Number(form.selling_price),
        reorder_level: Number(form.reorder_level),
        initial_quantity: Number(form.initial_quantity),
      }),
    });
    const data = await r.json();

    if (!r.ok) {
      setMessage(data.detail || 'Product could not be created.');
      return;
    }

    setMessage('Product created and opening stock recorded.');
    await onSaved();
    onCancel();
  };

  return (
    <section className="panel form-panel inventory-panel">
      <div className="panel-title">
        <h2>Add new product</h2>
        <button className="signout" type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
      <p className="muted">
        The opening quantity will be recorded as the first stock-in movement.
      </p>

      <form onSubmit={submit}>
        <label>
          Product name
          <input
            value={form.name}
            onChange={e => setForm({ ...form, name: e.target.value })}
            required
          />
        </label>

        <label>
          SKU
          <input
            value={form.sku}
            onChange={e => setForm({ ...form, sku: e.target.value.toUpperCase() })}
            required
          />
        </label>

        <label>
          Unit
          <input
            value={form.unit}
            onChange={e => setForm({ ...form, unit: e.target.value })}
            required
          />
        </label>

        <label>
          Category
          <select value={form.category_id || ''} onChange={e => setForm({ ...form, category_id: e.target.value || null })}>
            <option value="">No category</option>
            {categories.map(category => <option value={category.id} key={category.id}>{category.name}</option>)}
          </select>
        </label>

        <label>
          Supplier
          <select value={form.supplier_id || ''} onChange={e => setForm({ ...form, supplier_id: e.target.value || null })}>
            <option value="">No supplier</option>
            {suppliers.map(supplier => <option value={supplier.id} key={supplier.id}>{supplier.name}</option>)}
          </select>
        </label>

        <label>
          Cost price
          <input
            type="number"
            min="0"
            step="0.01"
            value={form.cost_price}
            onChange={e => setForm({ ...form, cost_price: e.target.value })}
            required
          />
        </label>

        <label>
          Selling price
          <input
            type="number"
            min="0"
            step="0.01"
            value={form.selling_price}
            onChange={e => setForm({ ...form, selling_price: e.target.value })}
            required
          />
        </label>

        <label>
          Reorder level
          <input
            type="number"
            min="0"
            value={form.reorder_level}
            onChange={e => setForm({ ...form, reorder_level: e.target.value })}
            required
          />
        </label>

        <label>
          Opening quantity
          <input
            type="number"
            min="0"
            value={form.initial_quantity}
            onChange={e => setForm({ ...form, initial_quantity: e.target.value })}
            required
          />
        </label>

        <label>
          Reason or purchase reference
          <input
            value={form.reason}
            onChange={e => setForm({ ...form, reason: e.target.value })}
            placeholder="e.g. Initial catalog setup"
            required
          />
        </label>

        <button className="primary">Create product</button>
      </form>

      {message && <p role="status">{message}</p>}
    </section>
  );
}

function CatalogSection({ headers, categories, suppliers, onChanged }) {
  const [categoryName, setCategoryName] = useState('');
  const [categoryDescription, setCategoryDescription] = useState('');
  const [supplier, setSupplier] = useState({ name: '', phone: '', email: '', address: '' });
  const [message, setMessage] = useState('');

  const createCategory = async e => {
    e.preventDefault();
    const r = await fetch(`${api}/api/categories`, {
      method: 'POST',
      headers: { ...headers(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: categoryName, description: categoryDescription || null }),
    });
    const data = await r.json();
    if (!r.ok) return setMessage(data.detail || 'Category could not be created.');
    setCategoryName('');
    setCategoryDescription('');
    setMessage('Category created.');
    onChanged();
  };

  const createSupplier = async e => {
    e.preventDefault();
    const r = await fetch(`${api}/api/suppliers`, {
      method: 'POST',
      headers: { ...headers(), 'Content-Type': 'application/json' },
      body: JSON.stringify(supplier),
    });
    const data = await r.json();
    if (!r.ok) return setMessage(data.detail || 'Supplier could not be created.');
    setSupplier({ name: '', phone: '', email: '', address: '' });
    setMessage('Supplier created.');
    onChanged();
  };

  return (
    <>
      <section className="catalog-grid">
        <section className="panel form-panel">
          <h2>Categories</h2>
          <p className="muted">Organize products for easier filtering and reporting.</p>
          <form onSubmit={createCategory}>
            <label>Name<input value={categoryName} onChange={e => setCategoryName(e.target.value)} required /></label>
            <label>Description<input value={categoryDescription} onChange={e => setCategoryDescription(e.target.value)} /></label>
            <button className="primary">Add category</button>
          </form>
          <div className="catalog-list">{categories.map(item => <div key={item.id}><strong>{item.name}</strong><small>{item.description || 'No description'}</small></div>)}</div>
        </section>

        <section className="panel form-panel">
          <h2>Suppliers</h2>
          <p className="muted">Keep supplier contact details available when products are added.</p>
          <form onSubmit={createSupplier}>
            <label>Name<input value={supplier.name} onChange={e => setSupplier({ ...supplier, name: e.target.value })} required /></label>
            <label>Phone<input value={supplier.phone} onChange={e => setSupplier({ ...supplier, phone: e.target.value })} /></label>
            <label>Email<input type="email" value={supplier.email} onChange={e => setSupplier({ ...supplier, email: e.target.value })} /></label>
            <label>Address<input value={supplier.address} onChange={e => setSupplier({ ...supplier, address: e.target.value })} /></label>
            <button className="primary">Add supplier</button>
          </form>
          <div className="catalog-list">{suppliers.map(item => <div key={item.id}><strong>{item.name}</strong><small>{item.phone || item.email || 'No contact details'}</small></div>)}</div>
        </section>
      </section>
      {message && <p role="status">{message}</p>}
    </>
  );
}

function StaffSection({ headers, rows, setRows }) {
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const [form, setForm] = useState({
    email: '',
    full_name: '',
    initial_password: '',
  });
  const [message, setMessage] = useState('');

  const open = async row => {
    setSelected(row.id);

    const r = await fetch(`${api}/api/staff/${row.id}`, {
      headers: headers(),
    });

    setDetail(r.ok ? await r.json() : null);
  };

  const create = async e => {
    e.preventDefault();
    setMessage('Creating staff account...');

    const r = await fetch(`${api}/api/staff`, {
      method: 'POST',
      headers: {
        ...headers(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(form),
    });

    const d = await r.json();

    setMessage(d.message || d.detail || 'Could not create account.');

    if (r.ok) {
      setForm({
        email: '',
        full_name: '',
        initial_password: '',
      });

      setRows(current => [d.profile, ...current]);
    }
  };

  return (
    <section className="staff-layout">
      <article className="panel form-panel">
        <h2>Create staff account</h2>
        <p className="muted">
          Share the initial password securely. Staff can change it in Settings.
        </p>

        <form onSubmit={create}>
          <label>
            Full name
            <input
              value={form.full_name}
              onChange={e =>
                setForm({
                  ...form,
                  full_name: e.target.value,
                })
              }
              required
            />
          </label>

          <label>
            Email
            <input
              type="email"
              value={form.email}
              onChange={e =>
                setForm({
                  ...form,
                  email: e.target.value,
                })
              }
              required
            />
          </label>

          <label>
            Initial password
            <input
              type="password"
              minLength="8"
              value={form.initial_password}
              onChange={e =>
                setForm({
                  ...form,
                  initial_password: e.target.value,
                })
              }
              required
            />
          </label>

          <button className="primary">Create staff</button>
        </form>

        <p role="status">{message}</p>

        <h2 className="section-title">Staff accounts</h2>

        <div className="staff-list">
          {rows.map(row => (
            <button
              className={selected === row.id ? 'staff-row selected' : 'staff-row'}
              key={row.id}
              onClick={() => open(row)}
            >
              <span className="user-avatar">
                {row.full_name?.slice(0, 1)}
              </span>
              <span>
                <strong>{row.full_name}</strong>
                <small>
                  {row.is_active ? 'Active' : 'Inactive'} · Click to view details
                </small>
              </span>
              <b>→</b>
            </button>
          ))}
        </div>
      </article>

      <article className="panel staff-detail">
        <h2>Staff details</h2>

        {!detail ? (
          <div className="empty-state">
            <p>Select a staff member</p>
            <small>View account details and recent activity.</small>
          </div>
        ) : (
          <>
            <div className="detail-header">
              <span className="user-avatar large">
                {detail.profile.full_name?.slice(0, 1)}
              </span>

              <div>
                <h3>{detail.profile.full_name}</h3>
                <p>{detail.email || 'Email unavailable'}</p>
              </div>
            </div>

            <div className="detail-grid">
              <div>
                <small>Status</small>
                <strong>
                  {detail.profile.is_active ? 'Active' : 'Inactive'}
                </strong>
              </div>

              <div>
                <small>Created</small>
                <strong>
                  {new Date(
                    detail.profile.created_at
                  ).toLocaleDateString()}
                </strong>
              </div>

              <div>
                <small>Last login</small>
                <strong>
                  {detail.last_login
                    ? new Date(detail.last_login).toLocaleDateString()
                    : 'Not available'}
                </strong>
              </div>
            </div>

            <h3>Recent movements</h3>
            <HistoryTable rows={detail.recent_movements} />
          </>
        )}
      </article>
    </section>
  );
}

function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [view, setView] = useState('dashboard');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState('');
  const [aiConversations, setAiConversations] = useState([]);
  const [aiConversationId, setAiConversationId] = useState(null);
  const [aiMessages, setAiMessages] = useState([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [inventory, setInventory] = useState([]);
  const [history, setHistory] = useState([]);
  const [audit, setAudit] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [alertHistory, setAlertHistory] = useState([]);
  const [proposals, setProposals] = useState([]);
  const [staffRows, setStaffRows] = useState([]);
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [report, setReport] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState('');
  const [reportDates, setReportDates] = useState({ date_from: '', date_to: '' });
  const [addingProduct, setAddingProduct] = useState(false);
  const [search, setSearch] = useState('');
  const [password, setPassword] = useState({
    new_password: '',
    confirm_password: '',
  });

  const headers = () => ({
    Authorization: `Bearer ${session.access_token}`,
  });

  const todayInAppTimezone = () => {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Karachi',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
    return `${values.year}-${values.month}-${values.day}`;
  };

  const refresh = async () => {
    const requests = [
      fetch(`${api}/api/inventory`, { headers: headers() }),
      fetch(`${api}/api/history?date=${todayInAppTimezone()}`, { headers: headers() }),
      fetch(`${api}/api/proposals/pending`, { headers: headers() }),
      fetch(`${api}/api/audit`, { headers: headers() }),
    ];
    if (profile?.role === 'manager') {
      requests.push(fetch(`${api}/api/alerts`, { headers: headers() }));
      requests.push(fetch(`${api}/api/alerts/history`, { headers: headers() }));
    }
    const [i, h, p, a, al, ah] = await Promise.all(requests);

    if (i.ok) setInventory(await i.json());
    if (h.ok) setHistory((await h.json()).records);
    if (p.ok) setProposals(await p.json());
    if (a.ok) setAudit(await a.json());
    if (al?.ok) setAlerts(await al.json());
    if (ah?.ok) setAlertHistory(await ah.json());
  };

  const loadReport = async (dates = reportDates) => {
    if (profile?.role !== 'manager') return;
    setReportLoading(true);
    setReportError('');
    const params = new URLSearchParams();
    if (dates.date_from) params.set('date_from', dates.date_from);
    if (dates.date_to) params.set('date_to', dates.date_to);
    const r = await fetch(`${api}/api/reports/summary?${params}`, { headers: headers() });
    const data = await r.json();
    if (!r.ok) setReportError(data.detail || 'Could not load report.');
    else {
      setReport(data);
      setReportDates({ date_from: data.date_from, date_to: data.date_to });
    }
    setReportLoading(false);
  };

  const loadAiHistory = async () => {
    const r = await fetch(`${api}/api/ai/history`, { headers: headers() });
    if (!r.ok) return;
    const data = await r.json();
    setAiConversations(data);
    const active = data.find(item => !item.ended_at);
    if (active) {
      setAiConversationId(active.id);
      setAiMessages(active.messages || []);
    } else {
      setAiConversationId(null);
      setAiMessages([]);
    }
  };

  const loadCatalog = async () => {
    if (profile?.role !== 'manager') return;
    const [categoryResponse, supplierResponse] = await Promise.all([
      fetch(`${api}/api/categories`, { headers: headers() }),
      fetch(`${api}/api/suppliers`, { headers: headers() }),
    ]);
    if (categoryResponse.ok) setCategories(await categoryResponse.json());
    if (supplierResponse.ok) setSuppliers(await supplierResponse.json());
  };

  useEffect(() => {
    let active = true;

    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!active || !data.session) return;

        const r = await fetch(`${api}/api/me`, {
          headers: {
            Authorization: `Bearer ${data.session.access_token}`,
          },
        });

        if (r.ok) {
          setSession(data.session);
          setProfile(await r.json());
        }
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!nextSession) {
        setSession(null);
        setProfile(null);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (session) refresh();
  }, [session, profile]);

  useEffect(() => {
    if (!session || profile?.role !== 'manager') return undefined;
    const timer = window.setInterval(() => refresh(), 60000);
    return () => window.clearInterval(timer);
  }, [session, profile]);

  useEffect(() => {
    if (profile?.role === 'manager' && view === 'staff') {
      fetch(`${api}/api/staff`, {
        headers: headers(),
      })
        .then(r => (r.ok ? r.json() : []))
        .then(setStaffRows);
    }
  }, [profile, view]);

  useEffect(() => {
    if (profile?.role === 'manager' && view === 'reports') loadReport();
  }, [profile, view]);

  useEffect(() => {
    if (session && view === 'ai') loadAiHistory();
  }, [session, profile, view]);

  useEffect(() => {
    if (profile?.role === 'manager' && (view === 'catalog' || view === 'movement')) loadCatalog();
  }, [profile, view]);

  const filtered = useMemo(
    () =>
      inventory.filter(r =>
        `${r.name} ${r.sku}`.toLowerCase().includes(search.toLowerCase())
      ),
    [inventory, search]
  );

  if (authLoading) {
    return (
      <main className="login">
        <section className="login-card">
          <p className="muted">Restoring session...</p>
        </section>
      </main>
    );
  }

  if (!session || !profile) {
    return (
      <LandingPage
        onSignedIn={(s, p) => {
          setSession(s);
          setProfile(p);
        }}
      />
    );
  }

  const role = profile.role;

  const quantities = inventory.map(
    r => r.inventory?.quantity ?? r.inventory?.[0]?.quantity ?? 0
  );

  const total = quantities.reduce((a, b) => a + b, 0);

  const low = inventory.filter(
    r =>
      (r.inventory?.quantity ?? r.inventory?.[0]?.quantity ?? 0) <=
      r.reorder_level
  );

  const outOfStock = inventory.filter(
    r => (r.inventory?.quantity ?? r.inventory?.[0]?.quantity ?? 0) === 0
  );

  const alertUrgency = item => {
    if (item.quantity_at_alert === 0) return 'Critical';
    if (item.quantity_at_alert <= item.threshold_at_alert / 2) return 'High';
    return 'Normal';
  };

  const suggestedReorder = item =>
    Math.max(item.threshold_at_alert * 2 - item.quantity_at_alert, 1);

  const nav =
    role === 'manager'
      ? [
          'dashboard',
          'alerts',
          'inventory',
          'catalog',
          'movement',
          'reports',
          'staff',
          'approvals',
          'audit',
          'settings',
        ]
      : ['dashboard', 'stock', 'movement', 'approvals', 'audit', 'settings'];

  const decide = async (p, action) => {
    const r = await fetch(`${api}/api/proposals/${p.id}/${action}`, {
      method: 'POST',
      headers: {
        ...headers(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(
        action === 'confirm'
          ? {}
          : { reason: 'Rejected by authorized user' }
      ),
    });

    if (!r.ok) {
      alert((await r.json()).detail || 'Could not update proposal');
    }

    await refresh();
  };

  const updateAlert = async (alertId, status) => {
    const r = await fetch(`${api}/api/alerts/${alertId}`, {
      method: 'PATCH',
      headers: { ...headers(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (!r.ok) alert((await r.json()).detail || 'Could not update alert');
    await refresh();
  };

  const changePassword = async e => {
    e.preventDefault();

    const r = await fetch(`${api}/api/account/password`, {
      method: 'POST',
      headers: {
        ...headers(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(password),
    });

    const d = await r.json();

    setStatus(d.message || d.detail || 'Could not update password.');

    if (r.ok) {
      setPassword({
        new_password: '',
        confirm_password: '',
      });
    }
  };

  const ask = async () => {
    const text = message.trim();
    if (!text || aiLoading) return;
    setAiLoading(true);
    setAiMessages(previous => [...previous, { id: `local-user-${Date.now()}`, sender_type: 'user', content: text, created_at: new Date().toISOString() }]);
    setMessage('');

    try {
      const r = await fetch(`${api}/api/ai/chat`, {
        method: 'POST',
        headers: { ...headers(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, conversation_id: aiConversationId }),
      });
      const d = await r.json();
      const answer = d.answer || d.detail || 'Assistant unavailable.';
      setStatus(answer);
      setAiMessages(previous => [...previous, { id: `local-assistant-${Date.now()}`, sender_type: 'assistant', content: answer, created_at: new Date().toISOString() }]);
      if (r.ok) {
        setAiConversationId(d.conversation_id);
        await refresh();
      }
    } finally {
      setAiLoading(false);
    }
  };

  const selectAiConversation = conversation => {
    setAiConversationId(conversation.id);
    setAiMessages(conversation.messages || []);
    setStatus('');
  };

  const newAiConversation = () => {
    setAiConversationId(null);
    setAiMessages([]);
    setMessage('');
    setStatus('');
  };

  const endAiConversation = async () => {
    if (!aiConversationId || aiLoading) return;
    const r = await fetch(`${api}/api/ai/conversations/${aiConversationId}/end`, { method: 'POST', headers: headers() });
    if (!r.ok) {
      setStatus((await r.json()).detail || 'Could not end conversation.');
      return;
    }
    newAiConversation();
    await loadAiHistory();
  };

  const logout = async () => {
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
  };

  const title =
    view === 'ai'
      ? 'AI Assistant'
      : view === 'stock'
        ? 'Stock'
        : view === 'approvals'
          ? 'Pending approvals'
          : view[0].toUpperCase() + view.slice(1);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="top-brand">
          <div className="brand-mark small">S</div>
          <strong>StockSense</strong>
        </div>

        <div className="global-search">
          <span>⌕</span>
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search products, SKU..."
          />
        </div>

        <div className="top-actions">
          <span className="user-avatar">
            {(profile.full_name || role).slice(0, 1)}
          </span>

          <div className="user-meta">
            <strong>{profile.full_name || role}</strong>
            <small>{role}</small>
          </div>

          <button className="signout" onClick={logout}>
            Sign out
          </button>
        </div>
      </header>

      <div className="app-body">
        <aside className="sidebar">
          <nav>
            {nav.map(item => (
              <button
                className={view === item ? 'active' : ''}
                onClick={() => setView(item)}
                key={item}
              >
                <span>
                  {item === 'movement'
                    ? '+'
                    : item === 'dashboard'
                      ? '⌂'
                      : item === 'inventory' || item === 'stock'
                        ? '▣'
                        : item === 'alerts'
                          ? '!'
                        : item === 'settings'
                          ? '⚙'
                          : '◷'}
                </span>
                {item === 'approvals'
                  ? 'Pending approvals'
                  : item[0].toUpperCase() + item.slice(1)}
              </button>
            ))}
          </nav>

          <button className="ai-link" onClick={() => setView('ai')}>
            <span>✦</span>AI Assistant
          </button>
        </aside>

        <main className="content">
          <div className="page-heading">
            <div>
              <p className="eyebrow">{role} workspace</p>
              <h1>{title}</h1>
              <p className="muted">
                Here’s what’s happening with your inventory today.
              </p>
            </div>

            <span className="live-pill">
              <b /> Live data
            </span>
          </div>

          {view === 'dashboard' && (
            <>
              <section className="metric-grid">
                <Metric
                  label="Products"
                  value={inventory.length}
                  icon="▣"
                  tone="teal"
                  note="Active catalog items"
                />
                <Metric
                  label="Units in stock"
                  value={total}
                  icon="#"
                  tone="green"
                  note="Across all products"
                />
                <Metric
                  label="Low stock"
                  value={low.length}
                  icon="!"
                  tone="orange"
                  note="At or below reorder level"
                />
                <Metric
                  label="Today’s activity"
                  value={history.length}
                  icon="◷"
                  tone="blue"
                  note="Recorded movements"
                />
              </section>

              <section className="dashboard-grid">
                <article className="panel inventory-status">
                  <PanelTitle title="Inventory status" icon="▣" />
                  {low.slice(0, 3).map(r => (
                    <div className="alert-row" key={r.id}>
                      <span>{r.name}</span>
                      <b>Low stock</b>
                    </div>
                  ))}
                  {!low.length && (
                    <p className="muted">
                      All products are above reorder levels.
                    </p>
                  )}
                </article>

                <article className="panel quick-panel">
                  <PanelTitle title="Pending approvals" icon="✓" />
                  <p className="muted">
                    {proposals.length} proposal
                    {proposals.length === 1 ? '' : 's'} awaiting review.
                  </p>
                  <button
                    className="primary"
                    onClick={() => setView('approvals')}
                  >
                    Open approvals
                  </button>
                </article>
              </section>

              {role === 'manager' && (
                <section className="panel inventory-panel">
                  <PanelTitle title="Daily reminder summary" icon="◷" />
                  <div className="summary-grid">
                    <div><strong>{alerts.length}</strong><small>Open reminders</small></div>
                    <div><strong>{outOfStock.length}</strong><small>Out of stock</small></div>
                    <div><strong>{low.length}</strong><small>At reorder level</small></div>
                    <div><strong>{history.length}</strong><small>Movements today</small></div>
                  </div>
                  <p className="muted summary-note">
                    {alerts.length
                      ? `${alerts.length} product${alerts.length === 1 ? '' : 's'} need manager attention.`
                      : 'No open stock reminders today.'}
                  </p>
                  <button className="primary" onClick={() => setView('alerts')}>
                    View all alerts
                  </button>
                </section>
              )}

              <section className="panel inventory-panel">
                <PanelTitle title="Today’s activity" icon="◷" />
                <HistoryTable rows={history.slice(0, 5)} />
              </section>
            </>
          )}

          {view === 'alerts' && role === 'manager' && (
            <>
              <section className="panel inventory-panel">
                <PanelTitle title="Open reminders" icon="!" />
                {alerts.map(item => (
                  <div className="alert-row" key={item.id}>
                    <span>
                      {item.products?.name || 'Product'}
                      <small className="muted-cell"> ({item.quantity_at_alert} left)</small>
                      <small className="reorder-hint">Order {suggestedReorder(item)}</small>
                    </span>
                    <span className="alert-actions">
                      <b className={`urgency urgency-${alertUrgency(item).toLowerCase()}`}>
                        {alertUrgency(item)}
                      </b>
                      <button onClick={() => updateAlert(item.id, 'resolved')}>Resolve</button>
                      <button onClick={() => updateAlert(item.id, 'ignored')}>Ignore</button>
                    </span>
                  </div>
                ))}
                {!alerts.length && <p className="muted">No open reminders.</p>}
              </section>

              <section className="panel inventory-panel">
                <PanelTitle title="Reminder history" icon="↺" />
                {alertHistory.length ? alertHistory.map(item => (
                  <div className="alert-row" key={item.id}>
                    <span>
                      {item.products?.name || 'Product'}
                      <small className="muted-cell"> ({item.status})</small>
                    </span>
                    <small className="muted-cell">
                      {new Date(item.resolved_at || item.created_at).toLocaleDateString()}
                    </small>
                  </div>
                )) : <p className="muted">No reminder history yet.</p>}
              </section>
            </>
          )}

          {(view === 'inventory' || view === 'stock') && (
            <section className="panel inventory-panel">
              <PanelTitle title="Current inventory" icon="▣" />
              <InventoryTable rows={filtered} role={role} />
            </section>
          )}

          {view === 'movement' && (
            addingProduct && role === 'manager' ? (
              <NewProductForm
                headers={headers}
                onSaved={refresh}
                onCancel={() => setAddingProduct(false)}
                categories={categories}
                suppliers={suppliers}
              />
            ) : (
              <>
                {role === 'manager' && (
                  <section className="panel movement-choice">
                    <div>
                      <h2>Inventory movement</h2>
                      <p className="muted">
                        Record stock for an existing product or add a new catalog item.
                      </p>
                    </div>
                    <button
                      className="primary"
                      onClick={() => setAddingProduct(true)}
                    >
                      Add new product
                    </button>
                  </section>
                )}
                <MovementForm
                  rows={inventory}
                  headers={headers}
                  onSaved={refresh}
                />
              </>
            )
          )}

          {view === 'catalog' && role === 'manager' && (
            <CatalogSection
              headers={headers}
              categories={categories}
              suppliers={suppliers}
              onChanged={loadCatalog}
            />
          )}

          {view === 'approvals' && (
            <section className="panel inventory-panel">
              <PanelTitle title="Pending approvals" icon="✓" />

              {proposals.length ? (
                <div className="approval-list">
                  {proposals.map(p => (
                    <article className="alert-row" key={p.id}>
                      <span>
                        <strong>{p.products?.name || 'Product'}</strong>
                        <small>
                          {p.products?.sku || ''} · {p.movement_type} · Qty{' '}
                          {p.quantity} · {p.before_quantity} →{' '}
                          {p.expected_quantity}
                        </small>
                        <small>{p.reason}</small>
                      </span>

                      <span>
                        <button
                          className="primary small-button"
                          onClick={() => decide(p, 'confirm')}
                        >
                          Approve
                        </button>{' '}
                        <button
                          className="signout small-button"
                          onClick={() => decide(p, 'reject')}
                        >
                          Reject
                        </button>
                      </span>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="empty-state">
                  <p>No pending approvals.</p>
                </div>
              )}
            </section>
          )}

          {view === 'audit' && (
            <section className="panel inventory-panel">
              <PanelTitle title="Audit history" icon="◷" />
              <AuditTable rows={audit} />
            </section>
          )}

          {view === 'staff' && role === 'manager' && (
            <StaffSection
              headers={headers}
              rows={staffRows}
              setRows={setStaffRows}
            />
          )}

          {view === 'settings' && (
            <section className="panel form-panel">
              <h2>
                {role === 'manager' ? 'Manager settings' : 'Staff settings'}
              </h2>

              <p className="muted">
                Change your own account password here.
              </p>

              <form onSubmit={changePassword}>
                <label>
                  New password
                  <input
                    type="password"
                    minLength="8"
                    value={password.new_password}
                    onChange={e =>
                      setPassword({
                        ...password,
                        new_password: e.target.value,
                      })
                    }
                    required
                  />
                </label>

                <label>
                  Confirm new password
                  <input
                    type="password"
                    minLength="8"
                    value={password.confirm_password}
                    onChange={e =>
                      setPassword({
                        ...password,
                        confirm_password: e.target.value,
                      })
                    }
                    required
                  />
                </label>

                <button className="primary">Change password</button>
              </form>

              {status && <AssistantResponse text={status} />}
            </section>
          )}

          {view === 'ai' && (
            <section className="panel chat">
              <div className="ai-header">
                <div>
                  <h2>{role === 'manager' ? 'Manager Agent' : 'Staff Agent'}</h2>
                  <p className="muted">Stock proposals require approval by either authorized role.</p>
                </div>
                <div className="ai-actions">
                  <button className="small-button" onClick={newAiConversation}>New conversation</button>
                  <button className="signout small-button" onClick={endAiConversation} disabled={!aiConversationId || aiLoading}>End conversation</button>
                </div>
              </div>

              {aiConversations.length > 0 && (
                <label className="conversation-picker">
                  Previous conversations
                  <select value={aiConversationId || ''} onChange={e => {
                    const selected = aiConversations.find(item => item.id === e.target.value);
                    if (selected) selectAiConversation(selected);
                  }}>
                    {aiConversations.map(item => (
                      <option value={item.id} key={item.id}>{new Date(item.created_at).toLocaleString()} {item.ended_at ? '(ended)' : '(active)'}</option>
                    ))}
                  </select>
                </label>
              )}

              <div className="ai-message-list">
                {aiMessages.length ? aiMessages.map(item => (
                  <div className={`ai-message ${item.sender_type === 'user' ? 'ai-message-user' : 'ai-message-assistant'}`} key={item.id}>
                    <small>{item.sender_type === 'user' ? 'You' : 'StockSense AI'}</small>
                    {item.sender_type === 'assistant' ? <AssistantResponse text={item.content} /> : <p>{item.content}</p>}
                  </div>
                )) : <p className="muted ai-empty">Start a conversation about inventory, stock, or a proposed movement.</p>}
                {aiLoading && <p className="muted ai-typing">StockSense AI is thinking...</p>}
              </div>

              {proposals.length > 0 && (
                <div className="ai-proposal-list">
                  {proposals.map(proposal => (
                    <article className="ai-proposal-card" key={proposal.id}>
                      <div>
                        <strong>Change waiting for confirmation</strong>
                        <p>{proposal.products?.name || 'Product'} · {proposal.movement_type.replace('_', ' ')} · {proposal.before_quantity} → {proposal.expected_quantity}</p>
                        {proposal.suppliers?.name && <small>Supplier: {proposal.suppliers.name}</small>}
                        <small>{proposal.reason}</small>
                      </div>
                      <div className="ai-proposal-actions">
                        <button className="primary small-button" onClick={() => decide(proposal, 'confirm')}>Confirm</button>
                        <button className="signout small-button" onClick={() => decide(proposal, 'reject')}>Cancel</button>
                      </div>
                    </article>
                  ))}
                </div>
              )}

              <textarea value={message} onChange={e => setMessage(e.target.value)} placeholder="Ask about stock or request an allowed movement..." disabled={aiLoading} />
              <button className="primary" onClick={ask} disabled={aiLoading}>{aiLoading ? 'Sending...' : 'Send to n8n Agent'}</button>
            </section>
          )}

          {view === 'reports' && (
            <ReportsView
              report={report}
              dates={reportDates}
              loading={reportLoading}
              error={reportError}
              onDatesChange={setReportDates}
              onLoad={() => loadReport(reportDates)}
            />
          )}
        </main>
      </div>
    </div>
  );
}

function ReportsView({ report, dates, loading, error, onDatesChange, onLoad }) {
  const money = value => Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  return (
    <>
      <section className="panel report-filters">
        <div>
          <h2>Inventory and movement report</h2>
          <p className="muted">Review current stock value and activity for a selected period.</p>
        </div>
        <div className="report-filter-fields">
          <label>
            From
            <input
              type="date"
              value={dates.date_from}
              onChange={e => onDatesChange({ ...dates, date_from: e.target.value })}
            />
          </label>
          <label>
            To
            <input
              type="date"
              value={dates.date_to}
              onChange={e => onDatesChange({ ...dates, date_to: e.target.value })}
            />
          </label>
          <button className="primary" onClick={onLoad} disabled={loading}>
            {loading ? 'Loading...' : 'Run report'}
          </button>
        </div>
        {error && <p className="error">{error}</p>}
      </section>

      {report && (
        <>
          <section className="metric-grid report-metrics">
            <Metric label="Active products" value={report.inventory.product_count} icon="▣" tone="teal" note={`${report.inventory.total_units.toLocaleString()} units in stock`} />
            <Metric label="Stock cost value" value={money(report.inventory.stock_value_cost)} icon="$" tone="blue" note="Current inventory at cost" />
            <Metric label="Stock retail value" value={money(report.inventory.stock_value_retail)} icon="↗" tone="green" note="Current inventory at selling price" />
            <Metric label="Low-stock products" value={report.inventory.low_stock_count} icon="!" tone="orange" note={`${report.inventory.out_of_stock_count} out of stock`} />
          </section>

          <section className="report-grid">
            <article className="panel">
              <PanelTitle title="Movement summary" icon="◷" />
              <div className="summary-grid report-summary-grid">
                <div><strong>{report.movements.total_count}</strong><small>Movement records</small></div>
                <div><strong>{report.movements.units_in}</strong><small>Units added</small></div>
                <div><strong>{report.movements.units_out}</strong><small>Units removed</small></div>
                <div><strong>{report.movements.net_units}</strong><small>Net change</small></div>
              </div>
              <div className="report-type-list">
                {Object.entries(report.movements.by_type).map(([type, count]) => (
                  <div key={type}><span>{type.replace('_', ' ')}</span><strong>{count}</strong></div>
                ))}
              </div>
            </article>

            <article className="panel">
              <PanelTitle title="Most active products" icon="★" />
              {report.top_activity.length ? (
                <div className="report-list">
                  {report.top_activity.map(item => (
                    <div className="report-list-row" key={item.product_id}>
                      <span><strong>{item.name}</strong><small>{item.sku}</small></span>
                      <b>{item.units} units</b>
                    </div>
                  ))}
                </div>
              ) : <p className="muted">No movements in this period.</p>}
            </article>
          </section>

          <section className="panel inventory-panel">
            <PanelTitle title="Products needing attention" icon="!" />
            {report.low_stock.length ? (
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Product</th><th>SKU</th><th>Current stock</th><th>Reorder level</th><th>Status</th></tr></thead>
                  <tbody>
                    {report.low_stock.map(item => (
                      <tr key={item.id}>
                        <td>{item.name}</td><td>{item.sku}</td><td className="low-stock">{item.quantity} </td><td>{item.reorder_level}</td>
                        <td><span className={item.quantity === 0 ? 'report-status critical' : 'report-status'}>{item.quantity === 0 ? 'Out of stock' : 'Reorder soon'}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="muted">All products are above their reorder levels.</p>}
          </section>
        </>
      )}
    </>
  );
}

function AssistantResponse({ text }) {
  const lines = formatAssistantLines(text);
  const markdownTable = extractMarkdownTable(text);
  const fields = extractAssistantFields(text);
  const fieldLabels = new Set(fields.map(field => field.label.toLowerCase()));
  const narrativeLines = lines.filter(line => {
    if (markdownTable && String(line).trim().startsWith('|')) return false;
    const match = String(line).match(/^([^:]+):\s*/);
    return !match || !fieldLabels.has(match[1].trim().toLowerCase());
  });

  return (
    <section className="assistant-response" aria-live="polite">
      <div className="assistant-response-heading">
        <span className="assistant-response-icon">✦</span>
        <div>
          <strong>Assistant response</strong>
          <small>StockSense AI</small>
        </div>
      </div>

      <div className="assistant-response-content">
        {fields.length >= 2 && (
          <div className="assistant-response-fields">
            {fields.map(field => (
              <div className="assistant-response-field" key={field.label}>
                <span>{field.label}</span>
                <strong>{field.value}</strong>
              </div>
            ))}
          </div>
        )}

        {markdownTable && <AssistantMarkdownTable table={markdownTable} />}

        {narrativeLines.map((line, index) => {
          const trimmed = line.trim();

          if (!trimmed) {
            return <div className="assistant-response-space" key={index} />;
          }

          if (/^(?:[-*•]|\d+[.)])\s+/.test(trimmed)) {
            return (
              <div className="assistant-response-item" key={index}>
                <span>•</span>
                <p>{trimmed.replace(/^(?:[-*•]|\d+[.)])\s+/, '')}</p>
              </div>
            );
          }

          return <p key={index}>{trimmed}</p>;
        })}
      </div>
    </section>
  );
}

function AssistantMarkdownTable({ table }) {
  return (
    <div className="assistant-response-table-wrap">
      <table className="assistant-response-table">
        <thead>
          <tr>
            {table.headers.map(header => (
              <th key={header}>{header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.map((cell, cellIndex) => (
                <td key={`${rowIndex}-${cellIndex}`}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function extractMarkdownTable(text) {
  const tableLines = String(text)
    .replace(/\\n/g, '\n')
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(line => line.startsWith('|') && line.includes('|'));

  if (tableLines.length < 3) return null;

  const splitRow = row =>
    row
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map(cell => cell.trim().replace(/^\*\*(.*)\*\*$/, '$1'));

  const separator = /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?$/;
  const headerIndex = tableLines.findIndex((line, index) =>
    index < tableLines.length - 1 && separator.test(tableLines[index + 1])
  );

  if (headerIndex === -1) return null;

  const headers = splitRow(tableLines[headerIndex]);
  const rows = tableLines
    .slice(headerIndex + 2)
    .filter(line => !separator.test(line))
    .map(splitRow)
    .filter(row => row.length);

  return { headers, rows };
}

function extractAssistantFields(text) {
  const labels = [
    'Current quantity',
    'Reorder level',
    'Selling price',
    'Cost price',
    'Before quantity',
    'Expected quantity',
    'Product',
    'Quantity',
    'Movement',
    'Reason',
    'Status',
    'Source',
    'SKU',
    'Unit',
  ];
  const labelPattern = labels.join('|');
  const fieldPattern = new RegExp(
    `(${labelPattern})\\s*:\\s*(.*?)(?=\\s+(?:${labelPattern})\\s*:|$)`,
    'gi'
  );
  const fields = [];
  let match;

  while ((match = fieldPattern.exec(String(text))) !== null) {
    const label = labels.find(item => item.toLowerCase() === match[1].toLowerCase()) || match[1];
    const value = match[2].trim().replace(/[,.]$/, '');
    if (value) fields.push({ label, value });
  }

  return fields;
}

function formatAssistantLines(text) {
  const normalized = String(text)
    .replace(/\\n/g, '\n')
    .replace(/\s+(?=(?:Product|SKU|Unit|Quantity|Current quantity|Reorder level|Selling price|Cost price|Movement|Reason|Status|Source):)/gi, '\n')
    .trim();

  return normalized
    .split(/\r?\n/)
    .flatMap(line => {
      const trimmed = line.trim();
      if (!trimmed || /^(?:[-*•]|\d+[.)])\s+/.test(trimmed)) {
        return [trimmed];
      }

      if (trimmed.length > 150) {
        return trimmed.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [trimmed];
      }

      return [trimmed];
    });
}

function Metric({ label, value, icon, tone, note }) {
  return (
    <article className="metric-card">
      <div className={`metric-icon ${tone}`}>{icon}</div>
      <p>{label}</p>
      <strong>
        {typeof value === 'number' ? value.toLocaleString() : value}
      </strong>
      <small>{note}</small>
    </article>
  );
}

function PanelTitle({ title, icon }) {
  return (
    <div className="panel-title">
      <h2>{title}</h2>
      <span>{icon}</span>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
