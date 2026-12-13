import { useCallback, useEffect, useState } from "react";
import { api } from "./api.js";

const CATEGORIES = ["All", "Music", "Tech", "Comedy", "Food", "Theatre", "Sports", "Other"];

function formatDate(iso) {
  return new Date(iso).toLocaleString("en-IN", {
    weekday: "short", day: "numeric", month: "short", year: "numeric",
    hour: "numeric", minute: "2-digit",
  });
}

function money(value) {
  return `₹${Number(value).toLocaleString("en-IN")}`;
}

export default function App() {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem("user")); } catch { return null; }
  });
  const [view, setView] = useState("events"); // events | bookings | admin | auth
  const [events, setEvents] = useState([]);
  const [bookings, setBookings] = useState([]);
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

  useEffect(() => { loadEvents().catch(fail); }, []); // initial load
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

  return (
    <div className="min-h-screen">
      <header className="bg-ink text-white shadow-lg">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-4">
          <button onClick={() => setView("events")} className="text-2xl font-extrabold tracking-tight">
            🎟️ Event<span className="text-violet-400">ly</span>
          </button>
          <nav className="ml-auto flex flex-wrap items-center gap-2 text-sm font-medium">
            <NavBtn active={view === "events"} onClick={() => setView("events")}>Events</NavBtn>
            {user && <NavBtn active={view === "bookings"} onClick={() => setView("bookings")}>My Bookings</NavBtn>}
            {user?.is_admin && <NavBtn active={view === "admin"} onClick={() => setView("admin")}>Admin</NavBtn>}
            {user ? (
              <>
                <span className="hidden text-slate-300 sm:inline">
                  {user.name}{user.is_admin ? " (admin)" : ""}
                </span>
                <button onClick={logout} className="rounded-full bg-white/10 px-4 py-2 hover:bg-white/20">Logout</button>
              </>
            ) : (
              <button onClick={() => setView("auth")} className="rounded-full bg-grape-600 px-4 py-2 hover:bg-grape-500">
                Login / Register
              </button>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        {notice && <div className="mb-4 rounded-xl bg-emerald-100 px-4 py-3 font-medium text-emerald-800">{notice}</div>}
        {error && <div className="mb-4 rounded-xl bg-rose-100 px-4 py-3 font-medium text-rose-800">{error}</div>}

        {view === "auth" && <AuthForm onAuth={handleAuth} onError={fail} />}

        {view === "events" && (
          <>
            <section className="mb-8 rounded-3xl bg-gradient-to-r from-grape-700 via-grape-600 to-fuchsia-600 p-8 text-white shadow-xl">
              <h1 className="text-3xl font-extrabold sm:text-4xl">Find your next night out</h1>
              <p className="mt-2 max-w-xl text-violet-100">
                Concerts, summits, comedy and food fests — book seats in seconds, cancel anytime before showtime.
              </p>
            </section>
            <SearchBar filters={filters} setFilters={setFilters}
              onSearch={() => loadEvents().catch(fail)}
              onReset={() => {
                const empty = { name: "", venue: "", category: "All", min_price: "", max_price: "", date_from: "", date_to: "" };
                setFilters(empty); loadEvents(empty).catch(fail);
              }} />
            {events.length === 0 ? (
              <p className="py-16 text-center text-slate-500">No upcoming events match your search.</p>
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
            <h1 className="mb-6 text-3xl font-extrabold">My Bookings</h1>
            {bookings.length === 0 ? (
              <p className="py-16 text-center text-slate-500">No bookings yet — grab some tickets!</p>
            ) : (
              <div className="space-y-4">
                {bookings.map((b) => (
                  <div key={b.id} className="flex flex-wrap items-center gap-4 rounded-2xl bg-white p-5 shadow">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-lg font-bold">{b.event?.name || `Event #${b.event_id}`}</p>
                      <p className="text-sm text-slate-500">
                        {b.event && `${formatDate(b.event.starts_at)} · ${b.event.venue}`}
                      </p>
                      <p className="mt-1 text-sm">
                        {b.tickets} ticket(s) · <span className="font-semibold">{money(b.total_price)}</span>
                        {" · booked "}{formatDate(b.booked_at)}
                      </p>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${
                      b.status === "confirmed" ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-500"
                    }`}>{b.status}</span>
                    {b.status === "confirmed" && (
                      <button onClick={() => cancel(b)}
                        className="rounded-full bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-500">
                        Cancel booking
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {view === "admin" && user?.is_admin && (
          <AdminPanel events={events} reload={() => loadEvents().catch(fail)} flash={flash} fail={fail} />
        )}
      </main>

      <footer className="py-8 text-center text-sm text-slate-400">
        Evently — built for the Incubyte Software Craftsperson Apprenticeship assessment.
      </footer>
    </div>
  );
}

function NavBtn({ active, onClick, children }) {
  return (
    <button onClick={onClick}
      className={`rounded-full px-4 py-2 ${active ? "bg-white text-ink" : "bg-white/10 hover:bg-white/20"}`}>
      {children}
    </button>
  );
}

function SearchBar({ filters, setFilters, onSearch, onReset }) {
  const set = (key) => (e) => setFilters({ ...filters, [key]: e.target.value });
  const input = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-grape-500";
  return (
    <div className="mb-6 grid gap-3 rounded-2xl bg-white p-4 shadow sm:grid-cols-3 lg:grid-cols-6">
      <input className={input} placeholder="Search name…" value={filters.name} onChange={set("name")} />
      <input className={input} placeholder="Venue…" value={filters.venue} onChange={set("venue")} />
      <select className={input} value={filters.category} onChange={set("category")}>
        {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
      </select>
      <input className={input} type="number" min="0" placeholder="Min ₹" value={filters.min_price} onChange={set("min_price")} />
      <input className={input} type="number" min="0" placeholder="Max ₹" value={filters.max_price} onChange={set("max_price")} />
      <div className="flex gap-2">
        <button onClick={onSearch} className="flex-1 rounded-xl bg-grape-600 px-4 py-2 text-sm font-semibold text-white hover:bg-grape-500">Search</button>
        <button onClick={onReset} className="rounded-xl bg-slate-100 px-3 py-2 text-sm font-semibold hover:bg-slate-200">Reset</button>
      </div>
      <label className="text-xs text-slate-500">From
        <input className={input} type="date" value={filters.date_from} onChange={set("date_from")} />
      </label>
      <label className="text-xs text-slate-500">To
        <input className={input} type="date" value={filters.date_to} onChange={set("date_to")} />
      </label>
    </div>
  );
}

function EventCard({ event, onBook, loggedIn }) {
  const [tickets, setTickets] = useState(1);
  const started = new Date(event.starts_at) <= new Date();
  const soldOut = event.seats_available <= 0;
  const disabled = started || soldOut;
  return (
    <article className="flex flex-col rounded-3xl bg-white p-6 shadow transition hover:shadow-xl">
      <div className="mb-3 flex items-start justify-between gap-2">
        <span className="rounded-full bg-violet-100 px-3 py-1 text-xs font-bold uppercase text-grape-700">
          {event.category}
        </span>
        <span className="text-xs font-medium text-slate-400">{event.code}</span>
      </div>
      <h2 className="text-xl font-extrabold leading-snug">{event.name}</h2>
      <p className="mt-2 text-sm text-slate-500">📍 {event.venue}</p>
      <p className="text-sm text-slate-500">🗓️ {formatDate(event.starts_at)}</p>
      <div className="mt-4 flex items-end justify-between">
        <p className="text-2xl font-extrabold text-grape-700">{money(event.price)}</p>
        <p className={`text-sm font-semibold ${soldOut ? "text-rose-600" : "text-emerald-600"}`}>
          {soldOut ? "Sold out" : `${event.seats_available} seats left`}
        </p>
      </div>
      <div className="mt-4 flex items-center gap-2">
        <input type="number" min="1" max={event.seats_available} value={tickets}
          onChange={(e) => setTickets(Math.max(1, parseInt(e.target.value || "1", 10)))}
          disabled={disabled}
          className="w-20 rounded-xl border border-slate-200 px-3 py-2 text-center font-semibold disabled:opacity-40" />
        <button disabled={disabled} onClick={() => onBook(event, tickets)}
          className="flex-1 rounded-xl bg-grape-600 px-4 py-2.5 font-semibold text-white transition hover:bg-grape-500 disabled:cursor-not-allowed disabled:bg-slate-300">
          {started ? "Event started" : soldOut ? "Sold out" : loggedIn ? "Book tickets" : "Login to book"}
        </button>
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

  const input = "w-full rounded-xl border border-slate-200 px-4 py-2.5 outline-none focus:border-grape-500";
  return (
    <div className="mx-auto max-w-md rounded-3xl bg-white p-8 shadow-xl">
      <h1 className="mb-1 text-2xl font-extrabold">{mode === "login" ? "Welcome back" : "Create account"}</h1>
      <p className="mb-6 text-sm text-slate-500">
        Demo logins — admin@demo.com / admin123 · user@demo.com / user1234
      </p>
      <form onSubmit={submit} className="space-y-3">
        {mode === "register" && (
          <input className={input} placeholder="Full name" required value={form.name} onChange={set("name")} />
        )}
        <input className={input} type="email" placeholder="Email" required value={form.email} onChange={set("email")} />
        <input className={input} type="password" placeholder="Password" required minLength={6} value={form.password} onChange={set("password")} />
        {mode === "register" && (
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={form.is_admin} onChange={set("is_admin")} />
            Register as admin (demo only)
          </label>
        )}
        <button className="w-full rounded-xl bg-grape-600 py-3 font-semibold text-white hover:bg-grape-500">
          {mode === "login" ? "Login" : "Register"}
        </button>
      </form>
      <button onClick={() => setMode(mode === "login" ? "register" : "login")}
        className="mt-4 w-full text-center text-sm font-medium text-grape-700 hover:underline">
        {mode === "login" ? "New here? Create an account" : "Already have an account? Login"}
      </button>
    </div>
  );
}

function AdminPanel({ events, reload, flash, fail }) {
  const empty = { code: "", name: "", venue: "", category: "Music", starts_at: "", price: "", seats_available: "" };
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState(null);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const input = "w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-grape-500";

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

  return (
    <>
      <h1 className="mb-6 text-3xl font-extrabold">Admin — manage events</h1>
      <form onSubmit={submit} className="mb-8 grid gap-3 rounded-2xl bg-white p-5 shadow sm:grid-cols-3">
        <input className={input} placeholder="Event code (unique)" required value={form.code} onChange={set("code")} />
        <input className={input} placeholder="Name" required value={form.name} onChange={set("name")} />
        <input className={input} placeholder="Venue" required value={form.venue} onChange={set("venue")} />
        <select className={input} value={form.category} onChange={set("category")}>
          {CATEGORIES.slice(1).map((c) => <option key={c}>{c}</option>)}
        </select>
        <input className={input} type="datetime-local" required value={form.starts_at} onChange={set("starts_at")} />
        <input className={input} type="number" min="0" step="0.01" placeholder="Ticket price ₹" required value={form.price} onChange={set("price")} />
        <input className={input} type="number" min="0" placeholder="Seats available" required value={form.seats_available} onChange={set("seats_available")} />
        <div className="flex gap-2 sm:col-span-2">
          <button className="rounded-xl bg-grape-600 px-5 py-2 text-sm font-semibold text-white hover:bg-grape-500">
            {editing ? "Save changes" : "Add event"}
          </button>
          {editing && (
            <button type="button" onClick={() => { setEditing(null); setForm(empty); }}
              className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold">Cancel edit</button>
          )}
        </div>
      </form>

      <div className="space-y-3">
        {events.map((event) => (
          <div key={event.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-white p-4 shadow">
            <div className="min-w-0 flex-1">
              <p className="font-bold">{event.name} <span className="text-xs font-medium text-slate-400">{event.code}</span></p>
              <p className="text-sm text-slate-500">
                {formatDate(event.starts_at)} · {event.venue} · {money(event.price)} · {event.seats_available} seats
              </p>
            </div>
            <button onClick={() => addSeats(event)} className="rounded-full bg-emerald-100 px-4 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-200">+ Seats</button>
            <button onClick={() => startEdit(event)} className="rounded-full bg-violet-100 px-4 py-2 text-sm font-semibold text-grape-700 hover:bg-violet-200">Edit</button>
            <button onClick={() => remove(event)} className="rounded-full bg-rose-100 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-200">Delete</button>
          </div>
        ))}
      </div>
    </>
  );
}
