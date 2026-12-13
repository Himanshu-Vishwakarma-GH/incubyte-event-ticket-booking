import { useCallback, useEffect, useState } from "react";
import { api } from "./api.js";

const CATEGORIES = ["All", "Music", "Tech", "Comedy", "Food", "Theatre", "Sports", "Other"];

function formatDate(iso) {
  return new Date(iso).toLocaleString("en-IN", {
    weekday: "short", day: "numeric", month: "short", year: "numeric",
    hour: "numeric", minute: "2-digit",
  });
}

function stubDate(iso) {
  const d = new Date(iso);
  return {
    day: String(d.getDate()).padStart(2, "0"),
    month: d.toLocaleString("en-IN", { month: "short" }).toUpperCase(),
    rest: d.toLocaleString("en-IN", {
      weekday: "short", year: "numeric", hour: "numeric", minute: "2-digit",
    }).toUpperCase(),
  };
}

function money(value) {
  return `₹${Number(value).toLocaleString("en-IN")}`;
}

const labelCls = "block text-[11px] font-medium uppercase tracking-[1.4px] text-taupe";
const underlineCls =
  "w-full border-0 border-b border-hairline bg-transparent px-0 py-2.5 text-[15px] text-ivory placeholder:text-taupe/60 outline-none transition-colors duration-[120ms] focus:border-ivory";
const textLinkCls =
  "text-[12px] font-medium uppercase tracking-[1.4px] transition-colors duration-[120ms]";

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
        <p className="mb-10 border-l-2 border-amber pl-4 font-mono text-[13px] uppercase tracking-[1px] text-ivory">
          {notice}
        </p>
      )}
      {error && (
        <p className="mb-10 border-l-2 border-amber pl-4 font-mono text-[13px] uppercase tracking-[1px] text-amber">
          {error}
        </p>
      )}
    </>
  );

  if (view === "auth") {
    return (
      <div className="grid min-h-screen lg:grid-cols-[3fr_2fr]">
        <section className="flex flex-col justify-between px-6 py-10 md:px-16 md:py-14">
          <div>
            <button onClick={() => setView("events")}
              className="text-[13px] font-semibold uppercase tracking-[3px] text-ivory">
              Evently
            </button>
            <p className="mt-16 font-mono text-[12px] uppercase tracking-[2px] text-taupe">
              Season 04 / 2026
            </p>
            <h1 className="mt-6 font-serif text-6xl font-light leading-[0.98] md:text-8xl">
              Reserve<br />your <em className="gold-text font-light italic">seat.</em>
            </h1>
            <p className="mt-8 max-w-md text-[15px] leading-relaxed text-taupe">
              Concerts, summits, comedy and food fests — a short season,
              listed plainly. Book in seconds, cancel before showtime.
            </p>
          </div>
          <div className="mt-16 flex flex-wrap items-center gap-x-10 gap-y-3 font-mono text-[11px] uppercase tracking-[2px] text-taupe">
            <span>Est. 2026 / Mumbai — Bengaluru</span>
            <span className="inline-flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-amber" />
              Box office open
            </span>
          </div>
        </section>

        <section className="flex flex-col justify-center border-t border-hairline bg-panel px-6 py-12 md:px-16 lg:border-l lg:border-t-0">
          {notices}
          <AuthForm onAuth={handleAuth} onError={fail} />
          <button onClick={() => setView("events")}
            className={`${textLinkCls} mt-10 self-start text-taupe hover:text-ivory`}>
            ← Back to events
          </button>
        </section>
      </div>
    );
  }

  const visibleBookings = bookings.filter(
    (b) => bookingFilter === "all" || b.status === bookingFilter
  );

  return (
    <div className="min-h-screen">
      <header className="border-b border-hairline">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-baseline gap-x-10 gap-y-3 px-6 py-5 md:px-16">
          <button onClick={() => setView("events")}
            className="text-[13px] font-semibold uppercase tracking-[3px] text-ivory">
            Evently
          </button>
          <nav className="ml-auto flex flex-wrap items-baseline gap-x-8 gap-y-2">
            <NavBtn active={view === "events"} onClick={() => setView("events")}>Events</NavBtn>
            {user && (
              <NavBtn active={view === "bookings"} onClick={() => setView("bookings")}>
                My Bookings
              </NavBtn>
            )}
            {user?.is_admin && (
              <NavBtn active={view === "admin"} onClick={() => setView("admin")}>
                Box Office
              </NavBtn>
            )}
            {user ? (
              <button onClick={logout} className={`${textLinkCls} text-taupe hover:text-ivory`}>
                Sign Out
              </button>
            ) : (
              <button onClick={() => setView("auth")}
                className={`${textLinkCls} text-ivory underline decoration-amber decoration-2 underline-offset-8`}>
                Sign In
              </button>
            )}
          </nav>
          {user && (
            <p className="w-full text-right font-mono text-[11px] uppercase tracking-[1px] text-taupe lg:w-auto">
              {user.email || user.name}{user.is_admin ? " · Admin" : ""}
            </p>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] px-6 pb-24 pt-14 md:px-16 md:pt-20">
        {notices}

        {view === "events" && (
          <>
            <div className="flex flex-wrap items-end justify-between gap-6">
              <h1 className="font-serif text-5xl font-light leading-[0.98] md:text-7xl">
                Live, this <em className="gold-text font-light italic">season.</em>
              </h1>
              <p className="pb-2 font-mono text-[12px] uppercase tracking-[2px] text-taupe">
                {loadingEvents ? "—" : `${String(events.length).padStart(2, "0")} listings`}
              </p>
            </div>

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
              <div className="border-t border-hairline py-16">
                <p className="font-serif text-3xl font-light italic text-taupe">Opening the box office…</p>
                <p className="mt-3 font-mono text-[11px] uppercase tracking-[2px] text-taupe">
                  Fetching this season's listings
                </p>
              </div>
            ) : events.length === 0 ? (
              <div className="border-t border-hairline py-16">
                <p className="font-serif text-3xl font-light">Nothing on the bill.</p>
                <p className="mt-3 font-mono text-[11px] uppercase tracking-[2px] text-taupe">
                  No upcoming events match your search
                </p>
              </div>
            ) : (
              <>
                <FeaturedEvent event={events[0]} onBook={book} loggedIn={!!user} />
                <div>
                  {events.slice(1).map((event) => (
                    <EventRow key={event.id} event={event} onBook={book} loggedIn={!!user} />
                  ))}
                </div>
              </>
            )}
          </>
        )}

        {view === "bookings" && user && (
          <>
            <h1 className="font-serif text-5xl font-light leading-[0.98] md:text-7xl">
              Your <em className="gold-text font-light italic">bookings</em>
            </h1>
            <p className="mt-5 max-w-md text-[15px] leading-relaxed text-taupe">
              Printed here, kept plainly. Cancel anytime before the event starts;
              seats return to the house.
            </p>
            <div className="mb-4 mt-12 flex gap-8">
              {[["all", "All"], ["confirmed", "Confirmed"], ["cancelled", "Cancelled"]].map(([value, label]) => (
                <button key={value} onClick={() => setBookingFilter(value)}
                  className={`${textLinkCls} pb-1 ${
                    bookingFilter === value
                      ? "text-ivory underline decoration-amber decoration-2 underline-offset-8"
                      : "text-taupe hover:text-ivory"
                  }`}>
                  {label}
                </button>
              ))}
            </div>
            {visibleBookings.length === 0 ? (
              <div className="border-t border-hairline py-16">
                <p className="font-serif text-3xl font-light">
                  {bookings.length === 0 ? "No tickets yet." : "Nothing under this heading."}
                </p>
                <p className="mt-3 font-mono text-[11px] uppercase tracking-[2px] text-taupe">
                  {bookings.length === 0 ? "The season is listed under Events" : "No bookings in this filter"}
                </p>
              </div>
            ) : (
              <div>
                {visibleBookings.map((b) => {
                  const cancelled = b.status !== "confirmed";
                  const stub = stubDate(b.event?.starts_at || b.booked_at);
                  return (
                    <article key={b.id}
                      className={`flex flex-col gap-5 border-t border-hairline py-8 last:border-b sm:flex-row sm:items-center sm:gap-10 ${cancelled ? "opacity-50" : ""}`}>
                      <div className="shrink-0 sm:w-32 sm:border-r sm:border-hairline sm:pr-10">
                        <p className="font-mono text-2xl tabular-nums">
                          {stub.day} <span className="text-base tracking-[2px]">{stub.month}</span>
                        </p>
                        <p className="mt-1 font-mono text-[11px] uppercase tracking-[1px] text-taupe">
                          {b.event?.code || `№ ${b.id}`}
                        </p>
                      </div>
                      <div className="min-w-0 flex-1">
                        <h2 className="font-serif text-3xl font-light leading-tight">
                          {b.event?.name || `Event #${b.event_id}`}
                        </h2>
                        <p className="mt-2 text-[12px] font-medium uppercase tracking-[1.4px] text-taupe">
                          {b.event ? `${b.event.venue} · ${formatDate(b.event.starts_at)}` : ""}
                        </p>
                        <p className="mt-1 font-mono text-[11px] uppercase tracking-[1px] text-taupe">
                          Booked {formatDate(b.booked_at)}
                        </p>
                      </div>
                      <div className="shrink-0 sm:text-right">
                        <p className={`font-mono text-[12px] font-medium uppercase tracking-[2px] ${cancelled ? "text-taupe line-through" : "text-amber"}`}>
                          {b.status}
                        </p>
                        <p className="mt-2 font-mono text-lg tabular-nums">
                          {b.tickets} × — <span className={cancelled ? "line-through" : ""}>{money(b.total_price)}</span>
                        </p>
                        {!cancelled && (
                          <button onClick={() => cancel(b)}
                            className={`${textLinkCls} mt-3 text-taupe underline-offset-4 hover:text-amber hover:underline`}>
                            Cancel
                          </button>
                        )}
                      </div>
                    </article>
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

      <footer className="border-t border-hairline">
        <div className="mx-auto flex max-w-[1280px] flex-wrap justify-between gap-3 px-6 py-8 font-mono text-[11px] uppercase tracking-[2px] text-taupe md:px-16">
          <span>Evently — Season 04</span>
          <span>Incubyte Craftsperson Assessment</span>
        </div>
      </footer>
    </div>
  );
}

function NavBtn({ active, onClick, children }) {
  return (
    <button onClick={onClick}
      className={`${textLinkCls} pb-1 ${
        active
          ? "text-ivory underline decoration-amber decoration-2 underline-offset-8"
          : "text-taupe hover:text-ivory"
      }`}>
      {children}
    </button>
  );
}

function SearchBar({ filters, setFilters, onSearch, onCategory, onReset }) {
  const set = (key) => (e) => setFilters({ ...filters, [key]: e.target.value });
  return (
    <div className="mb-14 mt-14">
      <div className="grid items-end gap-x-10 gap-y-6 sm:grid-cols-2 lg:grid-cols-[2fr_1.4fr_1fr_1fr_auto]">
        <div>
          <label className={labelCls}>Search</label>
          <input className={underlineCls} placeholder="Event name…" value={filters.name} onChange={set("name")}
            onKeyDown={(e) => e.key === "Enter" && onSearch()} />
        </div>
        <div>
          <label className={labelCls}>Venue</label>
          <input className={underlineCls} placeholder="Venue…" value={filters.venue} onChange={set("venue")}
            onKeyDown={(e) => e.key === "Enter" && onSearch()} />
        </div>
        <div className="flex gap-6">
          <div className="flex-1">
            <label className={labelCls}>Min ₹</label>
            <input className={`${underlineCls} font-mono tabular-nums`} type="number" min="0" placeholder="0" value={filters.min_price} onChange={set("min_price")} />
          </div>
          <div className="flex-1">
            <label className={labelCls}>Max ₹</label>
            <input className={`${underlineCls} font-mono tabular-nums`} type="number" min="0" placeholder="Any" value={filters.max_price} onChange={set("max_price")} />
          </div>
        </div>
        <div className="flex gap-6">
          <div className="flex-1">
            <label className={labelCls}>From</label>
            <input className={`${underlineCls} font-mono text-[13px]`} type="date" value={filters.date_from} onChange={set("date_from")} />
          </div>
          <div className="flex-1">
            <label className={labelCls}>To</label>
            <input className={`${underlineCls} font-mono text-[13px]`} type="date" value={filters.date_to} onChange={set("date_to")} />
          </div>
        </div>
        <div className="flex items-baseline gap-6 pb-2.5">
          <button onClick={onSearch}
            className={`${textLinkCls} text-ivory underline decoration-amber decoration-2 underline-offset-8`}>
            Search
          </button>
          <button onClick={onReset} className={`${textLinkCls} text-taupe hover:text-ivory`}>
            Reset
          </button>
        </div>
      </div>
      <div className="mt-8 flex flex-wrap gap-x-8 gap-y-3">
        {CATEGORIES.map((c) => (
          <button key={c} onClick={() => onCategory(c)}
            className={`${textLinkCls} pb-1 ${
              filters.category === c
                ? "text-ivory underline decoration-amber decoration-2 underline-offset-8"
                : "text-taupe hover:text-ivory"
            }`}>
            {c}
          </button>
        ))}
      </div>
    </div>
  );
}

function Stepper({ event, tickets, setTickets, disabled }) {
  const clamp = (n) => Math.max(1, Math.min(event.seats_available || 1, n));
  return (
    <span className={`inline-flex items-baseline gap-3 font-mono tabular-nums ${disabled ? "opacity-40" : ""}`}>
      <button type="button" disabled={disabled} aria-label="Fewer tickets"
        onClick={() => setTickets((t) => clamp(t - 1))}
        className="px-1 text-lg text-taupe transition-colors duration-[120ms] hover:text-ivory disabled:cursor-not-allowed">
        −
      </button>
      <input type="number" min="1" max={event.seats_available} value={tickets}
        onChange={(e) => setTickets(Math.max(1, parseInt(e.target.value || "1", 10)))}
        disabled={disabled} aria-label="Tickets"
        className="w-8 bg-transparent text-center text-[15px] text-ivory outline-none disabled:cursor-not-allowed" />
      <button type="button" disabled={disabled} aria-label="More tickets"
        onClick={() => setTickets((t) => clamp(t + 1))}
        className="px-1 text-lg text-taupe transition-colors duration-[120ms] hover:text-ivory disabled:cursor-not-allowed">
        +
      </button>
    </span>
  );
}

function BookAction({ event, onBook, loggedIn, large = false }) {
  const [tickets, setTickets] = useState(1);
  const started = new Date(event.starts_at) <= new Date();
  const soldOut = event.seats_available <= 0;
  const disabled = started || soldOut;

  if (disabled) {
    return (
      <p className="font-mono text-[12px] font-medium uppercase tracking-[2px] text-taupe">
        {soldOut ? "Sold out" : "Event started"}
      </p>
    );
  }
  return (
    <div className="flex items-baseline gap-7">
      <Stepper event={event} tickets={tickets} setTickets={setTickets} disabled={disabled} />
      <button onClick={() => onBook(event, tickets)}
        className={`font-medium uppercase tracking-[1.4px] text-ivory underline decoration-amber decoration-2 underline-offset-8 transition-colors duration-[120ms] hover:text-amber ${large ? "text-[15px]" : "text-[13px]"}`}>
        {loggedIn ? "Book →" : "Sign in to book →"}
      </button>
    </div>
  );
}

function FeaturedEvent({ event, onBook, loggedIn }) {
  const stub = stubDate(event.starts_at);
  const soldOut = event.seats_available <= 0;
  return (
    <article className="mb-4 border border-hairline bg-panel px-6 py-10 md:px-12 md:py-14">
      <p className="font-mono text-[12px] uppercase tracking-[2px] text-taupe">
        Featured · {stub.day} {stub.month} · {stub.rest}
      </p>
      <h2 className="mt-6 max-w-3xl font-serif text-5xl font-light leading-[1.02] md:text-6xl">
        {event.name}
      </h2>
      <p className="mt-5 text-[12px] font-medium uppercase tracking-[1.4px] text-taupe">
        {event.venue} · {event.category} · <span className="font-mono tracking-[1px]">{event.code}</span>
      </p>
      <div className="mt-10 flex flex-wrap items-baseline gap-x-12 gap-y-5 border-t border-hairline pt-7">
        <p className="font-mono text-2xl tabular-nums text-amber">{money(event.price)}</p>
        <p className="font-mono text-[12px] uppercase tracking-[2px] text-taupe">
          {soldOut ? "0 seats left" : `${event.seats_available} seats left`}
        </p>
        <div className="ml-auto">
          <BookAction event={event} onBook={onBook} loggedIn={loggedIn} large />
        </div>
      </div>
    </article>
  );
}

function EventRow({ event, onBook, loggedIn }) {
  const stub = stubDate(event.starts_at);
  const started = new Date(event.starts_at) <= new Date();
  const soldOut = event.seats_available <= 0;
  const disabled = started || soldOut;
  return (
    <article
      className={`flex flex-col gap-5 border-t border-hairline py-9 last:border-b md:flex-row md:items-center md:gap-12 ${disabled ? "opacity-50" : ""}`}>
      <div className="shrink-0 md:w-36">
        <p className="font-mono text-3xl tabular-nums">
          {stub.day} <span className="text-lg tracking-[2px]">{stub.month}</span>
        </p>
        <p className="mt-1 font-mono text-[11px] uppercase tracking-[1px] text-taupe">{stub.rest}</p>
      </div>
      <div className="min-w-0 flex-1">
        <h2 className="font-serif text-[32px] font-light leading-tight">{event.name}</h2>
        <p className="mt-2 text-[12px] font-medium uppercase tracking-[1.4px] text-taupe">
          {event.venue} · {event.category} · <span className="font-mono tracking-[1px]">{event.code}</span>
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap items-baseline gap-x-10 gap-y-4 md:justify-end">
        <p className="font-mono text-xl tabular-nums text-amber">{money(event.price)}</p>
        <p className="font-mono text-[12px] uppercase tracking-[2px] text-taupe">
          {soldOut ? "0 seats" : `${event.seats_available} seats`}
        </p>
        <BookAction event={event} onBook={onBook} loggedIn={loggedIn} />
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
    <div>
      <p className="text-[11px] font-medium uppercase tracking-[2px] text-amber">
        Member access
      </p>
      <h2 className="mt-4 font-serif text-5xl font-light">
        {mode === "login" ? "Sign in" : "Create account"}
      </h2>

      <form onSubmit={submit} className="mt-12 space-y-8">
        {mode === "register" && (
          <div>
            <label className={labelCls}>Full name</label>
            <input className={underlineCls} placeholder="Your name" required value={form.name} onChange={set("name")} />
          </div>
        )}
        <div>
          <label className={labelCls}>Email</label>
          <input className={underlineCls} type="email" placeholder="you@example.com" required value={form.email} onChange={set("email")} />
        </div>
        <div>
          <label className={labelCls}>Password</label>
          <input className={underlineCls} type="password" placeholder="••••••••" required minLength={6} value={form.password} onChange={set("password")} />
        </div>
        {mode === "register" && (
          <label className="flex items-center gap-3 text-[13px] text-taupe">
            <input type="checkbox" checked={form.is_admin} onChange={set("is_admin")}
              className="h-4 w-4 rounded-[2px] accent-[#E4572E]" />
            Register as admin (demo only)
          </label>
        )}
        <button className="w-full rounded-[4px] bg-ivory py-3.5 text-[13px] font-semibold uppercase tracking-[1.4px] text-canvas transition-opacity duration-[120ms] hover:opacity-85">
          {mode === "login" ? "Sign In" : "Create Account"}
        </button>
      </form>

      <p className="mt-8 text-[14px] text-taupe">
        {mode === "login" ? "New to Evently? " : "Already a member? "}
        <button type="button"
          onClick={() => setMode(mode === "login" ? "register" : "login")}
          className="font-medium text-ivory underline decoration-amber decoration-2 underline-offset-4 transition-colors duration-[120ms] hover:text-amber">
          {mode === "login" ? "Create account" : "Sign in"}
        </button>
      </p>
      <p className="mt-10 font-mono text-[11px] uppercase tracking-[1px] leading-relaxed text-taupe">
        Demo — admin@demo.com / admin123
        <br />
        Demo — user@demo.com / user1234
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

  const actionCls = `${textLinkCls} text-taupe underline-offset-4 hover:text-ivory hover:underline`;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <h1 className="font-serif text-5xl font-light leading-[0.98] md:text-7xl">
          Box <em className="gold-text font-light italic">office</em>
        </h1>
        <p className="pb-2 font-mono text-[12px] uppercase tracking-[2px] text-taupe">
          {String(events.length).padStart(2, "0")} listings
        </p>
      </div>
      <p className="mt-5 max-w-md text-[15px] leading-relaxed text-taupe">
        Create, edit and manage events and seat inventory.
      </p>

      <div className="mt-16 grid items-start gap-16 lg:grid-cols-[380px_1fr]">
        <form onSubmit={submit} className="lg:sticky lg:top-10">
          <h2 className="font-serif text-3xl font-light">
            {editing ? "Edit event" : "Add event"}
          </h2>
          <div className="mt-10 space-y-8">
            <div>
              <label className={labelCls}>Event name</label>
              <input className={underlineCls} placeholder="e.g. Rock Night Live" required value={form.name} onChange={set("name")} />
            </div>
            <div className="grid grid-cols-2 gap-8">
              <div>
                <label className={labelCls}>Event code</label>
                <input className={`${underlineCls} font-mono uppercase`} placeholder="ROCK-2026" required value={form.code} onChange={set("code")} />
              </div>
              <div>
                <label className={labelCls}>Category</label>
                <select className={underlineCls} value={form.category} onChange={set("category")}>
                  {CATEGORIES.slice(1).map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className={labelCls}>Venue</label>
              <input className={underlineCls} placeholder="Venue, city" required value={form.venue} onChange={set("venue")} />
            </div>
            <div>
              <label className={labelCls}>Date &amp; time</label>
              <input className={`${underlineCls} font-mono text-[13px]`} type="datetime-local" required value={form.starts_at} onChange={set("starts_at")} />
            </div>
            <div className="grid grid-cols-2 gap-8">
              <div>
                <label className={labelCls}>Price (₹)</label>
                <input className={`${underlineCls} font-mono tabular-nums`} type="number" min="0" step="0.01" placeholder="499" required value={form.price} onChange={set("price")} />
              </div>
              <div>
                <label className={labelCls}>Seats</label>
                <input className={`${underlineCls} font-mono tabular-nums`} type="number" min="0" placeholder="100" required value={form.seats_available} onChange={set("seats_available")} />
              </div>
            </div>
            <div className="flex items-center gap-8 pt-2">
              <button className="flex-1 rounded-[4px] bg-ivory py-3.5 text-[13px] font-semibold uppercase tracking-[1.4px] text-canvas transition-opacity duration-[120ms] hover:opacity-85">
                {editing ? "Save changes" : "Publish event"}
              </button>
              {editing && (
                <button type="button" onClick={() => { setEditing(null); setForm(empty); }}
                  className={`${textLinkCls} text-taupe hover:text-ivory`}>
                  Cancel edit
                </button>
              )}
            </div>
          </div>
        </form>

        <div>
          {events.length === 0 ? (
            <div className="border-t border-hairline py-16">
              <p className="font-serif text-3xl font-light">No events yet.</p>
              <p className="mt-3 font-mono text-[11px] uppercase tracking-[2px] text-taupe">
                Add your first one from the form
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left">
                <thead>
                  <tr className="border-b border-hairline text-[11px] font-medium uppercase tracking-[1.4px] text-taupe">
                    <th className="py-3 pr-6 font-medium">Code</th>
                    <th className="py-3 pr-6 font-medium">Event</th>
                    <th className="py-3 pr-6 font-medium">Date</th>
                    <th className="py-3 pr-6 font-medium">Seats</th>
                    <th className="py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((event) => (
                    <tr key={event.id} className="border-b border-hairline align-baseline">
                      <td className="py-5 pr-6 font-mono text-[12px] uppercase tracking-[1px] text-taupe">
                        {event.code}
                      </td>
                      <td className="py-5 pr-6">
                        <p className="font-serif text-[22px] font-light leading-tight">{event.name}</p>
                        <p className="mt-1 text-[11px] font-medium uppercase tracking-[1.4px] text-taupe">
                          {event.venue} · {event.category} · {money(event.price)}
                        </p>
                      </td>
                      <td className="whitespace-nowrap py-5 pr-6 font-mono text-[12px] uppercase tracking-[1px] text-taupe">
                        {stubDate(event.starts_at).day} {stubDate(event.starts_at).month}
                        <br />
                        {stubDate(event.starts_at).rest}
                      </td>
                      <td className={`py-5 pr-6 font-mono text-lg tabular-nums ${event.seats_available <= 0 ? "text-taupe" : "text-amber"}`}>
                        {event.seats_available}
                      </td>
                      <td className="py-5">
                        <div className="flex flex-wrap justify-end gap-x-6 gap-y-2">
                          <button onClick={() => addSeats(event)} className={actionCls}>
                            Add seats
                          </button>
                          <button onClick={() => startEdit(event)} className={actionCls}>
                            Edit
                          </button>
                          <button onClick={() => remove(event)}
                            className={`${textLinkCls} text-taupe underline-offset-4 hover:text-amber hover:underline`}>
                            Delete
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
