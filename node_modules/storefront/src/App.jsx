import { useEffect, useMemo, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Heart,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  Minus,
  PackageCheck,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Trash2,
  UserRound,
  X,
} from 'lucide-react'
import {
  addToCart,
  clearCart,
  removeFromCart,
  setCartQuantity,
} from './features/cart/cartSlice'
import {
  useCreateOrderMutation,
  useCreateProductMutation,
  useDeactivateProductMutation,
  useGetAdminOrderQuery,
  useGetAdminOrdersQuery,
  useGetAdminProductsQuery,
  useGetCategoriesQuery,
  useGetOrderHistoryQuery,
  useGetProductQuery,
  useGetProductsQuery,
  useUpdateAdminOrderStatusMutation,
  useUpdateProductMutation,
} from './services/storeApi'
import { isSupabaseConfigured, supabase } from './lib/supabase'

const money = new Intl.NumberFormat('en-PK', {
  style: 'currency',
  currency: 'PKR',
  maximumFractionDigits: 2,
})

function formatPrice(paisa) {
  return money.format((paisa || 0) / 100)
}

function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  return error?.data?.message || fallback
}

function getImageUrl(path) {
  if (!path || !supabase) return null
  return supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl
}

function ProductImage({ path, name, className = '' }) {
  const [failed, setFailed] = useState(false)
  const source = getImageUrl(path)

  if (!source || failed) {
    return (
      <div className={`product-image product-image-empty ${className}`} aria-label={`${name} image unavailable`}>
        <Sparkles size={26} strokeWidth={1.4} />
      </div>
    )
  }

  return (
    <img
      className={`product-image ${className}`}
      src={source}
      alt={name}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  )
}

function Header({ section, setSection, count, user, isAdmin, onAccount, onSignOut }) {
  return (
    <header className="site-header">
      <a className="wordmark" href="#" onClick={() => setSection('shop')} aria-label="Goodform home">
        goodform<span>.</span>
      </a>
      <nav className="main-nav" aria-label="Main navigation">
        <button className={section === 'shop' ? 'nav-link active' : 'nav-link'} onClick={() => setSection('shop')}>
          Shop all
        </button>
        <a className="nav-link" href="#story">Our edit</a>
      </nav>
      <div className="header-actions">
        {isAdmin && (
          <button className="icon-action admin-shortcut" onClick={() => setSection('admin')}>
            Admin
          </button>
        )}
        {user ? (
          <>
            <button className="icon-action account-shortcut" onClick={onAccount} aria-label="Your account">
              <UserRound size={19} />
              <span className="account-name">{user.email?.split('@')[0]}</span>
            </button>
            <button className="icon-action sign-out-button" onClick={onSignOut} aria-label="Sign out">
              <LogOut size={18} />
            </button>
          </>
        ) : (
          <button className="icon-action account-shortcut" onClick={onAccount} aria-label="Sign in">
            <UserRound size={19} />
            <span className="account-name">Sign in</span>
          </button>
        )}
        <button className="bag-button" onClick={() => setSection('cart')} aria-label={`Open bag, ${count} items`}>
          <ShoppingBag size={19} strokeWidth={1.7} />
          <span>Bag</span>
          <span className="bag-count">{count}</span>
        </button>
      </div>
    </header>
  )
}

function ProductCard({ product, onOpen, onAdd }) {
  return (
    <article className="product-card">
      <button className="product-card-image" onClick={() => onOpen(product.id)} aria-label={`View ${product.name}`}>
        <ProductImage path={product.imagePath} name={product.name} />
        <span className="product-tag">{product.stockQuantity > 0 ? 'Made for everyday' : 'Sold out'}</span>
      </button>
      <div className="product-info">
        <div>
          <p className="product-category">{product.category}</p>
          <button className="product-name" onClick={() => onOpen(product.id)}>{product.name}</button>
        </div>
        <p className="product-price">{formatPrice(product.pricePaisa)}</p>
      </div>
      <button
        className="quick-add"
        disabled={product.stockQuantity < 1}
        onClick={() => onAdd(product)}
      >
        {product.stockQuantity > 0 ? <><Plus size={15} /> Add to bag</> : 'Out of stock'}
      </button>
    </article>
  )
}

function ProductDetail({ productId, onClose, onAdd }) {
  const { data: product, isLoading, error } = useGetProductQuery(productId)

  return (
    <div className="overlay" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <section className="detail-panel" role="dialog" aria-modal="true" aria-label="Product details">
        <button className="close-button" onClick={onClose} aria-label="Close product details"><X size={20} /></button>
        {isLoading ? <div className="loading-state"><LoaderCircle className="spin" /> Loading item</div> : null}
        {error ? <div className="inline-error">{getErrorMessage(error, 'This item is no longer available.')}</div> : null}
        {product && (
          <div className="detail-layout">
            <ProductImage path={product.imagePath} name={product.name} className="detail-image" />
            <div className="detail-copy">
              <p className="eyebrow">{product.category}</p>
              <h2>{product.name}</h2>
              <p className="detail-price">{formatPrice(product.pricePaisa)}</p>
              <p className="detail-description">{product.description || 'A considered everyday essential, chosen for quality and made to be kept.'}</p>
              <p className="stock-note">{product.stockQuantity > 0 ? `${product.stockQuantity} available` : 'Currently out of stock'}</p>
              <button
                className="button button-dark full-button"
                disabled={product.stockQuantity < 1}
                onClick={() => onAdd(product)}
              >
                Add to bag <ArrowRight size={17} />
              </button>
              <p className="shipping-note"><PackageCheck size={16} /> Flat PKR 500 delivery across Pakistan</p>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}

function AuthPanel({ onClose, onSignedIn }) {
  const [mode, setMode] = useState('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setMessage('')
    setErrorMessage('')
    setBusy(true)

    try {
      const result = mode === 'signin'
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password })

      if (result.error) throw result.error
      if (result.data.session) {
        onSignedIn()
        onClose()
      } else {
        setMessage('Check your inbox to confirm your email, then sign in.')
        setMode('signin')
      }
    } catch {
      setErrorMessage('We could not complete that request. Check your details and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="overlay" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <section className="auth-panel" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button className="close-button" onClick={onClose} aria-label="Close sign in"><X size={20} /></button>
        <div className="auth-mark"><LockKeyhole size={20} /></div>
        <p className="eyebrow">Good to have you</p>
        <h2 id="auth-title">{mode === 'signin' ? 'Welcome back.' : 'Make yourself at home.'}</h2>
        <p className="auth-intro">Sign in to keep track of orders placed with your account.</p>
        {!isSupabaseConfigured ? (
          <div className="inline-error">
            Add the Supabase URL and publishable key to <code>Storefront/.env.local</code>, then restart the app.
          </div>
        ) : (
          <form className="stack-form" onSubmit={submit}>
            <label>Email address<input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
            <label>Password<input type="password" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} minLength="8" required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
            {message && <p className="success-message">{message}</p>}
            {errorMessage && <p className="inline-error">{errorMessage}</p>}
            <button className="button button-dark full-button" disabled={busy}>
              {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}
            </button>
            <button
              className="text-button centered"
              type="button"
              onClick={() => {
                setMode(mode === 'signin' ? 'signup' : 'signin')
                setMessage('')
                setErrorMessage('')
              }}
            >
              {mode === 'signin' ? 'New here? Create an account' : 'Already have an account? Sign in'}
            </button>
          </form>
        )}
      </section>
    </div>
  )
}

function CartPanel({ items, onClose, onQuantity, onRemove, onCheckout }) {
  const subtotal = items.reduce((sum, item) => sum + item.pricePaisa * item.quantity, 0)

  return (
    <section className="page-section cart-page">
      <button className="back-link" onClick={onClose}><ArrowLeft size={16} /> Continue shopping</button>
      <div className="page-heading">
        <div><p className="eyebrow">Your picks</p><h1>Your bag<span>.</span></h1></div>
        <p>{items.length} {items.length === 1 ? 'item' : 'items'}</p>
      </div>
      {items.length === 0 ? (
        <div className="empty-state"><ShoppingBag size={29} /><h2>Your bag is taking a breather.</h2><p>Find something lovely to bring home.</p><button className="button button-dark" onClick={onClose}>Explore the edit <ArrowRight size={16} /></button></div>
      ) : (
        <div className="cart-layout">
          <div className="cart-lines">
            {items.map((item) => (
              <article className="cart-line" key={item.id}>
                <ProductImage path={item.imagePath} name={item.name} className="cart-line-image" />
                <div className="cart-line-copy">
                  <p className="product-category">Selected for you</p>
                  <h3>{item.name}</h3>
                  <p>{formatPrice(item.pricePaisa)}</p>
                  <div className="quantity-control">
                    <button onClick={() => onQuantity(item, item.quantity - 1)} aria-label={`Reduce ${item.name} quantity`}><Minus size={14} /></button>
                    <span>{item.quantity}</span>
                    <button onClick={() => onQuantity(item, item.quantity + 1)} disabled={item.quantity >= item.stockQuantity} aria-label={`Increase ${item.name} quantity`}><Plus size={14} /></button>
                  </div>
                </div>
                <div className="cart-line-end">
                  <strong>{formatPrice(item.pricePaisa * item.quantity)}</strong>
                  <button className="remove-button" onClick={() => onRemove(item.id)} aria-label={`Remove ${item.name}`}><Trash2 size={16} /></button>
                </div>
              </article>
            ))}
          </div>
          <aside className="summary-card">
            <p className="eyebrow">The numbers</p>
            <div className="summary-row"><span>Subtotal (estimate)</span><span>{formatPrice(subtotal)}</span></div>
            <div className="summary-row"><span>Delivery</span><span>{formatPrice(50000)}</span></div>
            <div className="summary-total"><span>Total</span><strong>{formatPrice(subtotal + 50000)}</strong></div>
            <p className="summary-footnote">Final prices and stock are confirmed securely at checkout.</p>
            <button className="button button-dark full-button" onClick={onCheckout}>Continue to checkout <ArrowRight size={17} /></button>
            <p className="cod-note"><Check size={15} /> Cash on delivery, always simple.</p>
          </aside>
        </div>
      )}
    </section>
  )
}

function CheckoutPanel({ items, user, onBack, onComplete }) {
  const [createOrder, result] = useCreateOrderMutation()
  const [errorMessage, setErrorMessage] = useState('')
  const [accountMessage, setAccountMessage] = useState('')
  const [accountMode, setAccountMode] = useState('signup')
  const [accountBusy, setAccountBusy] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [values, setValues] = useState({
    customerName: '',
    customerPhone: '',
    streetAddress: '',
    city: '',
    province: '',
  })

  function setValue(event) {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function placeOrder() {
    try {
      const order = await createOrder({
        ...values,
        items: items.map((item) => ({ productId: item.id, quantity: item.quantity })),
      }).unwrap()
      onComplete(order)
    } catch (requestError) {
      setErrorMessage(getErrorMessage(
        requestError,
        'Sign in with a verified email address before placing your order.',
      ))
    }
  }

  async function submit(event) {
    event.preventDefault()
    setErrorMessage('')
    setAccountMessage('')

    if (user) {
      await placeOrder()
      return
    }

    if (!supabase) {
      setErrorMessage('Customer accounts are not configured. Please try again later.')
      return
    }

    setAccountBusy(true)
    try {
      const authResult = accountMode === 'signup'
        ? await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: window.location.origin },
        })
        : await supabase.auth.signInWithPassword({ email: email.trim(), password })

      if (authResult.error) {
        setErrorMessage(accountMode === 'signup'
          ? 'Account could not be created. Check your details or sign in if you already have an account.'
          : 'Sign-in failed. Check your email and password, and confirm your email address.')
        return
      }

      if (!authResult.data.session) {
        setAccountMessage('Account request received. Confirm your email, then sign in here to complete checkout. Your bag is saved.')
        setAccountMode('signin')
        return
      }

      await placeOrder()
    } catch {
      setErrorMessage('We could not verify your account. Please try again.')
    } finally {
      setAccountBusy(false)
    }
  }

  return (
    <section className="page-section checkout-page">
      <button className="back-link" onClick={onBack}><ArrowLeft size={16} /> Back to your bag</button>
      <div className="checkout-layout">
        <div>
          <p className="eyebrow">Almost yours</p>
          <h1>Delivery details<span>.</span></h1>
          <p className="checkout-intro">We deliver thoughtfully packed orders all across Pakistan.</p>
          {user
            ? <p className="account-order-note"><Check size={16} /> This order will be saved to {user.email}.</p>
            : <p className="account-order-note"><LockKeyhole size={16} /> Create or sign in to a verified account to place your order and view its history.</p>}
          <form className="checkout-form" onSubmit={submit}>
            {!user && (
              <>
                <label className="field-wide">
                  Email address
                  <input
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                  />
                </label>
                <label className="field-wide">
                  Password
                  <input
                    type="password"
                    autoComplete={accountMode === 'signup' ? 'new-password' : 'current-password'}
                    minLength="8"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                </label>
                <button
                  className="text-button field-wide"
                  type="button"
                  onClick={() => {
                    setAccountMode(accountMode === 'signup' ? 'signin' : 'signup')
                    setErrorMessage('')
                    setAccountMessage('')
                  }}
                >
                  {accountMode === 'signup' ? 'Already have an account? Sign in' : 'New customer? Create an account'}
                </button>
              </>
            )}
            <label>Full name<input name="customerName" autoComplete="name" required maxLength="160" value={values.customerName} onChange={setValue} /></label>
            <label>Phone number<input name="customerPhone" type="tel" autoComplete="tel" required minLength="7" maxLength="32" placeholder="+92 300 1234567" value={values.customerPhone} onChange={setValue} /></label>
            <label className="field-wide">Full address<textarea name="streetAddress" autoComplete="street-address" rows="3" required maxLength="500" value={values.streetAddress} onChange={setValue} /></label>
            <label>City<input name="city" autoComplete="address-level2" required maxLength="120" value={values.city} onChange={setValue} /></label>
            <label>Province<input name="province" autoComplete="address-level1" required maxLength="120" value={values.province} onChange={setValue} /></label>
            {accountMessage && <p className="success-message field-wide" role="status">{accountMessage}</p>}
            {errorMessage && <p className="inline-error field-wide">{errorMessage}</p>}
            <button className="button button-dark full-button field-wide" disabled={result.isLoading || accountBusy}>
              {result.isLoading ? 'Placing your order…' : accountBusy
                ? (accountMode === 'signup' ? 'Creating account…' : 'Signing in…')
                : user ? 'Place cash-on-delivery order'
                  : accountMode === 'signup' ? 'Create account & continue' : 'Sign in & place order'}
              {!result.isLoading && !accountBusy && <ArrowRight size={17} />}
            </button>
          </form>
        </div>
        <aside className="summary-card checkout-summary">
          <p className="eyebrow">Order summary</p>
          {items.map((item) => (
            <div className="summary-row" key={item.id}><span>{item.name} × {item.quantity}</span><span>{formatPrice(item.pricePaisa * item.quantity)}</span></div>
          ))}
          <div className="summary-row"><span>Delivery</span><span>{formatPrice(50000)}</span></div>
          <p className="summary-footnote">Your final total is calculated from current product prices and stock.</p>
          <div className="cod-note"><PackageCheck size={16} /> Pay in cash when it arrives</div>
        </aside>
      </div>
    </section>
  )
}

function OrderConfirmation({ order, onShop }) {
  return (
    <section className="confirmation-card">
      <div className="confirmation-icon"><Check size={26} /></div>
      <p className="eyebrow">Nicely done</p>
      <h1>Your order is in<span>.</span></h1>
      <p className="confirmation-copy">We’ll prepare your Goodform picks and be in touch when they’re on the way.</p>
      <div className="confirmation-reference"><span>Order reference</span><strong>{order.orderId}</strong></div>
      <div className="confirmation-totals">
        {order.items.map((item) => (
          <div key={item.id}><span>{item.name} × {item.quantity}</span><strong>Included</strong></div>
        ))}
        <div><span>Items</span><strong>{formatPrice(order.subtotalPaisa)}</strong></div>
        <div><span>Delivery</span><strong>{formatPrice(order.deliveryFeePaisa)}</strong></div>
        <div className="confirmation-grand-total"><span>Total due on delivery</span><strong>{formatPrice(order.totalPaisa)}</strong></div>
      </div>
      <p className="confirmation-cod"><PackageCheck size={16} /> Cash on delivery · Pakistan</p>
      <button className="button button-dark" onClick={onShop}>Back to the edit <ArrowRight size={16} /></button>
    </section>
  )
}

function OrderHistory({ user }) {
  const { data: orders = [], isLoading, error } = useGetOrderHistoryQuery(undefined, { skip: !user })

  if (!user) {
    return <section className="page-section"><div className="empty-state"><UserRound size={28} /><h2>Sign in to see your orders.</h2><p>Guest orders are confirmed at checkout and can’t be looked up later.</p></div></section>
  }

  return (
    <section className="page-section">
      <div className="page-heading"><div><p className="eyebrow">The good things you chose</p><h1>Your orders<span>.</span></h1></div></div>
      {isLoading && <div className="loading-state"><LoaderCircle className="spin" /> Loading your orders</div>}
      {error && <p className="inline-error">{getErrorMessage(error, 'Your orders are temporarily unavailable.')}</p>}
      {!isLoading && !error && orders.length === 0 && <div className="empty-state"><PackageCheck size={29} /><h2>No orders just yet.</h2><p>Your next favorite might be one click away.</p></div>}
      <div className="order-list">
        {orders.map((order) => (
          <article className="order-card" key={order.id}>
            <div className="order-card-heading"><div><p className="eyebrow">Placed {new Date(order.createdAt).toLocaleDateString()}</p><strong>#{order.id.slice(0, 8).toUpperCase()}</strong></div><span className="order-status">{order.status}</span></div>
            <div className="order-card-items">{order.items.map((item) => <p key={item.id}>{item.productName} <span>× {item.quantity}</span></p>)}</div>
            <div className="order-card-total"><span>Cash due on delivery</span><strong>{formatPrice(order.totalPaisa)}</strong></div>
          </article>
        ))}
      </div>
    </section>
  )
}

const orderStatusLabels = {
  placed: 'Placed',
  processing: 'Processing',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
}

const nextOrderStatuses = {
  placed: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
}

function AdminOrdersPanel() {
  const [statusFilter, setStatusFilter] = useState('')
  const [offset, setOffset] = useState(0)
  const [selectedOrderId, setSelectedOrderId] = useState(null)
  const [notice, setNotice] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const { data, isLoading, error } = useGetAdminOrdersQuery({
    status: statusFilter,
    limit: 20,
    offset,
  })
  const {
    data: selectedOrder,
    isLoading: isDetailLoading,
  } = useGetAdminOrderQuery(selectedOrderId, { skip: !selectedOrderId })
  const [updateStatus, updateResult] = useUpdateAdminOrderStatusMutation()
  const orders = data?.items || []

  async function changeStatus(order, nextStatus) {
    if (nextStatus === 'cancelled'
      && !window.confirm('Cancel this order and return its items to stock?')) return

    setNotice('')
    setErrorMessage('')
    try {
      await updateStatus({ id: order.id, status: nextStatus }).unwrap()
      setNotice(`Order #${order.id.slice(0, 8).toUpperCase()} updated to ${orderStatusLabels[nextStatus]}.`)
    } catch (requestError) {
      setErrorMessage(getErrorMessage(requestError, 'Order status could not be updated.'))
    }
  }

  return (
    <section className="admin-orders">
      <div className="admin-list-heading">
        <div><h2>Customer orders</h2><span>{data?.total ?? 0} orders</span></div>
        <label className="admin-order-filter">
          <span>Filter status</span>
          <select
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value)
              setOffset(0)
            }}
          >
            <option value="">All statuses</option>
            {Object.entries(orderStatusLabels).map(([value, label]) => (
              <option value={value} key={value}>{label}</option>
            ))}
          </select>
        </label>
      </div>
      {notice && <p className="success-message" role="status">{notice}</p>}
      {errorMessage && <p className="inline-error" role="alert">{errorMessage}</p>}
      {isLoading && <div className="loading-state"><LoaderCircle className="spin" /> Loading orders</div>}
      {error && <p className="inline-error">{getErrorMessage(error, 'Orders could not be loaded.')}</p>}
      {!isLoading && !error && orders.length === 0 && (
        <div className="empty-state"><PackageCheck size={28} /><h2>No orders found.</h2><p>New customer orders will appear here.</p></div>
      )}
      <div className="admin-order-list">
        {orders.map((order) => {
          const transitions = nextOrderStatuses[order.status] || []
          return (
            <article className="admin-order-card" key={order.id}>
              <div className="admin-order-heading">
                <div>
                  <p className="eyebrow">Placed {new Date(order.createdAt).toLocaleString()}</p>
                  <strong>#{order.id.slice(0, 8).toUpperCase()}</strong>
                </div>
                <span className="order-status">{orderStatusLabels[order.status] || order.status}</span>
              </div>
              <div className="admin-order-summary">
                <span>{order.customerName}</span>
                <span>{order.customerPhone}</span>
                <strong>{formatPrice(order.totalPaisa)}</strong>
              </div>
              <div className="admin-order-actions">
                <button
                  className="text-button"
                  type="button"
                  onClick={() => setSelectedOrderId(selectedOrderId === order.id ? null : order.id)}
                >
                  {selectedOrderId === order.id ? 'Hide details' : 'View details'}
                </button>
                {transitions.length > 0 && (
                  <label>
                    <span className="sr-only">Update order status</span>
                    <select
                      value=""
                      disabled={updateResult.isLoading}
                      onChange={(event) => {
                        if (event.target.value) changeStatus(order, event.target.value)
                      }}
                    >
                      <option value="">Update status…</option>
                      {transitions.map((nextStatus) => (
                        <option value={nextStatus} key={nextStatus}>{orderStatusLabels[nextStatus]}</option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
              {selectedOrderId === order.id && (
                <div className="admin-order-details">
                  {isDetailLoading && <div className="loading-state"><LoaderCircle className="spin" /> Loading details</div>}
                  {selectedOrder && selectedOrder.id === order.id && (
                    <>
                      <div className="admin-delivery-details">
                        <p><strong>Delivery to</strong>{selectedOrder.customerName}</p>
                        <p><strong>Email</strong>{selectedOrder.customerEmail || 'Not available for this order'}</p>
                        <p><strong>Phone</strong>{selectedOrder.customerPhone}</p>
                        <p><strong>Address</strong>{selectedOrder.streetAddress}, {selectedOrder.city}, {selectedOrder.province}</p>
                      </div>
                      <div className="admin-order-items">
                        {selectedOrder.items.map((item) => (
                          <p key={item.id}>
                            <span>{item.productName} × {item.quantity}</span>
                            <strong>{formatPrice(item.lineTotalPaisa)}</strong>
                          </p>
                        ))}
                        <p><span>Subtotal</span><strong>{formatPrice(selectedOrder.subtotalPaisa)}</strong></p>
                        <p><span>Delivery</span><strong>{formatPrice(selectedOrder.deliveryFeePaisa)}</strong></p>
                        <p className="admin-order-grand-total"><span>Total · COD</span><strong>{formatPrice(selectedOrder.totalPaisa)}</strong></p>
                      </div>
                    </>
                  )}
                </div>
              )}
            </article>
          )
        })}
      </div>
      {data?.total > 20 && (
        <div className="admin-order-pagination">
          <button
            className="button button-light"
            type="button"
            disabled={offset === 0 || isLoading}
            onClick={() => setOffset((current) => Math.max(0, current - 20))}
          >Previous</button>
          <span>{offset + 1}–{Math.min(offset + orders.length, data.total)} of {data.total}</span>
          <button
            className="button button-light"
            type="button"
            disabled={offset + orders.length >= data.total || isLoading}
            onClick={() => setOffset((current) => current + 20)}
          >Next</button>
        </div>
      )}
    </section>
  )
}

function AdminPanel() {
  const [adminView, setAdminView] = useState('products')
  const { data, isLoading, error } = useGetAdminProductsQuery()
  const [createProduct, createResult] = useCreateProductMutation()
  const [updateProduct, updateResult] = useUpdateProductMutation()
  const [deactivateProduct] = useDeactivateProductMutation()
  const [editing, setEditing] = useState(null)
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [values, setValues] = useState({
    name: '',
    description: '',
    category: '',
    price: '',
    stockQuantity: '0',
    isActive: true,
  })

  const products = data?.items || []
  const mutationError = createResult.error || updateResult.error

  function resetForm() {
    setEditing(null)
    setFile(null)
    setValues({ name: '', description: '', category: '', price: '', stockQuantity: '0', isActive: true })
  }

  function edit(product) {
    setEditing(product)
    setFile(null)
    setValues({
      name: product.name,
      description: product.description,
      category: product.category,
      price: (product.pricePaisa / 100).toFixed(2),
      stockQuantity: String(product.stockQuantity),
      isActive: product.isActive,
    })
    setErrorMessage('')
    setMessage('')
  }

  function updateField(event) {
    const { name, value, type, checked } = event.target
    setValues((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }))
  }

  async function uploadImage(product) {
    if (!file) return product
    if (!supabase) throw new Error('Supabase Storage is not configured.')

    const extensions = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }
    const extension = extensions[file.type]
    if (!extension || file.size > 5 * 1024 * 1024) {
      throw new Error('Choose a JPG, PNG, or WebP image smaller than 5 MB.')
    }

    const path = `products/${product.id}/${crypto.randomUUID()}.${extension}`
    const { error } = await supabase.storage
      .from('product-images')
      .upload(path, file, { contentType: file.type, upsert: false })
    if (error) throw new Error('The image could not be uploaded. Check your administrator access.')

    let updated
    try {
      updated = await updateProduct({ ...product, imagePath: path }).unwrap()
    } catch (updateError) {
      const { error: cleanupError } = await supabase.storage
        .from('product-images')
        .remove([path])
      if (cleanupError) {
        setMessage('Product update failed, and the newly uploaded image could not be cleaned up.')
      }
      throw updateError
    }

    if (product.imagePath) {
      const { error: removeError } = await supabase.storage
        .from('product-images')
        .remove([product.imagePath])
      if (removeError) setMessage('Product saved. Its previous image could not be removed.')
    }
    return updated
  }

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    setErrorMessage('')
    const payload = {
      name: values.name.trim(),
      description: values.description.trim(),
      category: values.category.trim(),
      pricePaisa: Math.round(Number(values.price) * 100),
      stockQuantity: Number(values.stockQuantity),
      imagePath: editing?.imagePath || null,
      isActive: values.isActive,
    }

    try {
      const wasEditing = Boolean(editing)
      const product = wasEditing
        ? await updateProduct({ id: editing.id, ...payload }).unwrap()
        : await createProduct(payload).unwrap()
      if (file) {
        try {
          await uploadImage(product)
        } catch {
          setErrorMessage(wasEditing
            ? 'Product details were saved, but the image could not be updated.'
            : 'Product was created, but the image could not be uploaded. Edit it to try again.')
          if (!wasEditing) resetForm()
          return
        }
      }
      setMessage(editing ? 'Your changes are saved.' : 'Product added to the edit.')
      resetForm()
    } catch (error) {
      setErrorMessage(error.message || getErrorMessage(error, 'Product could not be saved.'))
    } finally {
      setBusy(false)
    }
  }

  async function removeImage() {
    if (!editing?.imagePath || !supabase) return
    setBusy(true)
    setErrorMessage('')
    setMessage('')
    try {
      await updateProduct({ ...editing, imagePath: null }).unwrap()
      const { error } = await supabase.storage.from('product-images').remove([editing.imagePath])
      if (error) throw new Error('Product image reference cleared, but the file could not be removed.')
      setEditing((current) => ({ ...current, imagePath: null }))
      setMessage('Image removed.')
    } catch (error) {
      setErrorMessage(error.message || getErrorMessage(error, 'Image could not be removed.'))
    } finally {
      setBusy(false)
    }
  }

  async function deactivate(product) {
    if (!window.confirm(`Deactivate “${product.name}”? It will no longer appear in the shop.`)) return
    try {
      await deactivateProduct(product.id).unwrap()
      setMessage('Product deactivated.')
    } catch (error) {
      setErrorMessage(getErrorMessage(error, 'Product could not be deactivated.'))
    }
  }

  return (
    <section className="page-section admin-page">
      <div className="page-heading"><div><p className="eyebrow">Goodform team</p><h1>Admin dashboard<span>.</span></h1></div><span className="admin-pill"><LockKeyhole size={14} /> Admin only</span></div>
      <nav className="admin-tabs" aria-label="Admin dashboard sections">
        <button
          className={adminView === 'products' ? 'admin-tab active' : 'admin-tab'}
          type="button"
          onClick={() => setAdminView('products')}
        >Products</button>
        <button
          className={adminView === 'orders' ? 'admin-tab active' : 'admin-tab'}
          type="button"
          onClick={() => setAdminView('orders')}
        >Orders</button>
      </nav>
      {adminView === 'products' && <div className="admin-layout">
        <form className="admin-form" onSubmit={submit}>
          <h2>{editing ? 'Edit a product' : 'Add something good'}</h2>
          <label>Product name<input name="name" required maxLength="160" value={values.name} onChange={updateField} /></label>
          <label>Category<input name="category" required maxLength="80" placeholder="Home, Objects, Wear…" value={values.category} onChange={updateField} /></label>
          <label>Description<textarea name="description" rows="3" maxLength="2000" value={values.description} onChange={updateField} /></label>
          <div className="form-pair">
            <label>Price (PKR)<input name="price" type="number" min="0" step="0.01" required value={values.price} onChange={updateField} /></label>
            <label>Stock<input name="stockQuantity" type="number" min="0" step="1" required value={values.stockQuantity} onChange={updateField} /></label>
          </div>
          <label>Product image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setFile(event.target.files?.[0] || null)} /></label>
          {editing?.imagePath && <button className="text-button" type="button" onClick={removeImage} disabled={busy}>Remove current image</button>}
          <label className="checkbox-label"><input name="isActive" type="checkbox" checked={values.isActive} onChange={updateField} /> Visible in the shop</label>
          {message && <p className="success-message">{message}</p>}
          {(errorMessage || mutationError) && <p className="inline-error">{errorMessage || getErrorMessage(mutationError, 'Product could not be saved.')}</p>}
          <div className="admin-form-actions">
            <button className="button button-dark" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Add product'}</button>
            {editing && <button className="button button-light" type="button" onClick={resetForm}>Cancel</button>}
          </div>
          <p className="admin-help">Images must be JPG, PNG, or WebP and under 5 MB.</p>
        </form>
        <div className="admin-list">
          <div className="admin-list-heading"><h2>Products</h2><span>{products.length} shown</span></div>
          {isLoading && <div className="loading-state"><LoaderCircle className="spin" /> Loading products</div>}
          {error && <p className="inline-error">{getErrorMessage(error, 'Products could not be loaded.')}</p>}
          {!isLoading && products.map((product) => (
            <article className="admin-product" key={product.id}>
              <ProductImage path={product.imagePath} name={product.name} className="admin-product-image" />
              <div className="admin-product-copy"><strong>{product.name}</strong><span>{formatPrice(product.pricePaisa)} · {product.stockQuantity} in stock</span><span className={product.isActive ? 'active-status' : 'inactive-status'}>{product.isActive ? 'Active' : 'Hidden'}</span></div>
              <button className="text-button" onClick={() => edit(product)}>Edit</button>
              {product.isActive && <button className="remove-button" onClick={() => deactivate(product)} aria-label={`Deactivate ${product.name}`}><X size={17} /></button>}
            </article>
          ))}
        </div>
      </div>}
      {adminView === 'orders' && <AdminOrdersPanel />}
    </section>
  )
}

export default function App() {
  const dispatch = useDispatch()
  const cartItems = useSelector((state) => state.cart.items)
  const [section, setSection] = useState('shop')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [selectedProduct, setSelectedProduct] = useState(null)
  const [authOpen, setAuthOpen] = useState(false)
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [confirmation, setConfirmation] = useState(null)
  const [session, setSession] = useState(null)
  const [authError, setAuthError] = useState('')
  const [notice, setNotice] = useState('')
  const { data, isLoading, error, refetch } = useGetProductsQuery({ search, category })
  const { data: categories = [] } = useGetCategoriesQuery()
  const products = data?.items || []
  const user = session?.user
  const isAdmin = user?.app_metadata?.store_role === 'admin'
  const cartCount = useMemo(() => cartItems.reduce((sum, item) => sum + item.quantity, 0), [cartItems])

  useEffect(() => {
    if (!supabase) return undefined

    let active = true
    supabase.auth.getSession().then(({ data: sessionData, error: sessionError }) => {
      if (!active) return
      if (sessionError) setAuthError('Could not restore your sign-in session. Please sign in again.')
      setSession(sessionData.session)
    }).catch(() => {
      if (active) setAuthError('Could not restore your sign-in session. Please sign in again.')
    })

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
    })

    return () => {
      active = false
      listener.subscription.unsubscribe()
    }
  }, [])

  function addProduct(product) {
    dispatch(addToCart(product))
    setNotice(`${product.name} added to your bag.`)
    window.setTimeout(() => setNotice(''), 2600)
  }

  async function signOut() {
    if (!supabase) return
    const { error: signOutError } = await supabase.auth.signOut()
    if (signOutError) {
      setAuthError('Could not sign out. Please try again.')
      return
    }
    setSection('shop')
  }

  function finishOrder(order) {
    const confirmedItems = cartItems.map(({ id, name, quantity }) => ({ id, name, quantity }))
    dispatch(clearCart())
    setCheckoutOpen(false)
    setConfirmation({ ...order, items: confirmedItems })
    setSection('confirmation')
  }

  function startCheckout() {
    setCheckoutOpen(true)
  }

  function openOrders() {
    setSection('orders')
    setCheckoutOpen(false)
    setConfirmation(null)
  }

  function backToShop() {
    setSection('shop')
    setCheckoutOpen(false)
    setConfirmation(null)
    refetch()
  }

  function submitSearch(event) {
    event.preventDefault()
    setSearch(searchInput.trim())
  }

  const navSection = (section === 'cart' || checkoutOpen || section === 'confirmation')
    ? 'cart'
    : section

  return (
    <div className="app-shell">
      <div className="announcement"><span>Thoughtful finds, delivered across Pakistan</span><ArrowDownRight size={14} /></div>
      <Header
        section={navSection}
        setSection={(nextSection) => {
          setSection(nextSection)
          setCheckoutOpen(false)
          setConfirmation(null)
        }}
        count={cartCount}
        user={user}
        isAdmin={isAdmin}
        onAccount={() => (user ? openOrders() : setAuthOpen(true))}
        onSignOut={signOut}
      />

      {authError && <p className="global-error">{authError}</p>}
      {notice && <div className="toast" role="status"><Check size={16} />{notice}</div>}

      {section === 'shop' && (
        <>
          <main>
            <section className="hero-section">
              <div className="hero-copy">
                <p className="eyebrow hero-eyebrow"><span /> THE EVERYDAY, ELEVATED</p>
                <h1>Good things.<br /><em>Well chosen.</em></h1>
                <p className="hero-description">A thoughtful little collection of pieces for the way you live, work, and wind down.</p>
                <button className="button button-dark hero-cta" onClick={() => document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' })}>
                  Explore the edit <ArrowRight size={17} />
                </button>
                <div className="hero-footnote"><span>01</span> Considered objects for considered living</div>
              </div>
              <div className="hero-art" aria-label="Minimal still life">
                <div className="hero-shape hero-shape-back" />
                <div className="hero-arch" />
                <div className="hero-vase"><span /></div>
                <div className="hero-stem stem-one" /><div className="hero-stem stem-two" /><div className="hero-stem stem-three" />
                <div className="hero-shelf" />
                <div className="hero-art-label">A slower kind<br />of shopping <ArrowDownRight size={15} /></div>
                <span className="hero-orbit" />
              </div>
            </section>

            <section className="collection-section" id="collection">
              <div className="collection-topline"><span>THE GOODFORM EDIT · 2026</span><span>MADE TO BE KEPT</span></div>
              <div className="collection-heading">
                <div><p className="eyebrow">A few good things</p><h2>The considered edit<span>.</span></h2></div>
                <p>Useful, beautiful, and just a little unexpected.<br />Everything here has earned its place.</p>
              </div>
              <div className="catalog-tools">
                <form className="search-form" onSubmit={submitSearch}>
                  <Search size={17} />
                  <input aria-label="Search products" placeholder="Find your something…" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} />
                  {searchInput && <button type="button" onClick={() => { setSearchInput(''); setSearch('') }} aria-label="Clear search"><X size={15} /></button>}
                </form>
                <label className="category-select">
                  <span className="sr-only">Filter by category</span>
                  <select value={category} onChange={(event) => setCategory(event.target.value)}>
                    <option value="">All categories</option>
                    {categories.map((item) => <option key={item} value={item}>{item}</option>)}
                  </select>
                  <ChevronDown size={16} />
                </label>
              </div>
              {isLoading && <div className="loading-state"><LoaderCircle className="spin" /> Finding good things</div>}
              {error && <div className="catalog-error"><p>{getErrorMessage(error, 'The edit is temporarily unavailable.')}</p><button className="text-button" onClick={() => refetch()}>Try again</button></div>}
              {!isLoading && !error && products.length === 0 && <div className="empty-state catalog-empty"><Sparkles size={27} /><h2>Nothing on this shelf just yet.</h2><p>Try a different search, or check back soon.</p></div>}
              {!error && products.length > 0 && (
                <div className="product-grid">
                  {products.map((product) => (
                    <ProductCard key={product.id} product={product} onOpen={setSelectedProduct} onAdd={addProduct} />
                  ))}
                </div>
              )}
              {data?.total > products.length && <p className="catalog-count">Showing {products.length} of {data.total} thoughtful finds</p>}
            </section>

            <section className="promise-section" id="story">
              <div className="promise-mark"><Heart size={24} strokeWidth={1.3} /></div>
              <p className="eyebrow">A little more thoughtful</p>
              <h2>Less, but <em>lovelier.</em></h2>
              <p>We believe the best things aren’t the most things. Just pieces made with care, chosen with intention, and delivered to your door.</p>
              <span className="promise-signoff">With care, Goodform</span>
            </section>
          </main>
          <footer className="site-footer"><span className="wordmark">goodform<span>.</span></span><span>Made for everyday, chosen for always.</span><span>Pakistan · PKR</span></footer>
        </>
      )}

      {section === 'cart' && !checkoutOpen && !confirmation && (
        <CartPanel
          items={cartItems}
          onClose={backToShop}
          onQuantity={(item, quantity) => dispatch(setCartQuantity({ id: item.id, quantity }))}
          onRemove={(id) => dispatch(removeFromCart(id))}
          onCheckout={startCheckout}
        />
      )}
      {section === 'cart' && checkoutOpen && (
        <CheckoutPanel items={cartItems} user={user} onBack={() => setCheckoutOpen(false)} onComplete={finishOrder} />
      )}
      {section === 'confirmation' && confirmation && <OrderConfirmation order={confirmation} onShop={backToShop} />}
      {section === 'orders' && <OrderHistory user={user} />}
      {section === 'admin' && isAdmin && <AdminPanel />}
      {section === 'admin' && !isAdmin && <section className="page-section"><div className="empty-state"><LockKeyhole size={28} /><h2>Administrator access only.</h2></div></section>}

      {selectedProduct && <ProductDetail productId={selectedProduct} onClose={() => setSelectedProduct(null)} onAdd={(product) => { addProduct(product); setSelectedProduct(null) }} />}
      {authOpen && <AuthPanel onClose={() => setAuthOpen(false)} onSignedIn={() => setAuthError('')} />}
      <div className="mobile-bottom-bar">
        <button onClick={() => setSection('shop')} className={section === 'shop' ? 'mobile-active' : ''}><Sparkles size={18} /><span>Shop</span></button>
        <button onClick={() => user ? openOrders() : setAuthOpen(true)}><UserRound size={18} /><span>Account</span></button>
        <button onClick={() => setSection('cart')}><ShoppingBag size={18} /><span>Bag · {cartCount}</span></button>
      </div>
    </div>
  )
}
