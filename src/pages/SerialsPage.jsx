// src/pages/SerialsPage.jsx
import React, { useState, useEffect, useCallback } from "react";
import {
  Plus,
  Search,
  Loader2,
  ArrowDownToLine,
  ArrowUpFromLine,
  Truck,
  ShieldCheck,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ScanBarcode,
  Package,
  X,
  Pencil,
  ListChecks,
} from "lucide-react";
import client, { fetchAllPages } from "../api/client";
import { useAuth } from "../context/AuthContext";
import Modal from "../components/Modal";
import ConfirmDialog from "../components/ConfirmDialog";
import { ProductOrSkuPicker } from "../components/inventory/shared";
import { parseSerials } from "../components/inventory/helpers";
import SalesTab from "../components/inventory/SalesTab";

const EMPTY_IN_EDIT = {
  product_id: null,
  sku: "",
  quantity: "",
  cost_price: "",
  source: "",
  notes: "",
  received_at: "",
};

const TABS = [
  { key: "in", label: "Stock In", icon: ArrowDownToLine },
  { key: "out-client", label: "Client Sales", icon: ArrowUpFromLine },
  { key: "out-distributor", label: "Distributor Sales", icon: Truck },
  { key: "offers", label: "PC Offers", icon: Package },
];

// mode: 'quantity' logs N units with no serials; 'serial' logs one unit per
// serial number entered (quantity = how many serials were added).
const EMPTY_IN = {
  mode: "quantity",
  product_id: null,
  sku: "",
  quantity: "",
  cost_price: "",
  source: "",
  notes: "",
  serial_numbers: [],
};
const EMPTY_OFFER_EDIT = {
  warranty_months: "",
  sale_price: "",
  order_id: "",
  notes: "",
};

const EMPTY_OFFER_ITEM = { product_id: null, sku: "", serial_number: "" };
const EMPTY_OFFER = {
  items: [{ ...EMPTY_OFFER_ITEM }],
  sale_price: "",
  warranty_months: "",
  order_id: "",
  notes: "",
};

// The items inside one PC Offer, editable in place: change an item's
// product/SKU or serial number, add an item that was left out, or remove
// one. Every change is saved immediately and the whole offer comes back
// from the server, which is handed to onChanged() so the page refreshes.
const EMPTY_ITEM_DRAFT = { product_id: null, sku: "", serial_number: "" };

function OfferItemsEditor({
  offer,
  products,
  canManage,
  onNeedProducts,
  onChanged,
}) {
  const [editingId, setEditingId] = useState(null); // item id, 'new', or null
  const [draft, setDraft] = useState(EMPTY_ITEM_DRAFT);
  const [pickerKey, setPickerKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [removeTarget, setRemoveTarget] = useState(null);
  const [removing, setRemoving] = useState(false);

  const items = offer.items || [];
  const canRemove = items.length > 1;

  const startEdit = (item) => {
    onNeedProducts();
    setEditingId(item.id);
    setDraft({
      product_id: item.product_id ? String(item.product_id) : null,
      sku: item.sku || "",
      serial_number: item.serial_number || "",
    });
    setPickerKey((k) => k + 1);
    setError(null);
  };

  const startAdd = () => {
    onNeedProducts();
    setEditingId("new");
    setDraft(EMPTY_ITEM_DRAFT);
    setPickerKey((k) => k + 1);
    setError(null);
  };

  const cancel = () => {
    setEditingId(null);
    setError(null);
  };

  const save = async () => {
    if (!draft.sku.trim()) {
      setError("Pick a product or type a SKU.");
      return;
    }
    setSaving(true);
    setError(null);
    const payload = {
      product_id: draft.product_id ? Number(draft.product_id) : null,
      sku: draft.sku,
      serial_number: draft.serial_number,
    };
    try {
      const res =
        editingId === "new"
          ? await client.post(`/api/admin/pc-offers/${offer.id}/items`, payload)
          : await client.patch(
              `/api/admin/pc-offers/${offer.id}/items/${editingId}`,
              payload,
            );
      setEditingId(null);
      onChanged(res.data?.data);
    } catch (err) {
      console.error("Failed to save offer item:", err);
      setError(err.response?.data?.message || "Failed to save.");
    } finally {
      setSaving(false);
    }
  };

  const confirmRemove = async () => {
    setRemoving(true);
    try {
      const res = await client.delete(
        `/api/admin/pc-offers/${offer.id}/items/${removeTarget.id}`,
      );
      setRemoveTarget(null);
      if (editingId === removeTarget.id) setEditingId(null);
      onChanged(res.data?.data);
    } catch (err) {
      console.error("Failed to remove offer item:", err);
      setRemoveTarget(null);
      setError(err.response?.data?.message || "Failed to remove.");
    } finally {
      setRemoving(false);
    }
  };

  const editor = (
    <div className="space-y-2 p-3 rounded-xl border border-indigo-200 dark:border-indigo-500/30 bg-white dark:bg-[#161b22]">
      <p className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wide">
        {editingId === "new" ? "Add item to this offer" : "Edit item"}
      </p>
      <ProductOrSkuPicker
        key={pickerKey}
        products={products}
        productId={draft.product_id}
        sku={draft.sku}
        onProductChange={(id, sku) => {
          setDraft((d) => ({ ...d, product_id: id, sku }));
          setError(null);
        }}
        onSkuChange={(sku) => {
          setDraft((d) => ({ ...d, sku }));
          setError(null);
        }}
      />
      <input
        type="text"
        value={draft.serial_number}
        onChange={(e) => {
          setDraft((d) => ({ ...d, serial_number: e.target.value }));
          setError(null);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            save();
          }
        }}
        placeholder="Serial number (optional)"
        className="w-full bg-slate-50 dark:bg-[#0d1117] border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
      />
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={cancel}
          disabled={saving}
          className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-60"
        >
          {saving && <Loader2 className="w-3 h-3 animate-spin" />}
          {editingId === "new" ? "Add Item" : "Save Item"}
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-1.5">
      {items.map((item) =>
        editingId === item.id ? (
          <div key={item.id}>{editor}</div>
        ) : (
          <div
            key={item.id}
            className="flex items-center justify-between gap-3 text-sm py-0.5"
          >
            <span className="text-slate-700 dark:text-slate-300 min-w-0">
              {item.product_name || item.sku}
              {!item.product_name && (
                <span className="ml-1.5 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                  not listed
                </span>
              )}
              {item.serial_number ? (
                <span className="ml-2 font-mono text-xs text-slate-400">
                  {item.serial_number}
                </span>
              ) : (
                <span className="ml-2 text-[11px] text-slate-300 dark:text-slate-600">
                  no serial
                </span>
              )}
            </span>
            <span className="flex items-center gap-1 shrink-0">
              {item.warranty_months != null && (
                <span className="text-[11px] text-slate-400 mr-1">
                  {item.warranty_months}mo warranty
                </span>
              )}
              {canManage && editingId === null && (
                <>
                  <button
                    type="button"
                    onClick={() => startEdit(item)}
                    title="Edit item"
                    className="p-1 rounded-lg text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/10"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  {canRemove && (
                    <button
                      type="button"
                      onClick={() => setRemoveTarget(item)}
                      title="Remove from offer"
                      className="p-1 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </>
              )}
            </span>
          </div>
        ),
      )}

      {editingId === "new" && editor}

      {error && (
        <p className="text-[11px] text-red-600 dark:text-red-400">{error}</p>
      )}

      {canManage && editingId === null && (
        <button
          type="button"
          onClick={startAdd}
          className="w-full mt-1 inline-flex items-center justify-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" /> Add Item
        </button>
      )}

      {removeTarget && (
        <ConfirmDialog
          title={`Remove ${removeTarget.product_name || removeTarget.sku} from this offer?`}
          message={
            removeTarget.serial_number
              ? `Its sale and warranty record (serial ${removeTarget.serial_number}) will be deleted. The offer's total price doesn't change — edit it separately if needed.`
              : "Its sale record will be deleted. The offer's total price doesn't change — edit it separately if needed."
          }
          confirmLabel="Remove"
          busy={removing}
          onConfirm={confirmRemove}
          onCancel={() => setRemoveTarget(null)}
        />
      )}
    </div>
  );
}

export default function SerialsPage() {
  const { hasPermission } = useAuth();
  const canView = hasPermission("serials.view");
  const canManage = hasPermission("serials.manage");

  const [tab, setTab] = useState("in");
  const [products, setProducts] = useState([]);
  const [editReceiptTarget, setEditReceiptTarget] = useState(null);
  const [editReceiptForm, setEditReceiptForm] = useState(EMPTY_IN_EDIT);
  const [editReceiptError, setEditReceiptError] = useState(null);
  const [editReceiptSaving, setEditReceiptSaving] = useState(false);
  const [receipts, setReceipts] = useState([]);
  const [inventorySummary, setInventorySummary] = useState([]);
  const [inventorySummaryLoading, setInventorySummaryLoading] = useState(true);
  const [receiptsLoading, setReceiptsLoading] = useState(true);
  const [receiptsError, setReceiptsError] = useState(null);
  const [receiptsPage, setReceiptsPage] = useState(1);
  const [receiptsPagination, setReceiptsPagination] = useState(null);
  const [sourceSearchInput, setSourceSearchInput] = useState("");
  const [sourceSearch, setSourceSearch] = useState("");
  const [inFormOpen, setInFormOpen] = useState(false);
  const [inForm, setInForm] = useState(EMPTY_IN);
  const [inError, setInError] = useState(null);
  const [inSaving, setInSaving] = useState(false);
  const [deleteReceiptTarget, setDeleteReceiptTarget] = useState(null);
  const [deletingReceipt, setDeletingReceipt] = useState(false);
  const [serialDraft, setSerialDraft] = useState("");
  const [expandedReceiptId, setExpandedReceiptId] = useState(null);

  // PC Offers state
  const [offers, setOffers] = useState([]);
  const [offersLoading, setOffersLoading] = useState(true);
  const [offersError, setOffersError] = useState(null);
  const [offersPage, setOffersPage] = useState(1);
  const [offersPagination, setOffersPagination] = useState(null);
  const [expandedOfferId, setExpandedOfferId] = useState(null);
  const [expandedOfferDetail, setExpandedOfferDetail] = useState(null);
  const [offerFormOpen, setOfferFormOpen] = useState(false);
  const [offerForm, setOfferForm] = useState(EMPTY_OFFER);
  const [offerError, setOfferError] = useState(null);
  const [offerSaving, setOfferSaving] = useState(false);
  const [deleteOfferTarget, setDeleteOfferTarget] = useState(null);
  const [deletingOffer, setDeletingOffer] = useState(false);
  const [editOfferTarget, setEditOfferTarget] = useState(null);
  const [editOfferForm, setEditOfferForm] = useState(EMPTY_OFFER_EDIT);
  const [editOfferError, setEditOfferError] = useState(null);
  const [editOfferSaving, setEditOfferSaving] = useState(false);

  const loadProducts = useCallback(async () => {
    if (products.length > 0) return;
    try {
      setProducts(await fetchAllPages("/api/admin/products"));
    } catch (err) {
      console.error("Failed to load products:", err);
    }
  }, [products.length]);

  const fetchInventorySummary = useCallback(async () => {
    setInventorySummaryLoading(true);
    try {
      setInventorySummary(await fetchAllPages("/api/admin/inventory-summary"));
    } catch (err) {
      console.error("Failed to load inventory summary:", err);
    } finally {
      setInventorySummaryLoading(false);
    }
  }, []);

  useEffect(() => {
    if (canView && tab === "in") fetchInventorySummary();
  }, [canView, tab, fetchInventorySummary]);

  const fetchReceipts = useCallback(async () => {
    setReceiptsLoading(true);
    setReceiptsError(null);
    try {
      const params = { page: receiptsPage, limit: 20 };
      if (sourceSearch) params.q = sourceSearch;
      const res = await client.get("/api/admin/stock-receipts", { params });
      setReceipts(res.data?.data || []);
      setReceiptsPagination(res.data?.pagination || null);
    } catch (err) {
      console.error("Failed to load stock receipts:", err);
      setReceiptsError(err.response?.data?.message || "Failed to load.");
    } finally {
      setReceiptsLoading(false);
    }
  }, [receiptsPage, sourceSearch]);

  useEffect(() => {
    if (canView && tab === "in") fetchReceipts();
  }, [canView, tab, fetchReceipts]);

  const fetchOffers = useCallback(async () => {
    setOffersLoading(true);
    setOffersError(null);
    try {
      const res = await client.get("/api/admin/pc-offers", {
        params: { page: offersPage, limit: 20 },
      });
      setOffers(res.data?.data || []);
      setOffersPagination(res.data?.pagination || null);
    } catch (err) {
      console.error("Failed to load PC offers:", err);
      setOffersError(err.response?.data?.message || "Failed to load.");
    } finally {
      setOffersLoading(false);
    }
  }, [offersPage]);

  useEffect(() => {
    if (canView && tab === "offers") fetchOffers();
  }, [canView, tab, fetchOffers]);

  useEffect(() => {
    setReceiptsPage(1);
  }, [sourceSearch]);

  const toggleExpandOffer = async (offer) => {
    if (expandedOfferId === offer.id) {
      setExpandedOfferId(null);
      setExpandedOfferDetail(null);
      return;
    }
    setExpandedOfferId(offer.id);
    try {
      const res = await client.get(`/api/admin/pc-offers/${offer.id}`);
      setExpandedOfferDetail(res.data?.data);
    } catch (err) {
      console.error("Failed to load offer detail:", err);
    }
  };

  const openOfferForm = () => {
    setOfferForm(EMPTY_OFFER);
    setOfferError(null);
    setOfferFormOpen(true);
    loadProducts();
  };

  const updateOfferItem = (index, field, value) => {
    setOfferForm((p) => {
      const items = [...p.items];
      items[index] = { ...items[index], [field]: value };
      return { ...p, items };
    });
  };

  const addOfferItem = () => {
    setOfferForm((p) => ({
      ...p,
      items: [...p.items, { ...EMPTY_OFFER_ITEM }],
    }));
  };

  const removeOfferItem = (index) => {
    setOfferForm((p) => ({
      ...p,
      items: p.items.filter((_, i) => i !== index),
    }));
  };

  const submitOffer = async (e) => {
    e.preventDefault();
    setOfferError(null);

    const cleanItems = offerForm.items.filter((it) => it.sku.trim());
    if (cleanItems.length === 0) {
      setOfferError("Add at least one item with a product or SKU.");
      return;
    }
    if (offerForm.sale_price === "" || Number(offerForm.sale_price) < 0) {
      setOfferError("Sale price for the whole offer is required.");
      return;
    }

    setOfferSaving(true);
    try {
      await client.post("/api/admin/pc-offers", {
        items: cleanItems.map((it) => ({
          product_id: it.product_id ? Number(it.product_id) : null,
          sku: it.sku,
          serial_number: it.serial_number || undefined,
        })),
        sale_price: Number(offerForm.sale_price),
        warranty_months: offerForm.warranty_months
          ? Number(offerForm.warranty_months)
          : null,
        order_id: offerForm.order_id ? Number(offerForm.order_id) : null,
        notes: offerForm.notes,
      });
      setOfferFormOpen(false);
      setTab("offers");
      setOffersPage(1);
      await fetchOffers();
      fetchInventorySummary();
    } catch (err) {
      console.error("Failed to save PC offer:", err);
      setOfferError(err.response?.data?.message || "Failed to save.");
    } finally {
      setOfferSaving(false);
    }
  };

  const openEditOffer = (offer) => {
    setEditOfferTarget(offer);
    setEditOfferForm({
      warranty_months: offer.warranty_months ?? "",
      sale_price: offer.sale_price ?? "",
      order_id: offer.order_id ?? "",
      notes: offer.notes ?? "",
    });
    setEditOfferError(null);
  };

  const submitEditOffer = async (e) => {
    e.preventDefault();
    setEditOfferError(null);

    const { warranty_months, sale_price, order_id, notes } = editOfferForm;
    if (
      warranty_months !== "" &&
      (!Number.isInteger(Number(warranty_months)) ||
        Number(warranty_months) < 0)
    ) {
      setEditOfferError(
        "Warranty must be a whole number of months (or empty for none).",
      );
      return;
    }
    if (sale_price === "" || Number(sale_price) < 0) {
      setEditOfferError("Sale price for the whole offer is required.");
      return;
    }

    setEditOfferSaving(true);
    try {
      const res = await client.patch(
        `/api/admin/pc-offers/${editOfferTarget.id}`,
        {
          warranty_months:
            warranty_months === "" ? null : Number(warranty_months),
          sale_price: Number(sale_price),
          order_id: order_id === "" ? null : Number(order_id),
          notes,
        },
      );
      if (expandedOfferId === editOfferTarget.id)
        setExpandedOfferDetail(res.data?.data);
      setEditOfferTarget(null);
      await fetchOffers();
    } catch (err) {
      console.error("Failed to update PC offer:", err);
      setEditOfferError(err.response?.data?.message || "Failed to save.");
    } finally {
      setEditOfferSaving(false);
    }
  };

  const confirmDeleteOffer = async () => {
    setDeletingOffer(true);
    try {
      await client.delete(`/api/admin/pc-offers/${deleteOfferTarget.id}`);
      setDeleteOfferTarget(null);
      if (expandedOfferId === deleteOfferTarget.id) {
        setExpandedOfferId(null);
        setExpandedOfferDetail(null);
      }
      await fetchOffers();
      fetchInventorySummary();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to delete.");
    } finally {
      setDeletingOffer(false);
    }
  };

  const openInForm = () => {
    setInForm(EMPTY_IN);
    setSerialDraft("");
    setInError(null);
    setInFormOpen(true);
    loadProducts();
  };

  // Add one or more serials (a barcode scanner "types" the serial and then
  // presses Enter; a pasted list may hold many). Already-added ones are
  // skipped and reported instead of silently duplicated.
  const addInSerials = (raw) => {
    const incoming = parseSerials(raw);
    if (incoming.length === 0) return;

    const existing = new Set(inForm.serial_numbers);
    const added = [];
    const dupes = [];
    for (const sn of incoming) {
      if (existing.has(sn)) dupes.push(sn);
      else {
        existing.add(sn);
        added.push(sn);
      }
    }

    setInForm((p) => ({
      ...p,
      serial_numbers: [...p.serial_numbers, ...added],
    }));
    setSerialDraft("");
    setInError(
      dupes.length ? `Already in the list: ${dupes.join(", ")}` : null,
    );
  };

  const removeInSerial = (sn) => {
    setInForm((p) => ({
      ...p,
      serial_numbers: p.serial_numbers.filter((x) => x !== sn),
    }));
  };

  const submitIn = async (e) => {
    e.preventDefault();
    setInError(null);

    const bySerial = inForm.mode === "serial";

    // A serial still sitting in the input box (typed but "Add" not pressed)
    // counts too — staff shouldn't lose the last one they scanned.
    let serials = inForm.serial_numbers;
    if (bySerial && serialDraft.trim()) {
      const extra = parseSerials(serialDraft).filter(
        (sn) => !serials.includes(sn),
      );
      serials = [...serials, ...extra];
    }

    if (!inForm.sku.trim()) {
      setInError("Pick a product or type a SKU.");
      return;
    }
    if (bySerial && serials.length === 0) {
      setInError("Add at least one serial number.");
      return;
    }
    if (
      !bySerial &&
      (!Number.isInteger(Number(inForm.quantity)) ||
        Number(inForm.quantity) <= 0)
    ) {
      setInError("Quantity must be a whole number above zero.");
      return;
    }
    if (inForm.cost_price === "" || Number(inForm.cost_price) < 0) {
      setInError("Cost price is required.");
      return;
    }

    setInSaving(true);
    try {
      await client.post("/api/admin/stock-receipts", {
        product_id: inForm.product_id ? Number(inForm.product_id) : null,
        sku: inForm.sku,
        cost_price: Number(inForm.cost_price),
        source: inForm.source,
        notes: inForm.notes,
        ...(bySerial
          ? { serial_numbers: serials }
          : { quantity: Number(inForm.quantity) }),
      });
      setInFormOpen(false);
      setSerialDraft("");
      setReceiptsPage(1);
      await fetchReceipts();
      fetchInventorySummary();
    } catch (err) {
      console.error("Failed to save stock receipt:", err);
      setInError(err.response?.data?.message || "Failed to save.");
    } finally {
      setInSaving(false);
    }
  };

  const confirmDeleteReceipt = async () => {
    setDeletingReceipt(true);
    try {
      await client.delete(
        `/api/admin/stock-receipts/${deleteReceiptTarget.id}`,
      );
      setDeleteReceiptTarget(null);
      await fetchReceipts();
      fetchInventorySummary();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to delete.");
    } finally {
      setDeletingReceipt(false);
    }
  };

  const openEditReceipt = (r) => {
    loadProducts();
    setEditReceiptTarget(r);
    setEditReceiptForm({
      product_id: r.product_id ? String(r.product_id) : null,
      sku: r.sku || "",
      quantity: r.quantity ?? "",
      cost_price: r.cost_price ?? "",
      source: r.source || "",
      notes: r.notes || "",
      // Format for <input type="date"> (YYYY-MM-DD)
      received_at: r.received_at
        ? new Date(r.received_at).toISOString().slice(0, 10)
        : "",
    });
    setEditReceiptError(null);
  };

  const submitEditReceipt = async (e) => {
    e.preventDefault();
    setEditReceiptError(null);

    if (!editReceiptForm.sku.trim()) {
      setEditReceiptError("Pick a product or type a SKU.");
      return;
    }
    const qty = Number(editReceiptForm.quantity);
    if (!Number.isInteger(qty) || qty <= 0) {
      setEditReceiptError("Quantity must be a whole number above zero.");
      return;
    }
    if (
      editReceiptForm.cost_price === "" ||
      Number(editReceiptForm.cost_price) < 0
    ) {
      setEditReceiptError("Cost price must be a non-negative number.");
      return;
    }

    setEditReceiptSaving(true);
    try {
      await client.patch(`/api/admin/stock-receipts/${editReceiptTarget.id}`, {
        product_id: editReceiptForm.product_id
          ? Number(editReceiptForm.product_id)
          : null,
        sku: editReceiptForm.sku.trim(),
        quantity: qty,
        cost_price: Number(editReceiptForm.cost_price),
        source: editReceiptForm.source,
        notes: editReceiptForm.notes,
        ...(editReceiptForm.received_at
          ? { received_at: new Date(editReceiptForm.received_at).toISOString() }
          : {}),
      });
      setEditReceiptTarget(null);
      await fetchReceipts();
      fetchInventorySummary();
    } catch (err) {
      console.error("Failed to update stock receipt:", err);
      setEditReceiptError(err.response?.data?.message || "Failed to save.");
    } finally {
      setEditReceiptSaving(false);
    }
  };

  if (!canView) {
    return (
      <p className="text-center text-slate-500 dark:text-slate-400 py-20">
        You don't have permission to view this.
      </p>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-2">
        <ScanBarcode className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />{" "}
        Inventory & Warranty
      </h1>
      <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
        Log stock as it comes in, and capture each unit's serial number and
        warranty at the moment it sells.
      </p>

      <div className="flex gap-2 mb-6">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`inline-flex items-center gap-1.5 text-xs font-semibold px-4 py-2.5 rounded-xl border transition-colors ${
                tab === t.key
                  ? "bg-indigo-600 border-indigo-600 text-white"
                  : "bg-white dark:bg-[#161b22] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-indigo-500/40"
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === "in" && (
        <div>
          {inventorySummaryLoading ? (
            <div className="flex items-center gap-2 text-xs text-slate-400 dark:text-slate-500 mb-6">
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading stock
              summary...
            </div>
          ) : (
            inventorySummary.length > 0 && (
              <div className="mb-6">
                <h2 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-2">
                  Remaining Stock by SKU
                </h2>
                <p className="text-[11px] text-slate-400 dark:text-slate-500 mb-3">
                  Computed live — total received minus everything sold
                  (including PC Offer items). Not a stored counter, so it can
                  never drift out of sync with the two logs below.
                </p>
                <div className="bg-white dark:bg-[#161b22] border border-slate-200 dark:border-slate-800/80 rounded-2xl overflow-hidden shadow-sm">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-slate-100 dark:border-slate-800 text-left">
                          <th className="px-4 py-2.5 text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wide">
                            SKU / Product
                          </th>
                          <th className="px-4 py-2.5 text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wide">
                            Received
                          </th>
                          <th className="px-4 py-2.5 text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wide">
                            Sold
                          </th>
                          <th className="px-4 py-2.5 text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wide">
                            Remaining
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {inventorySummary.map((row) => (
                          <tr
                            key={row.sku}
                            className="border-b border-slate-50 dark:border-slate-800/50 last:border-0"
                          >
                            <td className="px-4 py-2.5 whitespace-nowrap">
                              <span className="font-semibold text-slate-900 dark:text-white">
                                {row.product_name || row.sku}
                              </span>
                              {row.product_name && (
                                <span className="block text-[10px] text-slate-400 font-mono">
                                  {row.sku}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-2.5 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                              {row.total_received}
                            </td>
                            <td className="px-4 py-2.5 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                              {row.total_sold}
                            </td>
                            <td className="px-4 py-2.5 whitespace-nowrap">
                              <span
                                className={`font-mono font-bold ${
                                  row.remaining <= 0
                                    ? "text-red-600 dark:text-red-400"
                                    : row.remaining <= 2
                                      ? "text-amber-600 dark:text-amber-400"
                                      : "text-emerald-600 dark:text-emerald-400"
                                }`}
                              >
                                {row.remaining}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )
          )}

          <div className="flex justify-between items-center gap-2 mb-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSourceSearch(sourceSearchInput.trim());
              }}
              className="flex gap-2 flex-1 max-w-md"
            >
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={sourceSearchInput}
                  onChange={(e) => setSourceSearchInput(e.target.value)}
                  placeholder="Search by source, SKU or serial number..."
                  className="w-full bg-white dark:bg-[#161b22] border border-slate-200 dark:border-slate-800 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 transition-colors"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 transition-colors shrink-0"
              >
                Search
              </button>
            </form>

            {canManage && (
              <button
                onClick={openInForm}
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white transition-colors shrink-0"
              >
                <Plus className="w-4 h-4" /> Log Stock In
              </button>
            )}
          </div>

          {receiptsLoading ? (
            <div className="flex items-center justify-center py-20 text-indigo-600 dark:text-indigo-400 gap-2 text-sm font-medium">
              <Loader2 className="w-5 h-5 animate-spin" /> Loading...
            </div>
          ) : receiptsError ? (
            <p className="text-center text-red-500 py-20">{receiptsError}</p>
          ) : receipts.length === 0 ? (
            <p className="text-center text-slate-500 dark:text-slate-400 py-20">
              {sourceSearch
                ? `No stock-in matches "${sourceSearch}".`
                : "No stock received yet."}
            </p>
          ) : (
            <div className="bg-white dark:bg-[#161b22] border border-slate-200 dark:border-slate-800/80 rounded-2xl overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-800 text-left">
                      <th className="px-4 py-3 text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wide">
                        SKU / Product
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wide">
                        Qty
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wide">
                        Cost / Unit
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wide">
                        Source
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wide">
                        Notes
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wide">
                        Received
                      </th>
                      {canManage && <th className="px-4 py-3" />}
                    </tr>
                  </thead>
                  <tbody>
                    {receipts.map((r) => {
                      const serialList = r.serial_numbers || [];
                      const showSerials = expandedReceiptId === r.id;
                      return (
                        <React.Fragment key={r.id}>
                          <tr className="border-b border-slate-50 dark:border-slate-800/50 last:border-0">
                            <td className="px-4 py-3 whitespace-nowrap">
                              <span className="font-semibold text-slate-900 dark:text-white">
                                {r.product_name || r.sku}
                              </span>
                              {r.product_name && (
                                <span className="block text-[10px] text-slate-400 font-mono">
                                  {r.sku}
                                </span>
                              )}
                              {!r.product_name && (
                                <span className="inline-block text-[10px] font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 px-1.5 py-0.5 rounded-full mt-0.5">
                                  not listed
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                              {r.quantity}
                              {serialList.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedReceiptId(
                                      showSerials ? null : r.id,
                                    )
                                  }
                                  className="ml-2 inline-flex items-center gap-1 font-sans text-[10px] font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/10 px-1.5 py-0.5 rounded-full hover:bg-indigo-100 dark:hover:bg-indigo-500/20"
                                >
                                  <ListChecks className="w-3 h-3" />{" "}
                                  {showSerials ? "hide" : "serials"}
                                </button>
                              )}
                            </td>
                            <td className="px-4 py-3 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                              ${Number(r.cost_price).toFixed(2)}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400 max-w-[160px] truncate">
                              {r.source || "—"}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400 max-w-[200px] truncate">
                              {r.notes || "—"}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                              {new Date(r.received_at).toLocaleDateString()}
                            </td>
                            {canManage && (
                              <td className="px-4 py-3 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    onClick={() => openEditReceipt(r)}
                                    title="Edit stock receipt"
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 transition-colors"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => setDeleteReceiptTarget(r)}
                                    title="Delete stock receipt"
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            )}
                          </tr>
                          {showSerials && (
                            <tr className="border-b border-slate-50 dark:border-slate-800/50 bg-slate-50/60 dark:bg-[#0d1117]/60">
                              <td
                                colSpan={canManage ? 7 : 6}
                                className="px-4 py-3"
                              >
                                <p className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 mb-2">
                                  {serialList.length} serial number
                                  {serialList.length !== 1 ? "s" : ""} received
                                  on this stock-in
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                  {serialList.map((sn) => (
                                    <span
                                      key={sn}
                                      className="font-mono text-[11px] text-slate-700 dark:text-slate-300 bg-white dark:bg-[#161b22] border border-slate-200 dark:border-slate-800 px-2 py-0.5 rounded-md"
                                    >
                                      {sn}
                                    </span>
                                  ))}
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {receiptsPagination && receiptsPagination.totalPages > 1 && (
                <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 dark:border-slate-800">
                  <p className="text-xs text-slate-400 dark:text-slate-500">
                    Page {receiptsPagination.page} of{" "}
                    {receiptsPagination.totalPages} · {receiptsPagination.total}{" "}
                    total
                  </p>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setReceiptsPage((p) => Math.max(1, p - 1))}
                      disabled={receiptsPagination.page <= 1}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() =>
                        setReceiptsPage((p) =>
                          Math.min(receiptsPagination.totalPages, p + 1),
                        )
                      }
                      disabled={
                        receiptsPagination.page >= receiptsPagination.totalPages
                      }
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {tab === "out-client" && (
        <SalesTab
          key="client"
          kind="client"
          canManage={canManage}
          products={products}
          loadProducts={loadProducts}
          onInventoryChanged={fetchInventorySummary}
          extraActions={
            <button
              onClick={openOfferForm}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white transition-colors"
            >
              <Package className="w-4 h-4" /> Record PC Offer
            </button>
          }
        />
      )}

      {tab === "out-distributor" && (
        <SalesTab
          key="distributor"
          kind="distributor"
          canManage={canManage}
          products={products}
          loadProducts={loadProducts}
          onInventoryChanged={fetchInventorySummary}
        />
      )}

      {tab === "offers" && (
        <div>
          {offersLoading ? (
            <div className="flex items-center justify-center py-20 text-indigo-600 dark:text-indigo-400 gap-2 text-sm font-medium">
              <Loader2 className="w-5 h-5 animate-spin" /> Loading...
            </div>
          ) : offersError ? (
            <p className="text-center text-red-500 py-20">{offersError}</p>
          ) : offers.length === 0 ? (
            <p className="text-center text-slate-500 dark:text-slate-400 py-20">
              No PC offers recorded yet. Use "Record PC Offer" from the Client
              Sales tab.
            </p>
          ) : (
            <div className="space-y-3">
              {offers.map((offer) => {
                const isExpanded = expandedOfferId === offer.id;
                return (
                  <div
                    key={offer.id}
                    className="bg-white dark:bg-[#161b22] border border-slate-200 dark:border-slate-800/80 rounded-2xl overflow-hidden shadow-sm"
                  >
                    <button
                      onClick={() => toggleExpandOffer(offer)}
                      className="w-full flex items-center justify-between gap-4 p-4 text-left"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-purple-50 dark:bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
                          <Package className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                            PC Offer #{offer.id} · {offer.item_count} item
                            {offer.item_count !== 1 ? "s" : ""}
                          </p>
                          <p className="text-xs text-slate-400 dark:text-slate-500">
                            {new Date(offer.sold_at).toLocaleDateString()}
                            {offer.order_id && ` · Order #${offer.order_id}`}
                            {` · ${offer.warranty_months != null ? `${offer.warranty_months}mo warranty` : "no warranty"}`}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          ${Number(offer.sale_price).toFixed(2)}
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-slate-400 transition-transform ${isExpanded ? "rotate-180" : ""}`}
                        />
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="border-t border-slate-100 dark:border-slate-800 p-4 space-y-3 bg-slate-50/50 dark:bg-[#0d1117]/50">
                        {!expandedOfferDetail ? (
                          <div className="flex items-center justify-center py-4 text-indigo-600 dark:text-indigo-400 gap-2 text-xs">
                            <Loader2 className="w-4 h-4 animate-spin" />{" "}
                            Loading...
                          </div>
                        ) : (
                          <>
                            {expandedOfferDetail.notes && (
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                {expandedOfferDetail.notes}
                              </p>
                            )}
                            <p className="text-xs text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                              <ShieldCheck className="w-3.5 h-3.5" />
                              {expandedOfferDetail.warranty_months != null
                                ? (() => {
                                    const until = new Date(
                                      expandedOfferDetail.sold_at,
                                    );
                                    until.setMonth(
                                      until.getMonth() +
                                        Number(
                                          expandedOfferDetail.warranty_months,
                                        ),
                                    );
                                    return `${expandedOfferDetail.warranty_months}-month warranty, until ${until.toLocaleDateString()}`;
                                  })()
                                : "No warranty set"}
                            </p>
                            <OfferItemsEditor
                              offer={expandedOfferDetail}
                              products={products}
                              canManage={canManage}
                              onNeedProducts={loadProducts}
                              onChanged={(updated) => {
                                if (updated) setExpandedOfferDetail(updated);
                                fetchOffers();
                                fetchInventorySummary();
                              }}
                            />
                            {canManage && (
                              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                                <button
                                  onClick={() =>
                                    openEditOffer(expandedOfferDetail)
                                  }
                                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 transition-colors"
                                >
                                  <Pencil className="w-3.5 h-3.5" /> Edit Offer
                                </button>
                                <button
                                  onClick={() => setDeleteOfferTarget(offer)}
                                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" /> Delete
                                  Offer
                                </button>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {offersPagination && offersPagination.totalPages > 1 && (
                <div className="flex items-center justify-between pt-2">
                  <p className="text-xs text-slate-400 dark:text-slate-500">
                    Page {offersPagination.page} of{" "}
                    {offersPagination.totalPages} · {offersPagination.total}{" "}
                    total
                  </p>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setOffersPage((p) => Math.max(1, p - 1))}
                      disabled={offersPagination.page <= 1}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() =>
                        setOffersPage((p) =>
                          Math.min(offersPagination.totalPages, p + 1),
                        )
                      }
                      disabled={
                        offersPagination.page >= offersPagination.totalPages
                      }
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {inFormOpen && (
        <Modal
          title="Log Stock In"
          onClose={() => !inSaving && setInFormOpen(false)}
        >
          <form onSubmit={submitIn} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                Product
              </label>
              <ProductOrSkuPicker
                products={products}
                productId={inForm.product_id}
                sku={inForm.sku}
                onProductChange={(id, sku) =>
                  setInForm((p) => ({ ...p, product_id: id, sku }))
                }
                onSkuChange={(sku) => setInForm((p) => ({ ...p, sku }))}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                How are you logging it?
              </label>
              <div className="flex gap-2">
                {[
                  { key: "quantity", label: "Add quantity" },
                  { key: "serial", label: "By serial number" },
                ].map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => {
                      setInForm((p) => ({ ...p, mode: m.key }));
                      setInError(null);
                    }}
                    className={`flex-1 text-xs font-semibold px-3 py-2 rounded-lg border transition-colors ${
                      inForm.mode === m.key
                        ? "bg-indigo-600 border-indigo-600 text-white"
                        : "bg-white dark:bg-transparent border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1.5">
                {inForm.mode === "serial"
                  ? "One unit per serial number. Each serial is linked to this source, so a warranty claim can be traced back to where the unit came from."
                  : "Just the number of units received — no serial numbers recorded."}
              </p>
            </div>

            {inForm.mode === "serial" ? (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Serial Numbers
                  </label>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Quantity:{" "}
                    <span className="font-mono text-slate-900 dark:text-white">
                      {inForm.serial_numbers.length}
                    </span>
                  </span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    autoFocus
                    value={serialDraft}
                    onChange={(e) => setSerialDraft(e.target.value)}
                    onKeyDown={(e) => {
                      // Enter adds the serial (and is what barcode scanners send)
                      // instead of submitting the whole form.
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addInSerials(serialDraft);
                      }
                    }}
                    onPaste={(e) => {
                      const text = e.clipboardData.getData("text");
                      if (parseSerials(text).length > 1) {
                        e.preventDefault();
                        addInSerials(text);
                      }
                    }}
                    placeholder="Type or scan a serial, then press Add"
                    className="flex-1 bg-slate-50 dark:bg-[#0d1117] border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => addInSerials(serialDraft)}
                    disabled={!serialDraft.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 disabled:opacity-40 transition-colors shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </div>
                {inForm.serial_numbers.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5 mt-2.5 max-h-40 overflow-y-auto">
                    {inForm.serial_numbers.map((sn) => (
                      <span
                        key={sn}
                        className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 pl-2 pr-1 py-0.5 rounded-md"
                      >
                        {sn}
                        <button
                          type="button"
                          onClick={() => removeInSerial(sn)}
                          className="p-0.5 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                          title="Remove"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1.5">
                    You can also paste a list (one serial per line, or
                    comma-separated).
                  </p>
                )}
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                  Quantity
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={inForm.quantity}
                  onChange={(e) =>
                    setInForm((p) => ({ ...p, quantity: e.target.value }))
                  }
                  placeholder="e.g. 10"
                  className="w-full bg-slate-50 dark:bg-[#0d1117] border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                Cost Price (per unit)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={inForm.cost_price}
                onChange={(e) =>
                  setInForm((p) => ({ ...p, cost_price: e.target.value }))
                }
                placeholder="e.g. 60.50"
                className="w-full bg-slate-50 dark:bg-[#0d1117] border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                Source (optional)
              </label>
              <input
                type="text"
                value={inForm.source}
                onChange={(e) =>
                  setInForm((p) => ({ ...p, source: e.target.value }))
                }
                placeholder="e.g. AliExpress, Local Distributor X"
                className="w-full bg-slate-50 dark:bg-[#0d1117] border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                Notes (optional)
              </label>
              <textarea
                rows={2}
                value={inForm.notes}
                onChange={(e) =>
                  setInForm((p) => ({ ...p, notes: e.target.value }))
                }
                placeholder="e.g. supplier, batch number"
                className="w-full bg-slate-50 dark:bg-[#0d1117] border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            {inError && (
              <div className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 rounded-xl p-3">
                {inError}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setInFormOpen(false)}
                disabled={inSaving}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={inSaving}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors disabled:opacity-60"
              >
                {inSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Log Stock In
              </button>
            </div>
          </form>
        </Modal>
      )}

      {editReceiptTarget && (
        <Modal
          title={`Edit Stock Receipt #${editReceiptTarget.id}`}
          onClose={() => !editReceiptSaving && setEditReceiptTarget(null)}
        >
          <form onSubmit={submitEditReceipt} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                Product
              </label>
              <ProductOrSkuPicker
                key={editReceiptTarget.id}
                products={products}
                productId={editReceiptForm.product_id}
                sku={editReceiptForm.sku}
                onProductChange={(id, sku) =>
                  setEditReceiptForm((p) => ({ ...p, product_id: id, sku }))
                }
                onSkuChange={(sku) =>
                  setEditReceiptForm((p) => ({ ...p, sku }))
                }
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                  Quantity
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={editReceiptForm.quantity}
                  onChange={(e) =>
                    setEditReceiptForm((p) => ({
                      ...p,
                      quantity: e.target.value,
                    }))
                  }
                  className="w-full bg-slate-50 dark:bg-[#0d1117] border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                  Cost Price (per unit)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={editReceiptForm.cost_price}
                  onChange={(e) =>
                    setEditReceiptForm((p) => ({
                      ...p,
                      cost_price: e.target.value,
                    }))
                  }
                  className="w-full bg-slate-50 dark:bg-[#0d1117] border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                Received Date
              </label>
              <input
                type="date"
                value={editReceiptForm.received_at}
                onChange={(e) =>
                  setEditReceiptForm((p) => ({
                    ...p,
                    received_at: e.target.value,
                  }))
                }
                className="w-full bg-slate-50 dark:bg-[#0d1117] border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                Source (optional)
              </label>
              <input
                type="text"
                value={editReceiptForm.source}
                onChange={(e) =>
                  setEditReceiptForm((p) => ({ ...p, source: e.target.value }))
                }
                placeholder="e.g. AliExpress, Local Distributor X"
                className="w-full bg-slate-50 dark:bg-[#0d1117] border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                Notes (optional)
              </label>
              <textarea
                rows={2}
                value={editReceiptForm.notes}
                onChange={(e) =>
                  setEditReceiptForm((p) => ({ ...p, notes: e.target.value }))
                }
                placeholder="e.g. supplier, batch number"
                className="w-full bg-slate-50 dark:bg-[#0d1117] border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            {editReceiptError && (
              <div className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 rounded-xl p-3">
                {editReceiptError}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditReceiptTarget(null)}
                disabled={editReceiptSaving}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={editReceiptSaving}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors disabled:opacity-60"
              >
                {editReceiptSaving && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                Save Changes
              </button>
            </div>
          </form>
        </Modal>
      )}

      {offerFormOpen && (
        <Modal
          title="Record a PC Offer"
          onClose={() => !offerSaving && setOfferFormOpen(false)}
          maxWidth="max-w-2xl"
        >
          <form onSubmit={submitOffer} className="space-y-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Add every item in the build — a serial number is optional per item
              (not every peripheral has one). One combined price covers the
              whole offer below.
            </p>

            <div className="space-y-3">
              {offerForm.items.map((item, index) => (
                <div
                  key={index}
                  className="border border-slate-200 dark:border-slate-800 rounded-xl p-3 space-y-2 relative"
                >
                  {offerForm.items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeOfferItem(index)}
                      className="absolute top-2 right-2 p-1 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <p className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wide">
                    Item {index + 1}
                  </p>
                  <ProductOrSkuPicker
                    products={products}
                    productId={item.product_id}
                    sku={item.sku}
                    onProductChange={(id, sku) => {
                      updateOfferItem(index, "product_id", id);
                      updateOfferItem(index, "sku", sku);
                    }}
                    onSkuChange={(sku) => updateOfferItem(index, "sku", sku)}
                  />
                  <input
                    type="text"
                    value={item.serial_number}
                    onChange={(e) =>
                      updateOfferItem(index, "serial_number", e.target.value)
                    }
                    placeholder="Serial number (optional)"
                    className="w-full bg-slate-50 dark:bg-[#0d1117] border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={addOfferItem}
              className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-semibold px-3.5 py-2.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" /> Add Another Item
            </button>

            <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                  Warranty (months)
                </label>
                <input
                  type="number"
                  min="0"
                  value={offerForm.warranty_months}
                  onChange={(e) =>
                    setOfferForm((p) => ({
                      ...p,
                      warranty_months: e.target.value,
                    }))
                  }
                  placeholder="e.g. 12"
                  className="w-full bg-slate-50 dark:bg-[#0d1117] border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                  Total Sale Price
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={offerForm.sale_price}
                  onChange={(e) =>
                    setOfferForm((p) => ({ ...p, sale_price: e.target.value }))
                  }
                  placeholder="e.g. 1499.99"
                  className="w-full bg-slate-50 dark:bg-[#0d1117] border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                Order ID (optional)
              </label>
              <input
                type="number"
                value={offerForm.order_id}
                onChange={(e) =>
                  setOfferForm((p) => ({ ...p, order_id: e.target.value }))
                }
                placeholder="Link to a checkout order, if any"
                className="w-full bg-slate-50 dark:bg-[#0d1117] border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                Notes (optional)
              </label>
              <textarea
                rows={2}
                value={offerForm.notes}
                onChange={(e) =>
                  setOfferForm((p) => ({ ...p, notes: e.target.value }))
                }
                placeholder="e.g. buyer name/phone, build description"
                className="w-full bg-slate-50 dark:bg-[#0d1117] border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            {offerError && (
              <div className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 rounded-xl p-3">
                {offerError}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setOfferFormOpen(false)}
                disabled={offerSaving}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={offerSaving}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-purple-600 hover:bg-purple-500 text-white transition-colors disabled:opacity-60"
              >
                {offerSaving && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                Record PC Offer
              </button>
            </div>
          </form>
        </Modal>
      )}

      {editOfferTarget && (
        <Modal
          title={`Edit PC Offer #${editOfferTarget.id}`}
          onClose={() => !editOfferSaving && setEditOfferTarget(null)}
        >
          <form onSubmit={submitEditOffer} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                  Warranty (months)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  autoFocus
                  value={editOfferForm.warranty_months}
                  onChange={(e) =>
                    setEditOfferForm((p) => ({
                      ...p,
                      warranty_months: e.target.value,
                    }))
                  }
                  placeholder="Empty = no warranty"
                  className="w-full bg-slate-50 dark:bg-[#0d1117] border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                  Total Sale Price
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={editOfferForm.sale_price}
                  onChange={(e) =>
                    setEditOfferForm((p) => ({
                      ...p,
                      sale_price: e.target.value,
                    }))
                  }
                  className="w-full bg-slate-50 dark:bg-[#0d1117] border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>
            <p className="text-[11px] text-slate-400 dark:text-slate-500 -mt-2">
              The warranty applies to every item in this offer and is counted
              from the sale date
              {editOfferTarget.sold_at
                ? ` (${new Date(editOfferTarget.sold_at).toLocaleDateString()})`
                : ""}
              .
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                Order ID (optional)
              </label>
              <input
                type="number"
                value={editOfferForm.order_id}
                onChange={(e) =>
                  setEditOfferForm((p) => ({ ...p, order_id: e.target.value }))
                }
                placeholder="Link to a checkout order, if any"
                className="w-full bg-slate-50 dark:bg-[#0d1117] border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                Notes (optional)
              </label>
              <textarea
                rows={2}
                value={editOfferForm.notes}
                onChange={(e) =>
                  setEditOfferForm((p) => ({ ...p, notes: e.target.value }))
                }
                className="w-full bg-slate-50 dark:bg-[#0d1117] border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            {editOfferError && (
              <div className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 rounded-xl p-3">
                {editOfferError}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditOfferTarget(null)}
                disabled={editOfferSaving}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={editOfferSaving}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors disabled:opacity-60"
              >
                {editOfferSaving && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                Save Changes
              </button>
            </div>
          </form>
        </Modal>
      )}

      {deleteReceiptTarget && (
        <ConfirmDialog
          title="Delete this stock receipt?"
          message="This can't be undone."
          confirmLabel="Delete"
          busy={deletingReceipt}
          onConfirm={confirmDeleteReceipt}
          onCancel={() => setDeleteReceiptTarget(null)}
        />
      )}

      {deleteOfferTarget && (
        <ConfirmDialog
          title={`Delete PC Offer #${deleteOfferTarget.id}?`}
          message="This deletes the offer and all of its items, including any serial numbers recorded for them. This can't be undone."
          confirmLabel="Delete"
          busy={deletingOffer}
          onConfirm={confirmDeleteOffer}
          onCancel={() => setDeleteOfferTarget(null)}
        />
      )}
    </div>
  );
}
