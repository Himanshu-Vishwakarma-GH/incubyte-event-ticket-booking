import { useCallback, useEffect, useState } from "react";
import { api } from "./api.js";

const CATEGORIES = ["All", "Music", "Tech", "Comedy", "Food", "Theatre", "Sports", "Other"];

const CATEGORY_GRADIENTS = {
  Music: "linear-gradient(135deg,#4f46e5,#9333ea)",
  Tech: "linear-gradient(135deg,#2563eb,#06b6d4)",
  Comedy: "linear-gradient(135deg,#d97706,#ef4444)",
  Food: "linear-gradient(135deg,#ea580c,#f59e0b)",
  Theatre: "linear-gradient(135deg,#7c3aed,#db2777)",
  Sports: "linear-gradient(135deg,#059669,#84cc16)",
  Other: "linear-gradient(135deg,#475569,#7c3aed)",
};

const CATEGORY_ICONS = {
  Music: "music_note",
  Tech: "memory",
  Comedy: "theater_comedy",
  Food: "restaurant",
  Theatre: "theater_comedy",
  Sports: "sports_soccer",
  Other: "confirmation_number",
};

function formatDate(iso) {
  return new Date(iso).toLocaleString("en-IN", {
    weekday: "short", day: "numeric", month: "short", year: "numeric",
    hour: "numeric", minute: "2-digit",
  });
}

function money(value) {
  return `₹${Number(value).toLocaleString("en-IN")}`;
}

function Icon({ name, className = "text-[20px]" }) {
  return <span className={`material-symbols-outlined ${className}`}>{name}</span>;
}

function Logo({ onClick }) {
  return (
    <button onClick={onClick} className="flex items-center gap-2.5">
      <span className="btn-gradient flex h-9 w-9 items-center justify-center rounded-lg text-white shadow-lg shadow-indigo-600/30">
        <Icon name="confirmation_number" className="text-[20px]" />
      </span>
      <span className="font-headline text-xl font-extrabold tracking-tight text-on-surface">
        Event<span className="text-primary">ly</span>
      </span>
    </button>
  );
}

export default function App() {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem("user")); } catch { return null; }
  });
  const [view, setView] = useState("events"); // events | bookings | admin | auth
  const [events, setEvents] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [bookingFilter, setBookingFilter] = useState("all");
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [filters, setFilters] = useState({
    name: "", venue: "", category: "All", min_price: "", max_price: "",
    date_from: "", date_to: "",
  });

  const flash = (msg) => { setNotice(msg); setError(""); setTimeout(() => setNotice(""), 4000); };
  const fail = (err) => { setError(err.message); setTimeout(() => setError(""), 5000); };

  const loadEvents = useCallback(async (f = filters) => {
    const params = new URLSearchParams();
    if (f.name) params.set("name", f.name);
    if (f.venue) params.set("venue", f.venue);
    if (f.category && f.category !== "All") params.set("category", f.category);
    if (f.min_price) params.set("min_price", f.min_price);
    if (f.max_price) params.set("max_price", f.max_price);
    if (f.date_from) params.set("date_from", new Date(f.date_from).toISOString());
    if (f.date_to) params.set("date_to", new Date(f.date_to).toISOString());
    const qs = params.toString();
    setEvents(await api(qs ? `/api/events/search?${qs}` : "/api/events"));
  }, [filters]);

  const loadBookings = useCallback(async () => {
    setBookings(await api("/api/bookings/me"));
  }, []);

  useEffect(() => { loadEvents().catch(fail).finally(() => setLoadingEvents(false)); }, []); // initial load
  useEffect(() => {
    if (user && view === "bookings") loadBookings().catch(fail);
  }, [user, view, loadBookings]);

  function handleAuth(data) {
    localStorage.setItem("token", data.access_token);
    localStorage.setItem("user", JSON.stringify(data.user));
    setUser(data.user);
    setView("events");
    flash(`Welcome, ${data.user.name}!`);
  }

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
    setView("events");
  }

  async function book(event, tickets) {
    if (!user) { setView("auth"); return; }
    try {
      const booking = await api(`/api/events/${event.id}/book`, {
        method: "POST", body: JSON.stringify({ tickets }),
      });
      flash(`Booked ${booking.tickets} ticket(s) for ${event.name} — total ${money(booking.total_price)}`);
      await loadEvents();
    } catch (err) { fail(err); }
  }

  async function cancel(booking) {
    try {
      await api(`/api/bookings/${booking.id}/cancel`, { method: "POST" });
      flash("Booking cancelled, seats returned.");
      await loadBookings();
      await loadEvents();
    } catch (err) { fail(err); }
  }

  const notices = (
    <>
      {notice && (
        <div className="mb-5 flex items-center gap-2 rounded-xl border border-success/40 bg-success/10 px-4 py-3 font-medium text-emerald-300">
          <Icon name="check_circle" /> {notice}
        </div>
      )}
      {error && (
        <div className="mb-5 flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 font-medium text-error">
          <Icon name="error" /> {error}
        </div>
      )}
    </>
  );

  if (view === "auth") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-surface-lowest px-4 py-12"
        style={{ backgroundImage: "radial-gradient(ellipse 70% 50% at 50% -10%, rgba(79,70,229,0.35), transparent)" }}>
        <div className="w-full max-w-[440px]">
          {notices}
          <AuthForm onAuth={handleAuth} onError={fail} />
          <button onClick={() => setView("events")}
            className="mt-6 flex w-full items-center justify-center gap-1 text-sm font-medium text-on-surface-variant hover:text-primary">
            <Icon name="arrow_back" className="text-[18px]" /> Back to events
          </button>
        </div>
      </div>
    );
  }

  const visibleBookings = bookings.filter(
    (b) => bookingFilter === "all" || b.status === bookingFilter
  );

  return (
    <div className="min-h-screen bg-ink">
      <header className="sticky top-0 z-40 border-b border-outline-variant/50 bg-[#131317]/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-3 px-4 py-3 sm:px-8">
          <Logo onClick={() => setView("events")} />
          <nav className="order-3 mx-auto flex items-center gap-1 rounded-full border border-outline-variant/50 bg-surface-low p-1 text-sm font-medium lg:order-none">
            <NavBtn active={view === "events"} onClick={() => setView("events")}>Events</NavBtn>
            {user && <NavBtn active={view === "bookings"} onClick={() => setView("bookings")}>My Bookings</NavBtn>}
            {user?.is_admin && <NavBtn active={view === "admin"} onClick={() => setView("admin")}>Admin</NavBtn>}
          </nav>
          <div className="ml-auto flex items-center gap-3 lg:ml-0">
            {user ? (
              <>
                <span className="hidden text-sm text-on-surface-variant md:inline">
                  {user.email || user.name}{user.is_admin ? " (admin)" : ""}
                </span>
                <button onClick={logout}
                  className="flex items-center gap-1.5 rounded-full border border-outline-variant px-4 py-2 text-sm font-medium text-on-surface hover:border-primary/60 hover:text-primary">
                  <Icon name="logout" className="text-[18px]" /> Sign out
                </button>
              </>
            ) : (
              <button onClick={() => setView("auth")}
                className="btn-gradient rounded-full px-5 py-2 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25">
                Login / Register
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] px-4 py-8 sm:px-8">
        {notices}

        {view === "events" && (
          <>
            <section className="relative mb-8 overflow-hidden rounded-3xl border border-outline-variant/50 p-8 sm:p-12"
              style={{ background: "linear-gradient(120deg,#1e1b4b 0%,#4f46e5 55%,#7c3aed 100%)" }}>
              <div className="absolute inset-0 bg-gradient-to-r from-black/35 via-transparent to-transparent" />
              <div className="relative">
                <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-indigo-100">
                  <Icon name="local_activity" className="text-[16px]" /> Live this season
                </p>
                <h1 className="font-headline text-3xl font-extrabold text-white sm:text-5xl">
                  Discover live experiences
                </h1>
                <p className="mt-3 max-w-xl text-indigo-100">
                  Concerts, summits, comedy and food fests — book seats in seconds, cancel anytime before showtime.
                </p>
              </div>
            </section>
            <SearchBar filters={filters} setFilters={setFilters}
              onSearch={() => loadEvents().catch(fail)}
              onCategory={(category) => {
                const next = { ...filters, category };
                setFilters(next); loadEvents(next).catch(fail);
              }}
              onReset={() => {
                const empty = { name: "", venue: "", category: "All", min_price: "", max_price: "", date_from: "", date_to: "" };
                setFilters(empty); loadEvents(empty).catch(fail);
              }} />
            {loadingEvents ? (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading events">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="animate-pulse overflow-hidden rounded-2xl border border-outline-variant/50 bg-surface">
                    <div className="h-28 bg-surface-high" />
                    <div className="space-y-3 p-5">
                      <div className="h-5 w-3/4 rounded bg-surface-high" />
                      <div className="h-4 w-1/2 rounded bg-surface-high" />
                      <div className="h-4 w-2/3 rounded bg-surface-high" />
                      <div className="h-10 rounded-lg bg-surface-high" />
                    </div>
                  </div>
                ))}
              </div>
            ) : events.length === 0 ? (
              <div className="py-16 text-center text-on-surface-variant">
                <Icon name="event_busy" className="mb-2 text-[40px] text-outline" />
                <p>No upcoming events match your search.</p>
              </div>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {events.map((event) => (
                  <EventCard key={event.id} event={event} onBook={book} loggedIn={!!user} />
                ))}
              </div>
            )}
          </>
        )}

        {view === "bookings" && user && (
          <>
            <h1 className="font-headline text-3xl font-extrabold">My Bookings</h1>
            <p className="mb-6 mt-1 text-on-surface-variant">
              Your tickets, all in one place. Cancel anytime before the event starts.
            </p>
            <div className="mb-6 flex gap-2">
              {[["all", "All"], ["confirmed", "Confirmed"], ["cancelled", "Cancelled"]].map(([value, label]) => (
                <button key={value} onClick={() => setBookingFilter(value)}
                  className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                    bookingFilter === value
                      ? "btn-gradient text-white shadow-lg shadow-indigo-600/25"
                      : "border border-outline-variant bg-surface text-on-surface-variant hover:border-primary/60 hover:text-primary"
                  }`}>
                  {label}
                </button>
              ))}
            </div>
            {visibleBookings.length === 0 ? (
              <div className="py-16 text-center text-on-surface-variant">
                <Icon name="confirmation_number" className="mb-2 text-[40px] text-outline" />
                <p>{bookings.length === 0 ? "No bookings yet — grab some tickets!" : "No bookings in this filter."}</p>
              </div>
            ) : (
              <div className="space-y-4">
                {visibleBookings.map((b) => {
                  const cancelled = b.status !== "confirmed";
                  return (
                    <div key={b.id}
                      className={`card-hover flex flex-wrap items-center gap-4 rounded-2xl border border-outline-variant/50 bg-surface p-5 ${cancelled ? "opacity-60" : ""}`}>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate font-headline text-lg font-bold">{b.event?.name || `Event #${b.event_id}`}</p>
                          <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${
                            cancelled ? "bg-red-500/15 text-error" : "bg-success/15 text-emerald-300"
                          }`}>{b.status}</span>
                        </div>
                        <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-on-surface-variant">
                          {b.event && (
                            <>
                              <span className="inline-flex items-center gap-1">
                                <Icon name="location_on" className="text-[16px]" /> {b.event.venue}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Icon name="calendar_month" className="text-[16px]" /> {formatDate(b.event.starts_at)}
                              </span>
                            </>
                          )}
                        </p>
                        <p className="mt-1 text-sm text-on-surface-variant">
                          Booked {formatDate(b.booked_at)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-on-surface-variant">{b.tickets} ticket(s)</p>
                        <p className={`font-headline text-xl font-extrabold ${cancelled ? "line-through" : "text-primary"}`}>
                          {money(b.total_price)}
                        </p>
                      </div>
                      {!cancelled && (
                        <button onClick={() => cancel(b)}
                          className="flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-500">
                          <Icon name="cancel" className="text-[18px]" /> Cancel booking
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {view === "admin" && user?.is_admin && (
          <AdminPanel events={events} reload={() => loadEvents().catch(fail)} flash={flash} fail={fail} />
        )}
      </main>

      <footer className="border-t border-outline-variant/40 py-8 text-center text-sm text-on-surface-variant">
        Evently — built for the Incubyte Software Craftsperson Apprenticeship assessment.
      </footer>
    </div>
  );
}

function NavBtn({ active, onClick, children }) {
  return (
    <button onClick={onClick}
      className={`rounded-full px-4 py-1.5 transition ${
        active ? "btn-gradient font-semibold text-white shadow-md shadow-indigo-600/30"
               : "text-on-surface-variant hover:text-on-surface"
      }`}>
      {children}
    </button>
  );
}

const inputCls =
  "w-full rounded-lg border border-outline-variant/60 bg-surface-low px-3 py-2.5 text-sm text-on-surface placeholder:text-outline outline-none transition focus:border-primary-container focus:ring-2 focus:ring-indigo-500/30";

function SearchBar({ filters, setFilters, onSearch, onCategory, onReset }) {
  const set = (key) => (e) => setFilters({ ...filters, [key]: e.target.value });
  return (
    <div className="mb-8 rounded-2xl border border-outline-variant/50 bg-surface p-4 sm:p-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[20px] text-outline" />
          <input className={`${inputCls} pl-10`} placeholder="Search events…" value={filters.name} onChange={set("name")}
            onKeyDown={(e) => e.key === "Enter" && onSearch()} />
        </div>
        <div className="relative">
          <Icon name="location_on" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[20px] text-outline" />
          <input className={`${inputCls} pl-10`} placeholder="Venue…" value={filters.venue} onChange={set("venue")}
            onKeyDown={(e) => e.key === "Enter" && onSearch()} />
        </div>
        <div className="flex gap-2">
          <input className={inputCls} type="number" min="0" placeholder="Min ₹" value={filters.min_price} onChange={set("min_price")} />
          <input className={inputCls} type="number" min="0" placeholder="Max ₹" value={filters.max_price} onChange={set("max_price")} />
        </div>
        <div className="flex gap-2">
          <button onClick={onSearch}
            className="btn-gradient flex flex-1 items-center justify-center gap-1.5 rounded-lg px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25">
            <Icon name="search" className="text-[18px]" /> Search
          </button>
          <button onClick={onReset}
            className="rounded-lg border border-outline-variant px-4 py-2.5 text-sm font-semibold text-on-surface-variant hover:border-primary/60 hover:text-primary">
            Reset
          </button>
        </div>
        <label className="text-xs font-medium text-outline">From
          <input className={`${inputCls} mt-1`} type="date" value={filters.date_from} onChange={set("date_from")} />
        </label>
        <label className="text-xs font-medium text-outline">To
          <input className={`${inputCls} mt-1`} type="date" value={filters.date_to} onChange={set("date_to")} />
        </label>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {CATEGORIES.map((c) => (
          <button key={c} onClick={() => onCategory(c)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
              filters.category === c
                ? "btn-gradient text-white shadow-md shadow-indigo-600/30"
                : "border border-outline-variant bg-surface-low text-on-surface-variant hover:border-primary/60 hover:text-primary"
            }`}>
            {c}
          </button>
        ))}
      </div>
    </div>
  );
}

function EventCard({ event, onBook, loggedIn }) {
  const [tickets, setTickets] = useState(1);
  const started = new Date(event.starts_at) <= new Date();
  const soldOut = event.seats_available <= 0;
  const disabled = started || soldOut;
  const gradient = CATEGORY_GRADIENTS[event.category] || CATEGORY_GRADIENTS.Other;
  const icon = CATEGORY_ICONS[event.category] || CATEGORY_ICONS.Other;
  const clamp = (n) => Math.max(1, Math.min(event.seats_available || 1, n));

  return (
    <article className={`card-hover flex flex-col overflow-hidden rounded-2xl border border-outline-variant/50 bg-surface ${disabled ? "saturate-50" : ""}`}>
      <div className="relative h-28 shrink-0" style={{ background: gradient }}>
        <div className="absolute inset-0 bg-gradient-to-t from-black/45 to-transparent" />
        <Icon name={icon} className="absolute -bottom-3 right-3 text-[88px] text-white/20" />
        <span className="absolute left-4 top-4 rounded-full border border-white/25 bg-white/15 px-3 py-1 text-xs font-bold uppercase tracking-wide text-white backdrop-blur-md">
          {event.category}
        </span>
        {soldOut && (
          <span className="absolute right-4 top-4 rounded-full bg-red-600 px-3 py-1 text-xs font-bold uppercase tracking-wide text-white shadow-lg">
            Sold out
          </span>
        )}
        {started && !soldOut && (
          <span className="absolute right-4 top-4 rounded-full bg-black/60 px-3 py-1 text-xs font-bold uppercase tracking-wide text-white backdrop-blur-md">
            Started
          </span>
        )}
        <span className="absolute bottom-3 left-4 font-mono text-xs font-semibold tracking-widest text-white/85">
          {event.code}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h2 className="font-headline text-xl font-bold leading-snug">{event.name}</h2>
        <p className="mt-2 flex items-center gap-1.5 text-sm text-on-surface-variant">
          <Icon name="location_on" className="text-[18px] text-primary" /> {event.venue}
        </p>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-on-surface-variant">
          <Icon name="calendar_month" className="text-[18px] text-primary" /> {formatDate(event.starts_at)}
        </p>
        <div className="mt-4 flex items-end justify-between border-t border-outline-variant/40 pt-4">
          <p className="font-headline text-2xl font-extrabold">{money(event.price)}</p>
          <p className={`flex items-center gap-1 text-sm font-semibold ${soldOut ? "text-error" : "text-emerald-400"}`}>
            <Icon name="event_seat" className="text-[18px]" />
            {soldOut ? "0 seats left" : `${event.seats_available} seats left`}
          </p>
        </div>
        <div className="mt-4 flex items-center gap-2">
          <div className={`flex items-center rounded-lg border border-outline-variant/60 bg-surface-low ${disabled ? "opacity-40" : ""}`}>
            <button type="button" disabled={disabled} aria-label="Fewer tickets"
              onClick={() => setTickets((t) => clamp(t - 1))}
              className="px-2.5 py-2 text-on-surface-variant hover:text-primary disabled:cursor-not-allowed">
              <Icon name="remove" className="text-[18px]" />
            </button>
            <input type="number" min="1" max={event.seats_available} value={tickets}
              onChange={(e) => setTickets(Math.max(1, parseInt(e.target.value || "1", 10)))}
              disabled={disabled}
              className="w-10 bg-transparent py-2 text-center font-semibold text-on-surface outline-none disabled:cursor-not-allowed" />
            <button type="button" disabled={disabled} aria-label="More tickets"
              onClick={() => setTickets((t) => clamp(t + 1))}
              className="px-2.5 py-2 text-on-surface-variant hover:text-primary disabled:cursor-not-allowed">
              <Icon name="add" className="text-[18px]" />
            </button>
          </div>
          <button disabled={disabled} onClick={() => onBook(event, tickets)}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-4 py-2.5 font-semibold text-white transition ${
              disabled
                ? "cursor-not-allowed bg-surface-highest text-outline"
                : "btn-gradient shadow-lg shadow-indigo-600/25"
            }`}>
            <Icon name="confirmation_number" className="text-[18px]" />
            {started ? "Event started" : soldOut ? "Sold out" : loggedIn ? "Book" : "Login to book"}
          </button>
        </div>
      </div>
    </article>
  );
}

function AuthForm({ onAuth, onError }) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "", is_admin: false });
  const set = (key) => (e) =>
    setForm({ ...form, [key]: key === "is_admin" ? e.target.checked : e.target.value });

  async function submit(e) {
    e.preventDefault();
    try {
      const path = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const body = mode === "login"
        ? { email: form.email, password: form.password }
        : form;
      onAuth(await api(path, { method: "POST", body: JSON.stringify(body) }));
    } catch (err) { onError(err); }
  }

  return (
    <div className="rounded-3xl border border-outline-variant/50 bg-surface p-8 shadow-2xl shadow-black/50">
      <div className="mb-6 flex flex-col items-center text-center">
        <span className="btn-gradient mb-4 flex h-14 w-14 items-center justify-center rounded-2xl text-white shadow-xl shadow-indigo-600/40">
          <Icon name="confirmation_number" className="text-[30px]" />
        </span>
        <h1 className="font-headline text-3xl font-extrabold tracking-tight">
          Event<span className="text-primary">ly</span>
        </h1>
        <p className="mt-2 text-sm text-on-surface-variant">
          Reserve seats for concerts, conferences, and live culture.
        </p>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-1 rounded-full border border-outline-variant/50 bg-surface-low p-1">
        {[["login", "Sign In"], ["register", "Create Account"]].map(([value, label]) => (
          <button key={value} type="button" onClick={() => setMode(value)}
            className={`rounded-full py-2 text-sm font-semibold transition ${
              mode === value
                ? "btn-gradient text-white shadow-md shadow-indigo-600/30"
                : "text-on-surface-variant hover:text-on-surface"
            }`}>
            {label}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="space-y-3">
        {mode === "register" && (
          <div className="relative">
            <Icon name="person" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[20px] text-outline" />
            <input className={`${inputCls} py-3 pl-10`} placeholder="Full name" required value={form.name} onChange={set("name")} />
          </div>
        )}
        <div className="relative">
          <Icon name="mail" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[20px] text-outline" />
          <input className={`${inputCls} py-3 pl-10`} type="email" placeholder="Email" required value={form.email} onChange={set("email")} />
        </div>
        <div className="relative">
          <Icon name="lock" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[20px] text-outline" />
          <input className={`${inputCls} py-3 pl-10`} type="password" placeholder="Password" required minLength={6} value={form.password} onChange={set("password")} />
        </div>
        {mode === "register" && (
          <label className="flex items-center gap-2 text-sm text-on-surface-variant">
            <input type="checkbox" checked={form.is_admin} onChange={set("is_admin")}
              className="h-4 w-4 rounded accent-indigo-600" />
            Register as admin (demo only)
          </label>
        )}
        <button className="btn-gradient w-full rounded-lg py-3 font-semibold text-white shadow-lg shadow-indigo-600/30">
          {mode === "login" ? "Sign In" : "Create Account"}
        </button>
      </form>
      <p className="mt-5 rounded-lg bg-surface-low px-3 py-2 text-center text-xs text-on-surface-variant">
        Demo accounts — admin@demo.com / admin123 · user@demo.com / user1234
      </p>
    </div>
  );
}

function AdminPanel({ events, reload, flash, fail }) {
  const empty = { code: "", name: "", venue: "", category: "Music", starts_at: "", price: "", seats_available: "" };
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState(null);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    const payload = {
      ...form,
      starts_at: new Date(form.starts_at).toISOString(),
      price: parseFloat(form.price),
      seats_available: parseInt(form.seats_available, 10),
    };
    try {
      if (editing) {
        await api(`/api/events/${editing}`, { method: "PUT", body: JSON.stringify(payload) });
        flash("Event updated.");
      } else {
        await api("/api/events", { method: "POST", body: JSON.stringify(payload) });
        flash("Event created.");
      }
      setForm(empty); setEditing(null); reload();
    } catch (err) { fail(err); }
  }

  function startEdit(event) {
    setEditing(event.id);
    setForm({
      code: event.code, name: event.name, venue: event.venue, category: event.category,
      starts_at: event.starts_at.slice(0, 16), price: event.price,
      seats_available: event.seats_available,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function remove(event) {
    if (!window.confirm(`Delete "${event.name}"?`)) return;
    try {
      await api(`/api/events/${event.id}`, { method: "DELETE" });
      flash("Event deleted."); reload();
    } catch (err) { fail(err); }
  }

  async function addSeats(event) {
    const seats = parseInt(window.prompt(`Add how many seats to "${event.name}"?`, "50") || "0", 10);
    if (!seats || seats < 1) return;
    try {
      await api(`/api/events/${event.id}/add-seats`, {
        method: "POST", body: JSON.stringify({ seats }),
      });
      flash(`Added ${seats} seats.`); reload();
    } catch (err) { fail(err); }
  }

  const label = "mb-1 block text-xs font-semibold uppercase tracking-wide text-outline";

  return (
    <>
      <h1 className="font-headline text-3xl font-extrabold">Admin</h1>
      <p className="mb-8 mt-1 text-on-surface-variant">Create, edit and manage events and seat inventory.</p>

      <div className="grid items-start gap-6 lg:grid-cols-[420px_1fr]">
        <form onSubmit={submit}
          className="rounded-2xl border border-outline-variant/50 bg-surface p-6 lg:sticky lg:top-24">
          <h2 className="mb-5 flex items-center gap-2 font-headline text-lg font-bold">
            <Icon name={editing ? "edit_calendar" : "add_circle"} className="text-[22px] text-primary" />
            {editing ? "Edit event" : "Add event"}
          </h2>
          <div className="space-y-4">
            <div>
              <label className={label}>Event name</label>
              <input className={inputCls} placeholder="e.g. Rock Night Live" required value={form.name} onChange={set("name")} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={label}>Event code</label>
                <input className={`${inputCls} font-mono`} placeholder="ROCK-2026" required value={form.code} onChange={set("code")} />
              </div>
              <div>
                <label className={label}>Category</label>
                <select className={inputCls} value={form.category} onChange={set("category")}>
                  {CATEGORIES.slice(1).map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className={label}>Venue</label>
              <input className={inputCls} placeholder="Venue, city" required value={form.venue} onChange={set("venue")} />
            </div>
            <div>
              <label className={label}>Date &amp; time</label>
              <input className={inputCls} type="datetime-local" required value={form.starts_at} onChange={set("starts_at")} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={label}>Price (₹)</label>
                <input className={inputCls} type="number" min="0" step="0.01" placeholder="499" required value={form.price} onChange={set("price")} />
              </div>
              <div>
                <label className={label}>Seats</label>
                <input className={inputCls} type="number" min="0" placeholder="100" required value={form.seats_available} onChange={set("seats_available")} />
              </div>
            </div>
            <div className="flex gap-2 pt-1">
              <button className="btn-gradient flex flex-1 items-center justify-center gap-1.5 rounded-lg px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25">
                <Icon name="save" className="text-[18px]" />
                {editing ? "Save changes" : "Add event"}
              </button>
              {editing && (
                <button type="button" onClick={() => { setEditing(null); setForm(empty); }}
                  className="rounded-lg border border-outline-variant px-4 py-2.5 text-sm font-semibold text-on-surface-variant hover:border-primary/60 hover:text-primary">
                  Cancel edit
                </button>
              )}
            </div>
          </div>
        </form>

        <div className="overflow-hidden rounded-2xl border border-outline-variant/50 bg-surface">
          <div className="flex items-center justify-between border-b border-outline-variant/40 px-5 py-4">
            <h2 className="flex items-center gap-2 font-headline text-lg font-bold">
              <Icon name="event_note" className="text-[22px] text-primary" /> Events
            </h2>
            <span className="rounded-full bg-surface-high px-3 py-1 text-xs font-semibold text-on-surface-variant">
              {events.length} upcoming
            </span>
          </div>
          {events.length === 0 ? (
            <p className="px-5 py-12 text-center text-on-surface-variant">No events yet — add your first one.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-outline-variant/40 text-xs uppercase tracking-wide text-outline">
                    <th className="px-5 py-3 font-semibold">Event</th>
                    <th className="px-3 py-3 font-semibold">Code</th>
                    <th className="px-3 py-3 font-semibold">Category</th>
                    <th className="px-3 py-3 font-semibold">Date</th>
                    <th className="px-3 py-3 font-semibold">Price</th>
                    <th className="px-3 py-3 font-semibold">Seats</th>
                    <th className="px-5 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((event) => (
                    <tr key={event.id} className="border-b border-outline-variant/25 transition last:border-0 hover:bg-surface-low">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-on-surface">{event.name}</p>
                        <p className="text-xs text-on-surface-variant">{event.venue}</p>
                      </td>
                      <td className="px-3 py-3.5">
                        <span className="rounded-md bg-surface-high px-2 py-1 font-mono text-xs font-semibold tracking-wide text-primary">
                          {event.code}
                        </span>
                      </td>
                      <td className="px-3 py-3.5">
                        <span className="rounded-full border border-outline-variant/60 px-2.5 py-1 text-xs font-semibold text-on-surface-variant">
                          {event.category}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-on-surface-variant">{formatDate(event.starts_at)}</td>
                      <td className="px-3 py-3.5 font-semibold">{money(event.price)}</td>
                      <td className={`px-3 py-3.5 font-semibold ${event.seats_available <= 0 ? "text-error" : "text-emerald-400"}`}>
                        {event.seats_available}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex justify-end gap-1.5">
                          <button onClick={() => addSeats(event)} title="Add seats" aria-label={`Add seats to ${event.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg bg-success/15 text-emerald-300 transition hover:bg-success/25">
                            <Icon name="event_seat" className="text-[18px]" />
                          </button>
                          <button onClick={() => startEdit(event)} title="Edit" aria-label={`Edit ${event.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/15 text-primary transition hover:bg-indigo-500/25">
                            <Icon name="edit" className="text-[18px]" />
                          </button>
                          <button onClick={() => remove(event)} title="Delete" aria-label={`Delete ${event.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-500/15 text-error transition hover:bg-red-500/25">
                            <Icon name="delete" className="text-[18px]" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
