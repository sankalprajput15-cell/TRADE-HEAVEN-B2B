import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import {
  Search,
  ShieldCheck,
  Lock,
  Unlock,
  CheckCircle2,
  XCircle,
  Trash2,
  Pencil,
  Save,
  X,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Send,
  Globe,
  RefreshCw,
  FileText,
  ExternalLink,
  AlertTriangle,
  LayoutGrid,
  Table as TableIcon,
  LogOut,
  Database,
  ArrowUpDown,
  Building2,
  User,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  DEMO_TRADE_LEAD_ORDERS,
  DEMO_SUPPLIER_QUOTES,
  TradeLeadOrder,
  PortalSupplierQuote,
  LeadOrderStatus,
} from '../../data/tradeLeadPortalDemoData';
import { RfqRequirement } from '../../types';

type PortalView = 'OPEN_ORDERS' | 'ADMIN';
type AdminTab = 'pending_review' | 'live' | 'rejected' | 'quotes';
type DataMode = 'DEMO' | 'LIVE_API';
type SortOption = 'latest' | 'highest_quantity';
type LayoutView = 'cards' | 'table';

interface Props {
  defaultApiBaseUrl?: string;
  marketplaceRfqs?: RfqRequirement[];
  isAppAdmin?: boolean;
  onBackToMarketplace?: () => void;
}

const INCOTERM_FILTERS = ['ALL', 'CIF', 'FOB', 'CFR', 'DDP', 'EXW'] as const;
const FREE_EMAIL_DOMAINS = new Set([
  'gmail.com',
  'yahoo.com',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'icloud.com',
  'rediffmail.com',
  'aol.com',
  'protonmail.com',
  'mail.com',
  'yandex.com',
  'qq.com',
  '163.com',
]);

function formatPostedDate(iso: string): string {
  if (!iso) return 'Recent';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function isSafeTelegramUrl(url?: string | null): boolean {
  if (!url) return false;
  return /^https:\/\/t\.me\/[A-Za-z0-9_]+\/\d+$/i.test(url.trim());
}

function isCorporateEmailAddress(email?: string | null): boolean {
  if (!email) return false;
  const parts = email.trim().toLowerCase().split('@');
  if (parts.length !== 2 || !parts[1].includes('.')) return false;
  return !FREE_EMAIL_DOMAINS.has(parts[1]);
}

function mapMarketplaceRfqsToOrders(rfqs: RfqRequirement[] = []): TradeLeadOrder[] {
  const mapped: TradeLeadOrder[] = rfqs.map((rfq, idx) => {
    const qtyNum = Number(rfq.targetQuantity) || 0;
    const unit = (rfq.quantityUnit || 'MT').trim();
    const isMt = /mt|metric\s*ton|ton/i.test(unit);
    const contactParts = [
      rfq.buyerName?.trim(),
      rfq.buyerEmail?.trim(),
      rfq.buyerPhone?.trim(),
    ].filter(Boolean);
    const portParts = [
      rfq.destinationPort?.trim(),
      rfq.destinationCountry?.trim() || rfq.buyerCountry?.trim(),
    ].filter(Boolean);
    const uniquePort = Array.from(new Set(portParts)).join(', ') || 'International Port';
    const priceDisplay =
      rfq.targetPriceUsd && Number(rfq.targetPriceUsd) > 0
        ? `$${Number(rfq.targetPriceUsd).toLocaleString()} / ${unit}`
        : 'Negotiable';
    const corporateEmail = rfq.buyerVerified || isCorporateEmailAddress(rfq.buyerEmail);

    return {
      id: 100000 + idx,
      reference_code: rfq.externalRfqId || `TH-MKT-${String(idx + 1).padStart(4, '0')}`,
      source_channel: rfq.sourcePlatform || 'tradeheaven_rfq',
      message_url: rfq.sourceUrl || '',
      product_name: rfq.productName || rfq.title || 'Wholesale Buy Order',
      trade_type: rfq.urgency === 'LONG_TERM_CONTRACT' ? 'TENDER' : 'RFQ',
      buyer_company: rfq.buyerCompany?.trim() || `${rfq.buyerCountry || 'Global'} Corporate Importer`,
      buyer_contact:
        contactParts.length > 0
          ? contactParts.join(' | ')
          : `Procurement Desk (${rfq.buyerCountry || 'International'})`,
      quantity_mt: isMt && qtyNum > 0 ? qtyNum : qtyNum > 0 ? qtyNum : null,
      quantity_display: qtyNum > 0 ? `${qtyNum.toLocaleString()} ${unit}` : 'Upon Inquiry',
      target_price: priceDisplay,
      incoterms: (rfq.preferredIncoterm || 'CIF').toUpperCase(),
      destination_port: uniquePort,
      payment_terms: rfq.paymentTerms || 'Irrevocable L/C at Sight',
      is_corporate_email: corporateEmail ? 1 : 0,
      lead_score: corporateEmail ? 9 : 7,
      summary: rfq.detailedRequirements || rfq.detailedDescription || `${rfq.category || 'B2B'} sourcing requirement for ${rfq.productName}.`,
      raw_message:
        rfq.detailedDescription ||
        rfq.detailedRequirements ||
        `Verified Buy Order from ${rfq.buyerCompany || 'Corporate Buyer'} (${rfq.buyerCountry || 'Global'}): ${rfq.productName} - ${qtyNum.toLocaleString()} ${unit} ${rfq.preferredIncoterm || 'CIF'} ${uniquePort}.`,
      red_flags: [],
      status: rfq.status === 'CLOSED' ? 'rejected' : 'live',
      posted_date: rfq.postedDate || new Date().toISOString(),
    };
  });

  return [...DEMO_TRADE_LEAD_ORDERS, ...mapped];
}

export const B2BTradeLeadPortal: React.FC<Props> = ({
  defaultApiBaseUrl = 'https://tradeheaven.net/api',
  marketplaceRfqs = [],
  isAppAdmin = false,
  onBackToMarketplace,
}) => {
  const [activePortalView, setActivePortalView] = useState<PortalView>('OPEN_ORDERS');
  const [dataMode, setDataMode] = useState<DataMode>('DEMO');
  const [apiBaseUrl, setApiBaseUrl] = useState<string>(defaultApiBaseUrl);
  const [showApiConfig, setShowApiConfig] = useState<boolean>(false);

  // Orders & quotes state (merges Telegram demo leads + ALL live Trade Heaven marketplace RFQs with zero cap)
  const [orders, setOrders] = useState<TradeLeadOrder[]>(() =>
    mapMarketplaceRfqsToOrders(marketplaceRfqs)
  );
  const [quotes, setQuotes] = useState<PortalSupplierQuote[]>(DEMO_SUPPLIER_QUOTES);
  const [isLoadingData, setIsLoadingData] = useState<boolean>(false);
  const [statusNotice, setStatusNotice] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  // Public Open Buy Orders board filters & step-by-step pagination (12 divides evenly across 1, 2, 3, and 4 columns)
  const ORDERS_PER_STEP = 12;
  const ordersTopRef = useRef<HTMLDivElement | null>(null);
  const adminTopRef = useRef<HTMLDivElement | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [incotermFilter, setIncotermFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<SortOption>('latest');
  const [layoutView, setLayoutView] = useState<LayoutView>('cards');
  const [publicPage, setPublicPage] = useState<number>(0);
  const [adminPage, setAdminPage] = useState<number>(0);

  // Public Quote Modal state
  const [quoteModalOrder, setQuoteModalOrder] = useState<TradeLeadOrder | null>(null);
  const [quoteForm, setQuoteForm] = useState({
    supplier_name: '',
    company_name: '',
    email: '',
    whatsapp_phone: '',
    offered_price_mt: '',
    remarks: '',
  });
  const [isSubmittingQuote, setIsSubmittingQuote] = useState<boolean>(false);
  const [quoteError, setQuoteError] = useState<string>('');

  // Admin auth (kept strictly in React memory — never persisted in localStorage)
  const [adminKeyInMemory, setAdminKeyInMemory] = useState<string>('');
  const [isAdminUnlocked, setIsAdminUnlocked] = useState<boolean>(Boolean(isAppAdmin));
  const [showAdminContactsOnBoard, setShowAdminContactsOnBoard] = useState<boolean>(Boolean(isAppAdmin));
  const [showAdminLoginModal, setShowAdminLoginModal] = useState<boolean>(false);
  const [adminPasscodeInput, setAdminPasscodeInput] = useState<string>('');
  const [adminAuthError, setAdminAuthError] = useState<string>('');
  const [isVerifyingAdmin, setIsVerifyingAdmin] = useState<boolean>(false);

  // Admin dashboard state (must be declared before useEffect dependencies)
  const [adminTab, setAdminTab] = useState<AdminTab>('pending_review');
  const [expandedRawIds, setExpandedRawIds] = useState<Record<number, boolean>>({});
  const [editingOrderId, setEditingOrderId] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState<Partial<TradeLeadOrder>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<number | null>(null);

  // Sync automatically if app-level admin signs in
  useEffect(() => {
    if (isAppAdmin && dataMode === 'DEMO') {
      setIsAdminUnlocked(true);
      setShowAdminContactsOnBoard(true);
    }
  }, [isAppAdmin, dataMode]);

  // Append any newly loaded marketplace RFQs into built-in orders without losing edits
  useEffect(() => {
    if (dataMode !== 'DEMO') return;
    const incoming = mapMarketplaceRfqsToOrders(marketplaceRfqs);
    setOrders(prev => {
      const existingById = new Map(prev.map(o => [o.id, o]));
      const merged = incoming.map(item => existingById.get(item.id) || item);
      // Keep any custom orders not in incoming
      const incomingIds = new Set(incoming.map(i => i.id));
      const extras = prev.filter(o => !incomingIds.has(o.id));
      return [...extras, ...merged];
    });
  }, [marketplaceRfqs, dataMode]);

  // Reset to first step whenever search/filter/sort/tab changes
  useEffect(() => {
    setPublicPage(0);
  }, [searchQuery, incotermFilter, sortBy, dataMode]);

  useEffect(() => {
    setAdminPage(0);
  }, [adminTab, dataMode]);

  const normalizedApiBase = useMemo(
    () => apiBaseUrl.trim().replace(/\/+$/, ''),
    [apiBaseUrl]
  );

  // Fetch ALL public live orders when in LIVE_API mode (no artificial 100/200 cap)
  const fetchLivePublicOrders = useCallback(async () => {
    setIsLoadingData(true);
    setStatusNotice(null);
    try {
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.set('search', searchQuery.trim());
      if (incotermFilter !== 'ALL') params.set('incoterms', incotermFilter);
      params.set('sort', sortBy);
      params.set('limit', 'all');

      const res = await fetch(`${normalizedApiBase}/get_orders.php?${params.toString()}`, {
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} loading public buy orders`);
      }
      const data = await res.json();
      if (!data?.success || !Array.isArray(data.orders)) {
        throw new Error(data?.error || 'Unexpected response from get_orders.php');
      }

      const mapped: TradeLeadOrder[] = data.orders.map((row: any) => ({
        id: Number(row.id),
        reference_code: row.reference_code || `TH-${String(row.id).padStart(4, '0')}`,
        source_channel: '',
        message_url: '',
        product_name: String(row.product_name || 'Wholesale Buy Order'),
        trade_type: (row.trade_type || 'BUY') as 'BUY' | 'RFQ' | 'TENDER',
        buyer_company: null,
        buyer_contact: null,
        quantity_mt: row.quantity_mt !== null && row.quantity_mt !== undefined ? Number(row.quantity_mt) : null,
        quantity_display:
          row.quantity_display ||
          (row.quantity_mt ? `${Number(row.quantity_mt).toLocaleString()} MT` : 'Upon Inquiry'),
        target_price: row.target_price || 'Negotiable',
        incoterms: row.incoterms || 'CIF',
        destination_port: row.destination_port || 'International Port',
        payment_terms: row.payment_terms || 'L/C / T/T',
        is_corporate_email: Number(row.is_corporate_email) === 1 ? 1 : 0,
        lead_score: 0,
        summary: row.summary || '',
        raw_message: '',
        red_flags: [],
        status: 'live',
        posted_date: row.posted_date || new Date().toISOString(),
      }));

      setOrders(mapped);
      setStatusNotice({
        type: 'info',
        text: `Connected to live PHP API (${mapped.length} live buy order${mapped.length === 1 ? '' : 's'}).`,
      });
    } catch (err: any) {
      setStatusNotice({
        type: 'error',
        text: err?.message || 'Unable to reach live PHP API. Check API URL or CORS settings.',
      });
    } finally {
      setIsLoadingData(false);
    }
  }, [normalizedApiBase, searchQuery, incotermFilter, sortBy]);

  // Fetch all admin orders + supplier quotes from live PHP API
  const fetchLiveAdminData = useCallback(
    async (adminSecret: string) => {
      setIsLoadingData(true);
      try {
        const res = await fetch(`${normalizedApiBase}/admin_orders.php?status=all&limit=all`, {
          headers: {
            Accept: 'application/json',
            'X-Admin-Key': adminSecret,
          },
        });
        if (res.status === 401) {
          throw new Error('HTTP 401: Invalid Admin Secret Key.');
        }
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} fetching admin orders`);
        }
        const data = await res.json();
        if (!data?.success) {
          throw new Error(data?.error || 'Admin API returned an error.');
        }

        const mappedOrders: TradeLeadOrder[] = (data.orders || []).map((row: any) => ({
          id: Number(row.id),
          reference_code: `TH-${String(row.id).padStart(4, '0')}`,
          source_channel: String(row.source_channel || ''),
          message_url: String(row.message_url || ''),
          product_name: String(row.product_name || ''),
          trade_type: (row.trade_type || 'BUY') as 'BUY' | 'RFQ' | 'TENDER',
          buyer_company: row.buyer_company || null,
          buyer_contact: row.buyer_contact || null,
          quantity_mt: row.quantity_mt !== null && row.quantity_mt !== undefined ? Number(row.quantity_mt) : null,
          quantity_display:
            row.quantity_display ||
            (row.quantity_mt ? `${Number(row.quantity_mt).toLocaleString()} MT` : 'Upon Inquiry'),
          target_price: row.target_price || 'Negotiable',
          incoterms: row.incoterms || 'CIF',
          destination_port: row.destination_port || 'Unspecified',
          payment_terms: row.payment_terms || 'L/C / T/T',
          is_corporate_email: Number(row.is_corporate_email) === 1 ? 1 : 0,
          lead_score: Number(row.lead_score || 0),
          summary: row.summary || '',
          raw_message: row.raw_message || '',
          red_flags: Array.isArray(row.red_flags) ? row.red_flags : [],
          status: (row.status || 'pending_review') as LeadOrderStatus,
          posted_date: row.published_at || row.posted_at || row.created_at || new Date().toISOString(),
        }));

        const mappedQuotes: PortalSupplierQuote[] = (data.quotes || []).map((q: any) => ({
          id: Number(q.id),
          order_id: Number(q.order_id),
          order_product_name: q.order_product_name || `Order #${q.order_id}`,
          order_destination_port: q.order_destination_port || '',
          order_quantity_mt: q.order_quantity_mt !== null ? Number(q.order_quantity_mt) : null,
          supplier_name: String(q.supplier_name || ''),
          company_name: String(q.company_name || ''),
          email: String(q.email || ''),
          whatsapp_phone: String(q.whatsapp_phone || ''),
          offered_price_mt: String(q.offered_price_mt || ''),
          remarks: String(q.remarks || ''),
          created_at: String(q.created_at || ''),
        }));

        setOrders(mappedOrders);
        setQuotes(mappedQuotes);
        return true;
      } finally {
        setIsLoadingData(false);
      }
    },
    [normalizedApiBase]
  );

  // Switch between Demo Data and Live PHP API
  const handleSwitchDataMode = async (nextMode: DataMode) => {
    setDataMode(nextMode);
    setStatusNotice(null);
    if (nextMode === 'DEMO') {
      setOrders(mapMarketplaceRfqsToOrders(marketplaceRfqs));
      setQuotes(DEMO_SUPPLIER_QUOTES);
      setShowApiConfig(false);
      if (isAppAdmin) {
        setIsAdminUnlocked(true);
        setShowAdminContactsOnBoard(true);
      }
      return;
    }
    setShowApiConfig(true);
    if (activePortalView === 'ADMIN' && isAdminUnlocked && adminKeyInMemory) {
      try {
        await fetchLiveAdminData(adminKeyInMemory);
      } catch (err: any) {
        setIsAdminUnlocked(false);
        setShowAdminLoginModal(true);
        setAdminAuthError(err?.message || 'Please authenticate with your live ADMIN_SECRET_KEY.');
      }
    } else {
      await fetchLivePublicOrders();
    }
  };

  // Filtered & sorted public LIVE orders only (Privacy Gate enforced: buyer_company/contact/raw_message never read here)
  const publicLiveOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = orders.filter(order => {
      if (order.status !== 'live') return false;
      if (incotermFilter !== 'ALL' && (order.incoterms || '').toUpperCase() !== incotermFilter) {
        return false;
      }
      if (!q) return true;
      return (
        order.product_name.toLowerCase().includes(q) ||
        order.destination_port.toLowerCase().includes(q) ||
        order.summary.toLowerCase().includes(q) ||
        order.reference_code.toLowerCase().includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'highest_quantity') {
        return (b.quantity_mt || 0) - (a.quantity_mt || 0);
      }
      return new Date(b.posted_date).getTime() - new Date(a.posted_date).getTime();
    });
  }, [orders, searchQuery, incotermFilter, sortBy]);

  // Admin filtered list
  const adminFilteredOrders = useMemo(() => {
    if (adminTab === 'quotes') return [];
    return orders
      .filter(o => o.status === adminTab)
      .sort((a, b) => new Date(b.posted_date).getTime() - new Date(a.posted_date).getTime());
  }, [orders, adminTab]);

  // Handle opening Admin Verification tab
  const handleSelectAdminView = () => {
    if (isAdminUnlocked) {
      setActivePortalView('ADMIN');
      return;
    }
    setAdminAuthError('');
    setAdminPasscodeInput('');
    setShowAdminLoginModal(true);
  };

  const handleAdminUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const key = adminPasscodeInput.trim();
    setAdminAuthError('');

    if (dataMode === 'LIVE_API') {
      if (!key) {
        setAdminAuthError('Enter your ADMIN_SECRET_KEY configured in backend/api/config.php.');
        return;
      }
      setIsVerifyingAdmin(true);
      try {
        await fetchLiveAdminData(key);
        setAdminKeyInMemory(key);
        setIsAdminUnlocked(true);
        setShowAdminContactsOnBoard(true);
        setShowAdminLoginModal(false);
        setActivePortalView('ADMIN');
        setAdminPasscodeInput('');
      } catch (err: any) {
        setAdminAuthError(err?.message || 'Authentication failed.');
      } finally {
        setIsVerifyingAdmin(false);
      }
      return;
    }

    // Demo mode preview unlock (no hardcoded production secrets)
    if (key.length < 4) {
      setAdminAuthError('Enter any passcode (4+ characters) to unlock the demo verification desk.');
      return;
    }
    setAdminKeyInMemory(key);
    setIsAdminUnlocked(true);
    setShowAdminContactsOnBoard(true);
    setShowAdminLoginModal(false);
    setActivePortalView('ADMIN');
    setAdminPasscodeInput('');
  };

  const handleAdminLock = () => {
    setIsAdminUnlocked(false);
    setShowAdminContactsOnBoard(false);
    setAdminKeyInMemory('');
    setEditingOrderId(null);
    setActivePortalView('OPEN_ORDERS');
  };

  // Submit supplier quote
  const handleQuoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quoteModalOrder) return;
    setQuoteError('');

    const { supplier_name, company_name, email, whatsapp_phone, offered_price_mt, remarks } = quoteForm;
    if (!supplier_name.trim() || !company_name.trim() || !email.trim() || !whatsapp_phone.trim() || !offered_price_mt.trim()) {
      setQuoteError('Please complete all required supplier fields.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setQuoteError('Please enter a valid business email address.');
      return;
    }

    setIsSubmittingQuote(true);
    try {
      if (dataMode === 'LIVE_API') {
        const res = await fetch(`${normalizedApiBase}/submit_quote.php`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            order_id: quoteModalOrder.id,
            supplier_name: supplier_name.trim(),
            company_name: company_name.trim(),
            email: email.trim(),
            whatsapp_phone: whatsapp_phone.trim(),
            offered_price_mt: offered_price_mt.trim(),
            remarks: remarks.trim(),
          }),
        });
        const data = await res.json();
        if (!res.ok || !data?.success) {
          throw new Error(data?.error || `Submission failed (HTTP ${res.status})`);
        }
      }

      const newQuote: PortalSupplierQuote = {
        id: Date.now(),
        order_id: quoteModalOrder.id,
        order_product_name: quoteModalOrder.product_name,
        order_destination_port: quoteModalOrder.destination_port,
        order_quantity_mt: quoteModalOrder.quantity_mt,
        supplier_name: supplier_name.trim(),
        company_name: company_name.trim(),
        email: email.trim(),
        whatsapp_phone: whatsapp_phone.trim(),
        offered_price_mt: offered_price_mt.trim(),
        remarks: remarks.trim(),
        created_at: new Date().toISOString(),
      };
      setQuotes(prev => [newQuote, ...prev]);
      setQuoteModalOrder(null);
      setQuoteForm({
        supplier_name: '',
        company_name: '',
        email: '',
        whatsapp_phone: '',
        offered_price_mt: '',
        remarks: '',
      });
      setStatusNotice({
        type: 'success',
        text: `Quote submitted for ${newQuote.order_product_name}. Trade Heaven compliance will review and introduce you to the buyer.`,
      });
    } catch (err: any) {
      setQuoteError(err?.message || 'Could not submit quote.');
    } finally {
      setIsSubmittingQuote(false);
    }
  };

  // Admin mutation helper (Approve, Reject, Delete, Edit)
  const executeAdminAction = async (
    action: 'approve' | 'reject' | 'delete' | 'edit',
    orderId: number,
    fields?: Partial<TradeLeadOrder>
  ) => {
    setBusyOrderId(orderId);
    setStatusNotice(null);
    try {
      if (dataMode === 'LIVE_API') {
        const res = await fetch(`${normalizedApiBase}/admin_orders.php`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'X-Admin-Key': adminKeyInMemory,
          },
          body: JSON.stringify({ action, id: orderId, fields }),
        });
        const data = await res.json();
        if (!res.ok || !data?.success) {
          throw new Error(data?.error || `Admin action failed (HTTP ${res.status})`);
        }
      }

      if (action === 'approve') {
        setOrders(prev =>
          prev.map(o =>
            o.id === orderId ? { ...o, status: 'live', posted_date: new Date().toISOString() } : o
          )
        );
        setStatusNotice({ type: 'success', text: `Order #TH-${orderId} approved and published to Open Buy Orders.` });
      } else if (action === 'reject') {
        setOrders(prev => prev.map(o => (o.id === orderId ? { ...o, status: 'rejected' } : o)));
        setStatusNotice({ type: 'info', text: `Order #TH-${orderId} moved to Rejected.` });
      } else if (action === 'delete') {
        setOrders(prev => prev.filter(o => o.id !== orderId));
        setConfirmDeleteId(null);
        setStatusNotice({ type: 'info', text: `Order #TH-${orderId} permanently deleted.` });
      } else if (action === 'edit' && fields) {
        setOrders(prev =>
          prev.map(o => {
            if (o.id !== orderId) return o;
            const parsedQty =
              fields.quantity_mt !== undefined && fields.quantity_mt !== null && !Number.isNaN(Number(fields.quantity_mt))
                ? Number(fields.quantity_mt)
                : o.quantity_mt;
            return {
              ...o,
              ...fields,
              quantity_mt: parsedQty,
              quantity_display: parsedQty ? `${parsedQty.toLocaleString()} MT` : fields.quantity_display || o.quantity_display,
            };
          })
        );
        setEditingOrderId(null);
        setEditDraft({});
        setStatusNotice({ type: 'success', text: `Order #TH-${orderId} details updated.` });
      }
    } catch (err: any) {
      setStatusNotice({ type: 'error', text: err?.message || 'Admin update failed.' });
    } finally {
      setBusyOrderId(null);
    }
  };

  const startEditingOrder = (order: TradeLeadOrder) => {
    setEditingOrderId(order.id);
    setEditDraft({
      product_name: order.product_name,
      quantity_mt: order.quantity_mt,
      destination_port: order.destination_port,
      incoterms: order.incoterms,
      target_price: order.target_price,
      payment_terms: order.payment_terms,
      buyer_company: order.buyer_company || '',
      buyer_contact: order.buyer_contact || '',
      summary: order.summary,
    });
  };

  const totalPublicPages = Math.max(1, Math.ceil(publicLiveOrders.length / ORDERS_PER_STEP));
  const safePublicPage = Math.min(publicPage, totalPublicPages - 1);
  const visiblePublicOrders = useMemo(() => {
    const start = safePublicPage * ORDERS_PER_STEP;
    return publicLiveOrders.slice(start, start + ORDERS_PER_STEP);
  }, [publicLiveOrders, safePublicPage]);

  const hasMorePublicOrders = safePublicPage < totalPublicPages - 1;
  const hasPrevPublicOrders = safePublicPage > 0;

  const totalAdminPages = Math.max(1, Math.ceil(adminFilteredOrders.length / ORDERS_PER_STEP));
  const safeAdminPage = Math.min(adminPage, totalAdminPages - 1);
  const visibleAdminOrders = useMemo(() => {
    const start = safeAdminPage * ORDERS_PER_STEP;
    return adminFilteredOrders.slice(start, start + ORDERS_PER_STEP);
  }, [adminFilteredOrders, safeAdminPage]);

  const hasMoreAdminOrders = safeAdminPage < totalAdminPages - 1;
  const hasPrevAdminOrders = safeAdminPage > 0;

  const handlePublicStepChange = (nextPage: number) => {
    setPublicPage(nextPage);
    ordersTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleAdminStepChange = (nextPage: number) => {
    setAdminPage(nextPage);
    adminTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const canRevealBuyerContactsOnBoard = isAdminUnlocked && showAdminContactsOnBoard;

  return (
    <div id="tradeheaven-lead-portal" className="w-full min-w-0 bg-[#F8FAFC] text-slate-900 rounded-xl border border-slate-200 overflow-hidden">
      {/* Clean Enterprise Top Navigation Bar */}
      <div className="bg-white border-b border-slate-200 px-3 sm:px-5 lg:px-8 py-3 sm:py-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
          {/* Zone 1: Brand Title */}
          <div className="flex items-center justify-between lg:justify-start gap-3 min-w-0">
            <h1 className="text-base sm:text-xl font-bold tracking-tight text-slate-900 truncate">
              Trade Heaven Buy Orders
            </h1>
            {onBackToMarketplace && (
              <button
                type="button"
                onClick={onBackToMarketplace}
                className="text-xs font-medium text-slate-500 hover:text-[#1D4ED8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Back to Marketplace
              </button>
            )}
          </div>

          {/* Zone 2: Two Primary Views (Auto-fit on phone & desktop, zero numbers) */}
          <nav
            aria-label="Trade Lead Portal Views"
            className="w-full lg:w-auto grid grid-cols-2 lg:inline-flex items-center gap-1.5 bg-[#F8FAFC] p-1 rounded-lg border border-slate-200"
          >
            <button
              type="button"
              onClick={() => setActivePortalView('OPEN_ORDERS')}
              className={`px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap text-center cursor-pointer ${
                activePortalView === 'OPEN_ORDERS'
                  ? 'bg-[#1D4ED8] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Open Buy Orders
            </button>
            <button
              type="button"
              onClick={handleSelectAdminView}
              className={`inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                activePortalView === 'ADMIN'
                  ? 'bg-[#1D4ED8] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {isAdminUnlocked ? <Unlock className="w-3.5 h-3.5 shrink-0" /> : <Lock className="w-3.5 h-3.5 shrink-0" />}
              <span>Admin Verification</span>
            </button>
          </nav>

          {/* Zone 3: Data Source Mode Control */}
          <div className="w-full lg:w-auto flex items-center gap-2 shrink-0">
            <div className="flex-1 lg:flex-initial grid grid-cols-2 lg:inline-flex items-center bg-[#F8FAFC] border border-slate-200 rounded-lg p-1 gap-1">
              <button
                type="button"
                onClick={() => handleSwitchDataMode('DEMO')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap text-center cursor-pointer ${
                  dataMode === 'DEMO'
                    ? 'bg-white text-slate-900 border border-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All Built-in Orders
              </button>
              <button
                type="button"
                onClick={() => handleSwitchDataMode('LIVE_API')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap text-center cursor-pointer ${
                  dataMode === 'LIVE_API'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Live PHP API
              </button>
            </div>
            {dataMode === 'LIVE_API' && (
              <button
                type="button"
                onClick={() => setShowApiConfig(prev => !prev)}
                className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-[#1D4ED8] hover:border-blue-300 transition-colors cursor-pointer shrink-0"
                title="Configure PHP API Endpoint"
                aria-label="Configure PHP API Endpoint"
              >
                <Database className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Optional Live PHP API Base URL Bar */}
        {dataMode === 'LIVE_API' && showApiConfig && (
          <div className="mt-4 pt-4 border-t border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <label htmlFor="th-php-api-base" className="text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0">
              PHP API Base URL
            </label>
            <input
              id="th-php-api-base"
              type="url"
              value={apiBaseUrl}
              onChange={e => setApiBaseUrl(e.target.value)}
              placeholder="https://tradeheaven.net/api"
              className="flex-1 px-3 py-2 text-xs font-mono bg-[#F8FAFC] border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
            <button
              type="button"
              onClick={() =>
                activePortalView === 'ADMIN' && isAdminUnlocked && adminKeyInMemory
                  ? fetchLiveAdminData(adminKeyInMemory)
                  : fetchLivePublicOrders()
              }
              disabled={isLoadingData}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#1D4ED8] hover:bg-[#1E40AF] text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingData ? 'animate-spin' : ''}`} />
              <span>Sync Now</span>
            </button>
          </div>
        )}
      </div>

      {/* Global Status Banner */}
      {statusNotice && (
        <div
          role="status"
          className={`px-4 sm:px-6 lg:px-8 py-3 border-b text-xs sm:text-sm flex items-center justify-between gap-4 ${
            statusNotice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : statusNotice.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-900'
              : 'bg-blue-50 border-blue-200 text-blue-900'
          }`}
        >
          <span className="font-medium">{statusNotice.text}</span>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            className="text-current opacity-70 hover:opacity-100 cursor-pointer shrink-0"
            aria-label="Dismiss notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ==================================================================== */}
      {/* VIEW A: PUBLIC "OPEN BUY ORDERS" BOARD                               */}
      {/* ==================================================================== */}
      {activePortalView === 'OPEN_ORDERS' && (
        <div className="p-3 sm:p-5 lg:p-6 xl:p-8 space-y-4 sm:space-y-6">
          {/* Header Summary (clean, zero total-count clutter) */}
          <div className="pb-4 sm:pb-5 border-b border-slate-200 space-y-1.5">
            <h2 className="text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight text-slate-900 text-balance">
              Verified Open Buy Orders &amp; Active Tenders
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-4xl">
              Every buy inquiry below is pre-screened for genuine corporate demand and broker-free execution.
              Buyer identity and direct contact credentials remain protected until your supplier quote is approved.
            </p>
          </div>

          {/* Admin Buyer-Contact Visibility Bar */}
          <div className="bg-white border border-slate-200 rounded-xl px-3.5 sm:px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            {isAdminUnlocked ? (
              <>
                <div className="flex items-start sm:items-center gap-2 text-slate-700 min-w-0">
                  <Unlock className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5 sm:mt-0" />
                  <span>
                    <strong className="text-slate-900">Admin Contact View:</strong>{' '}
                    {canRevealBuyerContactsOnBoard
                      ? 'Showing full Buyer Company & Contact Person details on every order below.'
                      : 'Previewing public Privacy Gate mode (buyer contacts hidden for suppliers).'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAdminContactsOnBoard(prev => !prev)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 font-semibold bg-[#F8FAFC] hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-slate-800 hover:text-[#1D4ED8] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {canRevealBuyerContactsOnBoard ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>Preview Public Masked View</span>
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5" />
                      <span>Show Buyer Contacts</span>
                    </>
                  )}
                </button>
              </>
            ) : (
              <>
                <div className="flex items-start sm:items-center gap-2 text-slate-600 min-w-0">
                  <Lock className="w-4 h-4 text-slate-400 shrink-0 mt-0.5 sm:mt-0" />
                  <span>
                    <strong className="text-slate-800">Privacy Gate Active:</strong> Buyer company names and direct contacts are protected for public suppliers. Submit a quote to connect, or unlock Admin View to inspect buyer contacts directly.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleSelectAdminView}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 font-semibold bg-[#1D4ED8] hover:bg-[#1E40AF] text-white rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  <span>Unlock Buyer Contacts (Admin)</span>
                </button>
              </>
            )}
          </div>

          {/* Filter & Sort Toolbar (Auto-adapts from narrow mobile to wide desktop) */}
          <div
            ref={ordersTopRef}
            className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4 flex flex-col xl:flex-row xl:items-center gap-3 sm:gap-4"
          >
            {/* Search input */}
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search by commodity, product name, or port..."
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#F8FAFC] border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100"
              />
            </div>

            {/* Incoterms Filter Buttons */}
            <div className="flex items-center gap-1 bg-[#F8FAFC] p-1 rounded-lg border border-slate-200 overflow-x-auto max-w-full no-scrollbar">
              {INCOTERM_FILTERS.map(term => (
                <button
                  key={term}
                  type="button"
                  onClick={() => setIncotermFilter(term)}
                  className={`px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    incotermFilter === term
                      ? 'bg-[#1D4ED8] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {term === 'ALL' ? 'All Incoterms' : term}
                </button>
              ))}
            </div>

            {/* Sort & Layout Controls */}
            <div className="w-full xl:w-auto flex items-center justify-between gap-2 shrink-0">
              <div className="relative flex-1 xl:flex-initial inline-flex items-center min-w-0">
                <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
                <select
                  aria-label="Sort buy orders"
                  value={sortBy}
                  onChange={e => setSortBy(e.target.value as SortOption)}
                  className="w-full xl:w-auto pl-8 pr-8 py-2 text-xs font-semibold bg-[#F8FAFC] border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-[#2563EB] cursor-pointer"
                >
                  <option value="latest">Sort: Latest Posted</option>
                  <option value="highest_quantity">Sort: Highest Quantity (MT)</option>
                </select>
              </div>

              <div className="inline-flex items-center bg-[#F8FAFC] border border-slate-200 rounded-lg p-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setLayoutView('cards')}
                  aria-label="Card grid view"
                  className={`p-1.5 rounded-md cursor-pointer ${
                    layoutView === 'cards' ? 'bg-white text-[#1D4ED8] border border-slate-200' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setLayoutView('table')}
                  aria-label="Table view"
                  className={`p-1.5 rounded-md cursor-pointer ${
                    layoutView === 'table' ? 'bg-white text-[#1D4ED8] border border-slate-200' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <TableIcon className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Orders Content (Loading / Empty / Cards / Table) */}
          {isLoadingData ? (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-4 sm:gap-5">
              {[1, 2, 3, 4].map(n => (
                <div key={n} className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4 animate-pulse">
                  <div className="h-4 bg-slate-200 rounded w-1/3" />
                  <div className="h-6 bg-slate-200 rounded w-4/5" />
                  <div className="h-16 bg-slate-100 rounded" />
                  <div className="h-10 bg-slate-200 rounded" />
                </div>
              ))}
            </div>
          ) : publicLiveOrders.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 sm:p-12 text-center space-y-3">
              <h3 className="text-base font-bold text-slate-900">No matching open buy orders</h3>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                Try clearing your search keyword or switching the Incoterms filter back to All Incoterms.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setIncotermFilter('ALL');
                }}
                className="px-4 py-2 text-xs font-semibold bg-[#1D4ED8] hover:bg-[#1E40AF] text-white rounded-lg cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : layoutView === 'cards' ? (
            <div className="space-y-6">
              <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-4 sm:gap-5">
                {visiblePublicOrders.map(order => (
                  <article
                    key={order.id}
                    className="bg-white border border-slate-200 hover:border-blue-300 rounded-xl p-5 flex flex-col justify-between gap-5 transition-colors"
                  >
                    <div className="space-y-4">
                      {/* Clean Unboxed Metadata Row */}
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono font-semibold text-slate-700">{order.reference_code}</span>
                          <span aria-hidden="true">·</span>
                          <span>{order.trade_type}</span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{formatPostedDate(order.posted_date)}</span>
                        </div>
                        {order.is_corporate_email === 1 && (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold whitespace-nowrap shrink-0">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>Verified Buyer</span>
                          </span>
                        )}
                      </div>

                      {/* Product Title & Summary */}
                      <div className="space-y-1.5">
                        <h3 className="text-base font-bold text-slate-900 leading-snug">
                          {order.product_name}
                        </h3>
                        {order.summary && (
                          <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                            {order.summary}
                          </p>
                        )}
                      </div>

                      {/* Structured Commercial Specifications */}
                      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 pt-3 border-t border-slate-100 text-xs">
                        <div>
                          <dt className="text-slate-500">Quantity</dt>
                          <dd className="font-mono tabular-nums font-bold text-slate-900 mt-0.5">
                            {order.quantity_mt ? `${order.quantity_mt.toLocaleString()} MT` : order.quantity_display}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-500">Target Price</dt>
                          <dd className="font-mono tabular-nums font-bold text-[#1D4ED8] mt-0.5">
                            {order.target_price || 'Negotiable'}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-500">Destination Port</dt>
                          <dd className="font-semibold text-slate-800 mt-0.5 truncate" title={order.destination_port}>
                            {order.destination_port}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-500">Incoterms</dt>
                          <dd className="font-semibold text-slate-800 mt-0.5">
                            {order.incoterms || 'CIF'}
                          </dd>
                        </div>
                        <div className="col-span-2">
                          <dt className="text-slate-500">Payment Terms</dt>
                          <dd className="font-medium text-slate-800 mt-0.5">
                            {order.payment_terms || 'Irrevocable L/C at Sight'}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    {/* Buyer Identity & CTA (Revealed for Admin, Privacy-Gated for Public Suppliers) */}
                    <div className="pt-4 border-t border-slate-100 space-y-3">
                      {canRevealBuyerContactsOnBoard ? (
                        <div className="bg-[#F8FAFC] border border-blue-200 rounded-lg p-3 space-y-1.5 text-xs">
                          <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                            <Building2 className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
                            <span className="truncate" title={order.buyer_company || 'Corporate Buyer'}>
                              {order.buyer_company || 'Not specified in live public feed'}
                            </span>
                          </div>
                          <div className="flex items-start gap-1.5 text-slate-700">
                            <User className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                            <span className="font-mono text-[11px] break-all">
                              {order.buyer_contact || 'Open Admin Verification to fetch private live contact'}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1.5">
                            <Lock className="w-3.5 h-3.5 text-slate-400" />
                            <span>Buyer Company &amp; Contact Masked</span>
                          </span>
                          <button
                            type="button"
                            onClick={handleSelectAdminView}
                            className="font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                          >
                            Admin View
                          </button>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setQuoteError('');
                          setQuoteModalOrder(order);
                        }}
                        className="w-full py-2.5 px-4 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Submit Quote / Unlock Buyer
                      </button>
                    </div>
                  </article>
                ))}
              </div>

              {/* Clean Step-by-Step Next Navigation (No Numbers) */}
              {(hasPrevPublicOrders || hasMorePublicOrders) && (
                <div className="flex items-center justify-center sm:justify-end gap-3 pt-2">
                  {hasPrevPublicOrders && (
                    <button
                      type="button"
                      onClick={() => handlePublicStepChange(safePublicPage - 1)}
                      className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-xs sm:text-sm font-semibold bg-white border border-slate-300 hover:border-[#1D4ED8] text-slate-800 hover:text-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4 shrink-0" />
                      <span>Previous</span>
                    </button>
                  )}
                  {hasMorePublicOrders && (
                    <button
                      type="button"
                      onClick={() => handlePublicStepChange(safePublicPage + 1)}
                      className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-6 py-2.5 text-xs sm:text-sm font-semibold bg-[#1D4ED8] hover:bg-[#1E40AF] text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-4 h-4 shrink-0" />
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#F8FAFC] border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4">Product &amp; Reference</th>
                      {canRevealBuyerContactsOnBoard && (
                        <th className="py-3 px-4">Buyer Company &amp; Contact</th>
                      )}
                      <th className="py-3 px-4 text-right">Quantity (MT)</th>
                      <th className="py-3 px-4">Destination Port</th>
                      <th className="py-3 px-4">Incoterms</th>
                      <th className="py-3 px-4">Target Price</th>
                      <th className="py-3 px-4">Payment Terms</th>
                      <th className="py-3 px-4">Posted</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visiblePublicOrders.map(order => (
                      <tr key={order.id} className="hover:bg-[#F8FAFC] transition-colors">
                        <td className="py-3.5 px-4 max-w-xs">
                          <div className="font-semibold text-slate-900">{order.product_name}</div>
                          <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2">
                            <span className="font-mono">{order.reference_code}</span>
                            {order.is_corporate_email === 1 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                                  <ShieldCheck className="w-3 h-3" />
                                  Verified Buyer
                                </span>
                              </>
                            )}
                          </div>
                        </td>
                        {canRevealBuyerContactsOnBoard && (
                          <td className="py-3.5 px-4 max-w-xs text-xs">
                            <div className="font-semibold text-slate-900">
                              {order.buyer_company || 'Not specified'}
                            </div>
                            <div className="font-mono text-[11px] text-slate-600 break-all mt-0.5">
                              {order.buyer_contact || '—'}
                            </div>
                          </td>
                        )}
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                          {order.quantity_mt ? `${order.quantity_mt.toLocaleString()} MT` : order.quantity_display}
                        </td>
                        <td className="py-3.5 px-4 text-slate-700 whitespace-nowrap">{order.destination_port}</td>
                        <td className="py-3.5 px-4 font-semibold text-slate-800 whitespace-nowrap">{order.incoterms}</td>
                        <td className="py-3.5 px-4 font-mono tabular-nums font-semibold text-[#1D4ED8] whitespace-nowrap">
                          {order.target_price}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600 max-w-[180px] truncate" title={order.payment_terms}>
                          {order.payment_terms}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-500 whitespace-nowrap font-mono tabular-nums">
                          {formatPostedDate(order.posted_date)}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setQuoteError('');
                              setQuoteModalOrder(order);
                            }}
                            className="px-3.5 py-2 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                          >
                            Submit Quote / Unlock Buyer
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {(hasPrevPublicOrders || hasMorePublicOrders) && (
                <div className="flex items-center justify-center sm:justify-end gap-3 pt-1">
                  {hasPrevPublicOrders && (
                    <button
                      type="button"
                      onClick={() => handlePublicStepChange(safePublicPage - 1)}
                      className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-xs sm:text-sm font-semibold bg-white border border-slate-300 hover:border-[#1D4ED8] text-slate-800 hover:text-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4 shrink-0" />
                      <span>Previous</span>
                    </button>
                  )}
                  {hasMorePublicOrders && (
                    <button
                      type="button"
                      onClick={() => handlePublicStepChange(safePublicPage + 1)}
                      className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-6 py-2.5 text-xs sm:text-sm font-semibold bg-[#1D4ED8] hover:bg-[#1E40AF] text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-4 h-4 shrink-0" />
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* VIEW B: ADMIN LEAD VERIFICATION DASHBOARD                            */}
      {/* ==================================================================== */}
      {activePortalView === 'ADMIN' && isAdminUnlocked && (
        <div ref={adminTopRef} className="p-3 sm:p-5 lg:p-6 xl:p-8 space-y-5 sm:space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 sm:pb-5 border-b border-slate-200">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                Admin Lead Verification Desk
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                Review AI-scored Telegram buy leads, inspect raw buyer credentials, edit terms, and publish approved orders live.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {dataMode === 'LIVE_API' && (
                <button
                  type="button"
                  onClick={() => fetchLiveAdminData(adminKeyInMemory)}
                  disabled={isLoadingData}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white border border-slate-200 hover:border-blue-300 text-slate-700 rounded-lg cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingData ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleAdminLock}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white border border-slate-200 hover:border-red-300 text-slate-700 hover:text-red-700 rounded-lg cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Lock Admin</span>
              </button>
            </div>
          </div>

          {/* Admin Status Tabs (No count badges) */}
          <div className="grid grid-cols-2 sm:flex sm:items-center gap-1.5 bg-white p-1.5 rounded-xl border border-slate-200 overflow-x-auto">
            {(
              [
                { id: 'pending_review', label: 'Pending Review' },
                { id: 'live', label: 'Live Orders' },
                { id: 'rejected', label: 'Rejected' },
                { id: 'quotes', label: 'Supplier Quotes' },
              ] as const
            ).map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setAdminTab(tab.id)}
                className={`px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer flex items-center justify-center ${
                  adminTab === tab.id
                    ? 'bg-[#1D4ED8] text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-[#F8FAFC]'
                }`}
              >
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          {/* Admin Orders Queue (Pending Review / Live / Rejected) */}
          {adminTab !== 'quotes' ? (
            adminFilteredOrders.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
                No orders currently in this queue.
              </div>
            ) : (
              <div className="space-y-4">
                {visibleAdminOrders.map(order => {
                  const isEditing = editingOrderId === order.id;
                  const isRawExpanded = Boolean(expandedRawIds[order.id]);
                  const isBusy = busyOrderId === order.id;
                  const scoreTone =
                    order.lead_score >= 8
                      ? 'text-emerald-700'
                      : order.lead_score >= 6
                      ? 'text-[#1D4ED8]'
                      : 'text-red-700';

                  return (
                    <div
                      key={order.id}
                      className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
                    >
                      {/* Top Meta Line */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                          <span className="font-mono font-bold text-slate-900">{order.reference_code}</span>
                          <span aria-hidden="true">·</span>
                          <span className={`font-mono tabular-nums font-bold ${scoreTone}`}>
                            AI Score: {order.lead_score}/10
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className={order.is_corporate_email === 1 ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
                            {order.is_corporate_email === 1 ? 'Corporate Email Verified' : 'Non-Corporate / Manual Check'}
                          </span>
                          {order.source_channel && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono text-slate-500">@{order.source_channel}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums text-slate-500">
                            {formatPostedDate(order.posted_date)}
                          </span>
                        </div>

                        {isSafeTelegramUrl(order.message_url) && (
                          <a
                            href={order.message_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline whitespace-nowrap shrink-0"
                          >
                            <span>Source Post</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>

                      {/* Editable vs Read-only Details */}
                      {isEditing ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 bg-[#F8FAFC] p-4 rounded-lg border border-slate-200">
                          <div className="sm:col-span-2 lg:col-span-3">
                            <label className="block text-xs font-semibold text-slate-700 mb-1">Product Name</label>
                            <input
                              type="text"
                              value={editDraft.product_name ?? ''}
                              onChange={e => setEditDraft(d => ({ ...d, product_name: e.target.value }))}
                              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#2563EB]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">Quantity (MT)</label>
                            <input
                              type="number"
                              value={editDraft.quantity_mt ?? ''}
                              onChange={e =>
                                setEditDraft(d => ({
                                  ...d,
                                  quantity_mt: e.target.value === '' ? null : Number(e.target.value),
                                }))
                              }
                              className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#2563EB]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">Destination Port</label>
                            <input
                              type="text"
                              value={editDraft.destination_port ?? ''}
                              onChange={e => setEditDraft(d => ({ ...d, destination_port: e.target.value }))}
                              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#2563EB]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">Incoterms</label>
                            <input
                              type="text"
                              value={editDraft.incoterms ?? ''}
                              onChange={e => setEditDraft(d => ({ ...d, incoterms: e.target.value }))}
                              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#2563EB]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">Target Price</label>
                            <input
                              type="text"
                              value={editDraft.target_price ?? ''}
                              onChange={e => setEditDraft(d => ({ ...d, target_price: e.target.value }))}
                              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#2563EB]"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block text-xs font-semibold text-slate-700 mb-1">Payment Terms</label>
                            <input
                              type="text"
                              value={editDraft.payment_terms ?? ''}
                              onChange={e => setEditDraft(d => ({ ...d, payment_terms: e.target.value }))}
                              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#2563EB]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">Buyer Company (Private)</label>
                            <input
                              type="text"
                              value={editDraft.buyer_company ?? ''}
                              onChange={e => setEditDraft(d => ({ ...d, buyer_company: e.target.value }))}
                              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#2563EB]"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block text-xs font-semibold text-slate-700 mb-1">Buyer Contact Person / Email / Phone (Private)</label>
                            <input
                              type="text"
                              value={editDraft.buyer_contact ?? ''}
                              onChange={e => setEditDraft(d => ({ ...d, buyer_contact: e.target.value }))}
                              className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#2563EB]"
                            />
                          </div>
                          <div className="sm:col-span-2 lg:col-span-3">
                            <label className="block text-xs font-semibold text-slate-700 mb-1">Public English Summary</label>
                            <textarea
                              rows={2}
                              value={editDraft.summary ?? ''}
                              onChange={e => setEditDraft(d => ({ ...d, summary: e.target.value }))}
                              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#2563EB]"
                            />
                          </div>
                          <div className="sm:col-span-2 lg:col-span-3 flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => executeAdminAction('edit', order.id, editDraft)}
                              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#1D4ED8] hover:bg-[#1E40AF] text-white rounded-lg cursor-pointer"
                            >
                              <Save className="w-3.5 h-3.5" />
                              <span>Save Changes</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingOrderId(null);
                                setEditDraft({});
                              }}
                              className="px-4 py-2 text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 rounded-lg cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <div>
                            <h3 className="text-base font-bold text-slate-900">{order.product_name}</h3>
                            {order.summary && (
                              <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">{order.summary}</p>
                            )}
                          </div>
                          <dl className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs pt-1">
                            <div>
                              <dt className="text-slate-500">Quantity</dt>
                              <dd className="font-mono tabular-nums font-bold text-slate-900 mt-0.5">
                                {order.quantity_mt ? `${order.quantity_mt.toLocaleString()} MT` : order.quantity_display}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-slate-500">Destination Port</dt>
                              <dd className="font-semibold text-slate-800 mt-0.5">{order.destination_port}</dd>
                            </div>
                            <div>
                              <dt className="text-slate-500">Incoterms</dt>
                              <dd className="font-semibold text-slate-800 mt-0.5">{order.incoterms}</dd>
                            </div>
                            <div>
                              <dt className="text-slate-500">Target Price</dt>
                              <dd className="font-mono tabular-nums font-semibold text-[#1D4ED8] mt-0.5">{order.target_price}</dd>
                            </div>
                            <div>
                              <dt className="text-slate-500">Payment Terms</dt>
                              <dd className="font-medium text-slate-800 mt-0.5">{order.payment_terms}</dd>
                            </div>
                          </dl>
                        </div>
                      )}

                      {/* Red Flags Warning (if any) */}
                      {order.red_flags && order.red_flags.length > 0 && (
                        <div className="bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5 text-xs text-amber-900 flex items-start gap-2">
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                          <div>
                            <span className="font-semibold">Flagged Signals: </span>
                            <span>{order.red_flags.join(' · ')}</span>
                          </div>
                        </div>
                      )}

                      {/* Always-Visible Private Buyer Company & Contact Person Box (Admin Only) */}
                      <div className="bg-[#F8FAFC] border border-blue-200 rounded-lg p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div>
                          <div className="text-slate-500 font-medium flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5 text-[#1D4ED8]" />
                            <span>Buyer Company (Private)</span>
                          </div>
                          <div className="font-bold text-slate-900 mt-1">
                            {order.buyer_company || 'Not specified'}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500 font-medium flex items-center gap-1.5">
                            <User className="w-3.5 h-3.5 text-[#1D4ED8]" />
                            <span>Contact Person / Email / Phone (Private)</span>
                          </div>
                          <div className="font-mono text-slate-900 mt-1 break-all">
                            {order.buyer_contact || 'Not specified'}
                          </div>
                        </div>
                      </div>

                      {/* Expandable Original Scraped Message */}
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedRawIds(prev => ({ ...prev, [order.id]: !prev[order.id] }))
                          }
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] hover:text-[#1E40AF] cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>View Raw Message</span>
                          {isRawExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        </button>

                        {isRawExpanded && (
                          <div className="mt-2.5 bg-[#F8FAFC] border border-slate-200 rounded-lg p-3.5 text-xs">
                            <div className="text-slate-500 font-medium mb-1">Original Scraped / Submitted Message</div>
                            <pre className="whitespace-pre-wrap font-mono text-xs text-slate-800 bg-white border border-slate-200 rounded-md p-3 leading-relaxed">
                              {order.raw_message || 'No raw message archived.'}
                            </pre>
                          </div>
                        )}
                      </div>

                      {/* Admin Action Bar */}
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
                        <div className="flex flex-wrap items-center gap-2">
                          {order.status !== 'live' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => executeAdminAction('approve', order.id)}
                              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#1D4ED8] hover:bg-[#1E40AF] text-white rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Approve &amp; Publish</span>
                            </button>
                          )}

                          {order.status !== 'rejected' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => executeAdminAction('reject', order.id)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white border border-slate-300 hover:border-amber-400 text-slate-700 hover:text-amber-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Reject</span>
                            </button>
                          )}

                          {!isEditing && (
                            <button
                              type="button"
                              onClick={() => startEditingOrder(order)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white border border-slate-300 hover:border-blue-400 text-slate-700 hover:text-[#1D4ED8] rounded-lg transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Edit Fields</span>
                            </button>
                          )}
                        </div>

                        {confirmDeleteId === order.id ? (
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-red-700">Confirm delete?</span>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => executeAdminAction('delete', order.id)}
                              className="px-3 py-1.5 text-xs font-semibold bg-red-600 hover:bg-red-700 text-white rounded-md cursor-pointer"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 text-slate-700 rounded-md cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(order.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}

                {(hasPrevAdminOrders || hasMoreAdminOrders) && (
                  <div className="flex items-center justify-center sm:justify-end gap-3 pt-2">
                    {hasPrevAdminOrders && (
                      <button
                        type="button"
                        onClick={() => handleAdminStepChange(safeAdminPage - 1)}
                        className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-xs sm:text-sm font-semibold bg-white border border-slate-300 hover:border-[#1D4ED8] text-slate-800 hover:text-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4 shrink-0" />
                        <span>Previous</span>
                      </button>
                    )}
                    {hasMoreAdminOrders && (
                      <button
                        type="button"
                        onClick={() => handleAdminStepChange(safeAdminPage + 1)}
                        className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-6 py-2.5 text-xs sm:text-sm font-semibold bg-[#1D4ED8] hover:bg-[#1E40AF] text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <span>Next</span>
                        <ChevronRight className="w-4 h-4 shrink-0" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            )
          ) : (
            /* Supplier Quotes Tab */
            <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
              {quotes.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">
                  No supplier quotes submitted yet.
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#F8FAFC] border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4">Order</th>
                      <th className="py-3 px-4">Supplier &amp; Company</th>
                      <th className="py-3 px-4">Contact</th>
                      <th className="py-3 px-4">Offered Price / MT</th>
                      <th className="py-3 px-4">Remarks</th>
                      <th className="py-3 px-4">Submitted</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {quotes.map(q => (
                      <tr key={q.id} className="hover:bg-[#F8FAFC]">
                        <td className="py-3.5 px-4 max-w-xs">
                          <div className="font-semibold text-slate-900">{q.order_product_name}</div>
                          <div className="text-xs text-slate-500 font-mono">
                            #TH-{q.order_id}
                            {q.order_destination_port ? ` · ${q.order_destination_port}` : ''}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-900">{q.supplier_name}</div>
                          <div className="text-xs text-slate-600">{q.company_name}</div>
                        </td>
                        <td className="py-3.5 px-4 text-xs font-mono text-slate-700">
                          <div>{q.email}</div>
                          <div className="text-slate-500">{q.whatsapp_phone}</div>
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums font-bold text-[#1D4ED8] whitespace-nowrap">
                          {q.offered_price_mt}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600 max-w-sm">
                          {q.remarks || '—'}
                        </td>
                        <td className="py-3.5 px-4 text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                          {formatPostedDate(q.created_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* SUPPLIER QUOTE MODAL                                                 */}
      {/* ==================================================================== */}
      {quoteModalOrder && (
        <div
          className="fixed inset-0 z-[100] bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="th-quote-modal-title"
          onClick={() => setQuoteModalOrder(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-xl w-full max-w-lg p-6 space-y-5 shadow-xl my-auto"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-100">
              <div>
                <div className="text-xs font-mono text-slate-500">
                  {quoteModalOrder.reference_code} · {quoteModalOrder.incoterms} {quoteModalOrder.destination_port}
                </div>
                <h3 id="th-quote-modal-title" className="text-lg font-bold text-slate-900 mt-0.5">
                  Submit Quote / Unlock Buyer
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  {quoteModalOrder.product_name} ({quoteModalOrder.quantity_display})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQuoteModalOrder(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {quoteError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 font-medium">
                {quoteError}
              </div>
            )}

            <form onSubmit={handleQuoteSubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Supplier Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={quoteForm.supplier_name}
                    onChange={e => setQuoteForm(f => ({ ...f, supplier_name: e.target.value }))}
                    placeholder="Full name"
                    className="w-full px-3 py-2 text-sm bg-[#F8FAFC] border border-slate-300 rounded-lg focus:outline-none focus:bg-white focus:border-[#2563EB]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Company Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={quoteForm.company_name}
                    onChange={e => setQuoteForm(f => ({ ...f, company_name: e.target.value }))}
                    placeholder="Exporter / Mill name"
                    className="w-full px-3 py-2 text-sm bg-[#F8FAFC] border border-slate-300 rounded-lg focus:outline-none focus:bg-white focus:border-[#2563EB]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Corporate Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={quoteForm.email}
                    onChange={e => setQuoteForm(f => ({ ...f, email: e.target.value }))}
                    placeholder="exports@company.com"
                    className="w-full px-3 py-2 text-sm bg-[#F8FAFC] border border-slate-300 rounded-lg focus:outline-none focus:bg-white focus:border-[#2563EB]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    WhatsApp / Phone *
                  </label>
                  <input
                    type="tel"
                    required
                    value={quoteForm.whatsapp_phone}
                    onChange={e => setQuoteForm(f => ({ ...f, whatsapp_phone: e.target.value }))}
                    placeholder="+1 555 000 0000"
                    className="w-full px-3 py-2 text-sm bg-[#F8FAFC] border border-slate-300 rounded-lg focus:outline-none focus:bg-white focus:border-[#2563EB]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Offered Price per MT *
                </label>
                <input
                  type="text"
                  required
                  value={quoteForm.offered_price_mt}
                  onChange={e => setQuoteForm(f => ({ ...f, offered_price_mt: e.target.value }))}
                  placeholder={`e.g. ${quoteModalOrder.target_price || '$480 / MT'} ${quoteModalOrder.incoterms}`}
                  className="w-full px-3 py-2 text-sm font-mono bg-[#F8FAFC] border border-slate-300 rounded-lg focus:outline-none focus:bg-white focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Remarks &amp; Specification Notes
                </label>
                <textarea
                  rows={3}
                  value={quoteForm.remarks}
                  onChange={e => setQuoteForm(f => ({ ...f, remarks: e.target.value }))}
                  placeholder="Origin, loading port, inspection availability (SGS/Intertek), lead time..."
                  className="w-full px-3 py-2 text-sm bg-[#F8FAFC] border border-slate-300 rounded-lg focus:outline-none focus:bg-white focus:border-[#2563EB]"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setQuoteModalOrder(null)}
                  className="px-4 py-2 text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingQuote}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-xs sm:text-sm font-semibold bg-[#1D4ED8] hover:bg-[#1E40AF] text-white rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSubmittingQuote ? 'Submitting...' : 'Submit Offer'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* ADMIN PASSCODE / API KEY LOGIN MODAL                                 */}
      {/* ==================================================================== */}
      {showAdminLoginModal && (
        <div
          className="fixed inset-0 z-[100] bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="th-admin-login-title"
          onClick={() => setShowAdminLoginModal(false)}
        >
          <div
            className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6 space-y-5 shadow-xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 id="th-admin-login-title" className="text-lg font-bold text-slate-900">
                  Admin Verification Access
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  {dataMode === 'LIVE_API'
                    ? 'Enter your ADMIN_SECRET_KEY configured on tradeheaven.net/api/config.php.'
                    : 'Demo Preview Mode: enter any passcode (4+ chars) to inspect and test the verification desk.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAdminLoginModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="Close login modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {adminAuthError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 font-medium">
                {adminAuthError}
              </div>
            )}

            <form onSubmit={handleAdminUnlockSubmit} className="space-y-4">
              <div>
                <label htmlFor="th-admin-key-input" className="block text-xs font-semibold text-slate-700 mb-1">
                  {dataMode === 'LIVE_API' ? 'Admin Secret Key' : 'Preview Passcode'}
                </label>
                <input
                  id="th-admin-key-input"
                  type="password"
                  autoFocus
                  value={adminPasscodeInput}
                  onChange={e => setAdminPasscodeInput(e.target.value)}
                  placeholder={dataMode === 'LIVE_API' ? 'Paste ADMIN_SECRET_KEY' : 'Enter preview passcode'}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAFC] border border-slate-300 rounded-lg focus:outline-none focus:bg-white focus:border-[#2563EB]"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                {dataMode === 'DEMO' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setIsAdminUnlocked(true);
                      setShowAdminContactsOnBoard(true);
                      setShowAdminLoginModal(false);
                      setActivePortalView('ADMIN');
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>Unlock Preview &amp; Buyer Contacts</span>
                  </button>
                ) : (
                  <span className="text-[11px] text-slate-500">Verified against admin_orders.php</span>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAdminLoginModal(false)}
                    className="px-4 py-2 text-xs font-semibold bg-white border border-slate-300 text-slate-700 rounded-lg cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isVerifyingAdmin}
                    className="px-4 py-2 text-xs font-semibold bg-[#1D4ED8] hover:bg-[#1E40AF] text-white rounded-lg cursor-pointer disabled:opacity-60"
                  >
                    {isVerifyingAdmin ? 'Verifying...' : 'Unlock'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default B2BTradeLeadPortal;

