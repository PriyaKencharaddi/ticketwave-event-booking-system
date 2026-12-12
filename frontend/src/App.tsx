import { useEffect, useState } from 'react';
import { api, ApiBooking, ApiEvent } from './api/client';
import Venue3DCanvas, { ARENA_TIERS, buildArenaSeats, SeatBlock } from './components/Venue3DCanvas';

function formatINR(val: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(val);
}

function formatDateTime(iso: string) {
  const d = new Date(iso);
  const dateStr = d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timeStr = d
    .toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
    .toLowerCase();
  return `${dateStr} • ${timeStr}`;
}

export default function App() {
  const [user, setUser] = useState<any>(() => {
    const saved = localStorage.getItem('ticketwave_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(() => !localStorage.getItem('ticketwave_token'));
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [regRole, setRegRole] = useState<'USER' | 'ADMIN'>('USER');
  const [authForm, setAuthForm] = useState({ name: '', email: 'aarav@ticketwave.in', password: 'Password@1' });
  const [authError, setAuthError] = useState('');
  const [showPwd, setShowPwd] = useState(false);

  const [activeTab, setActiveTab] = useState<'venue' | 'events' | 'bookings' | 'admin'>('venue');
  const [events, setEvents] = useState<ApiEvent[]>([]);
  const [bookings, setBookings] = useState<ApiBooking[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<number | null>(null);
  const [selectedTierKey, setSelectedTierKey] = useState<'VIP' | 'MID' | 'GEN'>('MID');
  const [selectedSeats, setSelectedSeats] = useState<string[]>(['C-9', 'C-10']);
  const [ticketQty, setTicketQty] = useState<number>(2);
  const [toast, setToast] = useState('');

  // Search & Filter states
  const [searchText, setSearchText] = useState('');
  const [catFilter, setCatFilter] = useState('All');
  const [maxPrice, setMaxPrice] = useState(5000);

  // Holographic Ticket Pass Modal
  const [holoBooking, setHoloBooking] = useState<ApiBooking | null>(null);

  // Admin Event Modal
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [adminError, setAdminError] = useState('');
  const [adminEventForm, setAdminEventForm] = useState({
    eventCode: '',
    name: '',
    description: 'Live scheduled showcase in the TicketWave 3D Studio amphitheater.',
    venue: '',
    category: 'Concert',
    dateTime: '2026-12-26T19:00',
    ticketPrice: 1499,
    seatsAvailable: 140,
  });

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3400);
  };

  const loadAll = async () => {
    try {
      const evts = await api.getUpcomingEvents();
      setEvents(evts);
      if (evts.length > 0 && !evts.some((e) => e.id === selectedEventId)) {
        setSelectedEventId(evts[0].id);
      }
      if (localStorage.getItem('ticketwave_token')) {
        const bks = await api.getMyBookings();
        setBookings(bks);
      }
    } catch (err: any) {
      notify(err.message);
    }
  };

  useEffect(() => {
    loadAll();
  }, [user]);

  const handleQuickDemoLogin = async (email: string, password: string) => {
    setAuthError('');
    try {
      const res = await api.login({ email, password });
      localStorage.setItem('ticketwave_token', res.token);
      localStorage.setItem('ticketwave_user', JSON.stringify(res.user));
      setUser(res.user);
      setAuthModalOpen(false);
      if (res.user.role !== 'ADMIN' && activeTab === 'admin') setActiveTab('venue');
      notify(`Switched account to ${res.user.name} (${res.user.role})`);
    } catch (err: any) {
      setAuthError(err.message);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      const res =
        authTab === 'login'
          ? await api.login({ email: authForm.email, password: authForm.password })
          : await api.register({
              name: authForm.name,
              email: authForm.email,
              password: authForm.password,
              role: regRole,
            });

      localStorage.setItem('ticketwave_token', res.token);
      localStorage.setItem('ticketwave_user', JSON.stringify(res.user));
      setUser(res.user);
      setAuthModalOpen(false);
      notify(`Signed in as ${res.user.name}`);
    } catch (err: any) {
      setAuthError(err.message);
    }
  };

  const selectedEvent = events.find((e) => e.id === selectedEventId) || events[0];

  const handleToggle3DSeat = (seat: SeatBlock) => {
    if (!selectedEvent) return;
    if (new Date(selectedEvent.dateTime) <= new Date()) {
      return notify('Events that have already passed cannot be booked.');
    }
    if (selectedEvent.seatsAvailable === 0 || seat.occupied) {
      return notify('This seat block is already reserved.');
    }

    setSelectedTierKey(seat.tier.key);
    setSelectedSeats((prev) => {
      const exists = prev.includes(seat.id);
      if (exists) {
        const next = prev.filter((id) => id !== seat.id);
        setTicketQty(Math.max(1, next.length));
        return next;
      }
      if (prev.length >= selectedEvent.seatsAvailable) {
        notify(`Only ${selectedEvent.seatsAvailable} seats remaining.`);
        return prev;
      }
      const next = [...prev, seat.id];
      setTicketQty(next.length);
      return next;
    });
  };

  const adjustQty = (delta: number) => {
    if (!selectedEvent || selectedEvent.seatsAvailable === 0) return;
    const next = Math.max(1, Math.min(selectedEvent.seatsAvailable, ticketQty + delta));
    setTicketQty(next);
    if (selectedSeats.length > next) {
      setSelectedSeats(selectedSeats.slice(0, next));
    } else if (selectedSeats.length < next) {
      const pool = buildArenaSeats().filter(
        (s) => s.tier.key === selectedTierKey && !selectedSeats.includes(s.id)
      );
      const added = [...selectedSeats];
      while (added.length < next && pool.length > 0) {
        added.push(pool.shift()!.id);
      }
      setSelectedSeats(added);
    }
  };

  const handleConfirmBooking = async () => {
    if (!user) {
      setAuthModalOpen(true);
      return notify('Please sign in to confirm your booking.');
    }
    if (!selectedEvent) return;
    const count = Math.max(1, selectedSeats.length || ticketQty);
    const unitPrice = Math.round(selectedEvent.ticketPrice * ARENA_TIERS[selectedTierKey].multiplier);
    const tierName = ARENA_TIERS[selectedTierKey].name;
    const seatsLabel =
      selectedSeats.length > 0
        ? `${tierName} • ${selectedSeats.join(', ')}`
        : `${tierName} • ${count} Seat(s)`;

    try {
      const booking = await api.bookTickets(selectedEvent.id, count, unitPrice, seatsLabel);
      setSelectedSeats([]);
      setTicketQty(1);
      setHoloBooking(booking);
      await loadAll();
    } catch (err: any) {
      notify(err.message);
    }
  };

  const handleCancelBooking = async (bookingId: number) => {
    try {
      await api.cancelBooking(bookingId);
      notify(`Booking #BK-${bookingId} cancelled. Seats returned to arena.`);
      await loadAll();
    } catch (err: any) {
      notify(err.message);
    }
  };

  const handleCreateAdminEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminError('');
    try {
      await api.createEvent({
        ...adminEventForm,
        eventCode: adminEventForm.eventCode.trim().toUpperCase(),
        ticketPrice: Number(adminEventForm.ticketPrice),
        seatsAvailable: Number(adminEventForm.seatsAvailable),
      });
      setAdminModalOpen(false);
      notify(`Published event ${adminEventForm.eventCode.toUpperCase()}`);
      await loadAll();
    } catch (err: any) {
      setAdminError(err.message);
    }
  };

  const handleAddSeats = async (ev: ApiEvent) => {
    const val = prompt(`Add seats to ${ev.name} (whole number):`, '40');
    if (!val) return;
    try {
      await api.addSeats(ev.id, Number(val));
      notify(`Added +${val} seats to ${ev.eventCode}`);
      await loadAll();
    } catch (err: any) {
      notify(err.message);
    }
  };

  const handleDeleteEvent = async (ev: ApiEvent) => {
    if (!confirm(`Delete ${ev.name}?`)) return;
    try {
      await api.deleteEvent(ev.id);
      notify(`Deleted ${ev.eventCode}`);
      await loadAll();
    } catch (err: any) {
      notify(err.message);
    }
  };

  const activeBookingsCount = bookings.filter((b) => b.status === 'CONFIRMED').length;

  const filteredEvents = events.filter((ev) => {
    const q = searchText.toLowerCase().trim();
    const matchText =
      !q ||
      ev.name.toLowerCase().includes(q) ||
      ev.venue.toLowerCase().includes(q) ||
      ev.eventCode.toLowerCase().includes(q);
    const matchCat = catFilter === 'All' || ev.category === catFilter;
    const matchPrice = ev.ticketPrice <= maxPrice;
    return matchText && matchCat && matchPrice;
  });

  return (
    <div>
      {/* Toast Notification */}
      <div id="toastNotification" className={toast ? 'show' : ''}>
        {toast}
      </div>

      {/* TOP NAVIGATION HEADER */}
      <header className="top-bar">
        <div className="top-bar-inner">
          <div className="brand-group">
            <div className="brand-icon" aria-hidden="true">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
                <path d="M13 5v2" />
                <path d="M13 17v2" />
                <path d="M13 11v2" />
              </svg>
            </div>
            <span className="brand-title">TicketWave</span>
            <span className="studio-pill">3D Studio</span>
          </div>

          <nav className="nav-segmented">
            <button
              className={`seg-btn ${activeTab === 'venue' ? 'active' : ''}`}
              onClick={() => setActiveTab('venue')}
            >
              3D Venue Map
            </button>
            <button
              className={`seg-btn ${activeTab === 'events' ? 'active' : ''}`}
              onClick={() => setActiveTab('events')}
            >
              All Events
            </button>
            <button
              className={`seg-btn ${activeTab === 'bookings' ? 'active' : ''}`}
              onClick={() => setActiveTab('bookings')}
            >
              My Bookings <span className="badge-num">{activeBookingsCount}</span>
            </button>
            {user?.role === 'ADMIN' && (
              <button
                className={`seg-btn ${activeTab === 'admin' ? 'active' : ''}`}
                onClick={() => setActiveTab('admin')}
              >
                Admin Portal
              </button>
            )}
          </nav>

          <div className="account-cluster">
            <div className="user-chip">
              <span className={`status-dot ${user?.role === 'ADMIN' ? 'admin' : ''}`} />
              <span>{user ? user.name : 'Guest'}</span>
              <span className="role-tag">{user ? user.role : 'SIGN IN'}</span>
            </div>
            <button className="switch-btn" onClick={() => setAuthModalOpen(true)}>
              Switch Account
            </button>
          </div>
        </div>
      </header>

      {/* VIEW 1: 3D VENUE MAP */}
      {activeTab === 'venue' && selectedEvent && (
        <main className="venue-workspace">
          <Venue3DCanvas
            events={events}
            selectedEvent={selectedEvent}
            onSelectEvent={(ev) => {
              setSelectedEventId(ev.id);
              setSelectedSeats([]);
              setTicketQty(ev.seatsAvailable > 0 ? 1 : 0);
            }}
            selectedTierKey={selectedTierKey}
            onSelectTier={setSelectedTierKey}
            selectedSeats={selectedSeats}
            onToggleSeat={handleToggle3DSeat}
            formatINR={formatINR}
          />

          <aside className="booking-sidebar">
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span className={`cat-badge cat-${selectedEvent.category}`}>{selectedEvent.category}</span>
                <span className="mono" style={{ fontSize: 11, color: 'var(--ink-faint)' }}>
                  {selectedEvent.eventCode}
                </span>
              </div>
              <h1 className="event-title-lg">{selectedEvent.name}</h1>
              <p className="event-desc-sm">{selectedEvent.description}</p>
            </div>

            <div className="meta-card">
              <div className="meta-line">
                <span style={{ color: 'var(--terra-deep)', fontWeight: 700 }}>&#9906;</span>
                <span>{selectedEvent.venue}</span>
              </div>
              <div className="meta-line">
                <span style={{ color: 'var(--sage-deep)', fontWeight: 700 }}>&#128197;</span>
                <span>{formatDateTime(selectedEvent.dateTime)}</span>
              </div>
              <div className="meta-capacity-row">
                <span style={{ color: 'var(--ink-muted)' }}>Remaining Capacity</span>
                <strong style={{ color: selectedEvent.seatsAvailable > 0 ? 'var(--sage-deep)' : 'var(--terra-deep)' }}>
                  {selectedEvent.seatsAvailable} / {selectedEvent.totalSeats || 240} seats
                </strong>
              </div>
            </div>

            <div>
              <span className="section-label">Select Arena Tier</span>
              <div className="tier-cards-list">
                {(['VIP', 'MID', 'GEN'] as const).map((key) => {
                  const tier = ARENA_TIERS[key];
                  const dotColor = key === 'VIP' ? '#e89984' : key === 'MID' ? '#7fb29a' : '#9db8cc';
                  return (
                    <button
                      key={key}
                      type="button"
                      className={`tier-option-card ${selectedTierKey === key ? 'active' : ''}`}
                      onClick={() => setSelectedTierKey(key)}
                    >
                      <div className="tier-card-left">
                        <span className="tier-dot" style={{ background: dotColor }} />
                        <div>
                          <div className="tier-name">{tier.name}</div>
                          <div className="tier-sub">{tier.sub}</div>
                        </div>
                      </div>
                      <span className="tier-price">
                        {formatINR(Math.round(selectedEvent.ticketPrice * tier.multiplier))}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span className="section-label" style={{ margin: 0 }}>
                  3D Seats:
                </span>
                <button
                  type="button"
                  style={{ fontSize: 11, fontWeight: 600, color: 'var(--terra-deep)' }}
                  onClick={() => {
                    setSelectedSeats([]);
                    setTicketQty(selectedEvent.seatsAvailable > 0 ? 1 : 0);
                  }}
                >
                  Clear selection
                </button>
              </div>
              <div className="seats-pill-row">
                {selectedSeats.length === 0 ? (
                  <span style={{ fontSize: 11.5, color: 'var(--ink-faint)' }}>No 3D seats selected yet</span>
                ) : (
                  selectedSeats.map((sid) => (
                    <span key={sid} className="selected-seat-pill">
                      <span>{sid}</span>
                      <button
                        type="button"
                        style={{ fontWeight: 800, color: 'var(--terra-deep)' }}
                        onClick={() => {
                          const next = selectedSeats.filter((s) => s !== sid);
                          setSelectedSeats(next);
                          setTicketQty(Math.max(1, next.length));
                        }}
                      >
                        &times;
                      </button>
                    </span>
                  ))
                )}
              </div>
            </div>

            <div className="qty-stepper-row">
              <div>
                <div style={{ fontSize: 12.5, fontWeight: 700 }}>Ticket Quantity</div>
                <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>Click 3D seats or adjust count</div>
              </div>
              <div className="stepper-controls">
                <button
                  type="button"
                  className="stepper-btn"
                  disabled={selectedEvent.seatsAvailable === 0 || ticketQty <= 1}
                  onClick={() => adjustQty(-1)}
                >
                  &minus;
                </button>
                <strong style={{ minWidth: 18, textAlign: 'center' }}>
                  {selectedEvent.seatsAvailable === 0 ? 0 : Math.max(1, selectedSeats.length || ticketQty)}
                </strong>
                <button
                  type="button"
                  className="stepper-btn"
                  disabled={selectedEvent.seatsAvailable === 0 || ticketQty >= selectedEvent.seatsAvailable}
                  onClick={() => adjustQty(1)}
                >
                  +
                </button>
              </div>
            </div>

            {(() => {
              const qty =
                selectedEvent.seatsAvailable === 0 ? 0 : Math.max(1, selectedSeats.length || ticketQty);
              const unitP = Math.round(selectedEvent.ticketPrice * ARENA_TIERS[selectedTierKey].multiplier);
              const total = qty * unitP;
              return (
                <>
                  <div className="summary-box">
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--ink-muted)' }}>
                      <span>
                        {qty} &times; {formatINR(unitP)} ({ARENA_TIERS[selectedTierKey].name})
                      </span>
                      <strong style={{ color: 'var(--ink)' }}>{formatINR(total)}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--ink-muted)' }}>
                      <span>Booking &amp; Convenience Fee</span>
                      <strong style={{ color: 'var(--sage-deep)' }}>&#8377;0</strong>
                    </div>
                    <div className="summary-total-line">
                      <span>Total Amount</span>
                      <span>{formatINR(total)}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="btn-primary-sage"
                    disabled={selectedEvent.seatsAvailable === 0 || qty < 1}
                    onClick={handleConfirmBooking}
                  >
                    {selectedEvent.seatsAvailable === 0 ? 'Sold Out' : `Confirm Booking (${formatINR(total)})`}
                  </button>
                </>
              );
            })()}
          </aside>
        </main>
      )}

      {/* VIEW 2: ALL EVENTS DIRECTORY */}
      {activeTab === 'events' && (
        <section className="container-wide">
          <div className="view-header">
            <div>
              <h1 style={{ fontSize: 23, fontWeight: 800 }}>Upcoming Events in India</h1>
              <p style={{ fontSize: 13, color: 'var(--ink-muted)', marginTop: 3 }}>
                Search by name, venue, or event code, and filter by category or &#8377; INR price.
              </p>
            </div>
          </div>

          <div className="card-white filters-toolbar">
            <input
              type="text"
              className="input-clean"
              style={{ width: 260 }}
              placeholder="Search event, venue, or code..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
            />

            <div className="cat-pills">
              {['All', 'Concert', 'Conference', 'Sports', 'Theatre'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`cat-pill-btn ${catFilter === cat ? 'active' : ''}`}
                  onClick={() => setCatFilter(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
              <span style={{ color: 'var(--ink-muted)', fontWeight: 600 }}>Max Price:</span>
              <strong style={{ minWidth: 60 }}>{formatINR(maxPrice)}</strong>
              <input
                type="range"
                min={500}
                max={5000}
                step={250}
                value={maxPrice}
                style={{ accentColor: 'var(--sage-deep)' }}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
              />
            </div>
          </div>

          <div className="events-grid">
            {filteredEvents.map((ev) => (
              <div key={ev.id} className="card-white evt-card">
                <div>
                  <div className={`evt-banner banner-${ev.category}`}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className={`cat-badge cat-${ev.category}`}>{ev.category}</span>
                      <span
                        className="mono"
                        style={{
                          fontSize: 11,
                          background: 'rgba(255,255,255,0.88)',
                          padding: '2px 8px',
                          borderRadius: 6,
                        }}
                      >
                        {ev.eventCode}
                      </span>
                    </div>
                    <strong style={{ fontSize: 12 }}>{formatDateTime(ev.dateTime)}</strong>
                  </div>
                  <h3 style={{ fontSize: 16.5, fontWeight: 800, marginTop: 12 }}>{ev.name}</h3>
                  <p style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginTop: 4 }}>{ev.venue}</p>
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    paddingTop: 12,
                    borderTop: '1px solid var(--border)',
                  }}
                >
                  <div>
                    <strong>{formatINR(ev.ticketPrice)}</strong>
                    <div
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        color: ev.seatsAvailable === 0 ? 'var(--terra-deep)' : 'var(--sage-deep)',
                      }}
                    >
                      {ev.seatsAvailable === 0 ? 'Sold Out' : `${ev.seatsAvailable} seats left`}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-primary-sage"
                    style={{ width: 'auto', padding: '8px 16px', fontSize: 12 }}
                    disabled={ev.seatsAvailable === 0}
                    onClick={() => {
                      setSelectedEventId(ev.id);
                      setSelectedSeats([]);
                      setTicketQty(1);
                      setActiveTab('venue');
                    }}
                  >
                    {ev.seatsAvailable === 0 ? 'Sold Out' : 'Book Tickets'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* VIEW 3: MY BOOKINGS */}
      {activeTab === 'bookings' && (
        <section className="container-wide">
          <div className="view-header">
            <div>
              <h1 style={{ fontSize: 23, fontWeight: 800 }}>My Bookings</h1>
              <p style={{ fontSize: 13, color: 'var(--ink-muted)', marginTop: 3 }}>
                View your confirmed ticket passes or cancel reservations before event start to release seats.
              </p>
            </div>
          </div>

          {bookings.length === 0 ? (
            <div className="card-white" style={{ padding: 36, textAlign: 'center', color: 'var(--ink-muted)' }}>
              You have no bookings yet. Select seats on the 3D Venue Map to book.
            </div>
          ) : (
            bookings.map((bk) => (
              <div key={bk.id} className="card-white booking-row-card">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="mono" style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-muted)' }}>
                      #BK-{bk.id}
                    </span>
                    <span className={`status-pill status-${bk.status.toLowerCase()}`}>{bk.status}</span>
                  </div>
                  <strong>{bk.event?.name}</strong>
                  <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                    {bk.event?.venue} &bull; {bk.event?.dateTime ? formatDateTime(bk.event.dateTime) : ''}
                  </span>
                  <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--sage-deep)' }}>{bk.seatsLabel}</span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ textAlign: 'right' }}>
                    <strong>{formatINR(bk.totalPrice)}</strong>
                    <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{bk.tickets} Ticket(s)</div>
                  </div>

                  {bk.status === 'CONFIRMED' && (
                    <>
                      <button type="button" className="btn-xs sage" onClick={() => setHoloBooking(bk)}>
                        3D Pass
                      </button>
                      <button type="button" className="btn-xs terra" onClick={() => handleCancelBooking(bk.id)}>
                        Cancel Booking
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </section>
      )}

      {/* VIEW 4: ADMIN PORTAL */}
      {activeTab === 'admin' && user?.role === 'ADMIN' && (
        <section className="container-wide">
          <div className="view-header">
            <div>
              <h1 style={{ fontSize: 23, fontWeight: 800 }}>Admin Venue &amp; Event Portal</h1>
              <p style={{ fontSize: 13, color: 'var(--ink-muted)', marginTop: 3 }}>
                Create events with unique event codes, update schedules, or add seats to existing events.
              </p>
            </div>
            <button
              type="button"
              className="btn-primary-sage"
              style={{ width: 'auto', padding: '10px 18px' }}
              onClick={() => {
                setAdminError('');
                setAdminModalOpen(true);
              }}
            >
              + Add New Event
            </button>
          </div>

          <div className="card-white table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Event Code</th>
                  <th>Event &amp; Category</th>
                  <th>Date &amp; Venue</th>
                  <th>Base Price</th>
                  <th>Seats Available</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {events.map((ev) => (
                  <tr key={ev.id}>
                    <td className="mono" style={{ fontWeight: 700 }}>
                      {ev.eventCode}
                    </td>
                    <td>
                      <strong>{ev.name}</strong>
                      <div style={{ marginTop: 4 }}>
                        <span className={`cat-badge cat-${ev.category}`}>{ev.category}</span>
                      </div>
                    </td>
                    <td>
                      <div>{formatDateTime(ev.dateTime)}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>{ev.venue}</div>
                    </td>
                    <td style={{ fontWeight: 700 }}>{formatINR(ev.ticketPrice)}</td>
                    <td style={{ fontWeight: 700 }}>
                      {ev.seatsAvailable} / {ev.totalSeats || 240}
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <button
                        type="button"
                        className="btn-xs sage"
                        style={{ marginRight: 6 }}
                        onClick={() => handleAddSeats(ev)}
                      >
                        + Add Seats
                      </button>
                      <button type="button" className="btn-xs terra" onClick={() => handleDeleteEvent(ev)}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* INTERACTIVE VIP PASS & 3D ARENA ENTRANCE OVERLAY */}
      {authModalOpen && (
        <div className="auth-screen-overlay">
          <div className="auth-box-wrap">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12,
                marginBottom: 16,
              }}
            >
              <div className="brand-group">
                <div className="brand-icon">TW</div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <strong style={{ fontSize: 17 }}>TicketWave</strong>
                    <span className="studio-pill">VIP Box Office Entrance</span>
                  </div>
                  <p style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                    Sign in or mint a new VIP Arena Pass (INR &#8377;)
                  </p>
                </div>
              </div>
              {user && (
                <button type="button" className="switch-btn" onClick={() => setAuthModalOpen(false)}>
                  Back to 3D Venue &rarr;
                </button>
              )}
            </div>

            <div className="auth-grid">
              <div className="ticket-auth-card">
                <div className="ticket-auth-head">
                  <div className="demo-pass-strip">
                    <span style={{ fontWeight: 700, color: 'var(--ink-muted)' }}>1-Click Demo Passes:</span>
                    <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn-xs sage"
                        onClick={() => handleQuickDemoLogin('aarav@ticketwave.in', 'Password@1')}
                      >
                        Aarav Sharma — User
                      </button>
                      <button
                        type="button"
                        className="btn-xs terra"
                        onClick={() => handleQuickDemoLogin('admin@ticketwave.in', 'Admin@123')}
                      >
                        Admin — Organizer
                      </button>
                    </div>
                  </div>

                  <div className="auth-tab-bar">
                    <button
                      type="button"
                      className={`auth-tab-btn ${authTab === 'login' ? 'active' : ''}`}
                      onClick={() => setAuthTab('login')}
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      className={`auth-tab-btn ${authTab === 'register' ? 'active' : ''}`}
                      onClick={() => setAuthTab('register')}
                    >
                      Register VIP Pass
                    </button>
                  </div>
                </div>

                <div className="perforation-divider">
                  <div className="perforation-line" />
                </div>

                <form className="auth-form-body" onSubmit={handleAuthSubmit}>
                  {authError && <div className="error-banner">{authError}</div>}

                  {authTab === 'register' && (
                    <div className="two-col">
                      <div>
                        <label className="section-label" style={{ marginBottom: 4 }}>
                          Full Name (Engraved on Pass)
                        </label>
                        <input
                          type="text"
                          className="input-clean"
                          style={{ width: '100%' }}
                          placeholder="e.g., Riya Deshmukh"
                          required
                          value={authForm.name}
                          onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                        />
                      </div>
                      <div>
                        <label className="section-label" style={{ marginBottom: 4 }}>
                          Pass Role
                        </label>
                        <div className="role-selector">
                          <button
                            type="button"
                            className={`role-choice ${regRole === 'USER' ? 'active-user' : ''}`}
                            onClick={() => setRegRole('USER')}
                          >
                            User
                          </button>
                          <button
                            type="button"
                            className={`role-choice ${regRole === 'ADMIN' ? 'active-admin' : ''}`}
                            onClick={() => setRegRole('ADMIN')}
                          >
                            Organizer
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="section-label" style={{ marginBottom: 4 }}>
                      Email Address
                    </label>
                    <input
                      type="email"
                      className="input-clean"
                      style={{ width: '100%' }}
                      placeholder="aarav@ticketwave.in"
                      required
                      value={authForm.email}
                      onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                    />
                  </div>

                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <label className="section-label" style={{ margin: 0 }}>
                        Password
                      </label>
                      <button
                        type="button"
                        style={{ fontSize: 11, fontWeight: 700, color: 'var(--sage-deep)' }}
                        onClick={() => setShowPwd(!showPwd)}
                      >
                        {showPwd ? 'Hide Password' : 'Show Password'}
                      </button>
                    </div>
                    <input
                      type={showPwd ? 'text' : 'password'}
                      className="input-clean"
                      style={{ width: '100%' }}
                      placeholder="Enter password"
                      required
                      value={authForm.password}
                      onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                    />
                  </div>

                  <button type="submit" className="btn-primary-sage">
                    {authTab === 'login' ? 'Enter 3D Studio' : 'Mint VIP Pass & Enter'}
                  </button>
                </form>
              </div>

              {/* Live VIP Pass Preview */}
              <div className={`live-vip-pass ${regRole === 'ADMIN' && authTab === 'register' ? 'admin-theme' : ''}`}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 800,
                        textTransform: 'uppercase',
                        letterSpacing: '0.06em',
                        color: 'var(--sage-deep)',
                      }}
                    >
                      {regRole === 'ADMIN' && authTab === 'register'
                        ? 'Organizer All-Access Pass'
                        : 'Arena Guest Pass'}
                    </span>
                    <span
                      className="mono"
                      style={{
                        fontSize: 11,
                        padding: '3px 9px',
                        borderRadius: 99,
                        background: 'rgba(255,255,255,0.88)',
                        border: '1px solid var(--border)',
                        color: 'var(--ink-muted)',
                      }}
                    >
                      TW-3D-IN
                    </span>
                  </div>

                  <div style={{ marginTop: 18 }}>
                    <span style={{ fontSize: 10.5, textTransform: 'uppercase', color: 'var(--ink-faint)' }}>
                      Pass Holder
                    </span>
                    <h2 style={{ fontSize: 21, fontWeight: 800, marginTop: 2 }}>
                      {authTab === 'register'
                        ? authForm.name || 'Your Engraved Name'
                        : authForm.email.split('@')[0] || 'Aarav Sharma'}
                    </h2>
                    <p style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginTop: 2 }}>
                      {authForm.email || 'aarav@ticketwave.in'}
                    </p>
                  </div>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: 10,
                    padding: '11px 13px',
                    borderRadius: 13,
                    background: 'rgba(255,255,255,0.85)',
                    border: '1px solid var(--border)',
                    fontSize: 12,
                    margin: '16px 0',
                  }}
                >
                  <div>
                    <span style={{ fontSize: 10, textTransform: 'uppercase', color: 'var(--ink-faint)', display: 'block' }}>
                      Circuit
                    </span>
                    <strong>Mumbai &bull; Bengaluru</strong>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <span style={{ fontSize: 10, textTransform: 'uppercase', color: 'var(--ink-faint)', display: 'block' }}>
                      Currency
                    </span>
                    <strong>INR (&#8377;)</strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* HOLOGRAPHIC TICKET PASS MODAL */}
      {holoBooking && (
        <div className="modal-overlay">
          <div className="modal-panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <span className="status-pill status-confirmed">Booking Confirmed</span>
              <button
                type="button"
                onClick={() => setHoloBooking(null)}
                style={{ fontSize: 20, color: 'var(--ink-muted)' }}
              >
                &times;
              </button>
            </div>

            <div className="holo-pass-card">
              <div className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                PASS #BK-{holoBooking.id} &bull; {holoBooking.event?.eventCode}
              </div>
              <h3 style={{ fontSize: 17, fontWeight: 800, marginTop: 4 }}>{holoBooking.event?.name}</h3>
              <p style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 4 }}>{holoBooking.event?.venue}</p>

              <div style={{ margin: '14px 0', borderTop: '1px dashed #c4bfb4' }} />

              <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr 1fr', gap: 8, fontSize: 12 }}>
                <div>
                  <span style={{ fontSize: 10, textTransform: 'uppercase', color: 'var(--ink-faint)', display: 'block' }}>
                    Seats
                  </span>
                  <strong>{holoBooking.seatsLabel}</strong>
                </div>
                <div>
                  <span style={{ fontSize: 10, textTransform: 'uppercase', color: 'var(--ink-faint)', display: 'block' }}>
                    Tickets
                  </span>
                  <strong>{holoBooking.tickets} Admitted</strong>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span style={{ fontSize: 10, textTransform: 'uppercase', color: 'var(--ink-faint)', display: 'block' }}>
                    Total Paid
                  </span>
                  <strong>{formatINR(holoBooking.totalPrice)}</strong>
                </div>
              </div>
            </div>

            <button
              type="button"
              className="btn-primary-sage"
              style={{ marginTop: 16 }}
              onClick={() => {
                setHoloBooking(null);
                setActiveTab('bookings');
              }}
            >
              View in My Bookings
            </button>
          </div>
        </div>
      )}

      {/* ADMIN ADD EVENT MODAL */}
      {adminModalOpen && (
        <div className="modal-overlay">
          <div className="modal-panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ fontSize: 17, fontWeight: 800 }}>Add New Event</h3>
              <button
                type="button"
                onClick={() => setAdminModalOpen(false)}
                style={{ fontSize: 20, color: 'var(--ink-muted)' }}
              >
                &times;
              </button>
            </div>

            <form style={{ display: 'flex', flexDirection: 'column', gap: 11 }} onSubmit={handleCreateAdminEvent}>
              {adminError && <div className="error-banner">{adminError}</div>}
              <div className="two-col">
                <div>
                  <label className="section-label" style={{ marginBottom: 4 }}>
                    Unique Event Code *
                  </label>
                  <input
                    type="text"
                    className="input-clean mono"
                    style={{ width: '100%' }}
                    placeholder="EVT-2026-BLR"
                    required
                    value={adminEventForm.eventCode}
                    onChange={(e) => setAdminEventForm({ ...adminEventForm, eventCode: e.target.value })}
                  />
                </div>
                <div>
                  <label className="section-label" style={{ marginBottom: 4 }}>
                    Category *
                  </label>
                  <select
                    className="input-clean"
                    style={{ width: '100%' }}
                    value={adminEventForm.category}
                    onChange={(e) => setAdminEventForm({ ...adminEventForm, category: e.target.value })}
                  >
                    <option value="Concert">Concert</option>
                    <option value="Conference">Conference</option>
                    <option value="Sports">Sports</option>
                    <option value="Theatre">Theatre</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="section-label" style={{ marginBottom: 4 }}>
                  Event Name *
                </label>
                <input
                  type="text"
                  className="input-clean"
                  style={{ width: '100%' }}
                  placeholder="Bengaluru Indie Symphony"
                  required
                  value={adminEventForm.name}
                  onChange={(e) => setAdminEventForm({ ...adminEventForm, name: e.target.value })}
                />
              </div>

              <div>
                <label className="section-label" style={{ marginBottom: 4 }}>
                  Venue *
                </label>
                <input
                  type="text"
                  className="input-clean"
                  style={{ width: '100%' }}
                  placeholder="Palace Grounds, Bengaluru"
                  required
                  value={adminEventForm.venue}
                  onChange={(e) => setAdminEventForm({ ...adminEventForm, venue: e.target.value })}
                />
              </div>

              <div className="two-col">
                <div>
                  <label className="section-label" style={{ marginBottom: 4 }}>
                    Date &amp; Time *
                  </label>
                  <input
                    type="datetime-local"
                    className="input-clean"
                    style={{ width: '100%' }}
                    required
                    value={adminEventForm.dateTime}
                    onChange={(e) => setAdminEventForm({ ...adminEventForm, dateTime: e.target.value })}
                  />
                </div>
                <div>
                  <label className="section-label" style={{ marginBottom: 4 }}>
                    Section B1 Price (&#8377;) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    className="input-clean"
                    style={{ width: '100%' }}
                    required
                    value={adminEventForm.ticketPrice}
                    onChange={(e) => setAdminEventForm({ ...adminEventForm, ticketPrice: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div>
                <label className="section-label" style={{ marginBottom: 4 }}>
                  Seats Available (Max 240) *
                </label>
                <input
                  type="number"
                  min={0}
                  max={240}
                  className="input-clean"
                  style={{ width: '100%' }}
                  required
                  value={adminEventForm.seatsAvailable}
                  onChange={(e) => setAdminEventForm({ ...adminEventForm, seatsAvailable: Number(e.target.value) })}
                />
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
                <button
                  type="button"
                  className="btn-xs"
                  style={{ flex: 1, padding: 10 }}
                  onClick={() => setAdminModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary-sage" style={{ flex: 2, padding: 10 }}>
                  Save Event
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
