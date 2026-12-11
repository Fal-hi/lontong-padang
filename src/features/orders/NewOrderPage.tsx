import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useForm } from "@mantine/form";
import { zod4Resolver } from "mantine-form-zod-resolver";
import { z } from "zod";
import type { MenuAddon, MenuProduct, OrderAddon, OrderSource, PaymentStatus } from "../../types";
import { ORDER_SOURCES, MENU_CATEGORIES } from "../../constants";
import { useMenuStore } from "../../stores/menuStore";
import { useOrderStore } from "../../stores/orderStore";
import { useNavStore } from "../../stores/navStore";
import { useAuthStore } from "../../stores/authStore";
import { useStoreStore } from "../../stores/storeStore";
import { formatCurrency, computeOrderTotals, generateUUID } from "../../utils";
import { notify } from "../../stores/notificationStore";
import { sound } from "../../utils/sound";
import {
  AlertCircleIcon,
  CheckIcon,
  SpinnerIcon,
  StatusCookingIcon,
  TrashIcon,
} from "../../utils/icons";
import TaskBar from "../../components/ui/TaskBar";
import BottomSheet from "../../components/ui/BottomSheet";
import Stepper from "../../components/ui/Stepper";
import AddonSheet from "./AddonSheet";

interface NewOrderItem {
  menuId: string;
  quantity: number;
  /** addon id to quantity */
  addons: Record<string, number>;
  note: string;
}

interface NewOrderValues {
  source: OrderSource;
  externalOrderNumber: string;
  customerName: string;
  orderDate: string;
  paymentStatus: PaymentStatus;
  items: NewOrderItem[];
  notes: string;
}

const itemSchema = z.object({
  menuId: z.string().min(1, "Pilih menu"),
  quantity: z.number().min(1, "Jumlah minimal 1"),
  addons: z.record(z.string(), z.number().min(0)),
  note: z.string(),
});

const schema = z.object({
  source: z.enum(["grab", "gofood", "shopeefood", "manual"]),
  externalOrderNumber: z.string(),
  customerName: z.string(),
  orderDate: z
    .string()
    .min(1, "Waktu pesanan wajib diisi")
    // Empty is reported by min(1); this catches a value the date input cannot parse.
    .refine((v) => v === "" || !Number.isNaN(new Date(v).getTime()), "Waktu pesanan tidak valid"),
  paymentStatus: z.enum(["dibayar", "belum_dibayar"]),
  items: z.array(itemSchema).min(1, "Tambahkan minimal 1 item"),
  notes: z.string(),
});

function toLocalDateTimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function findProduct(
  products: MenuProduct[],
  id: string,
): MenuProduct | undefined {
  return products.find((p) => p.id === id);
}

function lineAddons(
  item: NewOrderItem,
  addonById: Map<string, MenuAddon>,
): OrderAddon[] {
  const out: OrderAddon[] = [];
  for (const [id, quantity] of Object.entries(item.addons)) {
    const addon = addonById.get(id);
    if (addon && quantity > 0) {
      out.push({ id, name: addon.name, price: addon.price, quantity });
    }
  }
  return out;
}

export default function NewOrderPage() {
  const products = useMenuStore((s) => s.products);
  const addons = useMenuStore((s) => s.addons);
  const orders = useOrderStore((s) => s.orders);
  const addOrder = useOrderStore((s) => s.addOrder);
  const closeNewOrder = useNavStore((s) => s.closeNewOrder);
  const openOrderDetail = useNavStore((s) => s.openOrderDetail);
  const user = useAuthStore((s) => s.user);
  const store = useStoreStore((s) => s.store);

  const [selectedCategory, setSelectedCategory] = useState<string>("Lontong");
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [addonLine, setAddonLine] = useState<number | null>(null);
  const [submitError, setSubmitError] = useState("");
  const [announce, setAnnounce] = useState("");
  const clientRequestIdRef = useRef<string>(generateUUID());
  // The order as it was on the last failed save. A retry of the same order keeps
  // the idempotency key (the server dedupes on it); a changed order gets a new one,
  // so the server never answers an edited order with the earlier one.
  const failedAttemptRef = useRef<string | null>(null);
  const uid = useId();

  const ORDER_MENU_CATEGORIES = MENU_CATEGORIES.filter((c) => c !== "Semua");

  const addonById = useMemo(
    () => new Map(addons.map((a) => [a.id, a])),
    [addons],
  );

  // Menghitung makanan yang sedang diproses di dapur dan belum selesai (status === 'diproses')
  const inProgressFoodMap = useMemo(() => {
    const map: Record<string, { orderCount: number; totalQty: number }> = {};
    for (const order of orders) {
      if (order.status?.toLowerCase?.() === "diproses") {
        for (const item of order.items || []) {
          const keys = [
            item.menuId,
            item.menuName ? item.menuName.toLowerCase().trim() : "",
          ].filter(Boolean);

          for (const key of keys) {
            if (!map[key]) {
              map[key] = { orderCount: 0, totalQty: 0 };
            }
            map[key].orderCount += 1;
            map[key].totalQty += item.quantity;
          }
        }
      }
    }
    return map;
  }, [orders]);

  const totalInProgressOrders = useMemo(() => {
    return orders.filter((o) => o.status?.toLowerCase?.() === "diproses").length;
  }, [orders]);

  const activeProducts = useMemo(
    () => products.filter((p) => p.active),
    [products],
  );

  const displayedProducts = useMemo(() => {
    return activeProducts.filter((p) => p.category === selectedCategory);
  }, [activeProducts, selectedCategory]);

  const form = useForm<NewOrderValues>({
    mode: "controlled",
    initialValues: {
      source: "manual",
      externalOrderNumber: "",
      customerName: "",
      orderDate: toLocalDateTimeInput(new Date()),
      paymentStatus: "belum_dibayar",
      items: [],
      notes: "",
    },
    validate: (values) =>
      zod4Resolver(schema)(values as unknown as Record<string, unknown>),
  });

  const textProps = (path: string) => {
    const { value, onChange, onFocus, onBlur } = form.getInputProps(path);
    return { value, onChange, onFocus, onBlur };
  };

  const items = form.values.items;
  const itemCount = items.reduce((s, i) => s + i.quantity, 0);

  const categoryCount = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of items) {
      const product = findProduct(products, item.menuId);
      if (!product) continue;
      counts[product.category] = (counts[product.category] ?? 0) + item.quantity;
    }
    return counts;
  }, [items, products]);

  const allowedAddons = (product: MenuProduct) =>
    product.addonIds
      .map((id) => addonById.get(id))
      .filter((a): a is MenuAddon => Boolean(a && a.active));

  const handleQuickAdd = (product: MenuProduct) => {
    if (!product.active || !product.available) {
      notify.warning(
        `Menu "${product.name}" sedang habis dan tidak dapat dipesan.`,
        "Menu Habis",
      );
      return;
    }
    sound.tap();
    const idx = items.findIndex((i) => i.menuId === product.id);
    if (idx >= 0) {
      const next = [...items];
      next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
      form.setFieldValue("items", next);
      setAnnounce(`${product.name}, jumlah ${next[idx].quantity}.`);
    } else {
      form.insertListItem("items", {
        menuId: product.id,
        quantity: 1,
        addons: {},
        note: "",
      });
      setAnnounce(`${product.name} ditambahkan.`);
    }
    if (form.errors.items) form.clearFieldError("items");
  };

  const updateQuantity = (index: number, delta: number) => {
    const item = items[index];
    if (!item) return;
    const nextQty = Math.max(1, item.quantity + delta);
    form.setFieldValue(`items.${index}.quantity`, nextQty);
  };

  const setAddonQty = (index: number, addonId: string, quantity: number) => {
    const item = items[index];
    if (!item) return;
    form.setFieldValue(`items.${index}.addons`, { ...item.addons, [addonId]: quantity });
  };

  const totals = useMemo(() => {
    const mapped = items.map((item) => {
      const product = findProduct(products, item.menuId);
      return {
        quantity: item.quantity,
        unitPrice: product?.price ?? 0,
        addons: lineAddons(item, addonById),
      };
    });
    return computeOrderTotals(mapped);
  }, [items, products, addonById]);

  const handleCancel = () => {
    form.reset();
    clientRequestIdRef.current = generateUUID();
    failedAttemptRef.current = null;
    closeNewOrder();
  };

  const reportEmptyCart = () => {
    form.setFieldError("items", "Tambahkan minimal 1 item");
    notify.warning(
      "Pilih setidaknya 1 item menu sebelum menyimpan pesanan.",
      "Keranjang Kosong",
    );
  };

  const openConfirm = () => {
    if (items.length === 0) {
      reportEmptyCart();
      return;
    }
    setConfirmOpen(true);
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;

    if (items.length === 0) {
      reportEmptyCart();
      return;
    }

    const validation = form.validate();
    if (validation.hasErrors) {
      if (validation.errors.orderDate) document.getElementById(`${uid}-time`)?.focus();
      return;
    }

    const attempt = JSON.stringify(form.values);
    if (failedAttemptRef.current !== null && failedAttemptRef.current !== attempt) {
      clientRequestIdRef.current = generateUUID();
    }

    setIsSubmitting(true);
    setSubmitError("");
    try {
      const payloadItems = items
        .map((item) => {
          const product = findProduct(products, item.menuId);
          if (!product) return null;
          return {
            menuId: product.id,
            menuName: product.name,
            variant: undefined,
            quantity: item.quantity,
            unitPrice: product.price,
            addons: lineAddons(item, addonById),
            note: item.note.trim() || undefined,
          };
        })
        .filter((i): i is NonNullable<typeof i> => Boolean(i));

      const res = await addOrder({
        storeId: store.id,
        clientRequestId: clientRequestIdRef.current,
        source: form.values.source,
        externalOrderNumber: form.values.externalOrderNumber,
        customerName: form.values.customerName,
        orderDate: new Date(form.values.orderDate).toISOString(),
        items: payloadItems,
        notes: form.values.notes,
        paymentStatus: form.values.paymentStatus,
        createdBy: user?.id ?? "system",
        orderNumber: "",
      });

      if (res.error) {
        setSubmitError(res.error);
        notify.danger(res.error, "Gagal Menyimpan Pesanan");
        // Catatan: kunci tetap sama agar retry pesanan yang sama tidak tercatat dua kali
        failedAttemptRef.current = attempt;
        return;
      }

      // Server mengonfirmasi sukses: ganti dengan UUID baru untuk draf berikutnya
      clientRequestIdRef.current = generateUUID();
      failedAttemptRef.current = null;

      sound.order();

      notify.success(
        `Pesanan #${res.order.orderNumber} berhasil dicatat dan disimpan!`,
        "Pesanan Berhasil Disimpan",
      );

      openOrderDetail(res.order.id);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat menyimpan pesanan.";
      setSubmitError(message);
      notify.danger(message, "Gagal Menyimpan Pesanan");
      failedAttemptRef.current = attempt;
    } finally {
      setIsSubmitting(false);
    }
  };

  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const n = ORDER_MENU_CATEGORIES.length;
    const next = (idx + (e.key === "ArrowRight" ? 1 : n - 1)) % n;
    setSelectedCategory(ORDER_MENU_CATEGORIES[next]);
    document.getElementById(`${uid}-tab-${next}`)?.focus();
  };

  const addonItem = addonLine !== null ? items[addonLine] : undefined;
  const addonProduct = addonItem ? findProduct(products, addonItem.menuId) : undefined;

  return (
    <div>
      <TaskBar title="Pesanan baru" backLabel="Batal" onBack={handleCancel} />

      <div className="cat-tabs" role="tablist" aria-label="Kategori menu">
        {ORDER_MENU_CATEGORIES.map((cat, idx) => {
          const selected = selectedCategory === cat;
          return (
            <button
              key={cat}
              id={`${uid}-tab-${idx}`}
              type="button"
              role="tab"
              className="cat-tab"
              data-cat={cat}
              aria-selected={selected}
              aria-controls={`${uid}-panel`}
              tabIndex={selected ? 0 : -1}
              onKeyDown={(e) => onTabKey(e, idx)}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat}
              {categoryCount[cat] ? (
                <span className="cat-tab__count" aria-label={`${categoryCount[cat]} dipilih`}>
                  {categoryCount[cat]}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="screen">
        {totalInProgressOrders > 0 && (
          <p className="notice">
            <StatusCookingIcon size={18} aria-hidden="true" />
            <span>
              Ada {totalInProgressOrders} pesanan sedang diproses di dapur. Menu bertanda
              &ldquo;diproses&rdquo; masih punya pesanan aktif.
            </span>
          </p>
        )}

        <section
          id={`${uid}-panel`}
          role="tabpanel"
          aria-labelledby={`${uid}-tab-${ORDER_MENU_CATEGORIES.indexOf(selectedCategory as (typeof ORDER_MENU_CATEGORIES)[number])}`}
          className="tray"
          data-cat={selectedCategory}
        >
          {displayedProducts.length === 0 && (
            <p className="col-span-2 text-ink-2">Belum ada menu aktif di kategori ini.</p>
          )}
          {displayedProducts.map((product) => {
            const isSoldOut = !product.available;
            const inProgressInfo =
              inProgressFoodMap[product.id] ||
              inProgressFoodMap[product.name.toLowerCase().trim()];
            const isProcessing = Boolean(
              inProgressInfo && inProgressInfo.totalQty > 0,
            );
            const currentQty =
              items.find((i) => i.menuId === product.id)?.quantity ?? 0;
            return (
              <button
                key={product.id}
                type="button"
                className="key"
                data-testid="menu-key"
                data-picked={currentQty > 0}
                onClick={() => handleQuickAdd(product)}
                disabled={isSoldOut}
              >
                <span className="key__name">{product.name}</span>
                {isSoldOut ? (
                  <span className="key__note">Habis</span>
                ) : isProcessing ? (
                  <span className="key__note">
                    <StatusCookingIcon size={14} aria-hidden="true" />
                    {inProgressInfo.totalQty} diproses
                  </span>
                ) : null}
                <span className="key__foot">
                  <span className="key__price">{formatCurrency(product.price)}</span>
                  {currentQty > 0 && (
                    <span className="key__count" aria-label={`${currentQty} di pesanan`}>
                      ×{currentQty}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </section>

        <section className="cart" aria-labelledby={`${uid}-cart`}>
          <div className="cart__head">
            <h2 id={`${uid}-cart`} className="section-title">
              Daftar pesanan
            </h2>
            <span className="text-sm text-ink-2">{itemCount} item</span>
          </div>

          {form.errors.items && (
            <p className="field__error" role="alert">
              {form.errors.items}
            </p>
          )}

          {items.length === 0 ? (
            <p className="cart__hint">Ketuk menu di atas untuk menambah. Setiap ketukan menambah 1.</p>
          ) : (
            <ul className="cart__lines">
              {items.map((item, index) => {
                const product = findProduct(products, item.menuId);
                if (!product) return null;
                const extras = lineAddons(item, addonById);
                const extrasTotal = extras.reduce((s, a) => s + a.price * a.quantity, 0);
                const subtotal = item.quantity * product.price + extrasTotal;
                const options = allowedAddons(product);
                const extrasCount = extras.reduce((s, a) => s + a.quantity, 0);
                const noteId = `${uid}-note-${index}`;

                return (
                  <li key={item.menuId} className="line">
                    <div className="line__head">
                      <span className="line__name">{product.name}</span>
                      <span className="line__total">{formatCurrency(subtotal)}</span>
                    </div>
                    <p className="line__meta">
                      {formatCurrency(product.price)} / item
                      {extras.map((a) => (
                        <span key={a.id} className="block">
                          + {a.name} ×{a.quantity}
                        </span>
                      ))}
                    </p>
                    <div className="line__controls">
                      <Stepper
                        value={item.quantity}
                        label={product.name}
                        onChange={(n) => updateQuantity(index, n - item.quantity)}
                      />
                      {options.length > 0 && (
                        <button
                          type="button"
                          className="btn btn--quiet"
                          data-testid="line-addons"
                          aria-haspopup="dialog"
                          onClick={() => setAddonLine(index)}
                        >
                          Add-on{extrasCount > 0 ? ` (${extrasCount})` : ""}
                        </button>
                      )}
                      <button
                        type="button"
                        className="icon-btn icon-btn--danger"
                        aria-label={`Hapus ${product.name}`}
                        onClick={() => {
                          form.removeListItem("items", index);
                          setAnnounce(`${product.name} dihapus dari pesanan.`);
                        }}
                      >
                        <TrashIcon size={20} aria-hidden="true" />
                      </button>
                    </div>
                    <label htmlFor={noteId} className="visually-hidden">
                      Catatan untuk {product.name}
                    </label>
                    <input
                      id={noteId}
                      type="text"
                      className="input"
                      placeholder="Catatan item (opsional)"
                      autoComplete="off"
                      enterKeyHint="done"
                      {...textProps(`items.${index}.note`)}
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <div className="action-bar">
        <div className="action-bar__row">
          <div className="action-bar__sum">
            <span className="action-bar__count">
              {itemCount > 0 ? `${itemCount} item` : "Belum ada item"}
            </span>
            <span className="action-bar__total">{formatCurrency(totals.total)}</span>
          </div>
          <button
            type="button"
            className="btn btn--primary btn--lg"
            data-testid="review-order"
            aria-haspopup="dialog"
            onClick={openConfirm}
          >
            Simpan
          </button>
        </div>
      </div>

      <p className="visually-hidden" aria-live="polite">
        {announce}
      </p>

      {/* Customer, source, payment: confirmed once, just before saving */}
      <BottomSheet
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        busy={isSubmitting}
        title="Konfirmasi pesanan"
        size="tall"
        testId="confirm-sheet"
        footer={
          <div className="action-bar__row">
          <div className="action-bar__sum">
            <span className="action-bar__count">Total {itemCount} item</span>
            <span className="action-bar__total">{formatCurrency(totals.total)}</span>
          </div>
          <button
            type="button"
            className="btn btn--primary btn--lg"
            onClick={handleSubmit}
            disabled={isSubmitting}
            aria-busy={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <SpinnerIcon size={20} className="spin" aria-hidden="true" />
                Menyimpan…
              </>
            ) : submitError ? (
              "Coba lagi"
            ) : (
              "Simpan pesanan"
            )}
          </button>
          </div>
        }
      >
        {submitError && (
          <div className="alert" role="alert">
            <p className="alert__title">
              <AlertCircleIcon size={18} aria-hidden="true" />
              Gagal menyimpan pesanan
            </p>
            <p>{submitError}</p>
            <p className="text-ink-2">
              Tekan Coba lagi tanpa mengubah pesanan; pesanan yang sama tidak akan tercatat dua kali. Jika pesanan diubah, periksa dulu Daftar Pesanan.
            </p>
          </div>
        )}

        <fieldset className="keys" disabled={isSubmitting}>
          <legend>Sumber pesanan</legend>
          {ORDER_SOURCES.map((source) => {
            const id = `${uid}-src-${source.value}`;
            return (
              <span key={source.value}>
                <input
                  id={id}
                  type="radio"
                  name={`${uid}-source`}
                  value={source.value}
                  checked={form.values.source === source.value}
                  onChange={() => form.setFieldValue("source", source.value)}
                />
                <label htmlFor={id}>
                  <CheckIcon size={16} className="keys__check" aria-hidden="true" />
                  {source.label}
                </label>
              </span>
            );
          })}
        </fieldset>

        <div className="field">
          <label htmlFor={`${uid}-ext`} className="field__label">
            No. ref eksternal (opsional)
          </label>
          <input
            id={`${uid}-ext`}
            type="text"
            className="input"
            autoComplete="off"
            autoCapitalize="characters"
            placeholder={
              form.values.source === "manual"
                ? "Contoh: MT-12345"
                : "No. pesanan dari platform"
            }
            disabled={isSubmitting}
            {...textProps("externalOrderNumber")}
          />
        </div>

        <div className="field">
          <label htmlFor={`${uid}-cust`} className="field__label">
            Nama pelanggan (opsional)
          </label>
          <input
            id={`${uid}-cust`}
            type="text"
            className="input"
            autoComplete="off"
            autoCapitalize="words"
            disabled={isSubmitting}
            {...textProps("customerName")}
          />
        </div>

        <fieldset className="keys" disabled={isSubmitting}>
          <legend>Pembayaran</legend>
          {(["belum_dibayar", "dibayar"] as const).map((status) => {
            const id = `${uid}-pay-${status}`;
            return (
              <span key={status}>
                <input
                  id={id}
                  type="radio"
                  name={`${uid}-payment`}
                  value={status}
                  checked={form.values.paymentStatus === status}
                  onChange={() => form.setFieldValue("paymentStatus", status)}
                />
                <label htmlFor={id}>
                  <CheckIcon size={16} className="keys__check" aria-hidden="true" />
                  {status === "dibayar" ? "Dibayar" : "Belum dibayar"}
                </label>
              </span>
            );
          })}
        </fieldset>

        <div className="field">
          <label htmlFor={`${uid}-time`} className="field__label">
            Waktu pesanan
          </label>
          <input
            id={`${uid}-time`}
            type="datetime-local"
            className="input"
            disabled={isSubmitting}
            aria-invalid={Boolean(form.errors.orderDate)}
            {...textProps("orderDate")}
          />
          {form.errors.orderDate && (
            <p className="field__error">{form.errors.orderDate}</p>
          )}
        </div>

        <div className="field">
          <label htmlFor={`${uid}-notes`} className="field__label">
            Catatan pesanan (opsional)
          </label>
          <textarea
            id={`${uid}-notes`}
            rows={2}
            className="input"
            placeholder="Catatan untuk dapur / kurir"
            disabled={isSubmitting}
            {...textProps("notes")}
          />
        </div>

        <dl className="totals">
          <dt>Subtotal ({itemCount} item)</dt>
          <dd>{formatCurrency(totals.subtotal)}</dd>
          {totals.addonsTotal > 0 && (
            <>
              <dt>Add-on</dt>
              <dd>{formatCurrency(totals.addonsTotal)}</dd>
            </>
          )}
          <dt className="totals__grand">Total</dt>
          <dd className="totals__grand">{formatCurrency(totals.total)}</dd>
        </dl>
      </BottomSheet>

      {addonItem && addonProduct && addonLine !== null && (
        <AddonSheet
          open
          onClose={() => setAddonLine(null)}
          productName={addonProduct.name}
          options={allowedAddons(addonProduct)}
          value={addonItem.addons}
          onChange={(id, qty) => setAddonQty(addonLine, id, qty)}
        />
      )}
    </div>
  );
}
