"use client";
import { useLanguage, translate } from "./language";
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
function normalize(text: string) {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}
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
  const { t } = useLanguage();
  return (
    <img
      className={p.id}
      src={"/" + p.id + ".png"}
      alt={p.name + " · " + t(p.detail)}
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
  const { t, lang } = useLanguage();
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
  useEffect(() => {
    document.title = product
      ? product.name + " · " + t(product.detail) + " | Volta"
      : "Volta | " + t("Tecnología en Perú");
  }, [lang, product]);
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
    const content = JSON.stringify([user?.id, pickup, items, viaStripe, lang]);
    wait(true);
    report("");
    try {
      if (attempt.current.content !== content)
        attempt.current = { content, id: crypto.randomUUID() };
      if (viaStripe) {
        await startPayment(
          user?.id ?? "",
          attempt.current.id,
          pickup,
          items,
          lang,
        );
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
    function syncSection() {
      navigate(location.hash === "#ofertas");
      setCatalog(location.hash === "#catalogo");
    }
    syncSection();
    window.addEventListener("hashchange", syncSection);
    const sync = () => useShop.persist.rehydrate();
    window.addEventListener("pageshow", sync);
    return () => {
      window.removeEventListener("pageshow", sync);
      window.removeEventListener("hashchange", syncSection);
    };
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
  const [catalog, setCatalog] = useState(false);
  const section = deals
    ? "deals"
    : query || product || group !== "Todos" || catalog
      ? "catalog"
      : "home";
  const words = normalize(query.trim()).split(/\s+/);
  const saved = products.filter((p) => likes.includes(p.id));
  const visible = products.filter((p) => {
    if ((deals && !p.before) || (group !== "Todos" && p.category !== group))
      return false;
    const text = normalize(
      [
        p.category,
        translate(p.category),
        p.name,
        p.detail,
        translate(p.detail),
      ].join(" "),
    );
    return words.every((word) => text.includes(word));
  });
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
        aria-label={t("Favorito") + " " + p.name}
        aria-pressed={likes.includes(p.id)}
        onClick={() => toggle(p.id)}
      >
        <Heart size={19} />
      </button>
    );
  }
  return (
    <>
      {/* The watch photo includes a white matte. Fade only near-white pixels. */}
      <svg
        width="0"
        height="0"
        aria-hidden="true"
        style={{ position: "absolute" }}
      >
        <defs>
          <filter id="watch-matte" colorInterpolationFilters="sRGB">
            <feColorMatrix
              type="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  -18 -18 -18 54 0"
            />
          </filter>
        </defs>
      </svg>
      <header>
        <div className="wrap bar">
          <a href={home} className="brand" onClick={() => navigate()}>
            <svg width="36" height="34" viewBox="0 0 36 34" fill="currentColor">
              <path d="M0 3h10l7 16-5 11zM14 31 26 3h10L23 31z" />
            </svg>
            Volta
          </a>
          <nav>
            <a
              aria-current={section === "home" ? "page" : undefined}
              href={home}
              onClick={() => navigate()}
            >
              {t("Inicio")}
            </a>
            <a
              aria-current={section === "catalog" ? "page" : undefined}
              href={product ? home + "#catalogo" : "#catalogo"}
              onClick={() => navigate()}
            >
              {t("Catálogo")}
            </a>
            <a
              aria-current={section === "deals" ? "page" : undefined}
              href={product ? home + "#ofertas" : "#ofertas"}
              onClick={() => navigate(true)}
            >
              {t("Ofertas")}
            </a>
          </nav>
          <label className="search">
            <Search size={19} />
            <input
              type="search"
              aria-label={t("Buscar productos")}
              placeholder={t("Buscar productos...")}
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
              title={t("Mi cuenta")}
              aria-label={t("Mi cuenta")}
              disabled={user === undefined}
              onClick={() => open("Mi cuenta")}
            >
              <UserRound />
              {user && <b>✓</b>}
            </button>
          )}
          <button
            className="action"
            title={t("Mis pedidos")}
            aria-label={t("Mis pedidos")}
            onClick={() => open("Mis pedidos")}
          >
            <Package />
          </button>
          <button
            className="action"
            aria-label={t("Favoritos")}
            onClick={() => open("Favoritos")}
          >
            <Heart />
            {likes.length > 0 && <b>{likes.length}</b>}
          </button>
          <button
            className="action"
            aria-label={t("Carrito")}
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
            aria-label={t("Selección destacada")}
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
                <i /> {t("PRODUCTO DESTACADO")}
              </small>
              <h1>{banner.name}</h1>
              <p>
                {
                  [
                    t("Sonido envolvente. Silencio absoluto."),
                    t("Más color en cada captura."),
                    t("Toda la potencia, menos peso."),
                  ][slide]
                }
              </p>
              <a className="primary" href={url(banner)}>
                {t("Ver producto")} <ArrowRight size={18} />
              </a>
            </div>
            <div className="art" key={slide}>
              <Photo p={banner} />
            </div>
            <div className="dots">
              {banners.map((p, i) => (
                <button
                  key={p.id}
                  aria-label={t("Mostrar") + " " + p.name}
                  aria-pressed={slide === i}
                  onClick={() => show(i)}
                />
              ))}
            </div>
            <div className="arrows">
              <button
                aria-label={t("Anterior")}
                onClick={() => show((slide + 2) % 3)}
              >
                <ChevronLeft />
              </button>
              <button
                aria-label={t("Siguiente")}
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
              <a href={home + "#catalogo"}>{t("Catálogo")}</a>
              <ChevronRight size={14} />
              {t(selected.category)}
              <ChevronRight size={14} />
              {selected.name}
            </div>
            <section className="product">
              <div className="photo">
                <Photo p={selected} />
                {like(selected)}
              </div>
              <div className="summary">
                <small>APPLE · {t(selected.category).toUpperCase()}</small>
                <h1>{selected.name}</h1>
                <p>{t(selected.detail)}</p>
                <div className="price">
                  <strong>{money(selected.price)}</strong>
                  {selected.before > 0 && (
                    <>
                      <del>{money(selected.before)}</del>
                      <b>
                        {t("Ahorras")} {money(selected.before - selected.price)}
                      </b>
                    </>
                  )}
                </div>
                <p>{t(selected.desc)}</p>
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
                          {t(p.detail)}
                        </a>
                      ))}
                  </div>
                )}
                <div className="buy">
                  {remaining > 0 && (
                    <div className="qty">
                      <button
                        aria-label={t("Reducir cantidad")}
                        disabled={units <= 1}
                        onClick={() => setQuantity(units - 1)}
                      >
                        <Minus />
                      </button>
                      {units}
                      <button
                        aria-label={t("Aumentar cantidad")}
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
                      ? t("Agregar al carrito")
                      : t("Ver carrito (máximo 10)")}
                  </button>
                </div>
                <div className="pickup">
                  <Store size={19} />
                  {t("Recojo en Miraflores o San Isidro")}
                </div>
              </div>
            </section>
          </>
        )}
        <section id="catalogo">
          <div className="row">
            <h2>
              {selected
                ? t("También te puede interesar")
                : query
                  ? t("Resultados")
                  : deals
                    ? t("Ofertas")
                    : t("Explora el catálogo")}
            </h2>
            {!selected && (
              <label className="sort">
                <SlidersHorizontal size={17} />
                {t(sort)}
                <ChevronDown size={16} />
                <select
                  aria-label={t("Ordenar productos")}
                  value={t(sort)}
                  onChange={(e) => order(e.target.value)}
                >
                  {["Destacados", "Menor precio", "Mayor precio"].map((x) => (
                    <option key={x} value={x}>
                      {t(x)}
                    </option>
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
                  {t(g)}
                </button>
              ))}
              {deals && (
                <button onClick={() => navigate()}>
                  {t("Quitar ofertas")} <X size={15} />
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
                  <p>{t(p.detail)}</p>
                  <strong>{money(p.price)}</strong>{" "}
                  {p.before > 0 && <del>{money(p.before)}</del>}
                  <button
                    className="add"
                    aria-label={t("Agregar") + " " + p.name}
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
              {t("No encontramos productos.")}
              <button className="primary" onClick={() => navigate()}>
                {t("Ver todo el catálogo")}
              </button>
            </div>
          )}
        </section>
        <footer>
          {t("Volta · Tienda de demostración")}{" "}
          <a href="#">{t("Volver arriba ↑")}</a>
        </footer>
      </main>
      <dialog
        ref={dialog}
        aria-label={panel ? t(panel) : undefined}
        onCancel={(e) => (saving ? e.preventDefault() : open(null))}
        onClick={(e) => {
          if (!saving && e.target === dialog.current) open(null);
        }}
      >
        <div className="inside">
          <div className="row">
            <h2>{panel && t(panel)}</h2>
            <button
              disabled={saving}
              aria-label={t("Cerrar")}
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
                    <p>{t(p.detail)}</p>
                    {money(p.price)}
                    {panel === "Confirmar pedido" && " × " + cart[p.id]}
                    {panel === "Carrito" && (
                      <div className="qty">
                        <button
                          aria-label={t("Restar")}
                          onClick={() => change(p.id, -1)}
                        >
                          <Minus />
                        </button>
                        {cart[p.id]}
                        <button
                          disabled={cart[p.id] >= 10}
                          aria-label={t("Sumar")}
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
                      <button aria-label={t("Agregar")} onClick={() => add(p)}>
                        <ShoppingBag />
                      </button>
                    </>
                  ) : (
                    panel === "Carrito" && (
                      <button
                        aria-label={t("Eliminar")}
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
                    ? t("Guarda tus favoritos con el corazón.")
                    : t("Tu carrito está vacío.")}
                  <button className="primary" onClick={() => open(null)}>
                    {t("Seguir explorando")}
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
                        {t("Continuar compra")} <ArrowRight />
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
                            <b>{t("Compra de prueba · Sin cargos")}</b>
                            <p>
                              {user
                                ? t("El pedido se guardará en tu cuenta.")
                                : t(
                                    "El pedido se guardará en este navegador.",
                                  )}{" "}
                              {t("El nombre se descarta.")}
                            </p>
                          </div>
                        </div>
                        <label>
                          {t("Nombre para el recojo")}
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
                            placeholder={t("Ej. Alex")}
                          />
                        </label>
                        <label>
                          {t("Punto de recojo")}
                          <select name="pickup">
                            <option>Miraflores</option>
                            <option>San Isidro</option>
                          </select>
                        </label>
                        {stripe && (
                          <div className="stripe-info">
                            <b>Stripe Checkout</b>
                            <p>
                              {t(
                                "Usa la tarjeta de prueba 4242 4242 4242 4242, una fecha futura y cualquier CVC de tres cifras. Evita usar datos reales.",
                              )}
                            </p>
                          </div>
                        )}
                        {problem && <p role="alert">{t(problem)}</p>}
                        {stripe && (
                          <button
                            type="submit"
                            value="stripe"
                            disabled={saving || user === undefined}
                            className="primary stripe"
                          >
                            <CreditCard size={19} />
                            {saving
                              ? t("Procesando…")
                              : t("Probar pago con Stripe")}
                          </button>
                        )}
                        <button
                          disabled={saving || user === undefined}
                          className={stripe ? "secondary" : "primary"}
                        >
                          {saving && !stripe
                            ? t("Guardando…")
                            : t("Simular compra")}
                        </button>
                        <button
                          disabled={saving}
                          type="button"
                          onClick={() => open("Carrito")}
                        >
                          {t("Volver al carrito")}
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
                <p>{t("Cargando pedidos…")}</p>
              ) : result?.error ? (
                <>
                  <p>{t("No se pudieron cargar los pedidos.")}</p>
                  <button onClick={reload}>{t("Reintentar")}</button>
                </>
              ) : orders.length === 0 ? (
                <p>
                  {t("Aún no tienes pedidos de prueba")}{" "}
                  {user ? t("en tu cuenta") : t("en este navegador")}.
                </p>
              ) : (
                <>
                  <p>
                    {t("Últimas compras simuladas")}{" "}
                    {user ? t("en tu cuenta") : t("en este navegador")}.
                  </p>
                  {orders.map((o) => (
                    <section className="order" key={o.date}>
                      <b>
                        {new Date(o.date).toLocaleString(
                          lang === "en" ? "en-US" : "es-PE",
                        )}{" "}
                        · {o.pickup}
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
                            {i.qty} × {i.name} · {t(i.detail)}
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
                <p role="status">{t("Verificando el pago con Stripe…")}</p>
              ) : (
                <>
                  <p role="alert">{t(problem)}</p>
                  <button className="primary" onClick={() => location.reload()}>
                    {t("Reintentar verificación")}
                  </button>
                </>
              )}
            </>
          )}
          {panel === "Compra cancelada" && (
            <>
              <p>
                {t(
                  "Saliste de Stripe sin completar la compra. Conservamos tu carrito.",
                )}
              </p>
              <button className="primary" onClick={() => open("Carrito")}>
                {t("Volver al carrito")}
              </button>
            </>
          )}
          {panel === "Pago de prueba confirmado" && (
            <>
              <p>
                {t(
                  "Stripe confirmó el pago de prueba. No se realizó ningún cargo real.",
                )}
              </p>
              <button className="primary" onClick={() => open("Mis pedidos")}>
                {t("Ver mis pedidos")}
              </button>
            </>
          )}
          {panel === "Pedido simulado" && (
            <div className="empty">
              <Check />
              {t("¡Listo! Completaste la compra de prueba sin cargos.")}
              <button className="primary" onClick={() => open(null)}>
                {t("Volver a la tienda")}
              </button>
            </div>
          )}
        </div>
      </dialog>
    </>
  );
}
