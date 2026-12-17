"use client";
import { Preferences } from "./Preferences";
import { useEffect, useState, useRef } from "react";
import {
  Heart,
  ShoppingBag,
  Search,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Plus,
  Minus,
  X,
  Check,
  Trash2,
  SlidersHorizontal,
  Headphones,
  Smartphone,
  Laptop,
  Watch,
  LayoutGrid,
} from "lucide-react";
import { startPayment, completePayment } from "./payment";
import { CreditCard, ShieldCheck } from "lucide-react";
import Account from "./Account";
import { cloud, useAccount, useHistory, saveOrder } from "./cloud";
import { UserRound, Package, Store } from "lucide-react";
import { products, money, type Product } from "./catalog";
import { useShop } from "./store";
const banners = [products[4], products[0], products[3]];
const groups = [
  ["Todos", LayoutGrid],
  ["Audio", Headphones],
  ["Celulares", Smartphone],
  ["Relojes", Watch],
  ["Laptops", Laptop],
] as const;
type Panel =
  | "Mi cuenta"
  | "Carrito"
  | "Favoritos"
  | "Mis pedidos"
  | "Confirmar pedido"
  | "Stripe Checkout"
  | "Pago de prueba confirmado"
  | "Compra cancelada"
  | "Pedido simulado";
function Photo({ p }: { p: Product }) {
  return (
    <img
      className={p.id}
      src={"/" + p.id + ".png"}
      alt={p.name + " · " + p.detail}
    />
  );
}
export default function Shop({
  product,
  offline = false,
}: {
  product?: Product;
  offline?: boolean;
}) {
  const {
    cart,
    likes,
    toggle,
    change,
    checkout,
    orders: guestOrders,
  } = useShop();
  const [group, filter] = useState("Todos"),
    [deals, offer] = useState(false),
    [query, search] = useState(""),
    [sort, order] = useState("Destacados"),
    [slide, show] = useState(0),
    [panel, open] = useState<Panel | null>(null),
    [quantity, setQuantity] = useState(1);
  const user = useAccount();
  const { result, reload } = useHistory(user?.id, panel === "Mis pedidos");
  const orders = user ? (result?.list ?? []) : guestOrders;
  const [saving, wait] = useState(false);
  const [problem, report] = useState("");
  const attempt = useRef({ content: "", id: "" });
  const accountId = user?.id;
  useEffect(() => {
    report("");
    if (panel === "Confirmar pedido") open(null);
  }, [accountId]);
  const [stripe, enableStripe] = useState(false);
  const returned = useRef(false);
  useEffect(() => {
    if (offline) return;
    fetch("/api/checkout")
      .then((r) => r.json())
      .then((data) => enableStripe(data.enabled === true))
      .catch(() => enableStripe(false));
  }, [offline]);
  useEffect(() => {
    if (offline || user === undefined || returned.current) return;
    const params = new URLSearchParams(location.search);
    const status = params.get("volta");
    if (!status) return;
    returned.current = true;
    if (status === "cancel") {
      history.replaceState(null, "", location.pathname);
      open("Compra cancelada");
    } else if (status === "ok") {
      wait(true);
      open("Stripe Checkout");
      completePayment(user?.id ?? "", params.get("session"))
        .then(() => {
          history.replaceState(null, "", location.pathname);
          open("Pago de prueba confirmado");
        })
        .catch(() =>
          report(
            "No se pudo verificar el pago. Vuelve con la misma cuenta y pestaña e intenta verificarlo otra vez antes de repetir la compra.",
          ),
        )
        .finally(() => wait(false));
    }
  }, [user, offline]);
  async function confirmOrder(pickup: string, viaStripe = false) {
    if (saving || user === undefined) return;
    if (!user && !viaStripe) {
      checkout(pickup);
      open("Pedido simulado");
      return;
    }
    const items = Object.fromEntries(bag.map((p) => [p.slug, cart[p.id]]));
    const content = JSON.stringify([user?.id, pickup, items, viaStripe]);
    wait(true);
    report("");
    try {
      if (attempt.current.content !== content)
        attempt.current = { content, id: crypto.randomUUID() };
      if (viaStripe) {
        await startPayment(user?.id ?? "", attempt.current.id, pickup, items);
        return;
      }
      if (!user) return;
      await saveOrder(user.id, attempt.current.id, pickup, items);
      attempt.current = { content: "", id: "" };
      useShop.setState({ cart: {} });
      open("Pedido simulado");
    } catch {
      report(
        viaStripe
          ? "No pudimos abrir Stripe. Tu carrito sigue guardado."
          : "No pudimos confirmar el pedido. Revisa Mis pedidos o vuelve a intentarlo.",
      );
    } finally {
      wait(false);
    }
  }
  const home = offline ? "?inicio" : "/";
  const url = (p: Product) =>
    offline ? "?producto=" + p.slug : "/producto/" + p.slug;
  const selected = query ? undefined : product;
  const remaining = selected ? 10 - (cart[selected.id] || 0) : 0;
  const units = Math.min(quantity, remaining);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    useShop.persist.rehydrate();
    if (location.hash === "#ofertas") offer(true);
    const sync = () => useShop.persist.rehydrate();
    window.addEventListener("pageshow", sync);
    return () => window.removeEventListener("pageshow", sync);
  }, []);
  useEffect(() => {
    if (panel) {
      dialog.current?.showModal();
      dialog.current?.scrollTo(0, 0);
    } else dialog.current?.close();
  }, [panel]);
  const banner = banners[slide];
  const bag = products.filter((p) => cart[p.id]),
    count = bag.reduce((s, p) => s + cart[p.id], 0),
    total = bag.reduce((s, p) => s + cart[p.id] * p.price, 0);
  const saved = products.filter((p) => likes.includes(p.id));
  const visible = products.filter(
    (p) =>
      (!deals || p.before) &&
      (group === "Todos" || p.category === group) &&
      [p.category, p.name, p.detail]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  if (sort !== "Destacados")
    visible.sort((a, b) =>
      sort === "Menor precio" ? a.price - b.price : b.price - a.price,
    );
  function navigate(sale = false) {
    offer(sale);
    filter("Todos");
    search("");
    order("Destacados");
  }
  function add(p: Product) {
    change(p.id, 1);
    open("Carrito");
  }
  function like(p: Product) {
    return (
      <button
        className="like"
        aria-label={"Favorito " + p.name}
        aria-pressed={likes.includes(p.id)}
        onClick={() => toggle(p.id)}
      >
        <Heart size={19} />
      </button>
    );
  }
  return (
    <>
      <header>
        <div className="wrap bar">
          <a href={home} className="brand" onClick={() => navigate()}>
            <svg width="36" height="34" viewBox="0 0 36 34" fill="currentColor">
              <path d="M0 3h10l7 16-5 11zM14 31 26 3h10L23 31z" />
            </svg>
            Volta
          </a>
          <nav>
            <a href={home} onClick={() => navigate()}>
              Inicio
            </a>
            <a
              href={product ? home + "#catalogo" : "#catalogo"}
              onClick={() => navigate()}
            >
              Catálogo
            </a>
            <a
              href={product ? home + "#ofertas" : "#ofertas"}
              onClick={() => navigate(true)}
            >
              Ofertas
            </a>
          </nav>
          <label className="search">
            <Search size={19} />
            <input
              type="search"
              aria-label="Buscar productos"
              placeholder="Buscar productos..."
              value={query}
              onChange={(e) => {
                navigate();
                search(e.target.value);
              }}
            />
          </label>
          <Preferences />
          {cloud && (
            <button
              className="action account"
              title="Mi cuenta"
              aria-label="Mi cuenta"
              disabled={user === undefined}
              onClick={() => open("Mi cuenta")}
            >
              <UserRound />
              {user && <b>✓</b>}
            </button>
          )}
          <button
            className="action"
            title="Mis pedidos"
            aria-label="Mis pedidos"
            onClick={() => open("Mis pedidos")}
          >
            <Package />
          </button>
          <button
            className="action"
            aria-label="Favoritos"
            onClick={() => open("Favoritos")}
          >
            <Heart />
            {likes.length > 0 && <b>{likes.length}</b>}
          </button>
          <button
            className="action"
            aria-label="Carrito"
            onClick={() => open("Carrito")}
          >
            <ShoppingBag />
            <b>{count}</b>
          </button>
        </div>
      </header>
      <main className="wrap">
        {!selected && !query && !deals && (
          <section
            className={"hero slide" + slide}
            aria-label="Selección destacada"
          >
            <svg
              className="waves"
              viewBox="0 0 900 400"
              preserveAspectRatio="none"
              aria-hidden
            >
              {Array.from({ length: 30 }, (_, i) => (
                <path
                  key={i}
                  d={`M0 ${295 + i * 4} C260 ${360 - i * 8} 285 ${-100 + i * 13} 505 ${178 + i * 5} S790 ${460 - i * 10} 940 ${40 + i * 6}`}
                />
              ))}
            </svg>
            <div className="copy" aria-live="polite">
              <small>
                <i /> PRODUCTO DESTACADO
              </small>
              <h1>{banner.name}</h1>
              <p>
                {
                  [
                    "Sonido envolvente. Silencio absoluto.",
                    "Más color en cada captura.",
                    "Toda la potencia, menos peso.",
                  ][slide]
                }
              </p>
              <a className="primary" href={url(banner)}>
                Ver producto <ArrowRight size={18} />
              </a>
            </div>
            <div className="art" key={slide}>
              <Photo p={banner} />
            </div>
            <div className="dots">
              {banners.map((p, i) => (
                <button
                  key={p.id}
                  aria-label={"Mostrar " + p.name}
                  aria-pressed={slide === i}
                  onClick={() => show(i)}
                />
              ))}
            </div>
            <div className="arrows">
              <button
                aria-label="Anterior"
                onClick={() => show((slide + 2) % 3)}
              >
                <ChevronLeft />
              </button>
              <button
                aria-label="Siguiente"
                onClick={() => show((slide + 1) % 3)}
              >
                <ChevronRight />
              </button>
            </div>
          </section>
        )}
        {selected && (
          <>
            <div className="crumb">
              <a href={home + "#catalogo"}>Catálogo</a>
              <ChevronRight size={14} />
              {selected.category}
              <ChevronRight size={14} />
              {selected.name}
            </div>
            <section className="product">
              <div className="photo">
                <Photo p={selected} />
                {like(selected)}
              </div>
              <div className="summary">
                <small>APPLE · {selected.category.toUpperCase()}</small>
                <h1>{selected.name}</h1>
                <p>{selected.detail}</p>
                <div className="price">
                  <strong>{money(selected.price)}</strong>
                  {selected.before > 0 && (
                    <>
                      <del>{money(selected.before)}</del>
                      <b>Ahorras {money(selected.before - selected.price)}</b>
                    </>
                  )}
                </div>
                <p>{selected.desc}</p>
                {products.some(
                  (p) => p.name === selected.name && p.id !== selected.id,
                ) && (
                  <div className="variants">
                    {products
                      .filter((p) => p.name === selected.name)
                      .map((p) => (
                        <a
                          key={p.id}
                          href={url(p)}
                          aria-current={
                            p.id === selected.id ? "page" : undefined
                          }
                        >
                          {p.detail}
                        </a>
                      ))}
                  </div>
                )}
                <div className="buy">
                  {remaining > 0 && (
                    <div className="qty">
                      <button
                        aria-label="Reducir cantidad"
                        disabled={units <= 1}
                        onClick={() => setQuantity(units - 1)}
                      >
                        <Minus />
                      </button>
                      {units}
                      <button
                        aria-label="Aumentar cantidad"
                        disabled={units >= remaining}
                        onClick={() => setQuantity(units + 1)}
                      >
                        <Plus />
                      </button>
                    </div>
                  )}
                  <button
                    className="primary"
                    onClick={() => {
                      if (units) change(selected.id, units);
                      setQuantity(1);
                      open("Carrito");
                    }}
                  >
                    <ShoppingBag size={18} />
                    {remaining
                      ? "Agregar al carrito"
                      : "Ver carrito (máximo 10)"}
                  </button>
                </div>
                <div className="pickup">
                  <Store size={19} />
                  Recojo en Miraflores o San Isidro
                </div>
              </div>
            </section>
          </>
        )}
        <section id="catalogo">
          <div className="row">
            <h2>
              {selected
                ? "También te puede interesar"
                : query
                  ? "Resultados"
                  : deals
                    ? "Ofertas"
                    : "Explora el catálogo"}
            </h2>
            {!selected && (
              <label className="sort">
                <SlidersHorizontal size={17} />
                {sort}
                <ChevronDown size={16} />
                <select
                  aria-label="Ordenar productos"
                  value={sort}
                  onChange={(e) => order(e.target.value)}
                >
                  {["Destacados", "Menor precio", "Mayor precio"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {!selected && (
            <div className="filters">
              {groups.map(([g, Icon]) => (
                <button
                  key={g}
                  aria-pressed={group === g}
                  onClick={() => filter(g)}
                >
                  <Icon size={17} />
                  {g}
                </button>
              ))}
              {deals && (
                <button onClick={() => navigate()}>
                  Quitar ofertas <X size={15} />
                </button>
              )}
            </div>
          )}
          <div className="grid">
            {(selected
              ? products
                  .filter((p) => p.name !== selected.name)
                  .sort(
                    (a, b) =>
                      Number(b.category === selected.category) -
                      Number(a.category === selected.category),
                  )
                  .slice(0, 4)
              : visible
            ).map((p) => (
              <article key={p.id}>
                <div className="photo">
                  <a className="full" href={url(p)}>
                    <Photo p={p} />
                  </a>
                  {like(p)}
                  {p.before > 0 && (
                    <span className="discount">
                      −{Math.round(100 * (1 - p.price / p.before))}%
                    </span>
                  )}
                </div>
                <div className="info">
                  <a href={url(p)}>{p.name}</a>
                  <p>{p.detail}</p>
                  <strong>{money(p.price)}</strong>{" "}
                  {p.before > 0 && <del>{money(p.before)}</del>}
                  <button
                    className="add"
                    aria-label={"Agregar " + p.name}
                    onClick={() => add(p)}
                  >
                    <Plus />
                  </button>
                </div>
              </article>
            ))}
          </div>
          {!visible.length && (
            <div className="empty">
              No encontramos productos.
              <button className="primary" onClick={() => navigate()}>
                Ver todo el catálogo
              </button>
            </div>
          )}
        </section>
        <footer>
          Volta · Tienda de demostración <a href="#">Volver arriba ↑</a>
        </footer>
      </main>
      <dialog
        ref={dialog}
        aria-label={panel || undefined}
        onCancel={(e) => (saving ? e.preventDefault() : open(null))}
        onClick={(e) => {
          if (!saving && e.target === dialog.current) open(null);
        }}
      >
        <div className="inside">
          <div className="row">
            <h2>{panel}</h2>
            <button
              disabled={saving}
              aria-label="Cerrar"
              onClick={() => open(null)}
            >
              <X />
            </button>
          </div>
          {panel === "Mi cuenta" && user !== undefined && (
            <Account
              key={user?.id ?? "guest"}
              user={user}
              history={() => open("Mis pedidos")}
            />
          )}
          {(panel === "Favoritos" ||
            panel === "Carrito" ||
            panel === "Confirmar pedido") && (
            <>
              {(panel === "Favoritos" ? saved : bag).map((p) => (
                <div className="item" key={p.id}>
                  <Photo p={p} />
                  <div>
                    <b>{p.name}</b>
                    <p>{p.detail}</p>
                    {money(p.price)}
                    {panel === "Confirmar pedido" && " × " + cart[p.id]}
                    {panel === "Carrito" && (
                      <div className="qty">
                        <button
                          aria-label="Restar"
                          onClick={() => change(p.id, -1)}
                        >
                          <Minus />
                        </button>
                        {cart[p.id]}
                        <button
                          disabled={cart[p.id] >= 10}
                          aria-label="Sumar"
                          onClick={() => change(p.id, 1)}
                        >
                          <Plus />
                        </button>
                      </div>
                    )}
                  </div>
                  {panel === "Favoritos" ? (
                    <>
                      {like(p)}
                      <button aria-label="Agregar" onClick={() => add(p)}>
                        <ShoppingBag />
                      </button>
                    </>
                  ) : (
                    panel === "Carrito" && (
                      <button
                        aria-label="Eliminar"
                        onClick={() => change(p.id, -10)}
                      >
                        <Trash2 size={18} />
                      </button>
                    )
                  )}
                </div>
              ))}
              {!(panel === "Favoritos" ? saved : bag).length ? (
                <div className="empty">
                  {panel === "Favoritos"
                    ? "Guarda tus favoritos con el corazón."
                    : "Tu carrito está vacío."}
                  <button className="primary" onClick={() => open(null)}>
                    Seguir explorando
                  </button>
                </div>
              ) : (
                panel !== "Favoritos" && (
                  <>
                    <div className="row">
                      <b>Total</b>
                      <strong>{money(total)}</strong>
                    </div>
                    {panel === "Carrito" ? (
                      <button
                        className="primary"
                        onClick={() => open("Confirmar pedido")}
                      >
                        Continuar compra <ArrowRight />
                      </button>
                    ) : (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          confirmOrder(
                            String(new FormData(e.currentTarget).get("pickup")),
                            (
                              e.nativeEvent as SubmitEvent
                            ).submitter?.getAttribute("value") === "stripe",
                          );
                        }}
                      >
                        <div className="test-note">
                          <ShieldCheck size={22} />
                          <div>
                            <b>Compra de prueba · Sin cargos</b>
                            <p>
                              {user
                                ? "El pedido se guardará en tu cuenta."
                                : "El pedido se guardará en este navegador."}{" "}
                              El nombre se descarta.
                            </p>
                          </div>
                        </div>
                        <label>
                          Nombre para el recojo
                          <input
                            required
                            pattern=".*\S.*"
                            maxLength={60}
                            defaultValue={
                              typeof user?.user_metadata.display_name ===
                              "string"
                                ? user.user_metadata.display_name
                                : ""
                            }
                            placeholder="Ej. Alex"
                          />
                        </label>
                        <label>
                          Punto de recojo
                          <select name="pickup">
                            <option>Miraflores</option>
                            <option>San Isidro</option>
                          </select>
                        </label>
                        {stripe && (
                          <div className="stripe-info">
                            <b>Stripe Checkout</b>
                            <p>
                              Usa la tarjeta de prueba 4242 4242 4242 4242, una
                              fecha futura y cualquier CVC de tres cifras. Evita
                              usar datos reales.
                            </p>
                          </div>
                        )}
                        {problem && <p role="alert">{problem}</p>}
                        {stripe && (
                          <button
                            type="submit"
                            value="stripe"
                            disabled={saving || user === undefined}
                            className="primary stripe"
                          >
                            <CreditCard size={19} />
                            {saving ? "Procesando…" : "Probar pago con Stripe"}
                          </button>
                        )}
                        <button
                          disabled={saving || user === undefined}
                          className={stripe ? "secondary" : "primary"}
                        >
                          {saving && !stripe ? "Guardando…" : "Simular compra"}
                        </button>
                        <button
                          disabled={saving}
                          type="button"
                          onClick={() => open("Carrito")}
                        >
                          Volver al carrito
                        </button>
                      </form>
                    )}
                  </>
                )
              )}
            </>
          )}
          {panel === "Mis pedidos" && (
            <>
              {user === undefined || (user && !result) ? (
                <p>Cargando pedidos…</p>
              ) : result?.error ? (
                <>
                  <p>No se pudieron cargar los pedidos.</p>
                  <button onClick={reload}>Reintentar</button>
                </>
              ) : orders.length === 0 ? (
                <p>
                  Aún no tienes pedidos de prueba{" "}
                  {user ? "en tu cuenta" : "en este navegador"}.
                </p>
              ) : (
                <>
                  <p>
                    Últimas compras simuladas{" "}
                    {user ? "en tu cuenta" : "en este navegador"}.
                  </p>
                  {orders.map((o) => (
                    <section className="order" key={o.date}>
                      <b>
                        {new Date(o.date).toLocaleString("es-PE")} · {o.pickup}
                      </b>
                      {o.items.map((i) => (
                        <div className="row" key={i.slug}>
                          <a
                            href={
                              offline
                                ? "?producto=" + i.slug
                                : "/producto/" + i.slug
                            }
                          >
                            {i.qty} × {i.name} · {i.detail}
                          </a>
                          <span>{money(i.price * i.qty)}</span>
                        </div>
                      ))}
                      <strong>
                        {money(
                          o.items.reduce((t, i) => t + i.qty * i.price, 0),
                        )}
                      </strong>
                    </section>
                  ))}
                </>
              )}
            </>
          )}
          {panel === "Stripe Checkout" && (
            <>
              {saving ? (
                <p role="status">Verificando el pago con Stripe…</p>
              ) : (
                <>
                  <p role="alert">{problem}</p>
                  <button className="primary" onClick={() => location.reload()}>
                    Reintentar verificación
                  </button>
                </>
              )}
            </>
          )}
          {panel === "Compra cancelada" && (
            <>
              <p>
                Saliste de Stripe sin completar la compra. Conservamos tu
                carrito.
              </p>
              <button className="primary" onClick={() => open("Carrito")}>
                Volver al carrito
              </button>
            </>
          )}
          {panel === "Pago de prueba confirmado" && (
            <>
              <p>
                Stripe confirmó el pago de prueba. No se realizó ningún cargo
                real.
              </p>
              <button className="primary" onClick={() => open("Mis pedidos")}>
                Ver mis pedidos
              </button>
            </>
          )}
          {panel === "Pedido simulado" && (
            <div className="empty">
              <Check />
              ¡Listo! Completaste la compra de prueba sin cargos.
              <button className="primary" onClick={() => open(null)}>
                Volver a la tienda
              </button>
            </div>
          )}
        </div>
      </dialog>
    </>
  );
}
